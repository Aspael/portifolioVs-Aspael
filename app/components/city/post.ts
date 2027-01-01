import * as T from "three";

/* Pós-processamento "de cinema", num passe só no final:
   profundidade de campo → bloom → raios de luz → exposição e curva ACES →
   correção de cor → vinheta. O bloom usa uma cadeia de imagens cada vez
   menores (metade, 1/4, 1/8...), que custa pouco e espalha bem o brilho. */

const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const DOWN = /* glsl */ `
uniform sampler2D t; uniform vec2 px; uniform float cut; varying vec2 vUv;
void main(){
  vec3 c = texture2D(t, vUv).rgb * .25;
  c += texture2D(t, vUv + px * vec2(-1.,-1.)).rgb * .1875;
  c += texture2D(t, vUv + px * vec2( 1.,-1.)).rgb * .1875;
  c += texture2D(t, vUv + px * vec2(-1., 1.)).rgb * .1875;
  c += texture2D(t, vUv + px * vec2( 1., 1.)).rgb * .1875;
  c = min(c, vec3(14.));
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

const FINAL = /* glsl */ `
uniform sampler2D tScene, tSoft, tBloom, tDepth;
uniform vec2 softPx, sun;
uniform float near, far, night, aspect, time;
varying vec2 vUv;

vec3 aces(vec3 v){
  v = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * v;
  vec3 a = v * (v + .0245786) - .000090537;
  vec3 b = v * (.983729 * v + .4329510) + .238081;
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * (a / b), 0., 1.);
}
void main(){
  vec2 q = vUv - .5;
  float r2 = dot(q, q);
  // aberração cromática só nas bordas da lente
  vec2 ca = q * r2 * .010;
  vec3 col = vec3(texture2D(tScene, vUv + ca).r, texture2D(tScene, vUv).g, texture2D(tScene, vUv - ca).b);

  // profundidade de campo: foco na calçada, fundo desfocado
  float d = texture2D(tDepth, vUv).r;
  float z = near * far / (far - d * (far - near));
  float coc = smoothstep(21., 62., z) * (1. - smoothstep(110., 118., z) * .8);
  coc = max(coc, smoothstep(5.2, 2.5, z));
  vec3 soft = texture2D(tSoft, vUv).rgb * .28;
  soft += (texture2D(tSoft, vUv + softPx * vec2(1.6,.4)).rgb + texture2D(tSoft, vUv - softPx * vec2(1.6,.4)).rgb + texture2D(tSoft, vUv + softPx * vec2(-.4,1.6)).rgb + texture2D(tSoft, vUv - softPx * vec2(-.4,1.6)).rgb) * .18;
  col = mix(col, soft, coc);

  // bloom
  vec3 bloom = texture2D(tBloom, vUv).rgb;
  col += bloom * mix(.08, .20, night);

  // raios de luz saindo do sol / da lua
  vec2 dir = (sun - vUv) / 14.;
  vec2 p = vUv + dir * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453);
  vec3 rays = vec3(0.);
  float w = 1.;
  for(int i = 0; i < 14; i++){ rays += texture2D(tBloom, p).rgb * w; w *= .92; p += dir; }
  vec2 sd = (vUv - sun) * vec2(aspect, 1.);
  col += rays / 14. * exp(-dot(sd, sd) * 2.2) * mix(vec3(1.,.82,.55) * .09, vec3(1.,.55,.8) * .06, night);

  // exposição, curva de filme e cor
  col = aces(col * mix(1.05, 1.55, night));
  float l = dot(col, vec3(.2126,.7152,.0722));
  vec3 shadow = mix(vec3(.97,.98,1.06), vec3(.93,.90,1.13), night);
  vec3 light = mix(vec3(1.05,1.01,.95), vec3(1.07,.99,.97), night);
  col *= mix(shadow, light, smoothstep(.05, .7, l));
  col = mix(vec3(l), col, 1.16);
  col = mix(col, col * col * (3. - 2. * col), .22);
  col *= 1. - smoothstep(.12, .62, r2) * .55;
  col = clamp(col, 0., 1.);
  col = mix(col * 12.92, 1.055 * pow(col, vec3(1. / 2.4)) - .055, step(.0031308, col));
  col += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898,78.233))) * 43758.5453) - .5) / 170.;
  gl_FragColor = vec4(col, 1.);
}`;

export function createPost(renderer: T.WebGLRenderer, night: boolean) {
  const half = { type: T.HalfFloatType, depthBuffer: false } as const;
  const main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 2 });
  main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
  const chain = Array.from({ length: 6 }, () => new T.WebGLRenderTarget(4, 4, half));

  const tri = new T.BufferGeometry();
  tri.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  tri.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const cam = new T.OrthographicCamera();
  const mk = (fragmentShader: string, uniforms: Record<string, T.IUniform>, add = false) =>
    new T.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: add ? T.AdditiveBlending : T.NoBlending });
  const down = mk(DOWN, { t: { value: null }, px: { value: new T.Vector2() }, cut: { value: 0 } });
  const up = mk(UP, { t: { value: null }, px: { value: new T.Vector2() }, k: { value: 0.8 } }, true);
  const final = mk(FINAL, {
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
  const quad = new T.Mesh(tri, down);
  quad.frustumCulled = false;
  const pass = (m: T.ShaderMaterial, target: T.WebGLRenderTarget | null) => {
    quad.material = m;
    renderer.setRenderTarget(target);
    renderer.render(quad, cam);
  };

  return {
    main,
    uniforms: final.uniforms,
    resize(w: number, h: number) {
      main.setSize(w, h);
      chain.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      final.uniforms.softPx.value.set(2 / w, 2 / h);
      final.uniforms.aspect.value = w / h;
    },
    render() {
      const auto = renderer.autoClear;
      renderer.autoClear = false;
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
      pass(final, null);
      renderer.autoClear = auto;
    },
    dispose() {
      main.depthTexture?.dispose();
      main.dispose();
      chain.forEach((t) => t.dispose());
      tri.dispose();
      [down, up, final].forEach((m) => m.dispose());
    },
  };
}
