"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useLang } from "./LanguageProvider";

// Habilidades no estilo das "balas" de evidência de um julgamento:
// um tambor de revólver gira a cada seleção, a bala escolhida sai da fila
// e um painel mostra o nome e a descrição da habilidade.
// Fica dentro da aba Habilidades do tablet: o layout segue a largura da
// tela do tablet (container queries @…), não a da janela.

const CHAMBERS = 6;
const AUTO_MS = 2600;

function Cylinder({ turn, icon, label }: { turn: number; icon?: string; label: string }) {
  return (
    <svg viewBox="-110 -110 220 220" className="h-full w-full" aria-hidden>
      {/* brilho atrás */}
      <circle r="104" className="fill-pop/15" />
      <g className="cylinder-spin" style={{ rotate: `${turn * (360 / CHAMBERS)}deg` }}>
        {/* corpo do tambor com encaixes */}
        <path
          d={Array.from({ length: CHAMBERS }, (_, i) => {
            const a = ((i + 0.5) * 2 * Math.PI) / CHAMBERS;
            const x = (Math.cos(a) * 92).toFixed(2);
            const y = (Math.sin(a) * 92).toFixed(2);
            return `M ${x} ${y} m -9 0 a 9 9 0 1 0 18 0 a 9 9 0 1 0 -18 0`;
          }).join(" ")}
          className="fill-ink"
        />
        <circle r="90" className="fill-paper stroke-ink" strokeWidth="6" />
        <circle r="90" className="fill-none stroke-pop" strokeWidth="2" strokeDasharray="4 8" />
        {/* câmaras afastadas para abrir espaço no centro */}
        {Array.from({ length: CHAMBERS }, (_, i) => {
          const a = (i * 2 * Math.PI) / CHAMBERS - Math.PI / 2;
          const x = Math.cos(a) * 64;
          const y = Math.sin(a) * 64;
          return (
            <g key={i} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}>
              <circle r="21" className="fill-ink" />
              <circle r="14" className="fill-acid" />
              <circle r="6" className="fill-blood" />
              <circle r="3.5" cx="-6" cy="-6" className="fill-paper/80" />
            </g>
          );
        })}
        <circle r="40" className="fill-ink" />
        <circle r="40" className="fill-none stroke-pop" strokeWidth="3" strokeDasharray="6 5" />
      </g>
      {/* centro fixo (não gira): imagem da habilidade selecionada */}
      <circle r="33" className="fill-paper stroke-ink" strokeWidth="3" />
      {icon && (
        <image
          key={icon}
          href={`/skills/${icon}.svg`}
          x="-21"
          y="-21"
          width="42"
          height="42"
          className="skill-icon"
          role="img"
          aria-label={label}
        />
      )}
      {/* mira fixa no topo: a câmara "da vez" */}
      <path d="M -14 -108 L 14 -108 L 0 -86 Z" className="fill-pop stroke-ink" strokeWidth="3" />
    </svg>
  );
}

export function SkillBullets() {
  const { t } = useLang();
  const [sel, setSel] = useState({ group: 0, index: 0, turn: 0 });
  const [auto, setAuto] = useState(true);
  const [hover, setHover] = useState(false);

  const groups = t.arsenal;
  const group = Math.min(sel.group, groups.length - 1);
  const items = groups[group].items;
  const index = Math.min(sel.index, items.length - 1);
  const current = items[index];

  const select = (i: number) => setSel((s) => (s.index === i ? s : { ...s, index: i, turn: s.turn + 1 }));

  const pickGroup = (g: number) => {
    setAuto(false);
    setSel((s) => (s.group === g ? s : { group: g, index: 0, turn: s.turn + 2 }));
  };

  // Gira sozinho até o visitante interagir (pausa com o mouse em cima)
  useEffect(() => {
    if (!auto || hover) return;
    const id = window.setInterval(() => {
      setSel((s) => {
        const count = groups[s.group]?.items.length ?? 0;
        return s.index + 1 < count
          ? { ...s, index: s.index + 1, turn: s.turn + 1 }
          : { group: (s.group + 1) % groups.length, index: 0, turn: s.turn + 1 };
      });
    }, AUTO_MS);
    return () => window.clearInterval(id);
  }, [auto, hover, groups]);


  return (
    <div className="@container p-4 sm:p-6" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
    <div className="grid items-start gap-8 @2xl:grid-cols-[minmax(0,260px)_1fr]">
      {/* Tambor + painel */}
      <div className="anim-slam grid gap-8">
        <div className="relative mx-auto aspect-square w-48 @md:w-60 @2xl:w-full">
          <Cylinder turn={sel.turn} icon={current.icon} label={current.name} />
        </div>

        <div className="relative">
          <span className="slant-tag absolute -top-6 left-4 z-10 -rotate-3 bg-pop px-4 py-0.5 pr-8 font-display text-xl tracking-wide text-ink">
            {t.ui.skillLabel} {String(index + 1).padStart(2, "0")}/{String(items.length).padStart(2, "0")}
          </span>
          <div className="slant-box border-4 border-paper bg-ink/90 px-6 pt-7 pb-5 shadow-[8px_8px_0_var(--color-pop)]">
            <p key={`${group}-${index}`} className="skill-load" aria-live="polite">
              <span className="block font-display text-4xl leading-none tracking-wide text-acid uppercase">{current.name}</span>
              <span className="mt-3 block text-paper/90">{current.desc}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Grupos e balas */}
      <div>
        <div className="mb-8 flex flex-wrap gap-3" role="tablist">
          {t.arsenal.map((g, gi) => (
            <button
              key={g.group}
              type="button"
              role="tab"
              aria-selected={gi === group}
              onClick={() => pickGroup(gi)}
              className={`slant-tag px-4 py-1 pr-8 font-display text-xl tracking-wider transition-all duration-150 sm:text-2xl ${
                gi === group ? "-rotate-2 scale-105 bg-pop text-ink shadow-[4px_4px_0_var(--color-paper)]" : "bg-paper/10 text-paper hover:bg-paper/25"
              }`}
            >
              {g.group}
            </button>
          ))}
        </div>

        <ul key={group} className="grid gap-3" role="tabpanel">
          {items.map((it, i) => {
            const on = i === index;
            return (
              <li key={it.name} className="anim-shot" style={{ "--i": i } as CSSProperties}>
                <button
                  type="button"
                  onMouseEnter={() => {
                    setAuto(false);
                    select(i);
                  }}
                  onFocus={() => select(i)}
                  onClick={() => {
                    setAuto(false);
                    select(i);
                  }}
                  aria-pressed={on}
                  className={`truth-bullet flex w-full max-w-md items-center gap-4 py-2.5 pr-14 pl-0 text-left font-display text-xl tracking-wide transition-all duration-200 sm:text-2xl ${
                    on ? "is-on translate-x-6 bg-pop text-ink" : "bg-[#24242c] text-paper hover:translate-x-2"
                  }`}
                >
                  <span className={`self-stretch px-2 font-text text-xs font-bold leading-[2.6] ${on ? "bg-ink text-pop" : "bg-black/40 text-paper/60"}`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {it.name}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-6 font-text text-xs tracking-widest text-paper/50 uppercase">{t.ui.skillsHint}</p>
      </div>

      {/* Competências, embaixo das habilidades */}
      <Competencias />
    </div>
    </div>
  );
}

// Nota em letra a partir do nível (5 → S, 4 → A, 3 → B...)
const GRADES = ["E", "D", "C", "B", "A", "S"];

// Ficha de competências no estilo "boletim de julgamento": cabeçalho em
// faixa diagonal, cada linha com um selo de nota e uma régua de balas.
function Competencias() {
  const { t } = useLang();
  return (
    <aside className="relative mt-2 @2xl:col-span-2" aria-label={t.ui.levels}>
      <div className="relative overflow-hidden border-4 border-paper bg-ink shadow-[10px_10px_0_var(--color-pop)]">
        {/* cabeçalho em faixa */}
        <header className="relative flex items-end justify-between overflow-hidden bg-pop px-5 pt-3 pb-2 text-ink">
          <div className="stripes absolute inset-0 text-ink/10" aria-hidden />
          <h3 className="relative -skew-x-12 font-display text-3xl leading-none tracking-wide uppercase">{t.ui.levels}</h3>
          <span className="relative font-text text-[10px] font-bold tracking-[0.3em]">FILE.{String(t.stats.length).padStart(2, "0")}</span>
        </header>
        <div className="h-2 bg-[repeating-linear-gradient(-45deg,var(--color-ink)_0_8px,var(--color-acid)_8px_16px)]" aria-hidden />

        <div className="halftone pointer-events-none absolute inset-x-0 bottom-0 top-16 text-pop/15" aria-hidden />
        <ul className="relative grid @2xl:grid-cols-2">
          {t.stats.map((s, si) => (
            <li
              key={s.label}
              className="comp-row group relative grid grid-cols-[auto_1fr] items-center gap-x-4 border-b-2 border-paper/10 px-4 py-3 last:border-b-0"
            >
              {/* selo de nota em losango */}
              <span
                className="anim-rank relative grid size-12 place-items-center"
                style={{ "--i": si * 2 + s.value } as CSSProperties}
                aria-hidden
              >
                <span className="comp-badge absolute inset-1 rotate-45 border-[3px] border-paper bg-blood shadow-[3px_3px_0_var(--color-ink)]" />
                <span className="relative font-display text-2xl leading-none text-paper">{GRADES[s.value] ?? s.value}</span>
              </span>

              <div className="min-w-0">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-text text-xs font-bold tracking-wider text-paper">{s.label}</span>
                  <span className="shrink-0 -skew-x-12 font-display text-sm tracking-widest text-acid">{s.rank}</span>
                </div>
                {/* régua: cada nível é uma "bala" */}
                <span className="mt-1.5 flex gap-1" role="img" aria-label={`${s.value} ${t.ui.outOf}`}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <span key={i} className="comp-pip relative h-3.5 flex-1 bg-paper/10">
                      {i < s.value && (
                        <span className="anim-bar absolute inset-0 bg-pop" style={{ "--i": si * 2 + i } as CSSProperties} />
                      )}
                    </span>
                  ))}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
