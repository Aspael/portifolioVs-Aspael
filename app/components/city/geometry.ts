import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BAYS, seeded } from "./textures";
import { collapse, FACADE } from "./wfc";

/* Geometria procedural: cada trecho da rua é montado peça a peça e fundido em
   uma malha por material. O que se repete (caixas, barras da grade, folhas,
   latas...) usa instanciamento: a GPU guarda uma peça só e a desenha centenas
   de vezes, mudando posição, escala e cor. */

export type Kind = "facade" | "paint" | "metal" | "neon" | "wood" | "machine";
type Vec = [number, number, number];

export const NEON = { pop: 0xff1f35, acid: 0xffb8b0, glitch: 0xff6a5c, blood: 0xb80f24, warm: 0xffcfc4, ok: 0xf4f1f0 };

export class Bag {
  /** prédios da fileira: centro, largura, frente e porta */
  spots: { x: number; w: number; zf: number; door: number }[] = [];
  /** comprimento do trecho que se repete */
  period = 0;
  private parts: Record<Kind, T.BufferGeometry[]> = { facade: [], paint: [], metal: [], neon: [], wood: [], machine: [] };
  private inst = new Map<string, { kind: Kind; geo: T.BufferGeometry; list: { m: T.Matrix4; c: T.Color }[] }>();

  add(kind: Kind, geo: T.BufferGeometry, pos: Vec, color: number, rot: Vec = [0, 0, 0], power = 1) {
    if (rot[0]) geo.rotateX(rot[0]);
    if (rot[1]) geo.rotateY(rot[1]);
    if (rot[2]) geo.rotateZ(rot[2]);
    geo.translate(...pos);
    const c = new T.Color(color).multiplyScalar(power);
    const n = geo.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute("color", new T.BufferAttribute(a, 3));
    this.parts[kind].push(geo);
  }
  /** Mais uma cópia da peça `key` (a geometria só é criada na primeira vez) */
  many(key: string, kind: Kind, make: () => T.BufferGeometry, pos: Vec, color: number, rot: Vec = [0, 0, 0], scale: Vec = [1, 1, 1], power = 1) {
    let e = this.inst.get(key);
    if (!e) this.inst.set(key, (e = { kind, geo: make(), list: [] }));
    const m = new T.Matrix4().compose(new T.Vector3(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot, "ZYX")), new T.Vector3(...scale));
    e.list.push({ m, c: new T.Color(color).multiplyScalar(power) });
  }
  box(kind: Kind, w: number, h: number, d: number, pos: Vec, color: number, rot?: Vec, power?: number) {
    if (kind === "wood" || kind === "machine") {
      // peças texturizadas: UV na escala do mundo, para a textura não esticar
      const g = new T.BoxGeometry(w, h, d);
      const uv = g.attributes.uv as T.BufferAttribute;
      const k = kind === "wood" ? 0.9 : 0.98;
      const off = pos[1] * 3.7 + pos[2] * 5.1;
      const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let i = 0; i < 24; i++) {
        const [a, b] = dims[i >> 2];
        if (kind === "wood") uv.setXY(i, uv.getX(i) * a * k + off, uv.getY(i) * b * k + off * 0.7);
        else uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(a * k)), uv.getY(i) * Math.max(1, Math.round(b * k)));
      }
      this.add(kind, g, pos, color, rot, power);
    } else this.many("box-" + kind, kind, () => new T.BoxGeometry(1, 1, 1), pos, color, rot, [w, h, d], power);
  }
  cyl(kind: Kind, a: number, b: number, h: number, pos: Vec, color: number, rot?: Vec, power?: number, seg = 14) {
    this.add(kind, new T.CylinderGeometry(a, b, h, seg), pos, color, rot, power);
  }
  ball(kind: Kind, r: number, pos: Vec, color: number, power?: number, squash = 1) {
    this.add(kind, new T.SphereGeometry(r, 18, 12).scale(1, squash, 1), pos, color, undefined, power);
  }
  build(mats: Record<Kind, T.Material>) {
    const g = new T.Group();
    for (const { kind, geo, list } of this.inst.values()) {
      const white = new Float32Array(geo.attributes.position.count * 3).fill(1);
      geo.setAttribute("color", new T.BufferAttribute(white, 3));
      const m = new T.InstancedMesh(geo, mats[kind], list.length);
      list.forEach((x, i) => {
        m.setMatrixAt(i, x.m);
        m.setColorAt(i, x.c);
      });
      m.castShadow = m.receiveShadow = kind !== "neon";
      g.add(m);
    }
    for (const k of Object.keys(this.parts) as Kind[]) {
      const list = this.parts[k];
      if (!list.length) continue;
      const geo = mergeGeometries(list);
      list.forEach((x) => x.dispose());
      const m = new T.Mesh(geo, mats[k]);
      m.castShadow = k !== "neon";
      m.receiveShadow = k !== "neon";
      g.add(m);
    }
    return g;
  }
}

const BAY = 0.86;
const FLOOR = 1.0;

/** Três paredes visíveis, com as janelas alinhadas à textura */
function walls(bag: Bag, r: () => number, x: number, y0: number, zFront: number, w: number, h: number, d: number, color: number) {
  const nx = Math.max(1, Math.round(w / BAY));
  const nz = Math.max(1, Math.round(d / BAY));
  const ny = Math.max(1, Math.round(h / FLOOR));
  const face = (width: number, n: number, pos: Vec, ry: number) => {
    const g = new T.PlaneGeometry(width, h);
    const uv = g.attributes.uv as T.BufferAttribute;
    const ou = Math.floor(r() * BAYS);
    const ov = Math.floor(r() * BAYS);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * n + ou) / BAYS, (uv.getY(i) * ny + ov) / BAYS);
    bag.add("facade", g, pos, color, [0, ry, 0]);
  };
  face(w, nx, [x, y0 + h / 2, zFront], 0);
  face(d, nz, [x - w / 2, y0 + h / 2, zFront - d / 2], -Math.PI / 2);
  face(d, nz, [x + w / 2, y0 + h / 2, zFront - d / 2], Math.PI / 2);
  return { nx, ny, bw: w / nx, fh: h / ny };
}

function roof(bag: Bag, r: () => number, x: number, y: number, zf: number, w: number, d: number, trim: number, night: boolean) {
  const z = zf - d / 2;
  bag.box("paint", w + 0.1, 0.12, d + 0.1, [x, y + 0.06, z], trim);
  // mureta
  for (const s of [-1, 1]) bag.box("paint", 0.12, 0.34, d + 0.16, [x + (s * w) / 2, y + 0.2, z], trim);
  bag.box("paint", w + 0.24, 0.34, 0.14, [x, y + 0.2, zf + 0.02], trim);
  const k = r();
  if (k < 0.36) {
    // caixa d'água
    const tx = x - w * 0.18;
    for (const a of [-0.32, 0.32]) for (const b of [-0.32, 0.32]) bag.cyl("metal", 0.035, 0.035, 0.8, [tx + a, y + 0.5, z + b], 0x494646, undefined, 1, 6);
    bag.cyl("paint", 0.52, 0.55, 0.95, [tx, y + 1.35, z], 0xa73134);
    for (const q of [1.05, 1.35, 1.65]) bag.add("metal", new T.TorusGeometry(0.55, 0.022, 6, 24), [tx, y + q, z], 0x2c2828, [Math.PI / 2, 0, 0]);
    bag.add("metal", new T.ConeGeometry(0.62, 0.42, 20), [tx, y + 2.03, z], 0x5a5656);
  } else if (k < 0.68) {
    // antena treliçada com luz de aviso
    const ax = x + w * 0.2;
    bag.cyl("metal", 0.03, 0.06, 2.4, [ax, y + 1.3, z], 0x8a8989, undefined, 1, 8);
    for (let i = 0; i < 4; i++) bag.box("metal", 0.7 - i * 0.14, 0.03, 0.03, [ax, y + 1 + i * 0.4, z], 0x8a8989);
    bag.ball("neon", 0.07, [ax, y + 2.55, z], NEON.blood, night ? 9 : 2);
  } else {
    // casa de máquinas + parabólica
    bag.box("paint", w * 0.34, 0.9, d * 0.4, [x + w * 0.16, y + 0.55, z - 0.2], trim);
    bag.add("metal", new T.SphereGeometry(0.42, 18, 8, 0, Math.PI * 2, 0, 1.1), [x - w * 0.25, y + 0.75, z], 0xd5d5d5, [-1.0, 0.4, 0]);
  }
  // condensadores de ar
  for (let i = 0, n = 1 + ((r() * 3) | 0); i < n; i++) {
    const ax = x + (r() - 0.5) * w * 0.7;
    bag.box("metal", 0.46, 0.34, 0.4, [ax, y + 0.3, zf - 0.5], 0x989696);
    bag.cyl("metal", 0.14, 0.14, 0.03, [ax, y + 0.3, zf - 0.29], 0x231e1e, [Math.PI / 2, 0, 0]);
  }
}

const wallsNight = [0x37343a, 0x5e2429, 0x29272b, 0x471c20, 0x4a464a];
const wallsDay = [0x6b6466, 0x8c2f31, 0x4a4648, 0xa39a98, 0x6a2427, 0x38353a];
const neonSet = [NEON.pop, NEON.glitch, NEON.acid];

/** Fileira de prédios. `detail`: 2 = frente da rua (lojas, sacadas, escadas), 1 = fundo, 0 = horizonte */
export function buildRow(seed: number, period: number, zFront: number, detail: 0 | 1 | 2, night: boolean, hMin: number, hMax: number, wMin: number, wMax: number, /** número exato de prédios (o trecho fica do tamanho que der) */ slots = 0) {
  const bag = new Bag();
  const r = seeded(seed);
  let x = 0;
  let shops = 0;
  let last = -1;
  while (slots ? bag.spots.length < slots : x < period - 0.01) {
    let w = Math.round((wMin + r() * (wMax - wMin)) / BAY) * BAY;
    if (!slots && period - x - w < wMin) w = period - x;
    const gap = detail === 2 ? 0.16 : 0.3;
    const bw = w - gap;
    const cx = x + w / 2;
    const d = 3 + r() * 1.6;
    const zf = zFront - r() * (detail === 2 ? 0.5 : 2.5);
    const h = Math.round(hMin + r() * (hMax - hMin));
    bag.spots.push({ x: cx, w: bw, zf, door: cx + bw * 0.31 });
    const pal = night ? wallsNight : wallsDay;
    let ci = (r() * pal.length) | 0;
    if (ci === last) ci = (ci + 1) % pal.length;
    last = ci;
    const color = pal[ci];
    const trim = new T.Color(color).multiplyScalar(night ? 0.55 : 0.8).getHex();
    const shop = detail === 2 ? 1.5 : 0;
    const f = walls(bag, r, cx, shop, zf, bw, h, d, color);

    // cornijas e pilastras
    bag.box("paint", bw + 0.18, 0.16, 0.2, [cx, shop + h, zf + 0.05], trim);
    if (detail > 0) for (const s of [-1, 1]) bag.box("paint", 0.16, h, 0.14, [cx + s * (bw / 2 - 0.08), shop + h / 2, zf + 0.04], trim);

    // recuo no topo (segundo volume)
    let top = shop + h;
    if (r() < 0.45) {
      const h2 = 1 + Math.round(r() * 2);
      const w2 = bw * 0.66;
      bag.box("paint", bw, 0.12, d, [cx, top + 0.04, zf - d / 2], trim);
      walls(bag, r, cx, top, zf - 0.5, w2, h2, d - 1, color);
      top += h2;
      roof(bag, r, cx, top, zf - 0.5, w2, d - 1, trim, night);
    } else roof(bag, r, cx, top, zf, bw, d, trim, night);

    // tubo de neon na arquitetura (sem placas nem textos)
    if (r() < (detail === 2 ? 0.6 : 0.35)) {
      const n = neonSet[(r() * 3) | 0];
      const p = night ? 5 : 0.9;
      if (r() < 0.5) {
        bag.cyl("neon", 0.035, 0.035, bw, [cx, shop + h - 0.16, zf + 0.19], n, [0, 0, Math.PI / 2], p, 6);
        bag.cyl("neon", 0.035, 0.035, bw, [cx, shop + h - 0.32, zf + 0.17], n, [0, 0, Math.PI / 2], p, 6);
      } else {
        const s = r() < 0.5 ? -1 : 1;
        bag.cyl("neon", 0.04, 0.04, h - 0.5, [cx + s * (bw / 2 - 0.08), shop + h / 2, zf + 0.16], n, undefined, p, 6);
      }
    }

    if (detail === 2) {
      // peitoris, sacadas e ar-condicionado em relevo de verdade
      // quem decide o que vai em cada janela é o colapso de função de onda
      const plan = collapse(f.nx, f.ny, FACADE, { left: ["-"], right: ["-"], up: ["-", "p", "s"], down: ["-", "p"] }, r);
      const pipe = night ? 0x5b4d4d : 0x888282;
      for (let j = 0; j < f.ny; j++)
        for (let i = 0; i < f.nx; i++) {
          const wx = cx - bw / 2 + (i + 0.5) * f.bw;
          const wy = shop + j * f.fh;
          bag.box("paint", f.bw * 0.76, 0.07, 0.16, [wx, wy + 0.19 * f.fh, zf + 0.07], trim);
          const tile = plan[j][i];
          if (tile.startsWith("balcony")) {
            bag.box("paint", f.bw * (tile === "balcony" ? 0.95 : 1), 0.08, 0.6, [wx, wy + 0.1, zf + 0.3], trim);
            for (let q = 0; q < 6; q++) bag.box("metal", 0.025, 0.34, 0.025, [wx - f.bw * 0.45 + q * f.bw * 0.18, wy + 0.3, zf + 0.57], 0x2c2727);
            bag.box("metal", f.bw * (tile === "balcony" ? 0.95 : 1), 0.04, 0.05, [wx, wy + 0.48, zf + 0.57], 0x2c2727);
          } else if (tile === "planter") {
            bag.box("wood", f.bw * 0.7, 0.13, 0.17, [wx, wy + 0.27, zf + 0.15], 0xee2831);
            for (let q = 0; q < 9; q++) bag.many("sprig", "paint", () => new T.IcosahedronGeometry(0.06, 0), [wx - f.bw * 0.3 + q * f.bw * 0.075, wy + 0.36 + r() * 0.06, zf + 0.13 + r() * 0.07], q % 3 ? 0x958384 : [0xff6468, 0xffc9ca, 0xf2f1f1][(r() * 3) | 0], [r() * 3, r() * 3, 0]);
          } else if (tile === "shutter") {
            for (const s of [-1, 1]) {
              bag.box("paint", f.bw * 0.17, 0.66 * f.fh, 0.05, [wx + s * f.bw * 0.4, wy + 0.53 * f.fh, zf + 0.04], trim);
              for (let q = 0; q < 5; q++) bag.box("paint", f.bw * 0.13, 0.03, 0.03, [wx + s * f.bw * 0.4, wy + (0.29 + q * 0.12) * f.fh, zf + 0.075], color, [0.5, 0, 0]);
            }
          } else if (tile === "pipe") {
            const px = wx + f.bw * 0.43;
            bag.many("pipe", "metal", () => new T.CylinderGeometry(0.045, 0.045, 1, 10), [px, wy + f.fh / 2, zf + 0.09], pipe, undefined, [1, f.fh, 1]);
            bag.many("ring", "metal", () => new T.TorusGeometry(0.055, 0.014, 6, 12).rotateX(Math.PI / 2), [px, wy + 0.1, zf + 0.09], 0x2c2727);
          } else if (tile.startsWith("stairs")) {
            // escada de incêndio: patamar, corrimão e lance inclinado
            bag.box("metal", f.bw * 0.96, 0.035, 0.5, [wx, wy + 0.1, zf + 0.27], 0x3c3131);
            for (const y of [0.28, 0.44]) bag.box("metal", f.bw * 0.96, 0.025, 0.025, [wx, wy + y, zf + 0.51], 0x3c3131);
            for (let q = 0; q < 4; q++) bag.box("metal", 0.025, 0.36, 0.025, [wx - f.bw * 0.46 + q * f.bw * 0.307, wy + 0.27, zf + 0.51], 0x3c3131);
            if (tile === "stairs") {
              const a = (j % 2 ? 1 : -1) * 0.62;
              for (const q of [0.3, 0.44]) bag.box("metal", 0.03, f.fh * 0.98, 0.03, [wx, wy + 0.1 - f.fh / 2, zf + q], 0x3c3131, [0, 0, a]);
              for (let q = 0; q < 7; q++) { const k = (q - 3) * f.fh * 0.13; bag.box("metal", 0.12, 0.02, 0.15, [wx - Math.sin(a) * k, wy + 0.1 - f.fh / 2 + Math.cos(a) * k, zf + 0.37], 0x3c3131); }
            }
          } else if (tile === "ac") {
            bag.box("metal", 0.4, 0.26, 0.26, [wx, wy + 0.06, zf + 0.15], 0xadacac);
            bag.cyl("metal", 0.09, 0.09, 0.02, [wx - 0.06, wy + 0.06, zf + 0.29], 0x2c2727, [Math.PI / 2, 0, 0]);
          }
        }
      storefront(bag, r, cx, zf, bw, trim, night, shops++);
    }
    x += w;
  }
  bag.period = x;
  return bag;
}

function storefront(bag: Bag, r: () => number, x: number, zf: number, w: number, trim: number, night: boolean, turn: number) {
  const n = [NEON.warm, NEON.glitch, NEON.warm, NEON.pop][turn % 4]; // vizinhas nunca repetem a cor
  bag.box("paint", w, 1.5, 0.3, [x, 0.75, zf - 0.32], 0x1e1818);
  for (const s of [-1, 1]) bag.box("paint", 0.24, 1.5, 0.5, [x + s * (w / 2 - 0.12), 0.75, zf - 0.12], trim);
  bag.box("paint", w, 0.2, 0.34, [x, 1.46, zf], trim);
  // vitrine acesa e porta
  const vw = w * 0.52;
  bag.box("neon", vw, 0.8, 0.03, [x - w * 0.12, 0.72, zf - 0.15], n, undefined, night ? 1.5 : 0.35);
  for (let i = 0; i <= 3; i++) bag.box("metal", 0.05, 0.86, 0.06, [x - w * 0.12 - vw / 2 + (i * vw) / 3, 0.72, zf - 0.12], 0x2c2727);
  bag.box("metal", vw + 0.1, 0.06, 0.08, [x - w * 0.12, 0.3, zf - 0.11], 0x2c2727);
  bag.box("metal", w * 0.2, 1.12, 0.06, [x + w * 0.31, 0.56, zf - 0.14], 0x3c3535);
  bag.box("neon", w * 0.12, 0.6, 0.02, [x + w * 0.31, 0.72, zf - 0.1], n, undefined, night ? 0.9 : 0.25);
  // toldo listrado, inclinado
  const st = 9;
  const c = [NEON.pop, NEON.blood, 0x322b2b][(r() * 3) | 0];
  for (let i = 0; i < st; i++) bag.box("paint", w / st, 0.05, 0.85, [x - w / 2 + (i + 0.5) * (w / st), 1.27, zf + 0.36], i % 2 ? 0xf2f1f1 : c, [0.42, 0, 0]);
}

/** Calçada da frente: poste, máquina de bebidas, vaso, banco, hidrante e grade */
export const STREET = 16;
export const LAMP_X = 5;
/** com o que dá para interagir na calçada (x dentro do trecho) */
export const MACHINE_X = 10.95;
export const BENCH_X = 14;
export const LAMP = { y: 4.32, z: -8.75, dx: -1.15 };

export function buildStreet(night: boolean) {
  const b = new Bag();
  const z = LAMP.z;
  // meio-fio pintado
  for (let i = 0; i < 16; i++) b.box("paint", 0.985, 0.13, 0.26, [i + 0.5, 0.045, -9.35], i % 2 ? 0xe2e1e1 : 0xd71d27);
  for (let i = 0; i < 8; i++) b.box("paint", 1.98, 0.13, 0.26, [i * 2 + 1, 0.045, -15.6], 0x8b8787);
  // grade
  for (let i = 0; i < 32; i++) b.many("bar", "metal", () => new T.CylinderGeometry(0.022, 0.022, 0.72, 8), [i * 0.5 + 0.25, 0.44, -9.05], 0x6a6464);
  for (const y of [0.16, 0.8]) b.cyl("metal", 0.035, 0.035, STREET, [STREET / 2, y, -9.05], y > 0.5 ? 0xd71d27 : 0x6a6464, [0, 0, Math.PI / 2], 1, 8);
  for (let i = 0; i < 4; i++) {
    b.cyl("metal", 0.07, 0.085, 1, [i * 4 + 2, 0.5, -9.05], 0x3d3737);
    b.ball("metal", 0.1, [i * 4 + 2, 1.04, -9.05], 0xfa4249);
  }
  // poste
  const x = LAMP_X;
  b.add("metal", new T.LatheGeometry([[0, 0], [0.26, 0], [0.26, 0.1], [0.2, 0.16], [0.16, 0.5], [0.1, 0.6], [0.085, 0.75], [0.06, 4.5], [0, 4.55]].map((p) => new T.Vector2(p[0], p[1])), 20), [x, 0, z], 0x4c4545);
  b.add("metal", new T.TorusGeometry(0.1, 0.035, 8, 20), [x, 0.78, z], 0xd71d27, [Math.PI / 2, 0, 0]);
  const curve = new T.CatmullRomCurve3([new T.Vector3(0, 4.35, 0), new T.Vector3(-0.2, 4.78, 0), new T.Vector3(-0.75, 4.86, 0), new T.Vector3(LAMP.dx, 4.62, 0)]);
  b.add("metal", new T.TubeGeometry(curve, 24, 0.042, 8), [x, 0, z], 0x4c4545);
  b.add("metal", new T.LatheGeometry([[0, 0.3], [0.08, 0.28], [0.13, 0.18], [0.34, 0], [0.31, 0], [0.1, 0.15]].map((p) => new T.Vector2(p[0], p[1])), 28), [x + LAMP.dx, LAMP.y, z], 0xd71d27);
  b.ball("neon", 0.17, [x + LAMP.dx, LAMP.y + 0.04, z], 0xfed5d6, night ? 11 : 1, 0.7);
  // máquina de bebidas
  vending(b, 10.35, z, 0xe7202b, 0xf0e4e4, night, 0);
  vending(b, 11.55, z, 0x938181, 0xfdeded, night, 2);
  // vaso com folhagem
  const p = 7.9;
  b.add("paint", new T.LatheGeometry([[0, 0], [0.24, 0], [0.34, 0.5], [0.38, 0.5], [0.38, 0.6], [0.32, 0.6], [0.3, 0.5], [0, 0.5]].map((q) => new T.Vector2(q[0], q[1])), 24), [p, 0, z], 0xfe9395);
  const r = seeded(33);
  for (let i = 0; i < 190; i++) {
    const a = r() * 6.283;
    const e = r() * 1.9 - 0.4;
    const l = 0.2 + Math.sqrt(r()) * 0.24;
    b.many("leaf", "paint", () => new T.SphereGeometry(0.055, 6, 4).scale(1, 0.4, 1.8), [p + Math.cos(a) * Math.cos(e) * l, 0.9 + Math.sin(e) * l * 1.05, z + Math.sin(a) * Math.cos(e) * l], [0x766868, 0x958384, 0x5e5252][i % 3], [r() * 2, a, r()]);
  }
  for (let i = 0; i < 7; i++) b.ball("paint", 0.045, [p + (r() - 0.5) * 0.55, 0.8 + r() * 0.4, z + 0.36], 0xff6468);
  // banco
  const s = 14;
  for (let i = 0; i < 4; i++) b.box("wood", 1.7, 0.05, 0.1, [s, 0.46, z - 0.06 + i * 0.13], 0xee2831);
  for (let i = 0; i < 3; i++) b.box("wood", 1.7, 0.1, 0.04, [s, 0.62 + i * 0.14, z - 0.14 - i * 0.02], 0xee2831);
  for (const q of [-0.7, 0.7]) {
    b.box("metal", 0.07, 0.95, 0.07, [s + q, 0.46, z - 0.18], 0x2c2727);
    b.box("metal", 0.07, 0.44, 0.4, [s + q, 0.22, z + 0.12], 0x2c2727);
  }
  // hidrante
  const h = 1.6;
  b.add("paint", new T.LatheGeometry([[0, 0], [0.17, 0], [0.17, 0.07], [0.11, 0.1], [0.11, 0.5], [0.14, 0.52], [0.13, 0.6], [0.06, 0.7], [0, 0.72]].map((q) => new T.Vector2(q[0], q[1])), 20), [h, 0, z], 0xd11c26);
  b.cyl("metal", 0.06, 0.06, 0.36, [h, 0.38, z], 0xfe9395, [0, 0, Math.PI / 2]);
  return b;
}

/** Máquina de bebidas: lataria rebitada, vitrine acesa, latas e painel */
function vending(b: Bag, v: number, z: number, body: number, glow: number, night: boolean, shift: number) {
  b.box("machine", 1.02, 2, 0.75, [v, 1.04, z + 0.05], body);
  b.box("machine", 1.08, 0.1, 0.8, [v, 2.08, z + 0.05], 0xf2f1f1);
  b.box("metal", 0.98, 0.1, 0.7, [v, 0.05, z + 0.05], 0x211c1c);
  b.box("metal", 0.82, 1.16, 0.03, [v - 0.08, 1.38, z + 0.43], 0x2c2727);
  b.box("neon", 0.74, 1.08, 0.02, [v - 0.08, 1.38, z + 0.445], glow, undefined, night ? 1.3 : 0.7);
  const cans = [NEON.blood, NEON.acid, 0x958383, 0x4b3f3f, NEON.pop];
  for (let j = 0; j < 3; j++) {
    b.box("metal", 0.76, 0.03, 0.12, [v - 0.08, 0.93 + j * 0.34, z + 0.5], 0xc6c6c6);
    for (let i = 0; i < 5; i++) b.many("can", "metal", () => new T.CylinderGeometry(0.055, 0.055, 0.2, 14), [v - 0.37 + i * 0.145, 1.05 + j * 0.34, z + 0.5], cans[(i + j * 2 + shift) % 5]);
  }
  b.box("metal", 0.6, 0.2, 0.05, [v - 0.08, 0.42, z + 0.43], 0x181414);
  b.box("metal", 0.11, 0.3, 0.05, [v + 0.4, 1.4, z + 0.44], 0x181414);
  b.box("neon", 0.07, 0.05, 0.01, [v + 0.4, 1.48, z + 0.47], NEON.glitch, undefined, night ? 4 : 1);
  b.ball("neon", 0.025, [v + 0.4, 1.12, z + 0.45], NEON.acid, night ? 6 : 2);
}

/** Clipmap de geometria: anéis de malha em volta da calçada, cada um com o
    dobro do tamanho e metade da resolução do anterior. Perto da câmera o chão
    tem triângulos de 12 cm; a 100 m, de 4 m. A altura vem dos mipmaps do
    ruído, na escala de cada anel (feito no vertex shader do chão). */
export const CLIP = { z: -9, half: 32, cell: 0.125, levels: 6 };
export function clipmap() {
  const pos: number[] = [];
  const cell: number[] = [];
  const idx: number[] = [];
  const n = CLIP.half;
  for (let l = 0; l < CLIP.levels; l++) {
    const s = CLIP.cell * 2 ** l;
    const base = pos.length / 3;
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        pos.push(i * s, -j * s, 0);
        cell.push(s);
      }
    const hole = l ? n / 2 - 2 : 0; // sobra de 2 células: os anéis nunca abrem fresta
    const w = 2 * n + 1;
    for (let j = -n; j < n; j++) {
      if (CLIP.z + (j + 1) * s > 2 + s) continue; // atrás da câmera
      for (let i = -n; i < n; i++) {
        if (i >= -hole && i < hole && j >= -hole && j < hole) continue;
        const a = base + (j + n) * w + i + n;
        idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setAttribute("cell", new T.Float32BufferAttribute(cell, 1));
  g.setIndex(idx);
  return g;
}
