"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useLang } from "./LanguageProvider";
import { getCases, type Lang } from "../data";
import type { Tab } from "./Handbook";
import { Art3D, type Art } from "./Art3D";
import { City3D, type Explore } from "./City3D";

/* ============================================================
   Cena de visual novel da seção inicial.

   Camadas (de trás para frente), cada uma com sua profundidade
   para o parallax do mouse:
     céu (estrelas / nuvens e pássaros) → lua ou sol → cidade distante
     → cidade próxima → rua → partículas → personagem → efeitos

   O cenário é 3D em tempo real (City3D + pasta city/). As camadas em PNG
   abaixo aparecem até ele carregar e ficam como reserva nos aparelhos sem
   WebGL. Em telas largas a reserva é uma foto da própria cena 3D (.vn-still):
   no PC os shaders demoram a compilar e a cidade antiga ficava à mostra.

   O personagem anda com o teclado ou os botões (Controls) e entra nos
   prédios, um por projeto. Ele fica no mesmo lugar da tela; quem anda é o
   cenário, cada camada numa velocidade (as de trás mais devagar).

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

const NIGHT_FROM = 18; // 18:00
const DAY_FROM = 6; // 06:00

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
  const shapes = ["cube", "bolt", "token"];
  return Array.from({ length: 14 }, (_, i) => ({
    x: Math.round(r() * 1000) / 10,
    size: 14 + Math.round(r() * 12),
    dur: 9 + Math.round(r() * 90) / 10,
    delay: -Math.round(r() * 180) / 10,
    drift: Math.round((r() - 0.5) * 160),
    art: `url(/3d/${shapes[i % shapes.length]}.png)`,
    front: r() < 0.3,
  }));
})();

const layer = (depth: number) => ({ "--d": depth }) as CSSProperties;

/* Cidade em faixa contínua: o PNG 3D (2000×750) se repete 3 vezes lado a lado
   e a borda direita encaixa na esquerda. A faixa anda 1/3 da largura e volta
   ao início: como os trechos são iguais, o salto não aparece. A imagem de dia
   ou de noite é escolhida no CSS. */
function City({ className }: { className: string }) {
  return <div className={`vn-city ${className}`} aria-hidden />;
}

/* Rua em primeiro plano: calçada, grade e postes andando no ritmo da
   caminhada. A faixa tem a largura da tela + 1 trecho (STREET_TILE) e
   anda exatamente 1 trecho por ciclo, então o laço não aparece. */
const STREET_TILE = 800; // px; largura dos PNGs da calçada e da grade
const tiles = Array.from({ length: 5 }, (_, i) => i * STREET_TILE);

function Street() {
  return (
    <div className="vn-street" style={{ "--tile": `${STREET_TILE}px` } as CSSProperties}>
      <div className="vn-street-move">
        <div className="vn-fence" />
        {tiles.map((x) => (
          <Fragment key={x}>
            <div className="vn-prop vn-vending" style={{ left: x + 90 }} />
            <div className="vn-prop vn-plant" style={{ left: x + 330 }} />
            <div className="vn-lamp" style={{ left: x + 560 }}>
              <span className="vn-lamp-glow vn-night-only" />
            </div>
          </Fragment>
        ))}
        <div className="vn-walkway" />
      </div>
    </div>
  );
}

/* ---------------- Personagem ----------------
   Folha de sprites (public/assets/personagem-3d.webp): 4 quadros da caminhada
   (512×840 cada, empilhados na vertical, fundo transparente), já com relevo,
   oclusão e luz de estúdio aplicados sobre o desenho original
   (personagem.webp). Com o 3D ligado, esta imagem só marca o lugar: quem
   aparece é o personagem dentro da cena (city/engine.ts).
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
      <img src="/assets/personagem-3d.webp" alt="" width={512} height={3360} className="vn-sprite-sheet" draggable={false} decoding="async" />
    </div>
  );
}

/* ---------------- Sol e lua 3D da placa ---------------- */
function SunIcon() {
  return (
    <span className="vn-icon">
      <Art3D name="rays" size={96} className="vn-icon-rays" />
      <Art3D name="sun" size={48} className="vn-icon-core" />
    </span>
  );
}
function MoonIcon() {
  return (
    <span className="vn-icon">
      <Art3D name="moon" size={80} className="h-full w-full" />
    </span>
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

const emotes: Record<number, Art> = { 0: "emote-0", 3: "emote-1", 4: "emote-2" };
const holoIcons: Art[] = ["chip", "robot", "db"];

export function VNScene({ beat, talking, covered, onOpenHandbook, explore }: { beat: number; talking: boolean; /** tablet aberto por cima da cena */ covered: boolean; onOpenHandbook: (tab?: Tab) => void; explore: Explore }) {
  const { t, lang } = useLang();
  const root = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const { time, night } = useManausClock(lang);
  // Cenário 3D no ar? (false = mostra as camadas em PNG)
  const [gl, setGl] = useState(false);
  const places = useMemo(
    () => getCases(lang).map((c) => ({ key: c.repo.split("/").pop()!, title: c.title, summary: c.summary, tone: c.category, category: t.ui.caseCategory[c.category], status: t.ui.status[c.status], stack: c.stack })),
    [lang, t],
  );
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

  const cards: { label: string; tab: Tab; art: Art }[] = [
    { label: t.ui.profileTitle, tab: "profile", art: "badge" },
    { label: t.ui.skillsTitle, tab: "skills", art: "drum" },
    { label: t.ui.casesTitle, tab: "cases", art: "folder" },
  ];

  return (
    <div ref={root} className="vn absolute inset-0 -z-10 overflow-hidden" data-beat={beat} data-paused={paused || covered} data-time={period} data-gl={gl} data-walk={explore.walking} data-dir={explore.face} data-free={explore.free} data-room={explore.room !== null}>
      <div className="vn-still" aria-hidden />
      {night !== null && <City3D night={night} paused={paused || covered} places={places} explore={explore} onStatus={setGl} />}
      <div className="vn-cam absolute inset-0">
        {!gl && (
          <>
        <div className="vn-flat">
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
            <div
              key={i}
              className="vn-cloud"
              style={{ top: `${c.y}%`, width: `${Math.round(c.s * 220)}px`, animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}
            />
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
          <City className="vn-city-far" />
        </div>

        {/* cidade próxima */}
        <div className="vn-layer" style={layer(18)}>
          <City className="vn-city-near" />
        </div>

        {/* rua: grade, postes e calçada */}
        <div className="vn-layer" style={layer(28)}>
          <Street />
        </div>
        </div>

        {/* partículas de trás */}
        <div className="vn-layer" style={layer(34)}>
          {bits
            .filter((b) => !b.front)
            .map((b, i) => (
              <span
                key={i}
                className="vn-bit"
                style={{ left: `${b.x}%`, width: b.size, height: b.size, backgroundImage: b.art, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s`, "--drift": `${b.drift}px` } as CSSProperties}
              />
            ))}
        </div>

          </>
        )}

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
            <button type="button" className="vn-tablet" onClick={() => onOpenHandbook()} aria-label={t.ui.vnTablet} title={t.ui.vnTablet} />
            {/* balão de emoção acima da cabeça */}
            {emotes[beat] && (
              <span key={`e${beat}`} className="vn-emote">
                <Art3D name={emotes[beat]} size={160} className="h-full w-full" />
              </span>
            )}
            {/* fala 2: hologramas LLMs / Agentes / RAG */}
            <div className="vn-beat vn-beat-holo" data-show={beat === 1}>
              {t.ui.vnHolo.map((label, i) => (
                <span key={label} className={`vn-holo vn-holo-${i}`} style={{ "--i": i } as CSSProperties}>
                  <Art3D name={holoIcons[i]} size={128} className="vn-holo-icon" />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* partículas da frente (no 3D elas são objetos da cena) */}
        {!gl && (
        <div className="vn-layer" style={layer(60)}>
          {bits
            .filter((b) => b.front)
            .map((b, i) => (
              <span
                key={i}
                className="vn-bit vn-bit-front"
                style={{ left: `${b.x}%`, width: b.size * 1.8, height: b.size * 1.8, backgroundImage: b.art, animationDuration: `${b.dur * 0.7}s`, animationDelay: `${b.delay}s`, "--drift": `${b.drift}px` } as CSSProperties}
              />
              ))}
        </div>
        )}

        {/* raio de sol varrendo a cena (dia) */}
        {!gl && <div className="vn-flat"><div className="vn-sunbeam vn-day-only" /></div>}

        {/* vinheta e faixas de cinema */}
        <div className="vn-vignette" />
        {/* escurece ao passar por uma porta */}
        <div className="vn-fade" data-on={explore.dark} />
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
              <Art3D name={c.art} size={128} className="vn-card-art" />
              {c.label}
              <span className="ml-auto text-pop">▶</span>
            </button>
          ))}
        </nav>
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
