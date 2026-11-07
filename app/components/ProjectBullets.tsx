"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { caseCategories, getCases, type CaseCategory, type CaseStatus } from "../data";
import { useLang } from "./LanguageProvider";

// Projetos no mesmo estilo das habilidades: escolhe a categoria,
// cada projeto vira uma "bala" e a ficha do projeto aparece ao lado.

const statusStyle: Record<CaseStatus, string> = {
  done: "text-blood",
  wip: "text-pop",
  archived: "text-ink/50",
};

// Ícones (em /public/skills) para as tecnologias da stack
const stackIcon: Record<string, string> = {
  TypeScript: "typescript",
  NestJS: "nestjs",
  "Next.js": "nextdotjs",
  Python: "python",
  Playwright: "playwright",
  FastAPI: "fastapi",
  n8n: "n8n",
  RAG: "rag",
  Vue: "vuedotjs",
  LLMs: "llms",
  "Node.js": "nodedotjs",
  Jupyter: "jupyter",
};

// Ícones das categorias: traço grosso e cantos retos, no estilo do site.
// Usam currentColor, então acompanham a cor da aba (ativa ou não).
const categoryIcon: Record<CaseCategory, ReactNode> = {
  // IA: chip com um "olho" no centro
  ia: (
    <>
      <rect x="5" y="5" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4" stroke="currentColor" strokeWidth="2.5" />
      <path d="M8 12c1.2-2 2.5-3 4-3s2.8 1 4 3c-1.2 2-2.5 3-4 3s-2.8-1-4-3z" fill="currentColor" />
      <circle cx="12" cy="12" r="1.3" className="fill-blood" />
    </>
  ),
  // RPA e automação: robô com engrenagem na antena
  rpa: (
    <>
      <rect x="3" y="8" width="18" height="13" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M12 8V5" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="12" cy="3.5" r="2.3" fill="currentColor" />
      <rect x="7" y="12" width="3" height="3" fill="currentColor" />
      <rect x="14" y="12" width="3" height="3" fill="currentColor" />
      <path d="M8 18h8M0 13v4M24 13v4" stroke="currentColor" strokeWidth="2.5" />
    </>
  ),
  // Backend e ferramentas: terminal com prompt
  backend: (
    <>
      <rect x="1.5" y="3" width="21" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M1.5 8h21" stroke="currentColor" strokeWidth="2.5" />
      <path d="M6 12l3 2.5L6 17" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="miter" />
      <path d="M11.5 17h6" stroke="currentColor" strokeWidth="2.5" />
    </>
  ),
  // Dados: gráfico de barras com tendência
  data: (
    <>
      <path d="M2 2v20h20" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <rect x="6" y="13" width="3.5" height="7" fill="currentColor" />
      <rect x="11.5" y="9" width="3.5" height="11" fill="currentColor" />
      <rect x="17" y="5" width="3.5" height="15" fill="currentColor" />
      <path d="M5 10l6-5 4 3 7-6" fill="none" stroke="currentColor" strokeWidth="2" className="stroke-blood" />
    </>
  ),
};

export function ProjectBullets() {
  const { t, lang } = useLang();
  const cases = getCases(lang);
  const groups = caseCategories
    .map((cat) => ({ cat, items: cases.filter((c) => c.category === cat) }))
    .filter((g) => g.items.length > 0);

  const [sel, setSel] = useState({ group: 0, index: 0 });

  const group = Math.min(sel.group, groups.length - 1);
  const items = groups[group].items;
  const index = Math.min(sel.index, items.length - 1);
  const current = items[index];

  const select = (i: number) => setSel((s) => (s.index === i ? s : { ...s, index: i }));
  const pickGroup = (g: number) => setSel((s) => (s.group === g ? s : { group: g, index: 0 }));


  return (
    <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,480px)_1fr]">
      {/* Ficha do projeto selecionado */}
      <div className="anim-slam lg:sticky lg:top-24">
        <article
          key={current.repo}
          className="skill-load relative -rotate-1 border-4 border-ink bg-paper text-ink shadow-[10px_10px_0_var(--color-blood)]"
          aria-live="polite"
        >
          {/* fita adesiva */}
          <span className="absolute -top-4 left-1/2 h-8 w-28 -translate-x-1/2 rotate-3 bg-acid/80" aria-hidden />
          <header className="flex items-center justify-between gap-3 bg-ink px-5 py-2 font-text text-xs font-bold tracking-widest text-paper">
            <span>
              {t.ui.project} {String(index + 1).padStart(2, "0")}/{String(items.length).padStart(2, "0")}
            </span>
            <span className="truncate text-pop">{current.featured ? `★ ${t.ui.featured}` : t.ui.caseCategory[current.category]}</span>
          </header>

          <div className="p-6 pb-24">
            <h3 className="font-display text-4xl leading-none tracking-wide uppercase sm:text-5xl">{current.title}</h3>
            <p className="mt-4 leading-relaxed">{current.summary}</p>

            <ul className="mt-5 flex flex-wrap gap-2">
              {current.stack.map((s) => (
                <li key={s} className="flex -skew-x-12 items-center gap-1.5 bg-ink px-2 py-1 font-text text-xs font-bold text-paper">
                  {stackIcon[s] && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/skills/${stackIcon[s]}.svg`}
                      alt=""
                      width={14}
                      height={14}
                      loading="lazy"
                      decoding="async"
                      className="size-3.5 skew-x-12 rounded-sm bg-paper p-px"
                    />
                  )}
                  {s}
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap gap-3">
              {current.repo && (
                <a
                  href={current.repo}
                  target="_blank"
                  rel="noreferrer"
                  className="slant-tag bg-blood px-4 py-1 pr-7 font-display text-lg tracking-wider text-paper hover:bg-ink"
                >
                  {t.ui.viewCode}
                </a>
              )}
              {current.demo && (
                <a
                  href={current.demo}
                  target="_blank"
                  rel="noreferrer"
                  className="slant-tag bg-ink px-4 py-1 pr-7 font-display text-lg tracking-wider text-paper hover:bg-pop hover:text-ink"
                >
                  {t.ui.viewLive}
                </a>
              )}
            </div>
          </div>

          <span
            className={`anim-stamp stamp pointer-events-none absolute right-4 bottom-4 -rotate-12 px-3 py-1 font-display text-2xl tracking-widest opacity-80 ${statusStyle[current.status]}`}
          >
            {t.ui.status[current.status]}
          </span>
        </article>
      </div>

      {/* Categorias e projetos */}
      <div>
        <div className="mb-8 flex flex-wrap gap-3" role="tablist">
          {groups.map((g, gi) => (
            <button
              key={g.cat}
              type="button"
              role="tab"
              aria-selected={gi === group}
              onClick={() => pickGroup(gi)}
              className={`slant-tag flex items-center gap-2.5 px-4 py-1 pr-8 font-display text-xl tracking-wider transition-all duration-150 sm:text-2xl ${
                gi === group ? "-rotate-2 scale-105 bg-pop text-ink shadow-[4px_4px_0_var(--color-paper)]" : "bg-paper/10 text-paper hover:bg-paper/25"
              }`}
            >
              <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden>
                {categoryIcon[g.cat]}
              </svg>
              {t.ui.caseCategory[g.cat]}
            </button>
          ))}
        </div>

        <ul key={group} className="grid gap-3" role="tabpanel">
          {items.map((c, i) => {
            const on = i === index;
            return (
              <li key={c.repo} className="anim-shot" style={{ "--i": i } as CSSProperties}>
                <button
                  type="button"
                  onMouseEnter={() => select(i)}
                  onFocus={() => select(i)}
                  onClick={() => select(i)}
                  aria-pressed={on}
                  className={`truth-bullet flex w-full max-w-xl items-center gap-4 py-2.5 pr-14 pl-0 text-left font-display text-xl tracking-wide uppercase transition-all duration-200 sm:text-2xl ${
                    on ? "is-on translate-x-6 bg-pop text-ink" : "bg-[#24242c] text-paper hover:translate-x-2"
                  }`}
                >
                  <span className={`self-stretch px-2 font-text text-xs font-bold leading-[2.6] ${on ? "bg-ink text-pop" : "bg-black/40 text-paper/60"}`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{c.title}</span>
                  {c.featured && <span className={on ? "text-ink" : "text-acid"} aria-hidden>★</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-6 font-text text-xs tracking-widest text-paper/50 uppercase">{t.ui.casesHint}</p>
      </div>
    </div>
  );
}
