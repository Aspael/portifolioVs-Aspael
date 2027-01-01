import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { facadeShader } from "./facade";
import { createPuffs } from "./steps";
import { BENCH_X, buildRow, buildStreet, CLIP, clipmap, LAMP, LAMP_X, MACHINE_X, NEON, STREET, type Kind } from "./geometry";
import { createPost, GRADE } from "./post";
import { ATMOSPHERE, bakeAtmosphere } from "./sky";
import { createRoom, createSigns, loadFont, loadIcons, ROOM, type Icons, type Place } from "./world";
import { facadeTextures, grainNormal, machineTextures, moonTexture, noiseTexture, seeded, woodTextures } from "./textures";

/* ============================================================
   Cidade 3D em tempo real (WebGL), atrás do personagem.

   A câmera fica parada e o mundo anda para a esquerda; a perspectiva cuida
   da profundidade (o que está longe anda devagar). Cada fileira é um trecho
   que se repete, então a caminhada nunca acaba.

   O personagem também está na cena: o desenho original ganhou mapas de relevo,
   oclusão, rugosidade e metal, então recebe a luz do poste, faz sombra e
   aparece no reflexo do chão. Ele segue a posição do sprite do HTML.

   Qualidade automática: se os quadros demoram, a resolução interna cai em
   passos até ficar fluido no aparelho do visitante.
   ============================================================ */

const EYE = 1;
const FOV = 34;
const PITCH = 0.133; // horizonte a ~72% da altura
const HOME = 2.6; // onde o passeio começa (longe do banco e da máquina)
const WALK = 3.1; // unidades por segundo
const mod = (a: number, n: number) => ((a % n) + n) % n;
const FAR = 220;

const SKY = /* glsl */ `
${ATMOSPHERE}
uniform sampler2D noise; uniform float time, night; varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
void main(){
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.);
  vec2 cp = d.xz / (h + .22);
  float a = texture2D(noise, cp * .15 + time * .0012).r;
  float b = texture2D(noise, cp * .47 - time * .0008).g;
  float c = a * .68 + b * .32;
  vec3 col;
  if(night > .5){
    col = mix(vec3(.62,.045,.23), vec3(.16,.022,.13), smoothstep(0., .13, h));
    col = mix(col, vec3(.030,.010,.055), smoothstep(.08, .34, h));
    col = mix(col, vec3(.006,.004,.016), smoothstep(.3, .75, h));
    col += atmosphere(d) * vec3(.05,.045,.07); // luar espalhado
    float m = smoothstep(.50, .74, c);
    float lit = smoothstep(.0, .12, c - texture2D(noise, cp * .15 + vec2(.03,.034) + time * .0012).r * .68 - b * .32 + .05);
    col = mix(col, mix(vec3(.07,.02,.09), vec3(.42,.07,.24), lit * (1. - h)), m * .75);
    vec2 g = d.xy / max(.2, -d.z) * 95.;
    vec2 id = floor(g);
    float s = hash(id);
    vec2 o = fract(g) - .5 - (vec2(hash(id + 3.), hash(id + 7.)) - .5) * .7;
    float tw = .6 + .4 * sin(time * (1. + s * 3.) + s * 40.);
    col += step(.955, s) * smoothstep(.13, .0, length(o)) * tw * smoothstep(.12, .4, h) * (1. - m) * vec3(1.3,1.15,1.4);
  } else {
    // céu físico, com um toque de rosa da cidade no horizonte
    col = atmosphere(d) * vec3(1.12,1.28,1.55);
    col = mix(col, vec3(1.,.66,.72), .42 * (1. - smoothstep(0., .16, h)));
    float m = smoothstep(.46, .56, c);
    float up = texture2D(noise, cp * .15 + vec2(-.03,.036) + time * .0012).r * .68 + b * .32;
    float lit = smoothstep(-.06, .1, c - up);
    col = mix(col, mix(vec3(.60,.58,.78), vec3(1.25,1.16,1.08), lit), m * .92);
  }
  gl_FragColor = vec4(col, 1.);
}`;

/* Chão: asfalto molhado, lajes, faixa, poças e a luz dos postes. O reflexo
   (cena espelhada) é esticado na vertical como em asfalto úmido. */
const GROUND = {
  name: "Ground",
  // relevo: meio da rua abaulado, sarjetas e buracos onde a água junta
  uniforms: {
    ...T.UniformsUtils.clone(T.UniformsLib.lights),
    grain: { value: null },
    lampX: { value: 0 },
    hero: { value: new T.Vector3(0, 0, 0) },
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    noise: { value: null },
    scroll: { value: 0 },
    night: { value: 1 },
    fogColor: { value: new T.Color() },
    fogDensity: { value: 0.01 },
    sunDir: { value: new T.Vector3() },
    steps: { value: [] as T.Vector4[] }, // pisadas: x, distância, idade, força
  },
  vertexShader: /* glsl */ `
    #define HAS_NORMAL
    #include <common>
    #include <shadowmap_pars_vertex>
    attribute float cell;
    uniform sampler2D noise; uniform float scroll;
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    float terrain(vec2 p, float lod){
      vec4 n = textureLod(noise, p * vec2(.0625, .11), lod);
      float road = smoothstep(9.35, 9.5, p.y) * (1. - smoothstep(15.4, 15.6, p.y));
      float crown = -.05 * pow(abs(p.y - 12.5) / 3.1, 2.);
      float pot = smoothstep(.47, .62, n.r * .75 + n.g * .25);
      return road * crown - pot * mix(.018, .05, road) + (n.b - .5) * .012;
    }
    void main(){
      #include <beginnormal_vertex>
      #include <defaultnormal_vertex>
      // clipmap: cada anel anda preso à sua própria grade, então os vértices
      // ficam parados no terreno; na borda ele se funde com o anel seguinte
      vec3 g = position;
      g.x -= mod(scroll, cell);
      vec2 tp = vec2(g.x + scroll, -(${CLIP.z.toFixed(1)} - g.y));
      float edge = max(abs(position.x), abs(position.y)) / (cell * ${CLIP.half.toFixed(1)});
      float lod = max(0., log2(cell / .0625)) + smoothstep(.65, .92, edge);
      vUv = textureMatrix * vec4(g, 1.);
      g.z = terrain(tp, lod) * (1. - smoothstep(40., 70., tp.y)) - .0015 * log2(cell / ${CLIP.cell});
      vec4 worldPosition = modelMatrix * vec4(g, 1.);
      vec4 mvPosition = viewMatrix * worldPosition;
      vW = worldPosition.xyz;
      gl_Position = projectionMatrix * mvPosition;
      #include <shadowmap_vertex>
    }`,
  fragmentShader: /* glsl */ `
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    uniform sampler2D tDiffuse, noise, grain; uniform vec3 hero; uniform float lampX, scroll, night, fogDensity; uniform vec3 fogColor, sunDir, color; uniform vec4 steps[6];
    varying vec4 vUv; varying vec3 vW;
    void main(){
      vec2 p = vec2(vW.x + scroll, -vW.z);
      vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
      vec4 n1 = texture2D(noise, p * vec2(.0625, .11));
      vec4 n2 = texture2D(noise, p * .5);
      float road = step(9.4, p.y) * step(p.y, 15.5);
      // lajes da calçada
      vec2 s = vec2(p.x / 1.6 + step(.5, fract(p.y / 2.2)) * .5, p.y / 1.1);
      vec2 f = abs(fract(s) - .5);
      float joint = smoothstep(.488, .475, max(f.x * 1.0, f.y * 1.0));
      float tint = fract(sin(dot(floor(s), vec2(12.98,78.2))) * 437.5);
      vec3 slab = mix(mix(vec3(.30,.25,.36), vec3(.055,.038,.075), night), mix(vec3(.38,.33,.43), vec3(.085,.055,.11), night), tint) * (.72 + n2.b * .5) * mix(.25, 1., joint);
      // calçada de pedra portuguesa: pedrinhas brancas e pretas em ondas,
      // como no Largo de São Sebastião, em Manaus
      float near = step(p.y, 9.3);
      vec2 mc = p * 7.5 + (n2.rg - .5) * .5;
      mc.x += .5 * mod(floor(mc.y), 2.);
      vec2 mi = floor(mc), mf = fract(mc) - .5;
      float rnd = fract(sin(dot(mi, vec2(41.3, 289.1))) * 4375.85);
      float soften = smoothstep(.35, 1.1, fwidth(mc.y)); // longe, as juntas viram um tom só
      float gap = mix(smoothstep(.49, .36, max(abs(mf.x), abs(mf.y)) + rnd * .05), .82, soften);
      vec2 mp = (mi + .5) / 7.5;
      float wave = smoothstep(-.12, .12, sin(mp.y * 4.4 + sin(mp.x * 1.55) * 1.7) + (rnd - .5) * .3);
      vec3 stone = mix(mix(vec3(.10,.09,.13), vec3(.020,.014,.032), night), mix(vec3(.66,.60,.62), vec3(.185,.135,.215), night), wave);
      stone *= (.74 + rnd * .42) * (.8 + n2.b * .4) * mix(.3, 1., gap);
      slab = mix(slab, stone, near);
      joint = mix(joint, gap, near);
      // mistura de texturas pela altura: asfalto liso, brita exposta e musgo
      float grit = texture2D(noise, p * 1.9).b;
      float worn = smoothstep(.44, .60, n2.r + (grit - .5) * .5);
      float moss = smoothstep(.56, .70, n1.g * .6 + (1. - joint) * .30 + grit * .22) * (1. - road);
      slab = mix(slab, mix(vec3(.20,.27,.14), vec3(.030,.040,.030), night) * (.6 + grit * .8), moss * .8);
      vec3 tar = mix(vec3(.085,.08,.10), vec3(.018,.015,.026), night) * (.6 + n2.b * .9);
      tar = mix(tar, mix(vec3(.19,.175,.19), vec3(.042,.034,.052), night) * (.35 + grit * 1.3), worn * .8);
      // rachaduras no asfalto
      float crack = smoothstep(.022, .004, abs(n2.g - .5)) * smoothstep(.42, .6, n1.g);
      tar *= 1. - crack * .75;
      float dash = road * smoothstep(.09, .07, abs(p.y - 12.5)) * step(fract(p.x / 4.), .55);
      tar = mix(tar, mix(vec3(.75,.62,.18), vec3(.30,.22,.05), night), dash * (.55 + n2.g * .5));
      vec3 base = mix(slab, tar, road);
      // poças e umidade
      float puddle = smoothstep(.50, .60, n1.r * .75 + n1.g * .25) * mix(.75, 1., road);
      float wet = mix(.10, .42, night) + puddle * mix(.5, .58, night);
      base *= 1. - wet * .45;
      // pisadas: marca que seca aos poucos e uma ondinha que se abre
      float ring = 0.;
      if(p.y < 9.3) for(int i = 0; i < 6; i++){
        vec4 st = steps[i];
        vec2 sd = p - st.xy;
        float d = length(sd * vec2(1., .8));
        base *= 1. - .5 * st.w * smoothstep(1., .55, length(sd / vec2(.17, .12))) * (1. - smoothstep(.6, 2.6, st.z));
        float r = st.z * 1.25;
        ring += st.w * smoothstep(.085, 0., abs(d - r)) * (1. - smoothstep(.1, .75, st.z));
      }
      // relevo do piso (mapa de normais) e sombras suaves
      vec3 gn = texture2D(grain, p * .9).xyz * 2. - 1.;
      // inclinação do relevo (a mesma altura que move os vértices)
      vec2 sl = vec2(texture2D(noise, (p + vec2(.12, 0.)) * vec2(.0625, .11)).r, texture2D(noise, (p + vec2(0., .12)) * vec2(.0625, .11)).r) - n1.r;
      gn.xy += vec2(sl.x, -sl.y) * 3.;
      // cada pedra é abaulada: a luz pega nas bordas
      gn.xy += vec2(mf.x, -mf.y) * smoothstep(.15, .5, max(abs(mf.x), abs(mf.y))) * 2.4 * near * (1. - soften);
      vec3 N = normalize(vec3(gn.x * (1. - puddle * .9), 1.1, -gn.y * (1. - puddle * .9)));
      float sh = getShadowMask();
      // luz dos postes / do sol
      vec3 light = mix(vec3(.50,.50,.66), vec3(.22,.13,.30), night) + mix(vec3(1.25,1.08,.80), vec3(.16,.12,.22), night) * sh * max(0., dot(N, sunDir)) * 1.25;
      vec3 toL = vec3(lampX, ${LAMP.y.toFixed(2)}, ${LAMP.z.toFixed(2)}) - vW;
      float lx = mod(toL.x + ${(STREET / 2).toFixed(1)}, ${STREET.toFixed(1)}) - ${(STREET / 2).toFixed(1)};
      float mine = step(abs(toL.x - lx), .01); // só o poste mais próximo projeta sombra
      toL.x = lx;
      vec3 Ld = normalize(toL);
      float pool = 7.5 * exp(-(toL.x * toL.x + toL.z * toL.z) * .26) * mix(1., mix(.16, 1., sh), mine) * night;
      light += vec3(1.,.66,.36) * pool * max(0., dot(N, Ld)) * 1.1;
      // vitrines do outro lado da rua derramam cor no asfalto
      light += night * (.5 + .5 * sin(p.x * .39 + vec3(0.,4.2,2.2))) * vec3(1.,.35,.8) * 1.3 * smoothstep(9., 17., p.y);
      vec3 col = base * light;
      // reflexo: ondulado e esticado; mais forte em ângulo rasante (Fresnel)
      vec2 uv = vUv.xy / vUv.w;
      float rough = mix(.050, .006, puddle);
      vec2 wob = (n2.rg - .5) * mix(.030, .010, puddle);
      vec3 rf = vec3(0.);
      for(int i = -2; i <= 2; i++) rf += min(texture2D(tDiffuse, uv + wob + vec2(float(i) * rough * .12, float(i) * rough)).rgb, vec3(9.));
      rf /= 5.;
      float fr = .05 + .95 * pow(1. - max(V.y, 0.), 4.);
      col += rf * fr * mix(wet, 1., puddle * .4) * mix(.55, .95, night) * mix(.35, 1., max(joint, road));
      // brilho direto da lâmpada no piso úmido
      vec3 Hv = normalize(Ld + V);
      col += vec3(1.,.70,.42) * pool * pow(max(dot(N, Hv), 0.), mix(24., 90., puddle)) * mix(.10, .5, puddle);
      col += ring * mix(vec3(.20,.20,.24), vec3(.34,.15,.30), night) * (.5 + wet);
      // sombra de contato: prende os pés do personagem na calçada
      vec2 hd = (vW.xz - hero.xy) / max(hero.z, .01) * vec2(2.7, 5.);
      col *= 1. - .72 * exp(-dot(hd, hd)) * step(.01, hero.z);
      float fogA = 1. - exp(-dist * dist * fogDensity * fogDensity);
      gl_FragColor = vec4(mix(col, fogColor, fogA) + color * 0., 1.);
    }`,
};

/* Pálpebras e mão: em vez de desenhar quadros novos, o shader desloca a leitura
   das texturas do personagem. */
const ACT = /* glsl */ `
uniform float uNight, uBlink, uSit; uniform vec4 uEyes; uniform vec2 uHand; uniform vec3 uTap;
vec2 WUV;
float lid(vec2 p, float cx, float rx, float drop){
  // y: 292 = pele acima do cílio, 323 = base do cílio, 358 = fim do olho
  float u = (p.x - cx) / rx;
  float arc = max(0., 1. - u * u);
  float d = drop * 30. * arc; // fecha em arco
  if(d < .01) return p.y;
  if(p.y < 292. || p.y > 368.) return p.y;
  // abaixo do cílio: o olho é coberto de baixo para cima pela pele da bochecha
  if(p.y > 323. + d){
    float low = 323. + drop * 42. * smoothstep(0., .22, arc);
    return low + (p.y - 323. - d) * (368. - low) / (45. - d);
  }
  float y = p.y - 292.;
  float skin = 17.; // altura da pele até o cílio
  return y < skin + d ? 292. + y * skin / (skin + d) : p.y - d; // pálpebra estica, cílio desce
}
vec2 act(vec2 uv){
  float row = floor(uv.y * 4.);
  vec2 p = vec2(uv.x * 512., (1. - (uv.y * 4. - row)) * 840.);
  // sentado: as coxas encurtam (vêm na direção de quem olha) e o corpo desce
  float drop = uSit * 76.;
  if(p.y < 724.) p.y = max(1.5, p.y > 620. + drop ? 724. - (724. - p.y) * 104. / (104. - drop) : p.y - drop);
  p.y = lid(p, uEyes.x, 56., uBlink);
  p.y = lid(p, uEyes.y, 38., uBlink);
  // mão que digita: move a mão inteira, sem arrastar o tablet
  vec2 h = (p - uHand) / vec2(62., 60.);
  float w = 1. - smoothstep(.45, 1., length(h));
  float edge = uHand.x + 74. - (p.y - (uHand.y - 83.)) * .425; // borda do tablet
  w *= smoothstep(0., 12., edge - p.x);
  // o indicador (parte de cima) mexe mais que o punho
  p -= uTap.xy * w * mix(1.25, .6, smoothstep(-.5, .6, h.y));
  return vec2(p.x / 512., (row + 1. - p.y / 840.) / 4.);
}`;

export type City = {
  pointer(x: number, y: number): void;
  pause(v: boolean): void;
  /** -1 esquerda, 0 parado, 1 direita */
  walk(dir: number): void;
  /** entra no prédio em frente ao personagem */
  enter(): void;
  leave(): void;
  /** senta no banco em frente / levanta */
  sit(on: boolean): void;
  /** volta ao ponto de partida */
  spawn(): void;
  /** textos dos letreiros e da sala (mudam com o idioma) */
  setPlaces(p: Place[]): void;
  dispose(): void;
};
/** Onde o personagem está dentro da sala */
export type RoomSpot = "door" | "code" | null;
/** O que há na calçada ao alcance do personagem */
export type StreetProp = "machine" | "bench" | null;

export function createCity(canvas: HTMLCanvasElement, opts: { night: boolean; calm: boolean; /** onde o personagem está na tela */ anchor: () => DOMRect | null; places: Place[]; /** já dentro de uma sala (a cena foi recriada) */ room: number | null; onNear: (i: number) => void; onRoom: (i: number | null) => void; onSpot: (s: RoomSpot) => void; onProp: (p: StreetProp) => void; onSit: (on: boolean) => void; onSpawn: () => void; /** um pé tocou o chão */ onStep: (indoors: boolean) => void; onFade: (dark: boolean) => void; onReady: () => void; onFail: () => void }): City {
  const { night } = opts;
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: "high-performance" });
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  if (/swiftshader|llvmpipe|basic render/i.test(gpu)) {
    // sem placa de vídeo: o cenário em PNG é melhor que um 3D travando
    renderer.dispose();
    throw new Error("sem aceleração gráfica");
  }
  renderer.toneMapping = T.NoToneMapping; // a curva ACES entra no pós
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  renderer.info.autoReset = true;

  const trash: { dispose(): void }[] = [];
  const keep = <X extends { dispose(): void }>(x: X) => (trash.push(x), x);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(FOV, 1, 0.5, FAR);
  const fogColor = night ? new T.Color(0.2, 0.026, 0.125) : new T.Color(0.86, 0.72, 0.86);
  const fogDensity = night ? 0.0135 : 0.0095;
  scene.fog = new T.FogExp2(fogColor.getHex(T.LinearSRGBColorSpace), fogDensity);
  (scene.fog as T.FogExp2).color.copy(fogColor);

  /* ---- texturas e materiais PBR ---- */
  const noise = keep(noiseTexture());
  const fac = facadeTextures(night);
  Object.values(fac).forEach(keep);
  const grain = keep(grainNormal(noise));
  const wood = woodTextures();
  const plate = machineTextures();
  [...Object.values(wood), ...Object.values(plate)].forEach(keep);
  const mats: Record<Kind, T.Material> = {
    facade: new T.MeshStandardMaterial({
      vertexColors: true, map: fac.map, normalMap: fac.normalMap, normalScale: new T.Vector2(1.1, 1.1),
      roughnessMap: fac.ormMap, metalnessMap: fac.ormMap, roughness: 1, metalness: 1,
      emissiveMap: fac.emissiveMap, emissive: 0xffffff, emissiveIntensity: night ? 1.35 : 0.5, envMapIntensity: night ? 1.5 : 1.1,
    }),
    paint: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, roughnessMap: noise, normalMap: grain, normalScale: new T.Vector2(0.5, 0.5), envMapIntensity: 0.9 }),
    wood: new T.MeshStandardMaterial({ vertexColors: true, map: wood.map, normalMap: wood.normalMap, roughnessMap: wood.ormMap, roughness: 1, envMapIntensity: 1 }),
    machine: new T.MeshStandardMaterial({ vertexColors: true, map: plate.map, normalMap: plate.normalMap, roughnessMap: plate.ormMap, metalnessMap: plate.ormMap, roughness: 1, metalness: 1, envMapIntensity: 1.5 }),
    metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, roughnessMap: noise, metalness: 0.85, normalMap: grain, normalScale: new T.Vector2(0.12, 0.12), envMapIntensity: 1.6 }),
    neon: new T.MeshBasicMaterial({ vertexColors: true }),
  };
  Object.values(mats).forEach(keep);
  facadeShader(mats.facade as T.MeshStandardMaterial, noise, night);

  /* ---- céu HDR: o mesmo céu procedural (com valores acima de 1) ilumina a
     cena e aparece refletido nos vidros, metais e no personagem ---- */
  const air = keep(bakeAtmosphere(renderer, new T.Vector3(0.35, 0.33, -1)));
  const skyMat = keep(new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { air: { value: air.texture }, noise: { value: noise }, time: { value: 0 }, night: { value: night ? 1 : 0 } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: SKY,
  }));
  {
    const room = new T.Scene();
    room.add(new T.Mesh(new T.SphereGeometry(60, 24, 16), skyMat));
    const star = new T.Mesh(new T.SphereGeometry(night ? 2.4 : 1.6, 16, 12), new T.MeshBasicMaterial({ color: night ? new T.Color(5, 4.2, 4.6) : new T.Color(60, 46, 28) }));
    star.position.set(14, 17, night ? -22 : 16);
    room.add(star);
    const add = (w: number, h: number, x: number, y: number, z: number, c: number, p: number) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(p), side: T.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    if (night) {
      add(5, 9, -8, 2, 6, NEON.pop, 5);
      add(3, 8, 8, 3, 5, NEON.glitch, 3.2);
      add(9, 2, 0, 9, 5, 0xffd9a0, 2.6);
      add(24, 3, 0, 0, -12, NEON.pop, 1.1);
      add(2, 7, 3, 1, 10, 0xffc070, 4);
    } else {
      add(8, 8, 6, 9, 6, 0xfff0cc, 7);
      add(40, 6, 0, -4, 10, 0xc9a9b4, 0.7);
      add(12, 4, -9, 5, 6, 0xffffff, 1.6);
    }
    const pm = new T.PMREMGenerator(renderer);
    const env = keep(pm.fromScene(room, 0.03));
    scene.environment = env.texture;
    scene.environmentIntensity = night ? 0.55 : 0.75;
    pm.dispose();
    room.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        if (o.material !== skyMat) o.material.dispose();
      }
    });
  }

  /* ---- luzes ---- */
  const sunDir = night ? new T.Vector3(0.55, 0.75, 0.5) : new T.Vector3(0.62, 0.8, 0.75);
  const key = new T.DirectionalLight(night ? 0xb59cff : 0xffe3b8, night ? 1.25 : 3.4);
  key.position.copy(sunDir).multiplyScalar(40).add(new T.Vector3(0, 0, -16));
  key.target.position.set(0, 2, -16);
  scene.add(key, key.target, new T.HemisphereLight(night ? 0x5a3a9a : 0xbfdcff, night ? 0xd0246c : 0xd9a6a0, night ? 0.9 : 1.1));
  const rim = new T.DirectionalLight(night ? NEON.pop : 0xffb0c8, night ? 1.5 : 0.35);
  rim.position.set(-30, 6, 4);
  scene.add(rim);
  // sombras suaves (amostras em disco) do sol ou do poste
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  key.castShadow = !night; // à noite quem projeta sombra é o poste
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 13, bottom: -11, near: 10, far: 70 });
  key.shadow.normalBias = 0.05;
  key.shadow.bias = -0.0008;
  key.shadow.radius = 3.5;
  const lamp = night ? new T.SpotLight(0xffc48a, 95, 13, 0.78, 0.85, 1.5) : null;
  if (lamp) {
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.camera.near = 0.4;
    lamp.shadow.radius = 5;
    lamp.shadow.bias = -0.002;
    lamp.shadow.normalBias = 0.03;
    scene.add(lamp, lamp.target);
  }

  // torres distantes: já saem desfocadas, então usam um material mais leve
  const near = mats.facade as T.MeshStandardMaterial;
  const farMats: Record<Kind, T.Material> = {
    ...mats,
    facade: keep(new T.MeshLambertMaterial({ vertexColors: true, map: near.map, emissiveMap: near.emissiveMap, emissive: near.emissive, emissiveIntensity: near.emissiveIntensity })),
    paint: keep(new T.MeshLambertMaterial({ vertexColors: true })),
    metal: keep(new T.MeshLambertMaterial({ vertexColors: true })),
  };

  /* ---- fileiras que se repetem ---- */
  const rows: { period: number; copies: T.Group[] }[] = [];
  const outside: T.Object3D[] = []; // some quando se entra num prédio
  // da frente para o fundo: o que está tapado nem chega a ser calculado
  const addRow = (g: T.Group, period: number, shadow: boolean, far = false) => {
    g.children.forEach((m) => {
      if (!shadow) m.castShadow = m.receiveShadow = false;
      m.renderOrder = rows.length * 2;
      if (far) m.layers.set(1); // o espelho do chão não precisa das torres distantes
      keep((m as T.Mesh).geometry);
    });
    const copies = [g, g.clone(), ...(period > 40 && !far ? [] : [g.clone()])]; // trecho longo: duas cópias bastam
    copies.forEach((c) => scene.add(c));
    outside.push(...copies);
    rows.push({ period, copies });
  };
  addRow(buildStreet(night).build(mats), STREET, true);
  // fileira da frente: um prédio por projeto, cada um com seu letreiro
  let places = opts.places;
  let icons: Icons = new Map();
  const N = places.length;
  const block = buildRow(21, 0, -17.4, 2, night, 2, 5, 3.2, 5, N);
  const { spots, period: BLOCK } = block;
  // o projeto 1 fica no prédio em que o passeio começa
  const first = spots.findIndex((s) => s.x + s.w / 2 > mod(HOME - 3, BLOCK));
  const project = (i: number) => mod(i - first, N);
  const signs = keep(createSigns(spots, project, night));
  const front = block.build(mats);
  front.add(signs.mesh, ...signs.frame.build(mats).children);
  addRow(front, BLOCK, !night); // à noite, longe da luz do poste
  addRow(buildRow(7, 36, -31, 1, night, 5, 10, 3, 5.4).build(farMats), 36, false, true);
  addRow(buildRow(58, 52, -54, 0, night, 9, 19, 3.6, 6.4).build(farMats), 52, false, true);

  /* ---- céu ---- */
  const sky = new T.Mesh(keep(new T.SphereGeometry(190, 32, 20)), skyMat);
  sky.position.y = -2;
  sky.renderOrder = 20; // por último: só pinta o que sobrou descoberto
  scene.add(sky);
  outside.push(sky);

  /* ---- lua / sol ---- */
  const orbGeo = keep(new T.SphereGeometry(1, 48, 32));
  let orb: T.Mesh;
  if (night) {
    const tex = keep(moonTexture());
    orb = new T.Mesh(orbGeo, keep(new T.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 9, roughness: 1, emissiveMap: tex, emissive: 0xffe6d0, emissiveIntensity: 0.62, fog: false, envMapIntensity: 0 })));
  } else {
    orb = new T.Mesh(orbGeo, keep(new T.MeshBasicMaterial({ color: new T.Color(9, 6.4, 2.6), fog: false })));
  }
  orb.renderOrder = 19;
  scene.add(orb);
  outside.push(orb);

  /* ---- chão com reflexo ---- */
  const ground = keep(new Reflector(keep(clipmap()), { shader: GROUND, textureWidth: 512, textureHeight: 288, multisample: 0, clipBias: 0.002 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, CLIP.z);
  ground.frustumCulled = false;
  const gu = (ground.material as T.ShaderMaterial).uniforms;
  const prints = Array.from({ length: 6 }, () => new T.Vector4(0, -50, 9, 0));
  gu.steps.value = prints;
  gu.noise.value = noise;
  gu.grain.value = grain;
  gu.sunDir.value.copy(sunDir).normalize();
  gu.night.value = night ? 1 : 0;
  gu.fogColor.value = fogColor;
  gu.fogDensity.value = fogDensity;
  (ground.material as T.ShaderMaterial).lights = true; // recebe as sombras
  ground.receiveShadow = true;
  ground.renderOrder = 1;
  scene.add(ground);
  outside.push(ground);
  let frame = 0;
  let paused = false;
  const mirror = ground.onBeforeRender;
  // o espelho é desenhado quadro sim, quadro não: metade do custo, sem diferença visível
  ground.onBeforeRender = function (...a) {
    if (frame % 2 === 0) mirror.apply(this, a);
  };

  /* ---- luz volumétrica: cones dos postes e névoa entre as fileiras ----
     Ficam na camada 1, que o espelho do chão não desenha. */
  const cones: T.Mesh[] = [];
  if (night) {
    const H = LAMP.y;
    const cg = keep(new T.CylinderGeometry(0.22, 1.75, H, 40, 1, true));
    const cm = keep(new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      uniforms: { noise: { value: noise }, time: { value: 0 } },
      vertexShader: "varying vec3 vN, vV, vP; void main(){ vP = position; vec4 m = modelViewMatrix * vec4(position,1.); vV = -m.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * m; }",
      fragmentShader: /* glsl */ `
        uniform sampler2D noise; uniform float time; varying vec3 vN, vV, vP;
        void main(){
          float h = clamp(vP.y / ${H.toFixed(2)} + .5, 0., 1.);
          float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
          float g = dot(normalize(vV), vec3(0., 1., 0.)); // espalhamento (Henyey-Greenstein) da luz que desce
          float phase = .75 / pow(1.36 + 1.2 * g, 1.5) + .45;
          float dust = .55 + .9 * texture2D(noise, vec2(vP.x * .22 + time * .012, vP.y * .16 - time * .02)).r;
          gl_FragColor = vec4(vec3(1.,.70,.40) * edge * dust * phase * (pow(h, 2.4) * .62 + h * .09), 1.);
        }`,
    }));
    for (let i = 0; i < 3; i++) {
      const c = new T.Mesh(cg, cm);
      c.position.set(0, H / 2, LAMP.z);
      c.layers.set(1);
      cones.push(c);
      scene.add(c);
      outside.push(c);
    }
  }
  const mistMat = (k: number, c: T.Color) =>
    keep(new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { noise: { value: noise }, time: { value: 0 }, off: { value: 0 }, tint: { value: c }, k: { value: k } },
      vertexShader: "varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: /* glsl */ `
        uniform sampler2D noise; uniform float time, off, k; uniform vec3 tint; varying vec2 vUv; varying vec3 vP;
        void main(){
          float n = texture2D(noise, vec2((vP.x + off) * .018 + time * .006, vP.y * .05)).r * .6 + texture2D(noise, vec2((vP.x + off) * .05 - time * .01, vP.y * .11)).g * .5;
          gl_FragColor = vec4(tint, pow(clamp(1. - vUv.y, 0., 1.), 1.6) * smoothstep(.2, .8, n) * k);
        }`,
    }));
  const mists = [
    [-16.6, 5, night ? 0.5 : 0.22],
    [-30, 12, night ? 0.75 : 0.5],
    [-52, 24, night ? 0.8 : 0.65],
  ].map(([z, h, k], i) => {
    const c = night ? [new T.Color(0.3, 0.05, 0.2), new T.Color(0.36, 0.045, 0.2), new T.Color(0.4, 0.05, 0.2)][i] : new T.Color(1, 0.88, 0.9);
    const m = new T.Mesh(keep(new T.PlaneGeometry(150, h)), mistMat(k, c));
    m.position.set(0, h / 2, z);
    m.layers.set(1);
    scene.add(m);
    outside.push(m);
    return m.material as T.ShaderMaterial;
  });

  /* ---- seta sobre a porta do prédio em frente ---- */
  const arrow = new T.Mesh(keep(new T.ConeGeometry(0.2, 0.36, 4).rotateX(Math.PI)), keep(new T.MeshBasicMaterial({ color: new T.Color(NEON.acid).multiplyScalar(night ? 3 : 1.4) })));
  scene.add(arrow);
  outside.push(arrow);

  /* ---- partículas 3D: cubos, raios e fichas de metal pintado ---- */
  const bolt = new T.Shape([[0.3, 2], [-1.1, -0.3], [-0.1, -0.3], [-0.5, -2], [1.1, 0.5], [0.15, 0.5], [0.9, 2]].map((p) => new T.Vector2(p[0], p[1])));
  const shapes: [T.BufferGeometry, number][] = [
    [new T.BoxGeometry(1, 1, 1), NEON.pop],
    [new T.ExtrudeGeometry(bolt, { depth: 0.5, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }).scale(0.36, 0.36, 0.36).center(), NEON.acid],
    [new T.CylinderGeometry(0.6, 0.6, 0.18, 28).rotateX(Math.PI / 2), NEON.glitch],
  ];
  const rnd = seeded(5);
  const bits = shapes.map(([g, c]) => {
    keep(g);
    const m = new T.InstancedMesh(g, keep(new T.MeshStandardMaterial({ color: c, metalness: 0.55, roughness: 0.25, emissive: c, emissiveIntensity: night ? 0.55 : 0.08, envMapIntensity: 1.6 })), 7);
    m.frustumCulled = false;
    scene.add(m);
    trash.push(m);
    return { m, list: Array.from({ length: 7 }, () => ({ x: rnd(), y: rnd(), z: -(5.4 + rnd() * 9), s: 0.05 + rnd() * 0.07, v: 0.25 + rnd() * 0.35, r: rnd() * 6 })) };
  });

  /* ---- personagem ---- */
  const FRAMES = 4;
  const hero = new T.Mesh(keep(new T.PlaneGeometry(1, 1)));
  hero.visible = false;
  hero.castShadow = true;
  hero.frustumCulled = false;
  scene.add(hero);
  // cópia desenhada direto na tela, sempre em resolução nativa (camada 2):
  // a qualidade automática mexe só na cidade, nunca no personagem
  const star = new T.Mesh(hero.geometry);
  star.visible = star.frustumCulled = false;
  star.layers.set(2);
  scene.add(star);
  // só recebe luz neutra: nada das luzes coloridas da rua
  key.layers.enable(2);
  if (lamp) lamp.layers.enable(2);
  const soft = new T.HemisphereLight(0xf2ecff, 0x6b5a60, night ? 0.9 : 1);
  soft.layers.set(2);
  scene.add(soft);
  let sheets: T.Texture[] = [];
  let heroZ = 6.5;
  const loader = new T.TextureLoader();
  const heroReady = Promise.all(["cor", "normal", "orm"].map((n) => loader.loadAsync(`/assets/personagem-${n}.webp`))).then((maps) => {
    maps.forEach((m) => {
      keep(m);
      m.repeat.set(1, 1 / FRAMES);
      m.anisotropy = 4;
    });
    sheets = maps;
    const [map, normalMap, orm] = maps;
    map.colorSpace = T.SRGBColorSpace;
    const mat = keep(new T.MeshStandardMaterial({
      map, normalMap, normalScale: new T.Vector2(0.95, 0.95), aoMap: orm, aoMapIntensity: 1.1, roughnessMap: orm, metalnessMap: orm,
      roughness: 1, metalness: 1, transparent: true, alphaTest: 0.3, envMapIntensity: night ? 1.5 : 1, fog: false,
    }));
    const relight = (s: T.WebGLProgramParametersWithUniforms) => {
      Object.assign(s.uniforms, { uNight: { value: night ? 1 : 0 }, uEyes: act.eyes, uBlink: act.blink, uSit: act.sit, uHand: act.hand, uTap: act.tap });
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + ACT);
      // todos os mapas (cor, relevo, oclusão, rugosidade, metal) leem a mesma
      // posição deformada, então a pálpebra e a mão se mexem com a luz certa
      for (const c of ["map_fragment", "normal_fragment_maps", "roughnessmap_fragment", "metalnessmap_fragment", "aomap_fragment"] as const)
        s.fragmentShader = s.fragmentShader.replace(`#include <${c}>`, T.ShaderChunk[c].replace(/texture2D\( (\w+), v\w+Uv \)/g, "textureGrad( $1, WUV, dFdx(vMapUv), dFdy(vMapUv) )"));
      s.fragmentShader = s.fragmentShader
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nWUV = act(vMapUv);")
        .replace("#include <emissivemap_fragment>", /* glsl */ `
          vec2 luv = vec2(vMapUv.x, fract(vMapUv.y * ${FRAMES.toFixed(1)}));
          // a tela do tablet ilumina o rosto e as mãos (branco suave, e pisca de leve a cada tecla)
          vec2 gq = (luv - vec2(.70, .56)) * vec2(1., 1.64);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(.80,.86,1.) * exp(-dot(gq, gq) * 14.) * mix(.12, .42, uNight) * (1. + uTap.z * .35);
          // luz suave de cinema (rebatedor): revela os cachos e as dobras da roupa
          float wrap = .5 + .5 * dot(normal, normalize(vec3(.42, .62, .66)));
          totalEmissiveRadiance += (diffuseColor.rgb + .006) * wrap * wrap * texture2D(aoMap, WUV).r * mix(vec3(.30,.28,.25), vec3(.60,.56,.56), uNight);
        `);
    };
    mat.onBeforeCompile = relight;
    const sharp = keep(mat.clone());
    sharp.envMapIntensity = night ? 0.4 : 0.8;
    sharp.alphaTest = 0;
    sharp.depthTest = sharp.depthWrite = false;
    sharp.customProgramCacheKey = () => "sharp";
    sharp.onBeforeCompile = (s) => {
      relight(s);
      s.uniforms.uBloom = { value: post.bloom };
      s.uniforms.uSize = { value: screen };
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D uBloom;\nuniform vec2 uSize;\n" + GRADE)
        .replace("#include <tonemapping_fragment>", "gl_FragColor.rgb = srgb(grade(min(gl_FragColor.rgb, vec3(30.)) + texture2D(uBloom, gl_FragCoord.xy / uSize).rgb * .02, uNight));")
        .replace("#include <colorspace_fragment>", "");
    };
    hero.material = mat;
    star.material = sharp;
    hero.visible = star.visible = true;
  });
  /* Atuação: pisca os olhos e digita no tablet. Posições em pixels do quadro
     (512×840), medidas em cada um dos 4 quadros da caminhada. */
  const act = {
    eyes: { value: new T.Vector4() }, // centro x dos dois olhos
    blink: { value: 0 },
    sit: { value: 0 },
    hand: { value: new T.Vector2() },
    tap: { value: new T.Vector3() }, // deslocamento x, y e força do toque
  };
  const EYES = [[260, 387], [225, 351], [264, 390], [248, 375]];
  const HAND = [[304, 495], [262, 486], [314, 488], [298, 492]];
  const dice = (n: number) => Math.abs(Math.sin(n * 127.1 + 3.7) * 43758.5453) % 1;
  const perform = (k: number) => {
    act.eyes.value.set(EYES[k][0], EYES[k][1], 0, 0);
    act.hand.value.set(HAND[k][0], HAND[k][1]);
    // uma piscada a cada ~3,2 s, em momento variado; às vezes dupla
    const n = Math.floor(time / 3.2);
    const at = (time % 3.2) - 0.5 - dice(n) * 1.8;
    const lid = (x: number) => (x < 0 || x > 0.24 ? 0 : x < 0.08 ? x / 0.08 : x < 0.12 ? 1 : 1 - (x - 0.12) / 0.12);
    act.blink.value = Math.max(lid(at), dice(n + 9) > 0.7 ? lid(at - 0.32) : 0);
    // digitação: rajadas de ~7 toques por segundo com pausas para pensar
    const busy = opts.calm ? 0 : Math.min(1, Math.max(0, 1.6 + 2.2 * Math.sin(time * 0.9) + Math.sin(time * 2.3)));
    const key = Math.floor(time * 7);
    const f = time * 7 - key;
    const hit = Math.sin(Math.min(1, f * 1.5) * Math.PI) ** 2;
    const from = dice(key) - 0.5;
    const to = dice(key + 1) - 0.5;
    const e = f * f * (3 - 2 * f);
    const along = from + (to - from) * e; // vai de tecla em tecla
    act.tap.value.set((-3 + hit * 8 - along * 4) * busy, (-4 * hit + along * 15) * busy, hit * busy);
  };
  const screen = new T.Vector2(1, 1);
  const ray = new T.Vector3();
  const onPlane = (nx: number, ny: number, out: T.Vector3) => {
    ray.set(nx, ny, 0.5).unproject(camera).sub(camera.position);
    return out.copy(camera.position).addScaledVector(ray, (-heroZ - camera.position.z) / ray.z);
  };
  const lo = new T.Vector3();
  const hi = new T.Vector3();
  const placeHero = () => {
    const a = opts.anchor();
    if (!a || !a.width) return;
    const c = canvas.getBoundingClientRect();
    const x0 = (a.left - c.left) / c.width;
    const x1 = (a.right - c.left) / c.width;
    const y0 = 1 - (a.bottom - c.top) / c.height;
    const y1 = 1 - (a.top - c.top) / c.height;
    // distância em que os pés tocam o chão (com limites para telas em pé)
    ray.set(0, y0 * 2 - 1, 0.5).unproject(camera).sub(camera.position);
    const want = ray.y < 0 ? (camera.position.y / -ray.y) * -ray.z : 7.4;
    heroZ += (Math.min(7.4, Math.max(5, want)) - heroZ) * (frame ? 0.1 : 1);
    onPlane(x0 * 2 - 1, y0 * 2 - 1, lo);
    onPlane(x1 * 2 - 1, y1 * 2 - 1, hi);
    hero.position.set((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, -heroZ);
    hero.scale.set((hi.x - lo.x) * face, hi.y - lo.y, 1);
    const size = Math.abs(hero.scale.x);
    const k0 = act.sit.value;
    if (k0 > 0) {
      const z = T.MathUtils.lerp(-heroZ, -8.42, k0);
      const feet = T.MathUtils.lerp(hero.position.y - hero.scale.y / 2, 0.02, k0) + Math.sin(k0 * Math.PI) * 0.18;
      hero.position.set((hero.position.x * -z) / heroZ, feet + hero.scale.y / 2, z);
    }
    // o corpo sobe e desce a cada passo
    if (Math.abs(speed) > 0.25) hero.position.y += Math.abs(Math.sin((step * Math.PI) / 2)) * 0.045;
    if (mode === "enter") {
      // atravessa a rua até a porta, pulando a grade
      const e = Math.min(1, trip);
      const k = e * e * (3 - 2 * e);
      const s = spots[at];
      const feet = hero.position.y - hero.scale.y / 2;
      const small = 1 + (1.25 / hero.scale.y - 1) * k;
      const z = T.MathUtils.lerp(-heroZ, s.zf + 0.45, k);
      const hop = Math.max(0, 1 - Math.abs(z + 9) / 1.4) * 0.55;
      hero.scale.multiplyScalar(small).setZ(1);
      hero.position.set(T.MathUtils.lerp(hero.position.x, s.door + shift(s.door), k), T.MathUtils.lerp(feet, 0.02, k) + hop + hero.scale.y / 2, z);
    }
    star.position.copy(hero.position);
    star.scale.copy(hero.scale);
    gu.hero.value.set(hero.position.x, hero.position.z, mode === "enter" ? Math.abs(hero.scale.x) : size);
    // parado, fica no quadro 0 (os dois pés no chão)
    const k = mode === "enter" || Math.abs(speed) > 0.25 ? Math.floor(step) % FRAMES : 0;
    sheets.forEach((m) => m.offset.set(0, 1 - (k + 1) / FRAMES));
    perform(k);
    if (mode === "enter" || k0 > 0) {
      const w = Math.abs(hero.scale.x) / 2;
      lo.set(hero.position.x - w, hero.position.y - hero.scale.y / 2, hero.position.z).project(camera);
      hi.set(hero.position.x + w, hero.position.y + hero.scale.y / 2, hero.position.z).project(camera);
      post.uniforms.hero.value.set(lo.x / 2 + 0.5, lo.y / 2 + 0.5, hi.x / 2 + 0.5, hi.y / 2 + 0.5);
    } else post.uniforms.hero.value.set(x0, y0, x1, y1);
    post.uniforms.heroZ.value = -hero.position.z;
  };

  /* ---- passeio: rua, travessia e sala ---- */
  let mode: "street" | "enter" | "room" | "leave" | "sit" | "home" = "street";
  let prop: StreetProp = null;
  let seat = 0; // scroll em que o banco fica sob o personagem
  let dir = 0;
  let face = 1;
  let speed = 0;
  let step = 0;
  let trip = 0; // andamento da travessia
  let lag = 0; // tempo real do quadro: a porta não demora mais num aparelho lento
  let dark = false;
  let at = -1; // prédio em frente
  let inside = ROOM.door; // onde o personagem está na sala
  let spot: RoomSpot = null;
  let room: ReturnType<typeof createRoom> | null = null;
  let inRoom: number | null = null;
  const lampAim = new T.Vector3();
  /** Quanto somar a x (no trecho) para chegar à cópia mais perto do personagem */
  const shift = (x: number) => {
    const hx = (reach.x * 17.5) / heroZ;
    return mod(x - scroll - hx + BLOCK / 2, BLOCK) - BLOCK / 2 + hx - x;
  };
  const reach = new T.Vector3(); // posição do personagem na calçada
  const fade = (v: boolean) => {
    if (v !== dark) opts.onFade((dark = v));
  };
  const openRoom = (i: number) => {
    room?.group.removeFromParent();
    room?.dispose();
    inRoom = i;
    room = createRoom(mats, night, W < H);
    room.build(places[i]);
    room.draw(places[i], icons);
    scene.add(room.group);
    outside.forEach((o) => (o.visible = false));
    inside = W < H ? 2.7 : ROOM.door; // em pé, já começa de frente para o telão
    face = 1;
    spot = null;
    mode = "room";
  };
  const closeRoom = () => {
    room?.group.removeFromParent();
    room?.dispose();
    room = null;
    outside.forEach((o) => (o.visible = true));
    mode = "street";
  };
  const puffs = keep(createPuffs(night));
  scene.add(puffs.mesh);
  let print = 0;
  const footfall = () => {
    const x = hero.position.x + face * 0.22;
    const z = hero.position.z + 0.12;
    puffs.emit(x, hero.position.y - hero.scale.y / 2 + 0.05, z, room ? inside : scroll, face);
    if (!room) prints[print++ % prints.length].set(x + scroll, -z, 0, 1);
    opts.onStep(!!room);
  };
  const stand = () => {
    mode = "street";
    opts.onSit(false);
  };
  const travel = (dt: number) => {
    if (mode === "sit" && dir) stand();
    const free = mode === "street" || mode === "room";
    speed += ((free ? dir * WALK : 0) - speed) * Math.min(1, dt * 10);
    if (Math.abs(speed) < 0.02) speed = 0;
    if (dir && free) face = dir;
    const foot = Math.floor(step);
    step += dt * (mode === "enter" ? 9 : Math.abs(speed) * 2.9);
    // quadros 1 e 3: o pé da frente toca o chão
    if (Math.floor(step) !== foot && Math.floor(step) % 2 && (mode === "enter" || Math.abs(speed) > 0.6)) footfall();
    // banco: o cenário desliza até ele ficar sob o personagem, e aí ele senta
    if (mode === "sit") scroll += (seat - scroll) * Math.min(1, dt * 9);
    const settled = mode === "sit" && Math.abs(seat - scroll) < 0.12;
    act.sit.value = Math.min(1, Math.max(0, act.sit.value + (settled ? lag : mode === "sit" ? 0 : -lag) / 0.32));
    puffs.update(dt, room ? inside : scroll);
    prints.forEach((p) => (p.z += dt));
    if (mode === "enter") {
      trip += lag / 1.1;
      if (trip > 0.82) fade(true);
      if (trip > 1.15) {
        openRoom(project(at));
        opts.onRoom(project(at));
        fade(false);
      }
    } else if (mode === "leave" || mode === "home") {
      trip += lag / 0.35;
      if (trip > 1) {
        const home = mode === "home";
        const was = room;
        closeRoom();
        if (was) opts.onRoom(null);
        if (home) {
          scroll = HOME;
          face = 1;
          speed = act.sit.value = 0;
          opts.onSpawn();
        }
        fade(false);
      }
    }
    if (room) {
      const end = ROOM.code + 0.4;
      const next = inside + speed * dt;
      inside = Math.min(end, Math.max(0.9, next));
      if (inside !== next) speed = 0;
      const now: RoomSpot = inside < 3 ? "door" : inside > ROOM.code - 1.6 ? "code" : null;
      if (now !== spot) opts.onSpot((spot = now));
    } else scroll += speed * dt;
  };
  /** Depois de posicionar o personagem: prédio em frente, seta e sala */
  const settle = () => {
    if (room) {
      room.group.position.x = (hero.position.x * ROOM.depth) / heroZ - inside;
      return;
    }
    if (mode !== "street") return;
    reach.copy(hero.position);
    // vale o prédio logo à frente dele, no lado para onde olha (o de trás fica tapado)
    const hx = ((reach.x + hero.scale.x * 0.55) * 17.5) / heroZ;
    let best = 0;
    spots.forEach((s, i) => {
      if (Math.abs(s.x + shift(s.x) - hx) < Math.abs(spots[best].x + shift(spots[best].x) - hx)) best = i;
    });
    if (best !== at) opts.onNear(project((at = best)));
    // máquina e banco, no plano da calçada em que eles estão
    const sx = ((reach.x + hero.scale.x * 0.35) * 8.75) / heroZ;
    const gap = (x: number) => Math.abs(mod(x - scroll - sx + STREET / 2, STREET) - STREET / 2);
    const now: StreetProp = gap(MACHINE_X) < 1.25 ? "machine" : gap(BENCH_X) < 1 ? "bench" : null;
    if (now !== prop) opts.onProp((prop = now));
    const s = spots[at];
    arrow.position.set(s.door + shift(s.door), 1.12 + Math.sin(time * 5) * 0.07, s.zf + 1);
    arrow.rotation.y = time * 2;
  };

  camera.layers.enable(1);
  const post = keep(createPost(renderer, night));

  /* ---- tamanho e qualidade ---- */
  const native = Math.min(window.devicePixelRatio || 1, 1.5);
  let quality = native;
  let W = 1;
  let H = 1;
  const v = new T.Vector3();
  const placeOrb = () => {
    // presa à tela (canto de cima à direita), no tamanho certo em qualquer proporção
    const small = W < 768;
    camera.position.set(0, EYE, 0);
    camera.rotation.set(PITCH, 0, 0);
    camera.updateMatrixWorld();
    v.set(small ? 0.55 : 0.64, small ? 0.76 : 0.6, 0.5).unproject(camera).sub(camera.position).normalize();
    orb.position.copy(camera.position).addScaledVector(v, 150);
    orb.scale.setScalar((night ? 9.6 : 7) * (small ? 0.62 : 1));
    orb.rotation.set(0.2, -1.1, 0.25);
  };
  const resize = () => {
    W = canvas.clientWidth || 1;
    H = canvas.clientHeight || 1;
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(native);
    renderer.setSize(W, H, false);
    const w = Math.max(2, Math.round(W * quality));
    const h = Math.max(2, Math.round(H * quality));
    renderer.getDrawingBufferSize(screen);
    post.resize(w, h, quality / native);
    ground.getRenderTarget().setSize(Math.max(2, Math.round(w * 0.45)), Math.max(2, Math.round(h * 0.45)));
    placeOrb();
  };
  const ro = new ResizeObserver(() => {
    resize();
    // parada, a tela ficaria preta ao mudar de tamanho: redesenha um quadro
    if (paused && frame > 0) draw(0);
  });
  ro.observe(canvas);
  resize();
  ground.getReflectionCamera(camera).layers.set(0);
  // sombras: refeitas nos quadros em que o espelho descansa
  renderer.shadowMap.autoUpdate = false;

  /* ---- laço ---- */
  let px = 0;
  let py = 0;
  let cx = 0;
  let cy = 0;
  let camX = 0;
  let scroll = HOME;
  let time = 0;
  let last = 0;
  let raf = 0;
  let dead = false;
  let slow = 0;
  let count = 0;
  const m4 = new T.Matrix4();
  const qt = new T.Quaternion();
  const eu = new T.Euler();
  const sc = new T.Vector3();

  const draw = (dt: number) => {
    time += dt;
    travel(dt);
    cx += (px - cx) * Math.min(1, dt * 3);
    cy += (py - cy) * Math.min(1, dt * 3);
    camera.position.set(cx * 0.55, EYE - cy * 0.16 + Math.sin(time * 0.5) * 0.015, 0);
    camera.rotation.set(PITCH, -cx * 0.018, 0);

    rows.forEach(({ period, copies }) => {
      // com duas cópias, a primeira começa logo à esquerda da tela
      const s = copies.length === 2 ? -20 - mod(scroll - 20, period) : -mod(scroll, period) - period;
      copies.forEach((c, i) => (c.position.x = s + i * period));
    });
    const sx = -mod(scroll, STREET) + LAMP_X + LAMP.dx;
    cones.forEach((c, i) => (c.position.x = sx + (i - 1) * STREET));
    const lampX = sx < -STREET / 2 ? sx + STREET : sx;
    gu.lampX.value = lampX;
    if (lamp && room) {
      // dentro da sala, a mesma luz vira um refletor que segue o personagem
      lamp.position.copy(lampAim.set(hero.position.x + 1.2, 5.2, -6.2));
      lamp.target.position.set(hero.position.x + 1.6, 0.6, -9.4);
    } else if (lamp) {
      lamp.position.set(lampX, LAMP.y - 0.1, LAMP.z + 0.5);
      lamp.target.position.set(lampX, 0, LAMP.z + 1.3);
    }

    gu.scroll.value = scroll;
    skyMat.uniforms.time.value = time;
    if (cones[0]) (cones[0].material as T.ShaderMaterial).uniforms.time.value = time;
    mists.forEach((m) => {
      m.uniforms.time.value = time;
      m.uniforms.off.value = scroll;
    });

    bits.forEach(({ m, list }) => {
      list.forEach((b, i) => {
        const half = -b.z * 0.306 * Math.max(camera.aspect, 0.8) + 0.6;
        const y = ((b.y * 6 + time * b.v) % 6) - 0.2;
        const x = ((((b.x * 2 * half - scroll * 0.5) % (2 * half)) + 2 * half) % (2 * half)) - half;
        const fade = Math.min(1, y * 2 + 0.4, (5.8 - y) * 1.5);
        eu.set(time * 0.7 + b.r, time * 0.9 + b.r * 2, 0);
        m4.compose(v.set(x, y, b.z), qt.setFromEuler(eu), sc.setScalar(Math.max(0.0001, b.s * fade)));
        m.setMatrixAt(i, m4);
      });
      m.instanceMatrix.needsUpdate = true;
    });

    camera.updateMatrixWorld();
    placeHero();
    settle();
    // obturador aberto por ~1/16 s: rastro curto, de cinema
    const shutter = dt > 0 ? 0.06 : 0;
    const camV = dt > 0 ? ((camera.position.x - camX) / dt) * 0.5 : 0;
    camX = camera.position.x;
    post.uniforms.move.value.set((room ? 0 : speed) * shutter, camV * shutter);
    post.uniforms.th.value = Math.tan((FOV * Math.PI) / 360);
    v.copy(orb.position).project(camera);
    post.uniforms.sun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
    post.uniforms.near.value = camera.near;
    post.uniforms.far.value = camera.far;
    post.uniforms.time.value = time % 10;
    renderer.shadowMap.needsUpdate = frame < 2 || frame % 2 === 1 || paused;
    renderer.setRenderTarget(post.main);
    renderer.render(scene, camera);
    post.render();
    // personagem por cima, nítido, com a mesma luz e a mesma correção de cor
    const mask = camera.layers.mask;
    camera.layers.set(2);
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
    renderer.autoClear = true;
    camera.layers.mask = mask;
    frame++;
  };

  const tick = (now: number) => {
    raf = 0;
    if (dead || paused) return;
    const ms = last ? now - last : 16;
    last = now;
    lag = Math.min(ms, 250) / 1000;
    draw(Math.min(ms, 60) / 1000);
    if (frame === 1) opts.onReady();
    // qualidade automática (ignora a partida e trancos isolados)
    if (frame > 8 && ms < 400) {
      slow += ms;
      // decide a cada ~0,9 s; quanto mais lento, maior o corte
      if (++count >= 8 && slow > 900) {
        const avg = slow / count;
        if (avg > 31 && quality > 0.55) {
          quality = Math.max(0.55, quality * Math.min(0.88, Math.max(0.7, Math.sqrt(28 / avg))));
          resize();
        }
        slow = count = 0;
      }
    }
    canvas.dataset.q = quality.toFixed(2);
    raf = requestAnimationFrame(tick);
  };
  const lost = (e: Event) => {
    e.preventDefault();
    if (!dead) opts.onFail();
  };
  canvas.addEventListener("webglcontextlost", lost);
  signs.draw(places, icons);
  Promise.all([loadIcons(), loadFont()]).then(([list]) => {
    if (dead) return;
    icons = list;
    signs.draw(places, icons);
    if (room && inRoom !== null) room.draw(places[inRoom], icons);
  });
  // compila os shaders em segundo plano: a página continua respondendo
  let ready = false;
  const compiled = heroReady.then(() => {
    if (dead) return;
    // o personagem nítido vai direto para a tela: compila à parte
    scene.remove(star);
    renderer.setRenderTarget(post.main);
    const city = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    scene.add(star);
    const mask = camera.layers.mask;
    camera.layers.set(2);
    const person = renderer.compileAsync(star, camera, scene);
    camera.layers.mask = mask;
    return Promise.all([city, person, post.warm()]);
  });
  compiled.then(() => {
    if (dead) return;
    ready = true;
    if (opts.room !== null) openRoom(opts.room); // a cena foi refeita com alguém lá dentro
    if (!raf) raf = requestAnimationFrame(tick);
  }, () => !dead && opts.onFail());

  return {
    pointer(x, y) {
      px = x;
      py = y;
    },
    walk(d) {
      dir = d;
    },
    enter() {
      if (mode !== "street" || !ready || at < 0) return;
      trip = 0;
      mode = "enter";
    },
    leave() {
      if (mode !== "room") return;
      trip = 0;
      mode = "leave";
      fade(true);
    },
    sit(on) {
      if (on && mode === "street" && prop === "bench") {
        const x = (reach.x * 8.42) / heroZ;
        seat = scroll + mod(BENCH_X - scroll - x + STREET / 2, STREET) - STREET / 2;
        face = 1;
        mode = "sit";
        opts.onSit(true);
      } else if (!on && mode === "sit") stand();
    },
    spawn() {
      if (mode === "enter" || mode === "leave" || mode === "home") return;
      if (mode === "sit") opts.onSit(false);
      trip = 0;
      mode = "home";
      fade(true);
    },
    setPlaces(p) {
      places = p;
      signs.draw(places, icons);
      if (room && inRoom !== null) room.draw(places[inRoom], icons);
    },
    pause(p) {
      paused = p;
      last = 0;
      if (!p && ready && !raf && !dead) raf = requestAnimationFrame(tick);
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      room?.dispose();
      trash.forEach((x) => x.dispose());
      renderer.dispose();
    },
  };
}
