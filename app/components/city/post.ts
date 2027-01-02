import * as T from "three";

/* Pós-processamento "de cinema", num passe só no final:
   motion blur → oclusão de ambiente → profundidade de campo → dispersão da
   luz no ar → bloom → raios → curva ACES → correção de cor → vinheta. O bloom
   usa uma cadeia de imagens cada vez menores (metade, 1/4, 1/8...), que custa
   pouco e espalha bem o brilho. */

const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const DOWN = /* glsl */ `
// um único pixel infinito (reflexo da lâmpada no metal) apagaria a tela toda
vec3 fin(vec3 c){ return vec3(c.r >= 0. && c.r < 14. ? c.r : c.r >= 14. ? 14. : 0., c.g >= 0. && c.g < 14. ? c.g : c.g >= 14. ? 14. : 0., c.b >= 0. && c.b < 14. ? c.b : c.b >= 14. ? 14. : 0.); }
uniform sampler2D t; uniform vec2 px; uniform float cut; varying vec2 vUv;
void main(){
  vec3 c = fin(texture2D(t, vUv).rgb) * .25;
  c += fin(texture2D(t, vUv + px * vec2(-1.,-1.)).rgb) * .1875;
  c += fin(texture2D(t, vUv + px * vec2( 1.,-1.)).rgb) * .1875;
  c += fin(texture2D(t, vUv + px * vec2(-1., 1.)).rgb) * .1875;
  c += fin(texture2D(t, vUv + px * vec2( 1., 1.)).rgb) * .1875;
  float l = max(c.r, max(c.g, c.b));
  c *= cut > 0. ? smoothstep(cut * .7, cut * 1.8, l) : 1.;
  gl_FragColor = vec4(c, 1.);
}`;

const UP = /* glsl */ `
uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv;
void main(){
  vec3 c = texture2D(t, vUv).rgb * 4.;
  c += (texture2D(t, vUv + px * vec2(1.,0.)).rgb + texture2D(t, vUv - px * vec2(1.,0.)).rgb + texture2D(t, vUv + px * vec2(0.,1.)).rgb + texture2D(t, vUv - px * vec2(0.,1.)).rgb) * 2.;
  c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + px * vec2(1.,-1.)).rgb + texture2D(t, vUv + px * vec2(-1.,1.)).rgb;
  gl_FragColor = vec4(c / 16. * k, 1.);
}`;

/* Oclusão de ambiente (SSAO): em cada ponto, olha 7 vizinhos na profundidade e
   escurece cantos e frestas onde a luz ambiente não chega. */
const AO = /* glsl */ `
uniform sampler2D tDepth; uniform vec2 sun; uniform float near, far, aspect, th; varying vec2 vUv;
float lin(vec2 u){ float d = texture2D(tDepth, u).r; return near * far / (far - d * (far - near)); }
vec3 pos(vec2 u){ float z = lin(u); return vec3((u * 2. - 1.) * vec2(aspect * th, th) * z, -z); }
void main(){
  vec3 P = pos(vUv);
  vec3 n = normalize(cross(dFdx(P), dFdy(P)));
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831;
  float R = .55 / (-P.z * th * 2.);
  float occ = 0.;
  for(int i = 0; i < 7; i++){
    float k = (float(i) + .5) / 7.;
    float g = a + float(i) * 2.39996;
    vec3 v = pos(vUv + vec2(cos(g) / aspect, sin(g)) * k * min(R, .09)) - P;
    occ += max(0., dot(v, n) - .012 * -P.z * .1 - .008) / (dot(v, v) + .03);
  }
  float ao = clamp(1. - occ * .08, 0., 1.);
  // canal G: céu aberto em volta do astro (de onde saem os raios crepusculares)
  vec2 s = (vUv - sun) * vec2(aspect, 1.);
  float open = step(112., -P.z) * exp(-dot(s, s) * 5.);
  gl_FragColor = vec4(mix(ao, 1., smoothstep(38., 75., -P.z)), open, 0., 1.);
}`;

/** Exposição, curva de filme e correção de cor (usadas também no personagem) */
export const GRADE = /* glsl */ `
vec3 aces(vec3 v){
  v = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * v;
  vec3 a = v * (v + .0245786) - .000090537;
  vec3 b = v * (.983729 * v + .4329510) + .238081;
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * (a / b), 0., 1.);
}
vec3 grade(vec3 col, float night){
  // exposição, curva de filme e cor
  col = aces(col * mix(1.05, 1.55, night));
  float l = dot(col, vec3(.2126,.7152,.0722));
  vec3 shadow = mix(vec3(.984,.984,.984), vec3(.935,.92,.92), night);
  vec3 light = mix(vec3(1.01,1.01,1.01), vec3(1.01,1.01,1.01), night);
  col *= mix(shadow, light, smoothstep(.05, .7, l));
  col = mix(vec3(l), col, 1.16);
  col = mix(col, col * col * (3. - 2. * col), .22);
  return col;
}
vec3 srgb(vec3 c){
  c = clamp(c, 0., 1.);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
}`;

/* Leva a imagem (na resolução da qualidade automática) para a tela, com uma
   nitidez leve que compensa a ampliação. */
const BLIT = /* glsl */ `
uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv;
void main(){
  vec3 c = texture2D(t, vUv).rgb;
  vec3 n = texture2D(t, vUv + vec2(px.x, 0.)).rgb + texture2D(t, vUv - vec2(px.x, 0.)).rgb + texture2D(t, vUv + vec2(0., px.y)).rgb + texture2D(t, vUv - vec2(0., px.y)).rgb;
  gl_FragColor = vec4(clamp(c + (c - n * .25) * k, 0., 1.), 1.);
}`;

const FINAL = /* glsl */ `
uniform sampler2D tScene, tSoft, tBloom, tDepth, tAO;
uniform vec2 softPx, sun;
uniform vec4 hero;    // retângulo do personagem na tela
uniform float heroZ;  // e a distância dele
uniform vec2 move;    // quanto o mundo / a câmera andam com o obturador aberto
uniform float near, far, night, aspect, time, th;
varying vec2 vUv;

float lin(vec2 u){ float d = texture2D(tDepth, u).r; return near * far / (far - d * (far - near)); }
float isHero(vec2 u, float z){ return step(abs(z - heroZ), .06) * step(hero.x, u.x) * step(u.x, hero.z) * step(hero.y, u.y) * step(u.y, hero.w); }
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
${GRADE}
void main(){
  vec2 q = vUv - .5;
  float r2 = dot(q, q);
  float z = lin(vUv);
  float me = isHero(vUv, z);
  // dispersão da lente: as cores se separam nas bordas
  vec2 ca = q * r2 * .010;
  // motion blur: cada ponto borra conforme a própria velocidade (perto corre mais)
  float vel = (1. - me) * (step(z, 112.) * move.x + move.y) / (2. * th * aspect * z);
  float jit = rnd(gl_FragCoord.xy) - .5;
  vec3 col = vec3(0.);
  float ws = 0.;
  // onde o rastro é menor que um pixel (o fundo), uma amostra basta
  int taps = abs(vel) < softPx.x * .6 ? 1 : 5;
  for(int i = 0; i < 5; i++){
    if(i >= taps) break;
    vec2 u = vUv + vec2(taps == 1 ? 0. : vel * ((float(i) + .5 + jit) / 5. - .5), 0.);
    float w1 = me > .5 ? 1. : 1. - isHero(u, lin(u)); // o personagem não deixa rastro
    col += vec3(texture2D(tScene, u + ca).r, texture2D(tScene, u).g, texture2D(tScene, u - ca).b) * w1;
    ws += w1;
  }
  col = ws > 0. ? col / ws : texture2D(tScene, vUv).rgb;
  col = clamp(col, 0., 64.);

  // oclusão de ambiente (não escurece o que brilha)
  vec2 ap = softPx;
  float ao = (texture2D(tAO, vUv + ap * vec2(.5,1.5)).r + texture2D(tAO, vUv + ap * vec2(-1.5,.5)).r + texture2D(tAO, vUv + ap * vec2(-.5,-1.5)).r + texture2D(tAO, vUv + ap * vec2(1.5,-.5)).r) * .25;
  col *= mix(mix(ao, 1., me * .7), 1., smoothstep(.7, 2., max(col.r, max(col.g, col.b))));

  // profundidade de campo: foco na calçada, fundo desfocado
  float coc = smoothstep(21., 62., z) * (1. - smoothstep(110., 118., z) * .8);
  coc = max(coc, smoothstep(5.2, 2.5, z));
  vec3 soft = texture2D(tSoft, vUv).rgb * .28;
  soft += (texture2D(tSoft, vUv + softPx * vec2(1.6,.4)).rgb + texture2D(tSoft, vUv - softPx * vec2(1.6,.4)).rgb + texture2D(tSoft, vUv + softPx * vec2(-.4,1.6)).rgb + texture2D(tSoft, vUv - softPx * vec2(-.4,1.6)).rgb) * .18;
  col = mix(col, soft, coc);

  // bloom
  vec3 bloom = texture2D(tBloom, vUv).rgb;
  col += bloom * mix(.08, .20, night);

  vec2 sd = (vUv - sun) * vec2(aspect, 1.);
  float s2 = dot(sd, sd);
  // perspectiva aérea (Rayleigh): com a distância o azul se perde da cor do
  // objeto e volta como luz espalhada no caminho
  vec3 ext = exp(-min(z, 120.) * vec3(5.8, 13.5, 33.1) * mix(1.9e-4, .4e-4, night));
  col = mix(col, col * ext + (1. - ext) * mix(vec3(.30,.05,.045), vec3(.02,.004,.004), night), step(z, 112.) * (1. - me));
  // dispersão da luz no ar: a névoa distante acende na direção do astro
  float air = 1. - exp(-min(z, 120.) * .011);
  col += air * (exp(-s2 * 2.6) * .7 + exp(-s2 * 16.)) * mix(vec3(.517,.182,.186), vec3(.062,.008,.009), night);
  // halo prismático: gelo fino no ar acende um anel em volta da lua / do sol
  float rd = sqrt(s2);
  vec3 rq = (vec3(rd) - vec3(.262,.276,.290)) / .016;
  vec3 ring = exp(-rq.g * rq.g) * vec3(1.,.32,.30);
  col += ring * air * step(112., z) * mix(.05, .035, night);

  // raios crepusculares: a luz do astro passa pelos vãos entre os prédios e
  // desenha feixes na névoa; o que está na frente (prédio, poste) faz sombra
  vec2 dir = (sun - vUv) / 14.;
  vec2 p = vUv + dir * (jit + .5);
  float rays = 0.;
  float w = 1.;
  for(int i = 0; i < 14; i++){ rays += texture2D(tAO, p).g * w; w *= .94; p += dir; }
  float ang = atan(sd.y, sd.x);
  float gaps = .62 + .38 * sin(ang * 13. + sin(ang * 5. + time * .628) * 1.6) * sin(ang * 29. + 1.3); // vãos entre nuvens
  rays = rays / 9.6;
  col += rays * gaps * exp(-s2 * 1.5) * mix(1., .35, step(112., z)) * mix(vec3(1.27,.7,.707) * .62, vec3(.70,.30,.30) * .17, night);

  col = grade(col, night);
  col *= 1. - smoothstep(.12, .62, r2) * .55;
  col = srgb(col);
  col += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898,78.233))) * 43758.5453) - .5) / 170.;
  gl_FragColor = vec4(col, 1.);
}`;

export function createPost(renderer: T.WebGLRenderer, night: boolean) {
  const half = { type: T.HalfFloatType, depthBuffer: false } as const;
  const main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 2 });
  main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
  const aoT = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const ldr = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const chain = Array.from({ length: 6 }, () => new T.WebGLRenderTarget(4, 4, half));

  const tri = new T.BufferGeometry();
  tri.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  tri.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const cam = new T.OrthographicCamera();
  const mk = (fragmentShader: string, uniforms: Record<string, T.IUniform>, add = false) =>
    new T.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: add ? T.AdditiveBlending : T.NoBlending });
  const down = mk(DOWN, { t: { value: null }, px: { value: new T.Vector2() }, cut: { value: 0 } });
  const up = mk(UP, { t: { value: null }, px: { value: new T.Vector2() }, k: { value: 0.8 } }, true);
  const ao = mk(AO, { sun: { value: new T.Vector2() }, tDepth: { value: main.depthTexture }, near: { value: 1 }, far: { value: 100 }, aspect: { value: 1 }, th: { value: 0.3 } });
  const final = mk(FINAL, {
    tAO: { value: aoT.texture },
    hero: { value: new T.Vector4(2, 2, 2, 2) },
    heroZ: { value: -1 },
    move: { value: new T.Vector2() },
    th: { value: 0.3 },
    tScene: { value: main.texture },
    tSoft: { value: chain[0].texture },
    tBloom: { value: chain[1].texture },
    tDepth: { value: main.depthTexture },
    softPx: { value: new T.Vector2() },
    sun: { value: new T.Vector2(0.8, 0.8) },
    near: { value: 1 },
    far: { value: 100 },
    night: { value: night ? 1 : 0 },
    aspect: { value: 1 },
    time: { value: 0 },
  });
  const blit = mk(BLIT, { t: { value: ldr.texture }, px: { value: new T.Vector2() }, k: { value: 0 } });
  const quad = new T.Mesh(tri, down);
  quad.frustumCulled = false;
  const pass = (m: T.ShaderMaterial, target: T.WebGLRenderTarget | null) => {
    quad.material = m;
    renderer.setRenderTarget(target);
    renderer.render(quad, cam);
  };

  return {
    main,
    bloom: chain[1].texture,
    uniforms: final.uniforms,
    /** compila os shaders do pós em segundo plano */
    warm() {
      const load = (mats: T.ShaderMaterial[], target: T.WebGLRenderTarget | null) => {
        const s = new T.Scene();
        mats.forEach((m) => s.add(new T.Mesh(tri, m)));
        renderer.setRenderTarget(target);
        const done = renderer.compileAsync(s, cam);
        renderer.setRenderTarget(null);
        return done;
      };
      return Promise.all([load([ao, down, up, final], ldr), load([blit], null)]);
    },
    /** tamanho interno (o da tela é o do renderer); quality ajusta a nitidez */
    resize(w: number, h: number, scale: number) {
      blit.uniforms.k.value = scale < 0.99 ? 0.45 : 0;
      main.setSize(w, h);
      ldr.setSize(w, h);
      blit.uniforms.px.value.set(1 / w, 1 / h);
      aoT.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
      chain.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      final.uniforms.softPx.value.set(2 / w, 2 / h);
      final.uniforms.aspect.value = w / h;
    },
    render() {
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      for (const k of ["near", "far", "aspect", "th"]) ao.uniforms[k].value = final.uniforms[k].value;
      ao.uniforms.sun.value.copy(final.uniforms.sun.value);
      pass(ao, aoT);
      let src: T.WebGLRenderTarget = main;
      chain.forEach((t, i) => {
        down.uniforms.t.value = src.texture;
        down.uniforms.px.value.set(1 / src.width, 1 / src.height);
        down.uniforms.cut.value = i === 1 ? 0.9 : 0;
        pass(down, t);
        src = t;
      });
      for (let i = chain.length - 1; i > 1; i--) {
        up.uniforms.t.value = chain[i].texture;
        up.uniforms.px.value.set(1 / chain[i].width, 1 / chain[i].height);
        pass(up, chain[i - 1]);
      }
      pass(final, ldr);
      pass(blit, null);
      renderer.autoClear = auto;
    },
    dispose() {
      main.depthTexture?.dispose();
      main.dispose();
      ldr.dispose();
      aoT.dispose();
      chain.forEach((t) => t.dispose());
      tri.dispose();
      [down, up, ao, blit, final].forEach((m) => m.dispose());
    },
  };
}
