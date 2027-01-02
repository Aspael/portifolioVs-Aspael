import * as T from "three";
import { Bag, NEON, type Kind } from "./geometry";

/* O mundo que se explora: letreiros dos prédios (um por projeto) e a sala que
   existe dentro de cada um, com telão, painéis da stack e um objeto que conta
   do que o projeto trata. */

export type Place = { /** nome do repositório */ key: string; title: string; summary: string; category: string; status: string; tone: "ia" | "rpa" | "backend" | "data"; stack: string[] };
export type Spot = { x: number; w: number; zf: number; door: number };

const TONE = { ia: NEON.pop, rpa: NEON.acid, backend: NEON.glitch, data: NEON.ok };
const css = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

/* ---------------- Ícones da stack ---------------- */
const ICON: Record<string, string> = {
  TypeScript: "typescript", NestJS: "nestjs", "Next.js": "nextdotjs", OpenRouter: "llms", Python: "python", Playwright: "playwright",
  FastAPI: "fastapi", n8n: "n8n", RAG: "rag", Vue: "vuedotjs", LLMs: "llms", "Node.js": "nodedotjs", Jupyter: "jupyter", RPA: "agents", "CI/CD": "git", CLI: "linux", LangChain: "langchain", MCP: "agents",
};
export type Icons = Map<string, HTMLImageElement>;
/** SVGs com tamanho explícito: sem isso alguns navegadores não os desenham no canvas */
export async function loadIcons(): Promise<Icons> {
  const out: Icons = new Map();
  await Promise.all(
    [...new Set(Object.values(ICON))].map(async (n) => {
      try {
        const svg = (await (await fetch(`/skills/${n}.svg`)).text()).replace("<svg ", '<svg width="128" height="128" ');
        const img = new Image();
        img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
        await img.decode();
        out.set(n, img);
      } catch {} // sem o ícone, o painel mostra só o nome
    }),
  );
  return out;
}

/** Família da fonte de título (a lista inteira: o que falta numa sai da seguinte) */
const family = () => getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "Impact";
export const loadFont = () => document.fonts.load(`64px ${family()}`).catch(() => []);

function fit(g: CanvasRenderingContext2D, text: string, max: number, size: number) {
  do g.font = `${size}px ${family()}`;
  while (g.measureText(text).width > max && (size -= 3) > 14);
  return size;
}
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number, lines: number) {
  let line = "";
  for (const w of text.split(" ")) {
    if (line && g.measureText(line + " " + w).width > max) {
      if (--lines <= 0) return g.fillText(line + "…", x, y);
      g.fillText(line, x, y);
      y += lh;
      line = w;
    } else line = line ? line + " " + w : w;
  }
  g.fillText(line, x, y);
}
function chip(g: CanvasRenderingContext2D, icons: Icons, name: string, x: number, y: number, s: number) {
  g.fillStyle = "#f2f1f1";
  g.fillRect(x, y, s, s);
  const img = icons.get(ICON[name] ?? "");
  if (img) g.drawImage(img, x + s * 0.14, y + s * 0.14, s * 0.72, s * 0.72);
  else {
    g.fillStyle = "#0c0b0b";
    g.textAlign = "center";
    fit(g, name.toUpperCase(), s * 0.84, s * 0.5);
    g.fillText(name.toUpperCase(), x + s / 2, y + s * 0.6);
    g.textAlign = "left";
  }
}

/* ---------------- Letreiros ---------------- */
const SW = 1024;
const SH = 224;

/** Um atlas só para todos os letreiros: uma textura, uma chamada de desenho */
export function createSigns(spots: Spot[], order: (i: number) => number, night: boolean) {
  const c = document.createElement("canvas");
  c.width = SW;
  c.height = SH * spots.length;
  const g = c.getContext("2d")!;
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new T.MeshBasicMaterial({ map: tex });
  mat.color.setScalar(night ? 1.25 : 0.95);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const frame = new Bag();
  spots.forEach((s, i) => {
    const w = Math.min(s.w * 0.94, 3.9);
    const h = (w * SH) / SW;
    const y = 1.6 + h / 2;
    const z = s.zf + 0.72; // à frente das sacadas
    const b = pos.length / 3;
    for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(s.x + (a * w) / 2, y + (d * h) / 2, z);
      uv.push((a + 1) / 2, 1 - (i + (1 - d) / 2) / spots.length);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    frame.box("metal", w + 0.1, h + 0.1, 0.08, [s.x, y, z - 0.05], 0x1e1818);
    for (const q of [-1, 1]) frame.box("metal", 0.05, 0.05, 0.7, [s.x + q * w * 0.4, y, z - 0.4], 0x2c2727);
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return {
    mesh: new T.Mesh(geo, mat),
    frame,
    draw(places: Place[], icons: Icons) {
      spots.forEach((_, i) => {
        const p = places[order(i)];
        const y = i * SH;
        const tone = css(TONE[p.tone]);
        g.fillStyle = "#0c0b0b";
        g.fillRect(0, y, SW, SH);
        // faixa inclinada com o número, no estilo das placas do site
        g.fillStyle = tone;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(150, y);
        g.lineTo(112, y + SH);
        g.lineTo(0, y + SH);
        g.fill();
        g.fillStyle = "#0c0b0b";
        g.font = `112px ${family()}`;
        g.textAlign = "center";
        g.fillText(String(order(i) + 1), 64, y + 150);
        g.textAlign = "left";
        g.fillStyle = "#f2f1f1";
        fit(g, p.title.toUpperCase(), 830, 96);
        g.fillText(p.title.toUpperCase(), 168, y + 98);
        p.stack.forEach((n, k) => chip(g, icons, n, 168 + k * 92, y + 124, 78));
        g.fillStyle = tone;
        g.fillRect(168 + p.stack.length * 92, y + 158, 836 - p.stack.length * 92, 10);
      });
      tex.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

/* ---------------- Salas ---------------- */
export const ROOM = { depth: 11.6, height: 5.7, length: 14, door: 1.5, code: 11.2 };

/** Objeto de cada projeto (pelo nome do repositório), em volta de x, no chão */
const PROPS: Record<string, (b: Bag, x: number, z: number, c: number, glow: number) => void> = {
  // Bookmarkk: estante cheia e um livro aberto
  "Bookmarkk": (b, x, z, c, glow) => {
    for (let j = 0; j < 4; j++) {
      b.box("wood", 2.3, 0.07, 0.5, [x, 0.35 + j * 0.55, z], 0xee2831);
      for (let i = 0; i < 12 && j < 3; i++) b.box("paint", 0.12, 0.3 + ((i * 7 + j * 3) % 4) * 0.04, 0.32, [x - 1 + i * 0.18, 0.55 + j * 0.55, z], [NEON.pop, 0x7d6d6e, NEON.acid, 0x958384, 0xf2f1f1][(i + j * 2) % 5], [0, 0, i % 6 === 5 ? 0.18 : 0]);
    }
    for (const s of [-1, 1]) {
      b.box("wood", 0.08, 2, 0.5, [x + s * 1.15, 1, z], 0xb21d24);
      b.box("paint", 0.5, 0.05, 0.62, [x + s * 0.24, 2.3, z], 0xf2f1f1, [0.35, 0, s * 0.22]);
    }
    b.box("neon", 0.06, 0.02, 0.6, [x, 2.28, z + 0.02], c, [0.35, 0, 0], glow);
  },
  // Portal da Transparência: lupa sobre pilhas de moedas
  "rpa-portal-transparencia": (b, x, z, c, glow) => {
    [3, 6, 9, 5].forEach((n, i) => {
      for (let k = 0; k < n; k++) b.cyl("metal", 0.2, 0.2, 0.07, [x - 0.8 + i * 0.5, 0.04 + k * 0.085, z], 0xffc0c1, undefined, 1, 20);
    });
    b.add("metal", new T.TorusGeometry(0.62, 0.07, 10, 36), [x + 0.1, 1.55, z + 0.3], 0xd6d5d5);
    b.add("neon", new T.TorusGeometry(0.53, 0.02, 6, 36), [x + 0.1, 1.55, z + 0.3], c, undefined, glow);
    b.cyl("wood", 0.07, 0.09, 0.9, [x + 0.86, 0.79, z + 0.3], 0xb21d24, [0, 0, Math.PI / 4]);
  },
  // Between Them: quatro agentes em volta da mesa, cada um com seu voto
  "between-them-entre-eles-": (b, x, z, c, glow) => {
    b.cyl("wood", 0.95, 0.95, 0.1, [x, 0.72, z], 0xee2831, undefined, 1, 32);
    b.cyl("metal", 0.1, 0.3, 0.7, [x, 0.35, z], 0x3d3737);
    [NEON.pop, NEON.glitch, NEON.acid, NEON.ok].forEach((k, i) => {
      const a = 0.5 + (i * Math.PI) / 2;
      const px = x + Math.cos(a) * 1.25;
      const pz = z + Math.sin(a) * 0.75;
      b.cyl("paint", 0.13, 0.27, 0.8, [px, 0.6, pz], k);
      b.ball("paint", 0.23, [px, 1.2, pz], 0xf2f1f1);
      for (const s of [-0.08, 0.08]) b.ball("neon", 0.035, [px + s, 1.23, pz + 0.21], k, glow);
      b.box("neon", 0.2, 0.26, 0.02, [px, 1.68, pz], k, undefined, glow * 0.5);
    });
    b.ball("neon", 0.12, [x, 0.95, z], c, glow);
  },
  // Validação de dados: portal que só deixa passar os cubos certos
  "DATA-VALIDATION-API": (b, x, z, c, glow) => {
    for (const s of [-1, 1]) b.box("machine", 0.28, 2.1, 0.6, [x + s * 0.75, 1.05, z], 0x736768);
    b.box("machine", 1.8, 0.3, 0.6, [x, 2.2, z], 0x736768);
    b.box("neon", 1.2, 0.04, 0.04, [x, 1.95, z + 0.2], c, undefined, glow);
    b.box("metal", 3, 0.2, 0.55, [x, 0.3, z], 0x2c2727);
    [NEON.ok, NEON.ok, NEON.blood].forEach((k, i) => b.box("paint", 0.4, 0.4, 0.4, [x + 1.1 - i * 1.1, 0.62, z], k));
    b.box("neon", 0.1, 0.34, 0.03, [x - 0.1, 2.24, z + 0.32], NEON.ok, [0, 0, 0.8], glow);
    b.box("neon", 0.1, 0.58, 0.03, [x + 0.14, 2.3, z + 0.32], NEON.ok, [0, 0, -0.7], glow);
  },
  // Web Doctor: cruz e monitor de batimentos
  "web-doctor": (b, x, z, c, glow) => {
    b.box("machine", 1.9, 1.25, 0.25, [x, 1.25, z], 0xd9d9d9);
    b.box("metal", 1.66, 1, 0.03, [x, 1.28, z + 0.13], 0x130e0e);
    [0, 0, 0.35, -0.3, 0.12, 0, 0].reduce((y0, y1, i) => {
      const dx = 0.25;
      b.box("neon", Math.hypot(dx, y1 - y0), 0.035, 0.02, [x - 0.75 + i * dx, 1.28 + (y0 + y1) / 2, z + 0.16], NEON.ok, [0, 0, Math.atan2(y1 - y0, dx)], glow);
      return y1;
    }, 0);
    b.cyl("metal", 0.08, 0.5, 0.62, [x, 0.31, z], 0x3d3737);
    b.box("neon", 0.56, 0.18, 0.1, [x, 2.35, z], NEON.blood, undefined, glow);
    b.box("neon", 0.18, 0.56, 0.1, [x, 2.35, z], NEON.blood, undefined, glow);
  },
  // Detector de phishing: o envelope no anzol
  "DETECTOR_PHISHING": (b, x, z, c, glow) => {
    b.cyl("metal", 0.02, 0.02, 2.6, [x, 4, z], 0xd6d5d5, undefined, 1, 6);
    b.cyl("metal", 0.05, 0.05, 1, [x, 2.3, z], 0xd6d5d5, undefined, 1, 10);
    b.add("metal", new T.TorusGeometry(0.34, 0.05, 10, 28, Math.PI), [x - 0.34, 1.8, z], 0xd6d5d5, [0, 0, Math.PI]);
    b.add("metal", new T.ConeGeometry(0.1, 0.28, 10), [x - 0.68, 1.9, z], 0xd6d5d5);
    b.box("paint", 1.3, 0.85, 0.08, [x - 0.3, 1.15, z + 0.1], 0xf2f1f1, [0, 0, 0.12]);
    for (const s of [-1, 1]) b.box("paint", 0.78, 0.04, 0.03, [x - 0.33 + s * 0.3, 1.32 + s * 0.03, z + 0.16], NEON.blood, [0, 0, s * 0.62 + 0.12]);
    b.ball("neon", 0.11, [x - 0.3, 1.12, z + 0.18], c, glow);
  },
  // NEAR ML ETL: extrair, transformar, carregar
  "NEAR-ml-etl": (b, x, z, c, glow) => {
    [NEON.pop, NEON.acid, NEON.ok].forEach((k, i) => {
      const px = x - 1.05 + i * 1.05;
      b.cyl("machine", 0.36, 0.36, 1.3, [px, 0.75, z], 0x9d9697, undefined, 1, 24);
      b.ball("machine", 0.36, [px, 1.4, z], 0x9d9697, 1, 0.5);
      b.cyl("neon", 0.37, 0.37, 0.07, [px, 0.5 + i * 0.25, z], k, undefined, glow, 24);
      if (i < 2) b.cyl("metal", 0.07, 0.07, 0.5, [px + 0.52, 1.1, z], 0xd71d27, [0, 0, Math.PI / 2]);
    });
    b.ball("neon", 0.08, [x, 1.72, z], c, glow);
  },
  // Notas fiscais: a impressora cospe a nota
  "NOTA-FISCAL_AUTOMA-O": (b, x, z, c, glow) => {
    b.box("machine", 1.7, 0.7, 0.9, [x, 0.95, z], 0x928b8b);
    b.box("metal", 1.5, 0.6, 0.7, [x, 0.3, z], 0x2c2727);
    b.box("metal", 1.2, 0.05, 0.1, [x, 1.31, z], 0x130e0e);
    b.box("paint", 1, 1.3, 0.02, [x, 1.9, z + 0.04], 0xf2f1f1, [-0.12, 0, 0]);
    for (let i = 0; i < 6; i++) b.box("metal", i === 5 ? 0.35 : 0.74, 0.045, 0.01, [x - (i === 5 ? 0.19 : 0), 2.35 - i * 0.16, z + 0.02 + i * 0.02], i === 0 ? 0xd71d27 : 0x3d3737, [-0.12, 0, 0]);
    b.ball("neon", 0.05, [x + 0.68, 1.15, z + 0.46], c, glow);
  },
  // Repo Testers: bancada de laboratório
  "repo-testers": (b, x, z, c, glow) => {
    b.box("wood", 2.5, 0.09, 0.8, [x, 0.85, z], 0xee2831);
    for (const s of [-1, 1]) b.box("metal", 0.08, 0.85, 0.7, [x + s * 1.1, 0.42, z], 0x2c2727);
    [NEON.pop, NEON.glitch, NEON.ok].forEach((k, i) => {
      const px = x - 0.8 + i * 0.8;
      b.add("neon", new T.ConeGeometry(0.27, 0.42, 20), [px, 1.12, z], k, undefined, glow * 0.45);
      b.cyl("metal", 0.07, 0.07, 0.36, [px, 1.42, z], 0xd6d5d5);
      for (let q = 0; q < 3; q++) b.ball("neon", 0.05 - q * 0.01, [px + (q % 2 ? 0.07 : -0.05), 1.75 + q * 0.2, z], k, glow);
    });
    b.box("neon", 2.3, 0.03, 0.03, [x, 0.78, z + 0.41], c, undefined, glow);
  },
  // ENEM Bahia: gráfico de barras em 3D e pilha de provas
  "enem_bahia_analise-de-dados": (b, x, z, c, glow) => {
    b.box("machine", 2.5, 0.14, 0.8, [x, 0.07, z], 0x736768);
    [0.6, 1, 0.8, 1.5, 2].forEach((h, i) => b.box("paint", 0.34, h, 0.34, [x - 0.9 + i * 0.45, 0.14 + h / 2, z], [NEON.pop, NEON.glitch, NEON.acid, 0xa57e7f, NEON.ok][i]));
    b.box("neon", 2.1, 0.04, 0.04, [x, 1.75, z + 0.2], c, [0, 0, 0.62], glow);
    for (let i = 0; i < 5; i++) b.box("paint", 0.5, 0.05, 0.66, [x + 1.65, 0.05 + i * 0.06, z + 0.1], i % 2 ? 0xefdfe0 : 0xf2f1f1, [0, i * 0.2, 0]);
  },
  // SOLID: cinco pilares sustentam o mesmo teto
  "SOLID": (b, x, z, c, glow) => {
    b.box("paint", 3, 0.2, 0.9, [x, 0.1, z], 0xd6d5d5);
    b.box("paint", 3, 0.24, 0.9, [x, 2.2, z], 0xd6d5d5);
    b.add("paint", new T.CylinderGeometry(0.01, 1.65, 0.6, 4, 1).rotateY(Math.PI / 4).scale(1.28, 1, 0.36), [x, 2.62, z], 0xd6d5d5);
    [NEON.pop, NEON.acid, NEON.glitch, NEON.ok, 0xa57e7f].forEach((k, i) => {
      const px = x - 1.2 + i * 0.6;
      b.cyl("paint", 0.15, 0.17, 1.9, [px, 1.14, z], 0xf2f1f1);
      b.cyl("neon", 0.18, 0.18, 0.06, [px, 0.4, z], k, undefined, glow);
    });
    b.box("neon", 2.8, 0.03, 0.03, [x, 2.2, z + 0.47], c, undefined, glow);
  },
  // Neurix: placa de vídeo com os neurônios acesos em cima
  Neurix: (b, x, z, c, glow) => {
    b.box("machine", 2.7, 1, 0.34, [x, 0.75, z], 0x736768);
    b.box("metal", 2.9, 0.12, 0.4, [x, 0.19, z], 0x2c2727);
    for (const s of [-0.68, 0.68]) {
      b.add("neon", new T.TorusGeometry(0.4, 0.03, 8, 32), [x + s, 0.77, z + 0.19], c, undefined, glow);
      for (let i = 0; i < 6; i++) b.box("metal", 0.32, 0.1, 0.03, [x + s + Math.cos(i * 1.047) * 0.2, 0.77 + Math.sin(i * 1.047) * 0.2, z + 0.19], 0x130e0e, [0, 0, i * 1.047 + 0.4]);
    }
    const layers = [[1.65, 2.25], [1.45, 1.95, 2.45], [1.65, 2.25]];
    layers.forEach((ys, i) => {
      const px = x - 0.85 + i * 0.85;
      ys.forEach((y) => {
        b.ball("neon", 0.11, [px, y, z], [NEON.pop, NEON.acid, NEON.glitch][i], glow);
        for (const y2 of layers[i + 1] ?? []) b.box("metal", Math.hypot(0.85, y2 - y), 0.025, 0.025, [px + 0.425, (y + y2) / 2, z], 0xd6d5d5, [0, 0, Math.atan2(y2 - y, 0.85)]);
      });
    });
  },
  // Paradgma: o celular que comanda o computador
  ParadgmaControll: (b, x, z, c, glow) => {
    b.box("machine", 1.7, 1.15, 0.12, [x - 0.65, 1.35, z], 0x3d3737);
    b.box("neon", 1.54, 0.99, 0.02, [x - 0.65, 1.35, z + 0.07], 0x7d6d6e, undefined, glow * 0.3);
    b.box("metal", 0.14, 0.7, 0.1, [x - 0.65, 0.5, z - 0.04], 0x2c2727);
    b.box("metal", 0.8, 0.06, 0.5, [x - 0.65, 0.13, z], 0x2c2727);
    for (let i = 0; i < 3; i++) b.box("neon", 0.9 - i * 0.24, 0.05, 0.02, [x - 0.9 - i * 0.12, 1.6 - i * 0.2, z + 0.09], 0xf2f1f1, undefined, glow * 0.4);
    b.box("machine", 0.86, 1.7, 0.12, [x + 1, 1.05, z + 0.35], 0x1e1818, [0, -0.25, 0]);
    b.box("neon", 0.74, 1.48, 0.02, [x + 0.985, 1.05, z + 0.42], c, [0, -0.25, 0], glow * 0.35);
    b.add("metal", new T.TorusGeometry(0.2, 0.035, 8, 28), [x + 0.97, 1.3, z + 0.45], 0xf2f1f1, [0, -0.25, 0]);
    for (let i = 1; i < 4; i++) b.add("neon", new T.TorusGeometry(i * 0.17, 0.025, 6, 20, 1.6), [x + 0.95, 2.05, z + 0.3], NEON.glitch, [0, 0, 0.77], glow);
  },
  // SteamMLChain: controle de videogame e os quatro agentes
  SteamMLChain: (b, x, z, c, glow) => {
    b.box("paint", 1.7, 0.66, 0.36, [x, 1, z], 0x443a3b);
    for (const s of [-1, 1]) {
      b.ball("paint", 0.44, [x + s * 0.85, 0.94, z], 0x443a3b);
      b.cyl("paint", 0.25, 0.17, 0.75, [x + s * 1.05, 0.55, z], 0x443a3b, [0, 0, s * 0.35]);
      b.cyl("metal", 0.14, 0.17, 0.14, [x + s * 0.36, 0.86, z + 0.22], 0x181414, [Math.PI / 2, 0, 0]);
    }
    for (const q of [0, Math.PI / 2]) b.box("metal", 0.36, 0.11, 0.06, [x - 0.84, 1.1, z + 0.4], 0xf2f1f1, [0, 0, q]);
    [[0, 0.13], [0.13, 0], [0, -0.13], [-0.13, 0]].forEach(([a, d], i) => b.ball("neon", 0.055, [x + 0.84 + a, 1.1 + d, z + 0.42], [NEON.acid, NEON.blood, NEON.ok, NEON.glitch][i], glow));
    [NEON.pop, NEON.acid, NEON.glitch, NEON.ok].forEach((k, i) => {
      const px = x - 0.9 + i * 0.6;
      const y = 2 + Math.sin(i * 1.05) * 0.25;
      b.ball("neon", 0.14, [px, y, z], k, glow);
      b.add("metal", new T.TorusGeometry(0.22, 0.02, 6, 24), [px, y, z], 0xd6d5d5, [1.2, 0.3, 0]);
    });
    b.box("neon", 0.5, 0.04, 0.03, [x, 1.16, z + 0.19], c, undefined, glow);
  },
  // ML-SteamCost: árvore de decisão (Random Forest)
  "ML-STEAMCOST": (b, x, z, c, glow) => {
    b.cyl("wood", 0.1, 0.18, 0.7, [x, 0.35, z], 0xb21d24);
    const row = [[0], [-0.75, 0.75], [-1.15, -0.4, 0.4, 1.15]];
    row.forEach((xs, j) =>
      xs.forEach((dx, i) => {
        const y = 0.85 + j * 0.72;
        b.box(j === 2 ? "paint" : "machine", 0.44, 0.34, 0.3, [x + dx, y, z], j === 2 ? [NEON.ok, NEON.blood, NEON.ok, NEON.acid][i] : 0x736768);
        if (j) {
          const from = row[j - 1][i >> 1];
          const h = 0.72;
          b.box("neon", 0.035, Math.hypot(h, dx - from) - 0.3, 0.03, [x + (dx + from) / 2, y - h / 2, z], c, [0, 0, -Math.atan2(dx - from, h)], glow);
        }
      }),
    );
  },
  // GrammatikLint: a coruja do projeto, em cima dos livros
  GrammatikLint: (b, x, z, c, glow) => {
    [NEON.pop, 0x7d6d6e, NEON.acid].forEach((k, i) => {
      b.box("paint", 1.7 - i * 0.14, 0.2, 1, [x + (i % 2) * 0.08, 0.1 + i * 0.22, z], k);
      b.box("paint", 1.6 - i * 0.14, 0.13, 0.94, [x + (i % 2) * 0.08 + 0.02, 0.1 + i * 0.22, z + 0.05], 0xf2f1f1);
    });
    b.ball("wood", 0.6, [x, 1.25, z], 0xee2831, 1, 1.15);
    b.ball("paint", 0.42, [x, 1.1, z + 0.27], 0xf8d7d8, 1, 1.1);
    b.ball("wood", 0.5, [x, 1.95, z], 0xee2831, 1, 0.85);
    for (const s of [-1, 1]) {
      b.cyl("paint", 0.21, 0.21, 0.06, [x + s * 0.2, 2, z + 0.43], 0xf2f1f1, [Math.PI / 2, 0, 0], 1, 24);
      b.cyl("metal", 0.1, 0.1, 0.04, [x + s * 0.19, 2, z + 0.48], 0x0c0b0b, [Math.PI / 2, 0, 0], 1, 20);
      b.ball("neon", 0.03, [x + s * 0.19 + 0.04, 2.05, z + 0.51], c, glow);
      b.add("wood", new T.ConeGeometry(0.13, 0.32, 8), [x + s * 0.32, 2.42, z], 0xb21d24, [0, 0, -s * 0.3]);
      b.ball("wood", 0.26, [x + s * 0.56, 1.25, z], 0xb21d24, 1, 1.7);
    }
    b.add("paint", new T.ConeGeometry(0.09, 0.2, 8), [x, 1.86, z + 0.5], 0xfe9c9d, [Math.PI, 0, 0]);
  },
};

const TW = 1024;
const SCREEN = 576;

export function createRoom(mats: Record<Kind, T.Material>, night: boolean, narrow: boolean) {
  const group = new T.Group();
  const shell = new Bag();
  const bag = new Bag();
  const { depth: D, height: H, length: L } = ROOM;
  const glow = night ? 4 : 2;
  let tone: Place["tone"] = "ia";

  const c = document.createElement("canvas");
  c.width = c.height = TW;
  const g = c.getContext("2d")!;
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new T.MeshBasicMaterial({ map: tex });
  mat.color.setScalar(night ? 1.1 : 1);
  const geos: T.BufferGeometry[] = [];
  /** Recorte da textura (em pixels) num retângulo da parede */
  const poster = (w: number, h: number, x: number, y: number, z: number, px: [number, number, number, number]) => {
    const p = new T.PlaneGeometry(w, h).translate(x, y, z);
    const uv = p.attributes.uv as T.BufferAttribute;
    for (let i = 0; i < 4; i++) uv.setXY(i, (px[0] + uv.getX(i) * px[2]) / TW, 1 - (px[1] + (1 - uv.getY(i)) * px[3]) / TW);
    geos.push(p);
    group.add(new T.Mesh(p, mat));
  };

  const build = (p: Place) => {
    tone = p.tone;
    const k = TONE[tone];
    const wall = new T.Color(k).lerp(new T.Color(night ? 0x2e2222 : 0xb8b1b1), night ? 0.9 : 0.78).getHex();
    const trim = night ? 0x1e1818 : 0x8e8282;
    // casca: piso, paredes, teto
    for (let i = 0; i < 18; i++) shell.box("wood", L + 0.2, 0.06, 0.66, [L / 2, -0.03, -D + 0.33 + i * 0.67], i % 2 ? 0xcf2f35 : 0xb6282e);
    // em ladrilhos, para o relevo da pintura não esticar
    for (let i = 0; i < 40; i++) shell.box("paint", L / 10, H / 4, 0.2, [(i % 10 + 0.5) * (L / 10), (Math.floor(i / 10) + 0.5) * (H / 4), -D - 0.1], wall);
    shell.box("wood", L, 0.95, 0.06, [L / 2, 0.48, -D + 0.03], 0x8c2427);
    shell.box("paint", L, 0.1, 0.12, [L / 2, 0.98, -D + 0.05], trim);
    for (const s of [0, 1]) shell.box("paint", 0.2, H, D + 2, [s * L + (s ? 0.1 : -0.1), H / 2, -D / 2 + 1], wall);
    shell.box("paint", L, 0.2, D + 2, [L / 2, H + 0.1, -D / 2 + 1], trim);
    for (const y of [0.16, 0.34]) shell.cyl("neon", 0.03, 0.03, L, [L / 2, H - y, -D + 0.12], y < 0.3 ? k : NEON.warm, [0, 0, Math.PI / 2], glow, 6);

    // porta de saída
    const d = ROOM.door;
    bag.box("wood", 1.5, 2.9, 0.12, [d, 1.45, -D + 0.08], 0x8c2427);
    bag.box("metal", 1.2, 2.65, 0.08, [d, 1.33, -D + 0.14], 0x3c3535);
    bag.box("neon", 0.75, 0.9, 0.02, [d, 1.95, -D + 0.19], NEON.warm, undefined, glow * 0.35);
    bag.ball("metal", 0.07, [d + 0.45, 1.25, -D + 0.24], 0xffc0c1);
    bag.box("neon", 1.5, 0.05, 0.05, [d, 2.98, -D + 0.16], NEON.ok, undefined, glow);

    // telão com o projeto
    const sw = narrow ? 2.9 : 4.7;
    const sh = (sw * SCREEN) / TW;
    const sx = narrow ? 2.7 : 5.3;
    const sy = narrow ? 4.05 : 3.35;
    bag.box("metal", sw + 0.24, sh + 0.24, 0.12, [sx, sy, -D + 0.1], 0x130e0e);
    for (const s of [-1, 1]) bag.box("neon", sw + 0.24, 0.035, 0.04, [sx, sy + s * (sh / 2 + 0.13), -D + 0.16], k, undefined, glow);
    poster(sw, sh, sx, sy, -D + 0.17, [0, 0, TW, SCREEN]);

    // painéis da stack, um por tecnologia
    const n = p.stack.length;
    const s = narrow ? 1.15 : 1.3;
    const px0 = sx + sw / 2 + 0.45 + s / 2;
    for (let i = 0; i < n; i++) {
      const x = px0 + (i % 3) * (s + 0.25);
      const y = (n > 3 ? 4.15 : 3.5) - Math.floor(i / 3) * (s + 0.25);
      bag.box("metal", s + 0.12, s + 0.12, 0.1, [x, y, -D + 0.09], 0x130e0e);
      bag.box("neon", s + 0.12, 0.035, 0.04, [x, y - s / 2 - 0.05, -D + 0.15], k, undefined, glow);
      poster(s, s, x, y, -D + 0.16, [i * 204, SCREEN + 8, 200, 200]);
    }

    // objeto do projeto, num tablado iluminado
    const ox = narrow ? 8.4 : 9.2;
    bag.cyl("metal", 1.9, 2, 0.1, [ox, 0.05, -D + 2], 0x2c2727, undefined, 1, 40);
    bag.add("neon", new T.TorusGeometry(1.92, 0.025, 6, 64), [ox, 0.11, -D + 2], k, [Math.PI / 2, 0, 0], glow);
    const obj = new Bag();
    (PROPS[p.key] ?? PROPS.Bookmarkk)(obj, 0, 0, k, glow);
    const o = obj.build(mats);
    o.position.set(ox, 0.1, -D + 2);

    // terminal: abre o código no GitHub
    const t = ROOM.code + 1;
    bag.box("machine", 0.9, 1.05, 0.6, [t, 0.52, -D + 0.9], 0x736768);
    bag.box("metal", 1, 0.7, 0.1, [t, 1.45, -D + 0.85], 0x130e0e, [-0.15, 0, 0]);
    bag.box("neon", 0.84, 0.54, 0.02, [t, 1.45, -D + 0.92], NEON.glitch, [-0.15, 0, 0], glow * 0.3);
    for (let i = 0; i < 4; i++) bag.box("metal", 0.5 - (i % 2) * 0.18, 0.04, 0.02, [t - 0.1 - (i % 2) * 0.09, 1.62 - i * 0.11, -D + 0.96 + i * 0.015], 0x0c0b0b, [-0.15, 0, 0]);

    const sg = shell.build(mats);
    sg.children.forEach((m) => (m.castShadow = false)); // o teto não pode tapar a luz da sala
    group.add(sg, bag.build(mats), o);
  };

  return {
    group,
    build,
    draw(p: Place, icons: Icons) {
      const k = css(TONE[p.tone]);
      g.fillStyle = "#0c0b0b";
      g.fillRect(0, 0, TW, TW);
      g.fillStyle = k;
      g.globalAlpha = 0.1;
      for (let y = 0; y < SCREEN; y += 8) g.fillRect(0, y, TW, 2);
      g.globalAlpha = 1;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(660, 0);
      g.lineTo(620, 74);
      g.lineTo(0, 74);
      g.fill();
      g.fillStyle = "#0c0b0b";
      // pequeno demais para a fonte de título: usa a de texto
      let cs = 38;
      do g.font = `700 ${cs}px 'M PLUS 1p', 'Segoe UI', sans-serif`;
      while (g.measureText(`${p.category} · ${p.status}`).width > 550 && (cs -= 2) > 20);
      g.fillText(`${p.category} · ${p.status}`, 40, 52);
      g.fillStyle = "#f2f1f1";
      const s = fit(g, p.title.toUpperCase(), 944, 124);
      g.fillText(p.title.toUpperCase(), 40, 100 + s);
      g.fillStyle = k;
      g.fillRect(40, 124 + s, 200, 10);
      g.fillStyle = "#f2f1f1";
      g.font = "700 38px 'M PLUS 1p', 'Segoe UI', sans-serif";
      wrap(g, p.summary, 40, 184 + s, 944, 50, 6);
      p.stack.slice(0, 5).forEach((n, i) => {
        const x = i * 204;
        const y = SCREEN + 8;
        g.fillStyle = "#f2f1f1";
        g.fillRect(x, y, 200, 200);
        chip(g, icons, n, x + 30, y, 140);
        g.fillStyle = k;
        g.fillRect(x, y + 146, 200, 54);
        g.fillStyle = "#0c0b0b";
        g.textAlign = "center";
        fit(g, n, 184, 38);
        g.fillText(n, x + 100, y + 186);
        g.textAlign = "left";
      });
      tex.needsUpdate = true;
    },
    dispose() {
      group.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
      mat.dispose();
      tex.dispose();
    },
  };
}
