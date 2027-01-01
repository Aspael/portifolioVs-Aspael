import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { buildRow, buildStreet, LAMP, LAMP_X, NEON, STREET, type Kind } from "./geometry";
import { createPost } from "./post";
import { facadeTextures, moonTexture, noiseTexture, seeded } from "./textures";

/* ============================================================
   Cidade 3D em tempo real (WebGL), atrás do personagem.

   A câmera fica parada e o mundo anda para a esquerda; a perspectiva cuida
   da profundidade (o que está longe anda devagar). Cada fileira é um trecho
   que se repete, então a caminhada nunca acaba.

   Qualidade automática: se os quadros demoram, a resolução interna cai em
   passos até ficar fluido no aparelho do visitante.
   ============================================================ */

const EYE = 1;
const FOV = 34;
const PITCH = 0.133; // horizonte a ~72% da altura
const SPEED = 1.45; // unidades por segundo, no ritmo do passo
const FAR = 220;

const SKY = /* glsl */ `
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
    col = mix(vec3(1.,.66,.70), vec3(.36,.68,1.1), smoothstep(0., .2, h));
    col = mix(col, vec3(.06,.30,.92), smoothstep(.1, .62, h));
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
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    noise: { value: null },
    scroll: { value: 0 },
    night: { value: 1 },
    fogColor: { value: new T.Color() },
    fogDensity: { value: 0.01 },
    sunDir: { value: new T.Vector3() },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse, noise; uniform float scroll, night, fogDensity; uniform vec3 fogColor, sunDir, color;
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
      vec3 tar = mix(vec3(.085,.08,.10), vec3(.018,.015,.026), night) * (.6 + n2.b * .9);
      float dash = road * smoothstep(.09, .07, abs(p.y - 12.5)) * step(fract(p.x / 4.), .55);
      tar = mix(tar, mix(vec3(.75,.62,.18), vec3(.30,.22,.05), night), dash * (.55 + n2.g * .5));
      vec3 base = mix(slab, tar, road);
      // poças e umidade
      float puddle = smoothstep(.50, .60, n1.r * .75 + n1.g * .25) * mix(.75, 1., road);
      float wet = mix(.10, .42, night) + puddle * mix(.5, .58, night);
      base *= 1. - wet * .45;
      // luz dos postes / do sol
      vec3 light = mix(vec3(1.5,1.36,1.24), vec3(.32,.20,.40), night);
      float lx = mod(p.x - ${(LAMP_X + LAMP.dx).toFixed(2)} + ${(STREET / 2).toFixed(1)}, ${STREET.toFixed(1)}) - ${(STREET / 2).toFixed(1)};
      vec2 ld = vec2(lx, p.y - ${(-LAMP.z).toFixed(2)});
      light += night * vec3(1.,.66,.36) * 7.5 * exp(-dot(ld, ld) * .30);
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
      float fogA = 1. - exp(-dist * dist * fogDensity * fogDensity);
      gl_FragColor = vec4(mix(col, fogColor, fogA) + color * 0., 1.);
    }`,
};

export type City = { pointer(x: number, y: number): void; pause(v: boolean): void; dispose(): void };

export function createCity(canvas: HTMLCanvasElement, opts: { night: boolean; calm: boolean; onReady: () => void; onFail: () => void }): City {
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
  const mats: Record<Kind, T.Material> = {
    facade: new T.MeshStandardMaterial({
      vertexColors: true, map: fac.map, normalMap: fac.normalMap, normalScale: new T.Vector2(1.1, 1.1),
      roughnessMap: fac.ormMap, metalnessMap: fac.ormMap, roughness: 1, metalness: 1,
      emissiveMap: fac.emissiveMap, emissive: 0xffffff, emissiveIntensity: night ? 1.35 : 0.5, envMapIntensity: night ? 1.5 : 1.1,
    }),
    paint: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, roughnessMap: noise, bumpMap: noise, bumpScale: 0.6, envMapIntensity: 0.9 }),
    metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.85, envMapIntensity: 1.6 }),
    neon: new T.MeshBasicMaterial({ vertexColors: true }),
  };
  Object.values(mats).forEach(keep);

  /* ---- ambiente refletido nos vidros e metais ---- */
  {
    const room = new T.Scene();
    const add = (w: number, h: number, x: number, y: number, z: number, c: number, p: number) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(p), side: T.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    room.background = night ? new T.Color(0.045, 0.012, 0.07) : new T.Color(0.55, 0.72, 1);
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
        o.material.dispose();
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
  if (!night) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -16, right: 16, top: 13, bottom: -9, near: 10, far: 70 });
    key.shadow.normalBias = 0.05;
    key.shadow.bias = -0.0008;
  }
  const lampLights = night ? [0, 1].map(() => new T.PointLight(0xffc48a, 26, 9, 1.8)) : [];
  lampLights.forEach((l) => scene.add(l));

  /* ---- fileiras que se repetem ---- */
  const rows: { period: number; copies: T.Group[] }[] = [];
  const addRow = (g: T.Group, period: number, shadow: boolean) => {
    g.children.forEach((m) => {
      if (!shadow) m.castShadow = false;
      keep((m as T.Mesh).geometry);
    });
    const copies = [g, g.clone(), g.clone()];
    copies.forEach((c) => scene.add(c));
    rows.push({ period, copies });
  };
  addRow(buildStreet(night).build(mats), STREET, true);
  addRow(buildRow(21, 32, -17.4, 2, night, 2, 5, 3.2, 5).build(mats), 32, true);
  addRow(buildRow(7, 36, -31, 1, night, 5, 10, 3, 5.4).build(mats), 36, false);
  addRow(buildRow(58, 52, -54, 0, night, 9, 19, 3.6, 6.4).build(mats), 52, false);

  /* ---- céu ---- */
  const skyMat = keep(new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { noise: { value: noise }, time: { value: 0 }, night: { value: night ? 1 : 0 } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: SKY,
  }));
  const sky = new T.Mesh(keep(new T.SphereGeometry(190, 32, 20)), skyMat);
  sky.position.y = -2;
  sky.renderOrder = -2;
  scene.add(sky);

  /* ---- lua / sol ---- */
  const orbGeo = keep(new T.SphereGeometry(1, 48, 32));
  let orb: T.Mesh;
  if (night) {
    const tex = keep(moonTexture());
    orb = new T.Mesh(orbGeo, keep(new T.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 9, roughness: 1, emissiveMap: tex, emissive: 0xffe6d0, emissiveIntensity: 0.62, fog: false, envMapIntensity: 0 })));
  } else {
    orb = new T.Mesh(orbGeo, keep(new T.MeshBasicMaterial({ color: new T.Color(9, 6.4, 2.6), fog: false })));
  }
  scene.add(orb);

  /* ---- chão com reflexo ---- */
  const ground = keep(new Reflector(keep(new T.PlaneGeometry(260, 130)), { shader: GROUND, textureWidth: 512, textureHeight: 288, multisample: 0, clipBias: 0.002 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -63);
  const gu = (ground.material as T.ShaderMaterial).uniforms;
  gu.noise.value = noise;
  gu.night.value = night ? 1 : 0;
  gu.fogColor.value = fogColor;
  gu.fogDensity.value = fogDensity;
  scene.add(ground);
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
          float dust = .55 + .9 * texture2D(noise, vec2(vP.x * .22 + time * .012, vP.y * .16 - time * .02)).r;
          gl_FragColor = vec4(vec3(1.,.70,.40) * edge * dust * (pow(h, 2.4) * .62 + h * .09), 1.);
        }`,
    }));
    for (let i = 0; i < 3; i++) {
      const c = new T.Mesh(cg, cm);
      c.position.set(0, H / 2, LAMP.z);
      c.layers.set(1);
      cones.push(c);
      scene.add(c);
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
    return m.material as T.ShaderMaterial;
  });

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

  camera.layers.enable(1);
  const post = keep(createPost(renderer, night));

  /* ---- tamanho e qualidade ---- */
  let quality = Math.min(window.devicePixelRatio || 1, 1.5);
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
    renderer.setPixelRatio(quality);
    renderer.setSize(W, H, false);
    const w = Math.max(2, Math.round(W * quality));
    const h = Math.max(2, Math.round(H * quality));
    post.resize(w, h);
    ground.getRenderTarget().setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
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

  /* ---- laço ---- */
  let px = 0;
  let py = 0;
  let cx = 0;
  let cy = 0;
  let scroll = 0;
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
    scroll += dt * SPEED * (opts.calm ? 0.35 : 1);
    cx += (px - cx) * Math.min(1, dt * 3);
    cy += (py - cy) * Math.min(1, dt * 3);
    camera.position.set(cx * 0.55, EYE - cy * 0.16 + Math.sin(time * 0.5) * 0.015, 0);
    camera.rotation.set(PITCH, -cx * 0.018, 0);

    rows.forEach(({ period, copies }) => {
      const s = -(scroll % period);
      copies.forEach((c, i) => (c.position.x = s + (i - 1) * period));
    });
    const sx = -(scroll % STREET) + LAMP_X + LAMP.dx;
    cones.forEach((c, i) => (c.position.x = sx + (i - 1) * STREET));
    lampLights.forEach((l, i) => l.position.set(sx + i * STREET - (sx > 4 ? STREET : 0), LAMP.y - 0.25, LAMP.z + 0.25));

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
    v.copy(orb.position).project(camera);
    post.uniforms.sun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
    post.uniforms.near.value = camera.near;
    post.uniforms.far.value = camera.far;
    post.uniforms.time.value = time % 10;
    renderer.setRenderTarget(post.main);
    renderer.render(scene, camera);
    post.render();
    frame++;
  };

  const tick = (now: number) => {
    raf = 0;
    if (dead || paused) return;
    const ms = last ? now - last : 16;
    last = now;
    draw(Math.min(ms, 60) / 1000);
    if (frame === 1) opts.onReady();
    // qualidade automática (ignora a partida e trancos isolados)
    if (frame > 20 && ms < 250) {
      slow += ms;
      if (++count === 40) {
        if (slow / 40 > 31 && quality > 0.6) {
          quality = Math.max(0.6, quality * 0.85);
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
  // compila os shaders em segundo plano: a página continua respondendo
  let ready = false;
  renderer.setRenderTarget(post.main);
  const compiled = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  compiled.then(() => {
    if (dead) return;
    ready = true;
    if (!raf) raf = requestAnimationFrame(tick);
  }, () => !dead && opts.onFail());

  return {
    pointer(x, y) {
      px = x;
      py = y;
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
      trash.forEach((x) => x.dispose());
      renderer.dispose();
    },
  };
}
