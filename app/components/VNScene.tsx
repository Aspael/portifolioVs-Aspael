"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useLang } from "./LanguageProvider";
import type { Lang } from "../data";

/* ============================================================
   Cena de visual novel da seção inicial.

   Camadas (de trás para frente), cada uma com sua profundidade
   para o parallax do mouse:
     céu (estrelas / nuvens e pássaros) → lua ou sol → cidade distante
     → cidade próxima + letreiros → terraço → partículas → personagem → efeitos

   Dia ou noite segue o horário de Manaus: noite das 18h às 6h.
   (Para testar: adicione ?vn=dia ou ?vn=noite no endereço.)

   `beat` é o índice da fala atual da caixa de diálogo: cada fala
   "aciona" um elemento da cena (hologramas, janela de código, cartões...).
   `talking` fica true enquanto a fala está sendo digitada.

   Tudo que é "aleatório" vem de um gerador com semente fixa, então o
   HTML do servidor e o do navegador são idênticos.
   ============================================================ */

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = 1600;
const H = 600;
const NIGHT_FROM = 18; // 18:00
const DAY_FROM = 6; // 06:00

type Rect = { x: number; y: number; w: number; h: number };
type Win = Rect & { c: string; blink?: number };

function buildCity(seed: number, minH: number, maxH: number, minW: number, maxW: number, litChance: number) {
  const r = seeded(seed);
  const blocks: Rect[] = [];
  const tops: Rect[] = []; // antenas e caixas d'água nos telhados
  const wins: Win[] = [];
  let x = -30;
  while (x < W + 30) {
    const w = Math.round(minW + r() * (maxW - minW));
    const h = Math.round(minH + r() * (maxH - minH));
    const y = H - h;
    blocks.push({ x, y, w, h });
    const roof = r();
    if (roof < 0.25) tops.push({ x: x + Math.round(w * 0.6), y: y - 46, w: 3, h: 46 });
    else if (roof < 0.4) tops.push({ x: x + 10, y: y - 14, w: Math.round(w * 0.35), h: 14 });

    // janelas acesas (só as acesas são desenhadas)
    for (let wy = y + 14; wy < H - 12; wy += 18) {
      for (let wx = x + 8; wx < x + w - 10; wx += 14) {
        if (r() > litChance) continue;
        const k = r();
        const c = k < 0.5 ? "var(--color-acid)" : k < 0.8 ? "var(--color-pop)" : "var(--color-paper)";
        wins.push({ x: wx, y: wy, w: 6, h: 9, c, blink: r() < 0.07 ? Math.round(r() * 80) / 10 : undefined });
      }
    }
    x += w + Math.round(r() * 8);
  }
  return { blocks, tops, wins };
}

const far = buildCity(7, 120, 300, 40, 110, 0.05);
const near = buildCity(21, 170, 380, 70, 150, 0.2);

// Estrelas: x %, y %, tamanho, pisca?
const stars = (() => {
  const r = seeded(99);
  return Array.from({ length: 48 }, () => ({
    x: Math.round(r() * 1000) / 10,
    y: Math.round(r() * 520) / 10,
    s: r() < 0.2 ? 3 : 2,
    d: r() < 0.35 ? Math.round(r() * 60) / 10 : undefined,
  }));
})();

// Nuvens (dia): altura %, escala, duração, atraso
const clouds = (() => {
  const r = seeded(42);
  return Array.from({ length: 6 }, (_, i) => ({
    y: 6 + Math.round(r() * 36),
    s: 0.6 + Math.round(r() * 80) / 100,
    dur: 70 + Math.round(r() * 60),
    delay: -Math.round((i / 6) * 120 + r() * 15),
  }));
})();

// Pássaros (dia)
const birds = [
  { y: 14, s: 1, dur: 22, delay: -4 },
  { y: 18, s: 0.75, dur: 22, delay: -4.6 },
  { y: 11, s: 0.6, dur: 22, delay: -5.1 },
  { y: 30, s: 0.85, dur: 31, delay: -18 },
];

// Partículas de "dados" subindo
const bits = (() => {
  const r = seeded(5);
  const colors = ["var(--color-pop)", "var(--color-acid)", "var(--color-paper)", "var(--color-glitch)"];
  return Array.from({ length: 18 }, (_, i) => ({
    x: Math.round(r() * 1000) / 10,
    size: 3 + Math.round(r() * 5),
    dur: 9 + Math.round(r() * 90) / 10,
    delay: -Math.round(r() * 180) / 10,
    drift: Math.round((r() - 0.5) * 160),
    c: colors[i % colors.length],
    front: r() < 0.3,
  }));
})();

const layer = (depth: number) => ({ "--d": depth }) as CSSProperties;

function City({ data, className }: { data: ReturnType<typeof buildCity>; className: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" className={className} aria-hidden>
      <g className="vn-city-body">
        {data.blocks.map((b, i) => (
          <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} />
        ))}
        {data.tops.map((b, i) => (
          <rect key={`t${i}`} x={b.x} y={b.y} width={b.w} height={b.h} />
        ))}
      </g>
      <g className="vn-wins">
        {data.wins.map((w, i) => (
          <rect
            key={i}
            x={w.x}
            y={w.y}
            width={w.w}
            height={w.h}
            fill={w.c}
            className={w.blink !== undefined ? "vn-win-blink" : undefined}
            style={w.blink !== undefined ? { animationDelay: `${w.blink}s` } : undefined}
            opacity={0.85}
          />
        ))}
      </g>
    </svg>
  );
}

/* ---------------- Personagem ----------------
   Sprite "bust-up" em estilo anime: cabelo cacheado escuro, pele parda,
   bigode fino e cavanhaque, jaqueta preta de gola alta com botões de pressão.
   A silhueta (mesmas formas, numa cor só) é pintada atrás, deslocada,
   como luz de contorno. */

const SKIN = "#b47a58";
const SKIN_SHADE = "#8d5a3e";
const HAIR = "#1d1310";
const HAIR_HI = "#4a3026";

type Curl = [number, number, number];
const round1 = (n: number) => Math.round(n * 10) / 10;

// Cabelo cacheado: um volume escuro atrás da cabeça, uma borda de cachos em volta
// e cachos pequenos e bem juntos por cima (como cachos fechados de verdade).
const HAIR_MASS = { cx: 160, cy: 122, rx: 64, ry: 58 };
const { backCurls, frontCurls } = (() => {
  const r = seeded(314);
  const back: Curl[] = [];
  for (let a = 150; a <= 390; a += 11) {
    const rad = (a * Math.PI) / 180;
    back.push([round1(160 + Math.cos(rad) * 64), round1(122 + Math.sin(rad) * 58), round1(10 + r() * 3)]);
  }
  const front: Curl[] = [];
  let row = 0;
  for (let y = 70; y <= 158; y += 9.5, row++) {
    for (let x = 98 + (row % 2) * 5.5; x <= 222; x += 11) {
      const inMass = ((x - 160) / 62) ** 2 + ((y - 120) / 55) ** 2 <= 0.95;
      // linha do cabelo: na testa até ~y 126; nas laterais desce até as costeletas
      const aboveHairline = y <= 126 || Math.abs(x - 160) > 44;
      if (!inMass || !aboveHairline) continue;
      front.push([round1(x + (r() - 0.5) * 3), round1(y + (r() - 0.5) * 3), round1(7.5 + r() * 2.2)]);
    }
  }
  return { backCurls: back, frontCurls: front };
})();
const FACE = "M113 150 Q111 200 128 222 Q145 244 160 250 Q175 244 192 222 Q209 200 207 150 Q207 112 160 108 Q113 112 113 150 Z";
const BODY = "M10 420 C20 344 66 304 122 294 L198 294 C254 304 300 344 310 420 Z";
const NECK = "M140 222 L140 290 Q160 302 180 290 L180 222 Z";

function Silhouette() {
  return (
    <>
      <path d={BODY} />
      <path d={NECK} />
      <path d={FACE} />
      <ellipse cx="111" cy="182" rx="9" ry="15" />
      <ellipse cx="209" cy="182" rx="9" ry="15" />
      <ellipse {...HAIR_MASS} />
      {[...backCurls, ...frontCurls].map(([cx, cy, r], i) => (
        <circle key={i} cx={cx} cy={cy} r={r} />
      ))}
    </>
  );
}

function Curls({ list }: { list: Curl[] }) {
  return (
    <>
      {list.map(([cx, cy, r], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r={r} fill={HAIR} stroke="#0c0706" strokeWidth="1.2" />
          {/* brilho em espiral: dá a forma do cacho */}
          <path
            d={`M${round1(cx - r * 0.5)} ${round1(cy + r * 0.15)} A${round1(r * 0.5)} ${round1(r * 0.5)} 0 1 1 ${round1(cx + r * 0.2)} ${round1(cy + r * 0.45)}`}
            fill="none"
            stroke={HAIR_HI}
            strokeWidth={round1(Math.max(1.3, r * 0.2))}
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  );
}

// Olho esquerdo, estilo anime (o direito é o mesmo espelhado)
const EYE = "M123 179 Q136 163 158 172 Q147 190 129 185 Z";
function Eye() {
  return (
    <g>
      <path d={EYE} fill="#fff8f0" />
      <g clipPath="url(#vn-eye-clip)">
        <circle cx="142" cy="177" r="8.8" className="vn-iris" />
        <circle cx="142" cy="181" r="5.8" className="vn-iris-low" />
        <circle cx="142" cy="177" r="3.8" fill="#0d0705" />
        {/* sombra da pálpebra sobre o olho */}
        <path d="M120 170 Q137 162 160 170 L160 175 Q137 168 120 177 Z" fill="#3a2016" opacity="0.35" />
        <circle cx="145.8" cy="173.4" r="2.6" fill="#fff" />
        <circle cx="138.6" cy="181.4" r="1.2" fill="#fff" opacity="0.85" />
      </g>
      {/* delineado de cima, grosso, com "asinha" */}
      <path d="M118 175.5 L124 177.5 Q136 160 159.5 170 L160 174.5 Q139 164.5 127 181 Z" fill="#120a07" />
      {/* cílio inferior */}
      <path d="M130 185.5 Q145 190 156.5 177" fill="none" stroke="#5c3a2b" strokeWidth="1" strokeLinecap="round" />
    </g>
  );
}

function Character() {
  return (
    <svg viewBox="0 0 320 420" className="h-full w-full overflow-visible" aria-hidden>
      <defs>
        {/* recorte da íris no formato do olho (usado pelos dois olhos) */}
        <clipPath id="vn-eye-clip">
          <path d={EYE} />
        </clipPath>
      </defs>
      {/* luz de contorno */}
      <g className="vn-rim" transform="translate(-6 -4)">
        <Silhouette />
      </g>
      <g className="vn-rim-2" transform="translate(5 -2)">
        <Silhouette />
      </g>

      {/* cabelo de trás: volume + borda de cachos */}
      <ellipse {...HAIR_MASS} fill={HAIR} />
      <Curls list={backCurls} />

      {/* jaqueta */}
      <path d={BODY} fill="#17151c" stroke="#0a090c" strokeWidth="2" />
      <path d="M60 340 Q90 320 112 318" className="vn-jacket-hi" fill="none" strokeWidth="3" strokeLinecap="round" />
      <path d="M260 340 Q230 320 208 318" className="vn-jacket-hi" fill="none" strokeWidth="3" strokeLinecap="round" />

      {/* pescoço + camiseta */}
      <path d={NECK} fill={SKIN} />
      <path d="M140 234 Q160 266 180 234 L180 256 Q160 276 140 256 Z" fill={SKIN_SHADE} opacity="0.7" />
      <path d="M132 292 L160 334 L188 292 Q160 302 132 292 Z" fill="#0c0b0f" />

      {/* gola alta com botões de pressão */}
      <path d="M121 296 L102 248 L139 262 L151 322 Z" className="vn-collar" />
      <path d="M199 296 L218 248 L181 262 L169 322 Z" className="vn-collar" />
      <circle cx="127" cy="302" r="4.5" fill="#c9ccd6" stroke="#6d7180" strokeWidth="1.5" />
      <circle cx="193" cy="302" r="4.5" fill="#c9ccd6" stroke="#6d7180" strokeWidth="1.5" />
      <path d="M160 334 L160 420" stroke="#2c2934" strokeWidth="2.5" />
      <circle cx="146" cy="372" r="3.5" fill="#c9ccd6" stroke="#6d7180" strokeWidth="1.2" />
      <circle cx="146" cy="404" r="3.5" fill="#c9ccd6" stroke="#6d7180" strokeWidth="1.2" />

      {/* crachá com o nome */}
      <g transform="translate(222 360) rotate(-6)">
        <rect x="-40" y="-19" width="80" height="38" className="fill-acid" stroke="#0b0b0f" strokeWidth="2.5" />
        <rect x="-40" y="-19" width="80" height="7" className="fill-blood" />
        <text x="0" y="3" textAnchor="middle" className="fill-ink font-display text-[12px] tracking-[0.08em]">
          GEORGE
        </text>
        <text x="0" y="15" textAnchor="middle" className="fill-ink font-display text-[12px] tracking-[0.08em]">
          LUCAS
        </text>
      </g>

      {/* orelhas */}
      <ellipse cx="111" cy="182" rx="9" ry="15" fill={SKIN} />
      <path d="M109 175 Q104 182 110 190" fill="none" stroke={SKIN_SHADE} strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="209" cy="182" rx="9" ry="15" fill={SKIN} />
      <path d="M211 175 Q216 182 210 190" fill="none" stroke={SKIN_SHADE} strokeWidth="2" strokeLinecap="round" />

      {/* rosto */}
      <path d={FACE} fill={SKIN} />
      {/* sombra lateral e do queixo */}
      <path d="M190 140 Q210 160 203 196 Q196 222 176 242 Q194 214 196 186 Q198 160 190 140 Z" fill={SKIN_SHADE} opacity="0.45" />
      <path d="M112 166 Q112 146 120 132 L126 136 Q118 152 118 172 Z" fill={SKIN_SHADE} opacity="0.35" />
      {/* barba rala na mandíbula */}
      <path d="M118 200 Q128 228 160 248 Q192 228 202 200 Q194 232 160 252 Q126 232 118 200 Z" fill={HAIR} opacity="0.18" />

      {/* sobrancelhas grossas */}
      <path d="M122 156 Q139 145 156 152.5 L155 158 Q139 151.5 123 161 Z" fill="#1a100d" />
      <path d="M198 156 Q181 145 164 152.5 L165 158 Q181 151.5 197 161 Z" fill="#1a100d" />

      {/* olhos (piscam) */}
      <g className="vn-eyes">
        <Eye />
        <g transform="translate(320 0) scale(-1 1)">
          <Eye />
        </g>
      </g>

      {/* nariz */}
      <path d="M161 186 L157 204 Q160.5 207.5 165 204" fill="none" stroke="#734530" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      {/* bigode fino */}
      <path d="M145 216 Q153 210 160 212 Q167 210 175 216 Q167 213.5 160 215 Q153 213.5 145 216 Z" fill="#1a100d" stroke="#1a100d" strokeWidth="1.4" strokeLinejoin="round" />
      {/* boca com meio sorriso */}
      <path d="M149 222 Q160 226 172 220" fill="none" stroke="#5a3022" strokeWidth="2" strokeLinecap="round" />
      <path d="M154 228 Q160 230 166 228" fill="none" stroke={SKIN_SHADE} strokeWidth="1.6" strokeLinecap="round" />
      {/* cavanhaque */}
      <path d="M152 234 Q160 240 168 234 Q167 246 160 249 Q153 246 152 234 Z" fill="#1a100d" opacity="0.82" />

      {/* cabelo da frente */}
      <Curls list={frontCurls} />
    </svg>
  );
}

/* ---------------- Ícones grandes de sol e lua (placa) ---------------- */
function SunIcon() {
  return (
    <svg viewBox="0 0 48 48" className="vn-icon vn-icon-sun" aria-hidden>
      <g className="vn-icon-rays">
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x="22" y="1" width="4" height="9" rx="2" transform={`rotate(${i * 45} 24 24)`} />
        ))}
      </g>
      <circle cx="24" cy="24" r="10" />
    </svg>
  );
}
function MoonIcon() {
  return (
    <svg viewBox="0 0 48 48" className="vn-icon vn-icon-moon" aria-hidden>
      <path d="M31 6 A18 18 0 1 0 42 33 A14 14 0 1 1 31 6 Z" />
      <circle cx="40" cy="10" r="1.8" className="vn-icon-star" />
      <circle cx="44" cy="20" r="1.2" className="vn-icon-star" style={{ animationDelay: "0.8s" }} />
    </svg>
  );
}

/* ---------------- Relógio de Manaus ----------------
   Português: 24 horas (14:05). Inglês: 12 horas com AM/PM (2:05 PM). */
const TZ = "America/Manaus";
const clockFormat: Record<Lang, Intl.DateTimeFormat> = {
  pt: new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  en: new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true }),
};
const hourOf = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23" });

function useManausClock(lang: Lang) {
  // Só o instante atual fica no estado; o texto é formatado no idioma da vez,
  // então trocar PT/EN muda o formato na hora, sem esperar o próximo tique.
  const [clock, setClock] = useState<{ now: Date; force: string | null } | null>(null);
  useEffect(() => {
    const force = new URLSearchParams(window.location.search).get("vn");
    const tick = () => setClock({ now: new Date(), force });
    tick();
    const id = window.setInterval(tick, 20_000);
    return () => window.clearInterval(id);
  }, []);

  if (!clock) return { time: "--:--", night: null };
  const { now, force } = clock;
  const hour = Number(hourOf.format(now));
  const night = force === "noite" || force === "night" ? true : force === "dia" || force === "day" ? false : hour >= NIGHT_FROM || hour < DAY_FROM;
  return { time: clockFormat[lang].format(now), night };
}

const emotes: Record<number, string> = { 0: "!", 3: "?", 4: "♪" };
const holoIcons = ["llms", "agents", "rag"];

export function VNScene({ beat, talking }: { beat: number; talking: boolean }) {
  const { t, lang } = useLang();
  const root = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const { time, night } = useManausClock(lang);
  // Até o relógio rodar no navegador, fica a noite (a intro cobre essa troca)
  const period = night === false ? "day" : "night";

  // Pausa todas as animações quando a cena sai da tela
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setPaused(!e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Parallax: a posição do mouse vira --px/--py (de -1 a 1), uma vez por quadro
  useEffect(() => {
    const el = root.current;
    if (!el || paused) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let x = 0;
    let y = 0;
    const move = (e: PointerEvent) => {
      x = (e.clientX / window.innerWidth) * 2 - 1;
      y = (e.clientY / window.innerHeight) * 2 - 1;
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          el.style.setProperty("--px", x.toFixed(3));
          el.style.setProperty("--py", y.toFixed(3));
        });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, [paused]);

  const cards = [
    { href: "#perfil", label: t.ui.profileTitle },
    { href: "#arsenal", label: t.ui.skillsTitle },
    { href: "#casos", label: t.ui.casesTitle },
  ];

  return (
    <div ref={root} className="vn absolute inset-0 -z-10 overflow-hidden" data-beat={beat} data-paused={paused} data-time={period}>
      <div className="vn-cam absolute inset-0">
        {/* céu: estrelas (noite) e nuvens + pássaros (dia) */}
        <div className="vn-layer vn-sky" style={layer(3)}>
          <div className="vn-sky-day" />
          <div className="vn-halftone halftone halftone-fade absolute inset-0" />
          <div className="vn-night-only">
            {stars.map((s, i) => (
              <span
                key={i}
                className={`vn-star ${s.d !== undefined ? "vn-star-blink" : ""}`}
                style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: s.d !== undefined ? `${s.d}s` : undefined }}
              />
            ))}
          </div>
        </div>

        {/* lua (noite) / sol (dia) */}
        <div className="vn-layer" style={layer(6)}>
          <div className="vn-moon vn-night-only" />
          <div className="vn-sun vn-day-only">
            <span className="vn-sun-rays" />
            <span className="vn-sun-core" />
          </div>
        </div>

        <div className="vn-layer vn-day-only" style={layer(8)}>
          {clouds.map((c, i) => (
            <svg
              key={i}
              viewBox="0 0 120 52"
              className="vn-cloud"
              style={{ top: `${c.y}%`, width: `${Math.round(c.s * 220)}px`, animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}
              aria-hidden
            >
              <rect x="14" y="30" width="92" height="20" rx="10" className="vn-cloud-base" />
              <circle cx="36" cy="32" r="17" />
              <circle cx="60" cy="22" r="21" />
              <circle cx="86" cy="31" r="16" />
              <rect x="14" y="30" width="92" height="20" rx="10" />
            </svg>
          ))}
          {birds.map((b, i) => (
            <span key={i} className="vn-bird" style={{ top: `${b.y}%`, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s`, scale: b.s } as CSSProperties}>
              <svg viewBox="0 0 30 12" aria-hidden>
                <path d="M1 8 Q8 0 15 8 Q22 0 29 8" />
              </svg>
            </span>
          ))}
        </div>

        {/* cidade distante */}
        <div className="vn-layer" style={layer(10)}>
          <City data={far} className="vn-city vn-city-far" />
        </div>

        {/* cidade próxima + letreiros */}
        <div className="vn-layer" style={layer(18)}>
          <City data={near} className="vn-city vn-city-near" />
          <div className="vn-sign vn-sign-v">ASPAEL</div>
          <div className="vn-sign vn-sign-lab">AI LAB</div>
        </div>

        {/* terraço */}
        <div className="vn-layer" style={layer(28)}>
          <div className="checker-floor absolute bottom-0 left-1/2 h-[34%] w-[240%] -translate-x-1/2" />
          <div className="vn-antenna">
            <span className="vn-antenna-light" />
          </div>
          <svg viewBox="0 0 1600 200" preserveAspectRatio="xMidYMax slice" className="vn-rail" aria-hidden>
            <rect x="0" y="40" width="1600" height="9" className="fill-ink" />
            <rect x="0" y="40" width="1600" height="2" className="fill-pop/70" />
            <rect x="0" y="112" width="1600" height="5" className="fill-ink" />
            {Array.from({ length: 21 }, (_, i) => (
              <rect key={i} x={i * 80} y="40" width="7" height="160" className="fill-ink" />
            ))}
          </svg>
        </div>

        {/* partículas de trás */}
        <div className="vn-layer" style={layer(34)}>
          {bits
            .filter((b) => !b.front)
            .map((b, i) => (
              <span
                key={i}
                className="vn-bit"
                style={{ left: `${b.x}%`, width: b.size, height: b.size, background: b.c, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s`, "--drift": `${b.drift}px` } as CSSProperties}
              />
            ))}
        </div>

        {/* personagem (sprite) + hologramas em volta */}
        <div className="vn-layer" style={layer(42)}>
          <div className="vn-char" data-talking={talking}>
            <div key={beat} className="vn-char-hop h-full w-full">
              <div className="vn-char-breathe h-full w-full">
                <div className="vn-char-talk h-full w-full">
                  <Character />
                </div>
              </div>
            </div>
            {/* balão de emoção acima da cabeça */}
            {emotes[beat] && (
              <span key={`e${beat}`} className="vn-emote">
                {emotes[beat]}
              </span>
            )}
            {/* fala 2: hologramas LLMs / Agentes / RAG */}
            <div className="vn-beat vn-beat-holo" data-show={beat === 1}>
              {t.ui.vnHolo.map((label, i) => (
                <span key={label} className={`vn-holo vn-holo-${i}`} style={{ "--i": i } as CSSProperties}>
                  <span className="vn-holo-icon" style={{ "--src": `url(/skills/${holoIcons[i]}.svg)` } as CSSProperties} />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* partículas da frente */}
        <div className="vn-layer" style={layer(60)}>
          {bits
            .filter((b) => b.front)
            .map((b, i) => (
              <span
                key={i}
                className="vn-bit vn-bit-front"
                style={{ left: `${b.x}%`, width: b.size * 1.8, height: b.size * 1.8, background: b.c, animationDuration: `${b.dur * 0.7}s`, animationDelay: `${b.delay}s`, "--drift": `${b.drift}px` } as CSSProperties}
              />
            ))}
        </div>

        {/* raio de sol varrendo a cena (dia) */}
        <div className="vn-sunbeam vn-day-only" />

        {/* vinheta e faixas de cinema */}
        <div className="vn-vignette" />
      </div>

      {/* palco das falas: cada fala acende um elemento */}
      <div className="vn-stage">
        {/* fala 3: janela de código holográfica */}
        <div className="vn-beat vn-code" data-show={beat === 2}>
          <div className="vn-code-bar">
            <span>agent.py</span>
            <span className="flex gap-1">
              <i />
              <i />
              <i />
            </span>
          </div>
          <pre>
            <span className="vn-code-line" style={{ "--i": 0 } as CSSProperties}>
              <b>agent</b> = Agent(llm, tools=[rag])
            </span>
            <span className="vn-code-line" style={{ "--i": 1 } as CSSProperties}>
              docs = rag.search(<em>query</em>)
            </span>
            <span className="vn-code-line" style={{ "--i": 2 } as CSSProperties}>
              <b>answer</b> = agent.run(docs)
            </span>
            <span className="vn-code-line" style={{ "--i": 3 } as CSSProperties}>
              assert answer.grounded <u>✓</u>
            </span>
          </pre>
        </div>

        {/* fala 4: cartões para as seções */}
        <nav className="vn-beat vn-cards" data-show={beat === 3} aria-label={t.ui.vnChapterTitle}>
          {cards.map((c, i) => (
            <a key={c.href} href={c.href} className="vn-card" style={{ "--i": i } as CSSProperties} tabIndex={beat === 3 ? 0 : -1}>
              <span className="font-text text-xs font-bold text-pop">{String(i + 1).padStart(2, "0")}</span>
              {c.label}
              <span className="ml-auto text-pop">▶</span>
            </a>
          ))}
        </nav>

        {/* fala 5: chamada para rolar */}
        <div className="vn-beat vn-scroll" data-show={beat === 4}>
          <span className="slant-tag bg-acid px-5 py-1.5 pr-10 font-display text-2xl tracking-widest text-ink">{t.ui.vnScroll}</span>
          <span className="vn-scroll-arrow">▼</span>
        </div>
      </div>

      {/* placa: ícone grande de sol/lua, DIA/NOITE e a hora de Manaus */}
      <div className="vn-place">
        {period === "day" ? <SunIcon /> : <MoonIcon />}
        <span>{period === "day" ? t.ui.vnDay : t.ui.vnNight}</span>
        <span className="vn-place-time">{time}</span>
      </div>

      {/* cartão de capítulo (aparece uma vez depois da intro) */}
      <div className="vn-chapter" aria-hidden>
        <span className="slant-tag -rotate-2 bg-acid px-3 py-0.5 pr-6 font-text text-xs font-bold tracking-[0.3em] text-ink">{t.ui.vnChapter}</span>
        <span className="vn-chapter-title">{t.ui.vnChapterTitle}</span>
        <span className="vn-chapter-slash" />
      </div>
    </div>
  );
}
