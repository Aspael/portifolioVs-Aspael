"use client";

import { useCallback, useEffect, useState } from "react";
import { CutText } from "./CutText";

// Velocidade de digitação (caracteres por segundo). ~75 cps fica ágil,
// mas ainda dá para ver o efeito de "máquina de escrever".
const CPS = 75;
// Avanço automático: tempo de leitura depois que a linha termina de ser digitada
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

export function DialogueBox({
  speaker,
  lines,
  hint,
  ariaLabel,
  onChange,
}: {
  speaker: string;
  lines: string[];
  hint: string;
  ariaLabel: string;
  /** Avisa a cena qual linha está na tela e se ainda está sendo digitada */
  onChange?: (state: DialogueState) => void;
}) {
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const finish = useCallback(() => setDone(true), []);

  const advance = useCallback(() => {
    if (!done) {
      setDone(true); // termina a linha atual na hora
      return;
    }
    setDone(false);
    setIndex((i) => (i + 1) % lines.length);
  }, [done, lines.length]);

  useEffect(() => {
    onChange?.({ index, typing: !done });
  }, [index, done, onChange]);

  // Avanço automático: depois do tempo de leitura passa para a próxima fala
  // e para na última (um clique ainda avança/recomeça manualmente)
  useEffect(() => {
    if (!done || index === lines.length - 1) return;
    const id = window.setTimeout(advance, AUTO_DELAY);
    return () => window.clearTimeout(id);
  }, [done, index, lines.length, advance]);

  return (
    <div className="relative w-full max-w-3xl">
      <button type="button" onClick={advance} className="dlg group relative block w-full cursor-pointer text-left" aria-label={ariaLabel}>
        {/* plaquinha com o nome */}
        <span className="slant-tag absolute -top-7 left-4 z-10 -rotate-3 bg-pop px-5 py-1 pr-8 font-display text-2xl tracking-wide text-ink">
          <CutText text={speaker} />
        </span>
        <span className="slant-box block border-4 border-paper relative bg-ink px-6 pt-7 pb-6 transition-transform group-hover:-translate-y-1 group-active:translate-y-0.5">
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
    </div>
  );
}
