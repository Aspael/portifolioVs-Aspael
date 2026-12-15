"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useLang } from "./LanguageProvider";
import { profile, type Lang } from "../data";
import type { Tab } from "./Handbook";

/* ============================================================
   Cena de visual novel da seção inicial.

   Camadas (de trás para frente), cada uma com sua profundidade
   para o parallax do mouse:
     céu (estrelas / nuvens e pássaros) → lua ou sol → cidade distante
     → cidade próxima + letreiros → rua → partículas → personagem → efeitos

   O personagem caminha sem sair do lugar; quem anda é o cenário: cidades
   e rua deslizam para a esquerda, cada uma numa velocidade (as de trás mais
   devagar), e a calçada acompanha o passo do sprite.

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
  // De 0 a W, sem passar da borda: a faixa se repete lado a lado sem emenda
  let x = 0;
  while (x < W - 12) {
    const w = Math.min(Math.round(minW + r() * (maxW - minW)), W - x);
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

/* Cidade em faixa contínua: o mesmo trecho (W×H) desenhado 3 vezes lado a
   lado (cópias de verdade, não <use>: assim as cores de dia/noite do CSS
   valem para todas). A faixa
   anda 1/3 da largura e volta ao início: como os trechos são iguais, o
   salto não aparece. `children` (letreiros) se repete em cada trecho. */
const COPIES = 3;

function City({ data, className, children }: { data: ReturnType<typeof buildCity>; className: string; children?: ReactNode }) {
  return (
    <div className={`vn-city ${className}`} aria-hidden>
      <svg viewBox={`0 0 ${W * COPIES} ${H}`} className="vn-city-svg">
        {Array.from({ length: COPIES }, (_, i) => (
          <g key={i} transform={i ? `translate(${W * i} 0)` : undefined}>
            <CityTile data={data} />
          </g>
        ))}
      </svg>
      {children &&
        Array.from({ length: COPIES }, (_, i) => (
          <div key={i} className="vn-city-tile" style={{ left: `${(i * 100) / COPIES}%`, width: `${100 / COPIES}%` }}>
            {children}
          </div>
        ))}
    </div>
  );
}

function CityTile({ data }: { data: ReturnType<typeof buildCity> }) {
  return (
    <>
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
            opacity={0.85}
          />
        ))}
      </g>
    </>
  );
}

/* Rua em primeiro plano: calçada, grade e postes andando no ritmo da
   caminhada. A faixa tem a largura da tela + 1 trecho (STREET_TILE) e
   anda exatamente 1 trecho por ciclo, então o laço não aparece. */
const STREET_TILE = 800; // px; divisível pelas lajes (160) e pela grade (40)
const lamps = Array.from({ length: 5 }, (_, i) => i * STREET_TILE + 560);

function Street() {
  return (
    <div className="vn-street" style={{ "--tile": `${STREET_TILE}px` } as CSSProperties}>
      <div className="vn-street-move">
        <div className="vn-fence" />
        {lamps.map((x) => (
          <div key={x} className="vn-lamp" style={{ left: x }}>
            <span className="vn-lamp-head" />
            <span className="vn-lamp-glow vn-night-only" />
          </div>
        ))}
        <div className="vn-walkway" />
      </div>
    </div>
  );
}

/* ---------------- Personagem ----------------
   Folha de sprites (public/assets/personagem.webp): 4 quadros da caminhada
   (771×1266 cada, empilhados na vertical, fundo transparente).
   A janela mostra um quadro só; a folha sobe um quadro por vez no ritmo do vídeo
   (0,18 s por quadro).

   Retoque no navegador (filtro SVG #vn-sprite-hd, aplicado no CSS .vn-sprite):
     1. máscara de nitidez: realça os traços sem granular as áreas lisas
     2. borda do alfa mais firme: tira o "borrado" do recorte
     3. contraste e saturação leves: cores mais vivas no cenário escuro
     4. contorno de tinta fino em volta da silhueta, estilo anime
   O retoque é feito no tamanho em que o sprite aparece na tela. */
function SpriteRetouch() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <filter id="vn-sprite-hd" x="-4%" y="-4%" width="108%" height="108%" colorInterpolationFilters="sRGB">
        {/* 1. nitidez: original + (original − desfocado) × 0,8 */}
        <feGaussianBlur in="SourceGraphic" stdDeviation="1.2" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="arithmetic" k1="0" k2="1.8" k3="-0.8" k4="0" result="sharp" />
        {/* 2. alfa: suaviza o serrilhado e devolve uma borda firme */}
        <feComponentTransfer in="sharp" result="edge">
          <feFuncA type="linear" slope="1.35" intercept="-0.12" />
        </feComponentTransfer>
        {/* 3. contraste e saturação */}
        <feComponentTransfer in="edge" result="tone">
          <feFuncR type="linear" slope="1.06" intercept="-0.025" />
          <feFuncG type="linear" slope="1.06" intercept="-0.025" />
          <feFuncB type="linear" slope="1.06" intercept="-0.025" />
        </feComponentTransfer>
        <feColorMatrix in="tone" type="saturate" values="1.1" result="color" />
        {/* 4. contorno de tinta */}
        <feMorphology in="edge" operator="dilate" radius="1" result="thick" />
        <feFlood floodColor="#120a07" />
        <feComposite in2="thick" operator="in" result="ink" />
        <feMerge>
          <feMergeNode in="ink" />
          <feMergeNode in="color" />
        </feMerge>
      </filter>
    </svg>
  );
}

function Character() {
  return (
    <div className="vn-sprite h-full w-full">
      <SpriteRetouch />
      {/* eslint-disable-next-line @next/next/no-img-element -- folha de sprites: o next/image não deve recortar/otimizar */}
      <img src="/assets/personagem.webp" alt="" width={771} height={5064} className="vn-sprite-sheet" draggable={false} decoding="async" />
    </div>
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

export function VNScene({ beat, talking, onOpenHandbook }: { beat: number; talking: boolean; onOpenHandbook: (tab?: Tab) => void }) {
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

  const cards: { label: string; tab: Tab }[] = [
    { label: t.ui.profileTitle, tab: "profile" },
    { label: t.ui.skillsTitle, tab: "skills" },
    { label: t.ui.casesTitle, tab: "cases" },
  ];

  return (
    <div ref={root} className="vn absolute inset-0 -z-10 overflow-hidden" data-beat={beat} data-paused={paused} data-time={period}>
      <div className="vn-cam absolute inset-0">
        {/* céu: estrelas (noite) e nuvens + pássaros (dia) */}
        <div className="vn-layer vn-sky" style={layer(3)}>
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
          <City data={far} className="vn-city-far" />
        </div>

        {/* cidade próxima + letreiros (os letreiros andam junto com os prédios) */}
        <div className="vn-layer" style={layer(18)}>
          <City data={near} className="vn-city-near">
            <div className="vn-sign vn-sign-v">{profile.name}</div>
            <div className="vn-sign vn-sign-lab">AI LAB</div>
          </City>
        </div>

        {/* rua: grade, postes e calçada */}
        <div className="vn-layer" style={layer(28)}>
          <Street />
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
            {/* tablet na mão do personagem: abre o Handbook */}
            <button type="button" className="vn-tablet" data-hint={beat === 4} onClick={() => onOpenHandbook()} aria-label={t.ui.vnTablet}>
              <span className="vn-tablet-tag" aria-hidden>
                ◀ {t.ui.profileTitle.toUpperCase()}
              </span>
            </button>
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
        <nav className="vn-beat vn-cards" data-show={beat === 3}>
          {cards.map((c, i) => (
            <button
              key={c.tab}
              type="button"
              onClick={() => onOpenHandbook(c.tab)}
              className="vn-card w-full text-left"
              style={{ "--i": i } as CSSProperties}
              tabIndex={beat === 3 ? 0 : -1}
            >
              <span className="font-text text-xs font-bold text-pop">{String(i + 1).padStart(2, "0")}</span>
              {c.label}
              <span className="ml-auto text-pop">▶</span>
            </button>
          ))}
        </nav>

        {/* fala 5: chamada para tocar no tablet */}
        <div className="vn-beat vn-scroll" data-show={beat === 4}>
          <span className="slant-tag bg-acid px-5 py-1.5 pr-10 font-display text-2xl tracking-widest text-ink">{t.ui.vnScroll}</span>
          <span className="vn-scroll-arrow" aria-hidden>◀</span>
        </div>
      </div>

      {/* placa: ícone grande de sol/lua, DIA/NOITE e a hora de Manaus */}
      <div className="vn-place">
        {period === "day" ? <SunIcon /> : <MoonIcon />}
        <span>{period === "day" ? t.ui.vnDay : t.ui.vnNight}</span>
        <span className="vn-place-time">{time}</span>
      </div>

    </div>
  );
}
