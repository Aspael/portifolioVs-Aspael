"use client";

import { useCallback, useEffect, useState } from "react";

// Velocidade de digitação (caracteres por segundo). ~75 cps fica ágil,
// mas ainda dá para ver o efeito de "máquina de escrever".
const CPS = 75;
// Modo AUTO: tempo de leitura depois que a linha termina de ser digitada
const AUTO_DELAY = 2400;

function TypedLine({ text, onDone }: { text: string; onDone: () => void }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    // Movimento reduzido: mostra a linha inteira de uma vez
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Baseado no tempo decorrido (não em setInterval), então a velocidade
    // não cai quando o navegador atrasa os timers e pode avançar vários
    // caracteres por quadro.
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const next = instant ? text.length : Math.min(text.length, Math.floor(((now - start) * CPS) / 1000));
      setCount(next);
      if (next < text.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text]);

  useEffect(() => {
    if (count >= text.length) onDone();
  }, [count, text.length, onDone]);

  return (
    <>
      <span>{text.slice(0, count)}</span>
      <span className="opacity-0">{text.slice(count)}</span>
    </>
  );
}

export type DialogueState = { index: number; typing: boolean };

type Menu = { auto: string; log: string; skip: string; close: string };

export function DialogueBox({
  speaker,
  lines,
  hint,
  ariaLabel,
  menu,
  skipTo,
  onChange,
}: {
  speaker: string;
  lines: string[];
  hint: string;
  ariaLabel: string;
  /** Rótulos do menu rápido (AUTO / HISTÓRICO / PULAR). Sem eles, o menu não aparece. */
  menu?: Menu;
  /** Seletor da seção para onde o PULAR leva (ex.: "#perfil") */
  skipTo?: string;
  /** Avisa a cena qual linha está na tela e se ainda está sendo digitada */
  onChange?: (state: DialogueState) => void;
}) {
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [auto, setAuto] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  // Até onde o visitante já leu (o histórico só mostra o que já passou)
  const [seen, setSeen] = useState(0);
  const finish = useCallback(() => setDone(true), []);

  const advance = useCallback(() => {
    if (!done) {
      setDone(true); // termina a linha atual na hora
      return;
    }
    const next = (index + 1) % lines.length;
    setDone(false);
    setIndex(next);
    setSeen((s) => Math.max(s, next));
  }, [done, index, lines.length]);

  useEffect(() => {
    onChange?.({ index, typing: !done });
  }, [index, done, onChange]);

  // AUTO: avança sozinho depois do tempo de leitura e para na última linha
  useEffect(() => {
    if (!auto || !done || logOpen) return;
    if (index === lines.length - 1) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAuto(false);
      return;
    }
    const id = window.setTimeout(advance, AUTO_DELAY);
    return () => window.clearTimeout(id);
  }, [auto, done, index, lines.length, logOpen, advance]);

  // Esc fecha o histórico
  useEffect(() => {
    if (!logOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setLogOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [logOpen]);

  const skip = () => {
    if (!skipTo) return;
    document.querySelector(skipTo)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="relative w-full max-w-3xl">
      <button type="button" onClick={advance} className="group relative block w-full cursor-pointer text-left" aria-label={ariaLabel}>
        {/* plaquinha com o nome */}
        <span className="slant-tag absolute -top-7 left-4 z-10 -rotate-3 bg-pop px-5 py-1 pr-8 font-display text-2xl tracking-wide text-ink">
          {speaker}
        </span>
        <span className="slant-box block border-4 border-paper bg-ink/90 px-6 pt-7 pb-6 shadow-[8px_8px_0_var(--color-blood)] backdrop-blur-sm transition-transform group-hover:-translate-y-1 group-active:translate-y-0.5">
          <span className="block min-h-[3.5em] text-base leading-relaxed sm:text-lg" aria-live="polite">
            {done ? lines[index] : <TypedLine key={index} text={lines[index]} onDone={finish} />}
          </span>
          <span className="mt-2 flex items-center justify-between font-text text-xs uppercase text-paper/60">
            <span>
              {index + 1}/{lines.length} · {hint}
            </span>
            <span className={`text-xl text-pop ${done ? "blink" : "opacity-0"}`}>▼</span>
          </span>
        </span>
      </button>

      {/* menu rápido de visual novel */}
      {menu && (
        <div className="vn-menu mt-3 flex justify-end gap-1.5 pr-1">
          <button type="button" onClick={() => setAuto((a) => !a)} aria-pressed={auto} className="vn-menu-btn" data-on={auto}>
            {auto && <span className="vn-auto-dot" aria-hidden />}
            {menu.auto}
          </button>
          <button type="button" onClick={() => setLogOpen(true)} className="vn-menu-btn">
            {menu.log}
          </button>
          {skipTo && (
            <button type="button" onClick={skip} className="vn-menu-btn">
              {menu.skip} ▸▸
            </button>
          )}
        </div>
      )}

      {/* histórico das falas já lidas */}
      {menu && logOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={menu.log}
          className="vn-log fixed inset-0 z-[75] grid place-items-center bg-ink/85 p-6 backdrop-blur-sm"
          onClick={() => setLogOpen(false)}
        >
          <div className="slant-box w-full max-w-2xl border-4 border-paper bg-ink p-6 shadow-[8px_8px_0_var(--color-pop)]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <span className="slant-tag -rotate-2 bg-acid px-3 py-0.5 pr-6 font-display text-xl tracking-widest text-ink">{menu.log}</span>
              <button type="button" onClick={() => setLogOpen(false)} className="vn-menu-btn" autoFocus>
                {menu.close} ✕
              </button>
            </div>
            <ol className="max-h-[60vh] space-y-4 overflow-y-auto pr-2">
              {lines.slice(0, seen + 1).map((line, i) => (
                <li key={i} className={i === index ? "text-paper" : "text-paper/60"}>
                  <span className="block font-display text-sm tracking-widest text-pop">{speaker}</span>
                  {line}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
