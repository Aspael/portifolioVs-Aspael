import * as T from "three";

/* Texturas PBR procedurais: nada é baixado, tudo é calculado no navegador
   (cor, brilho próprio, normal, rugosidade/metal e ruído). */

export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ruído em 4 escalas (uma por canal), que se repete sem emenda */
export function noiseTexture(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const layer = (seed: number, base: number, octaves: number) => {
    const out = new Float32Array(size * size);
    let amp = 1;
    let sum = 0;
    for (let o = 0; o < octaves; o++) {
      const n = base << o;
      const r = seeded(seed + o * 17);
      const g = Float32Array.from({ length: n * n }, r);
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * n;
          const fy = (y / size) * n;
          const ix = Math.floor(fx);
          const iy = Math.floor(fy);
          let u = fx - ix;
          let v = fy - iy;
          u = u * u * (3 - 2 * u);
          v = v * v * (3 - 2 * v);
          const a = g[iy * n + ix];
          const b = g[iy * n + ((ix + 1) % n)];
          const c = g[((iy + 1) % n) * n + ix];
          const d = g[((iy + 1) % n) * n + ((ix + 1) % n)];
          out[y * size + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
        }
      sum += amp;
      amp *= 0.5;
    }
    return out.map((v) => v / sum);
  };
  [layer(1, 4, 5), layer(50, 8, 4), layer(90, 32, 3), layer(130, 3, 4)].forEach((l, c) => {
    for (let i = 0; i < l.length; i++) data[i * 4 + c] = l[i] * 255;
  });
  const tex = new T.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: true })!] as const;
};
const toTexture = (c: HTMLCanvasElement, srgb: boolean) => {
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  return t;
};

/** Mapa de normais a partir de um mapa de altura (tons de cinza) */
function normalFrom(ctx: CanvasRenderingContext2D, size: number, strength: number) {
  const src = ctx.getImageData(0, 0, size, size).data;
  const [c, out] = canvas(size, size);
  const img = out.createImageData(size, size);
  const h = (x: number, y: number) => src[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (h(x - 1, y) - h(x + 1, y)) * strength;
      const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
      const l = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = (dx * l * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy * l * 0.5 + 0.5) * 255;
      img.data[i + 2] = (l * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  out.putImageData(img, 0, 0);
  return toTexture(c, false);
}

export const BAYS = 8; // janelas por lado da textura de fachada

/** Fachada: 8×8 janelas. Parede de tijolo áspera; vidro liso que reflete;
    interiores acesos com cortina, luminária e móveis. */
export function facadeTextures(night: boolean, size = 512) {
  const r = seeded(night ? 11 : 12);
  const [cC, col] = canvas(size, size);
  const [cE, emi] = canvas(size, size);
  const [, hei] = canvas(size, size);
  const [cR, orm] = canvas(size, size); // G = rugosidade, B = metal
  const s = size / BAYS;

  col.fillStyle = "#cfcad2";
  col.fillRect(0, 0, size, size);
  emi.fillStyle = "#000";
  emi.fillRect(0, 0, size, size);
  hei.fillStyle = "#b4b4b4";
  hei.fillRect(0, 0, size, size);
  orm.fillStyle = "rgb(255,205,0)";
  orm.fillRect(0, 0, size, size);

  // tijolos
  const bh = size / 64;
  const bw = bh * 2;
  for (let y = 0; y < 64; y++)
    for (let x = -1; x < 32; x++) {
      const v = 178 + r() * 62;
      col.fillStyle = `rgb(${v},${v - 5},${v - 1})`;
      const px = x * bw + (y % 2) * bh;
      col.fillRect(px + 0.5, y * bh + 0.5, bw - 1, bh - 1);
      hei.fillStyle = "#cfcfcf";
      hei.fillRect(px + 0.5, y * bh + 0.5, bw - 1, bh - 1);
    }

  const lights = ["#ffd27a", "#ffc24d", "#ff5aa5", "#ffe9c4", "#6fe9ff", "#ffb347"];
  for (let j = 0; j < BAYS; j++)
    for (let i = 0; i < BAYS; i++) {
      const x = i * s + s * 0.2;
      const y = j * s + s * 0.16;
      const w = s * 0.6;
      const h = s * 0.62;
      const f = Math.max(1.5, s * 0.045);
      // moldura
      col.fillStyle = "#57505f";
      col.fillRect(x - f, y - f, w + 2 * f, h + 2 * f);
      hei.fillStyle = "#fff";
      hei.fillRect(x - f, y - f, w + 2 * f, h + 2 * f);
      orm.fillStyle = "rgb(255,110,150)";
      orm.fillRect(x - f, y - f, w + 2 * f, h + 2 * f);
      // vidro
      col.fillStyle = night ? "#15101f" : "#33465e";
      col.fillRect(x, y, w, h);
      hei.fillStyle = "#2a2a2a";
      hei.fillRect(x, y, w, h);
      orm.fillStyle = "rgb(255,16,90)";
      orm.fillRect(x, y, w, h);
      // interior aceso
      if (r() < (night ? 0.46 : 0.12)) {
        const c = lights[(r() * lights.length) | 0];
        const g = emi.createRadialGradient(x + w / 2, y + h * 0.15, 0, x + w / 2, y + h * 0.3, h);
        g.addColorStop(0, "#fff6dd");
        g.addColorStop(0.25, c);
        g.addColorStop(1, "#2a0f22");
        emi.fillStyle = g;
        emi.fillRect(x, y, w, h);
        emi.fillStyle = "rgba(20,6,24,.75)";
        const k = r();
        if (k < 0.35) {
          // cortinas
          emi.fillRect(x, y, w * 0.2, h);
          emi.fillRect(x + w * 0.8, y, w * 0.2, h);
        } else if (k < 0.6) emi.fillRect(x, y, w, h * (0.25 + r() * 0.3)); // persiana
        else if (k < 0.85) {
          // estante / planta
          emi.fillRect(x + w * 0.1, y + h * 0.62, w * 0.42, h * 0.38);
          emi.beginPath();
          emi.arc(x + w * 0.76, y + h * 0.68, w * 0.14, 0, 7);
          emi.fill();
        }
      }
      // travessas
      for (const c2 of [col, hei, emi, orm] as const) {
        c2.fillStyle = c2 === col ? "#57505f" : c2 === hei ? "#e0e0e0" : c2 === emi ? "#000" : "rgb(255,110,150)";
        c2.fillRect(x + w / 2 - f / 2, y, f, h);
        c2.fillRect(x, y + h * 0.42, w, f);
      }
    }
  return {
    map: toTexture(cC, true),
    emissiveMap: toTexture(cE, true),
    normalMap: normalFrom(hei, size, 2.2),
    ormMap: toTexture(cR, false),
  };
}

/** Lua: relevo com mares e crateras (usado como cor e como relevo) */
export function moonTexture() {
  const [c, g] = canvas(512, 256);
  const r = seeded(4);
  g.fillStyle = "#d9d0c4";
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 26; i++) {
    const x = r() * 512;
    const y = 40 + r() * 176;
    const q = 18 + r() * 40;
    const m = g.createRadialGradient(x, y, 0, x, y, q);
    m.addColorStop(0, "rgba(120,104,112,.42)");
    m.addColorStop(1, "rgba(120,104,112,0)");
    g.fillStyle = m;
    g.fillRect(x - q, y - q, q * 2, q * 2);
  }
  for (let i = 0; i < 190; i++) {
    const x = r() * 512;
    const y = 20 + r() * 216;
    const q = 1.5 + Math.pow(r(), 3) * 15;
    const m = g.createRadialGradient(x, y, 0, x, y, q);
    m.addColorStop(0, "rgba(120,106,108,.75)");
    m.addColorStop(0.72, "rgba(130,116,116,.6)");
    m.addColorStop(0.84, "rgba(255,250,240,.85)");
    m.addColorStop(1, "rgba(255,250,240,0)");
    g.fillStyle = m;
    g.beginPath();
    g.arc(x, y, q, 0, 7);
    g.fill();
  }
  return toTexture(c, true);
}
