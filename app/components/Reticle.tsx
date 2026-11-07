"use client";

import { useEffect, useRef, useState } from "react";

// Para usar uma imagem própria como mira, coloque o arquivo em /public
// e passe o caminho: <Reticle src="/cursor/mira.webp" />
export function Reticle({ src }: { src?: string }) {
  const ring = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  // Só monta a mira (e só baixa a imagem dela) em telas com mouse
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.matchMedia("(pointer: fine)").matches) setEnabled(true);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const ringEl = ring.current;
    const dotEl = dot.current;
    if (!ringEl || !dotEl) return;

    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.classList.add("has-reticle");

    let x = -100, y = -100, rx = x, ry = y, raf = 0;

    const tick = () => {
      rx += (x - rx) * 0.3;
      ry += (y - ry) * 0.3;
      ringEl.style.translate = `${rx}px ${ry}px`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const isTarget = (el: EventTarget | null) =>
      el instanceof Element && !!el.closest("a, button, [role='button'], input, textarea, select, label");

    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      dotEl.style.translate = `${x}px ${y}px`;
      ringEl.dataset.lock = String(isTarget(e.target));
      ringEl.dataset.out = dotEl.dataset.out = "false";
    };

    const shoot = (e: PointerEvent) => {
      if (e.button !== 0) return;
      ringEl.dataset.fire = "true";
      window.setTimeout(() => (ringEl.dataset.fire = "false"), 120);
      if (reduce) return;

      const hit = isTarget(e.target);
      const shot = document.createElement("div");
      shot.className = "shot";
      shot.style.translate = `${e.clientX}px ${e.clientY}px`;
      let html = '<span class="shot-flash"></span><span class="shot-ring"></span>';
      for (let i = 0; i < 8; i++) html += `<span class="shot-shard" style="--a:${i * 45 + 22}deg"></span>`;
      if (hit) html += '<span class="shot-word">BANG!</span>';
      shot.innerHTML = html;
      document.body.appendChild(shot);
      window.setTimeout(() => shot.remove(), 700);
    };

    const leave = () => (ringEl.dataset.out = dotEl.dataset.out = "true");

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", shoot);
    root.addEventListener("mouseleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      root.classList.remove("has-reticle");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", shoot);
      root.removeEventListener("mouseleave", leave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      <div ref={ring} className={`reticle-ring ${src ? "has-img" : ""}`} data-out="true" aria-hidden>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" decoding="async" className="reticle-art h-full w-full object-contain" />
        ) : (
          <svg viewBox="0 0 64 64" className="reticle-art h-full w-full overflow-visible">
            {/* contorno escuro para aparecer em qualquer fundo */}
            {/* 4 arcos separados (circunferência ≈ 138.2 → arco 22 + vão 12.55), vãos alinhados às marcas */}
            <g fill="none" stroke="var(--color-ink)" strokeWidth="10" strokeLinecap="butt">
              <circle cx="32" cy="32" r="22" strokeDasharray="22 12.55" strokeDashoffset="-6.27" />
              <path d="M32 0v12M32 52v12M0 32h12M52 32h12" strokeLinecap="round" />
            </g>
            <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="butt">
              <circle cx="32" cy="32" r="22" strokeDasharray="22 12.55" strokeDashoffset="-6.27" />
              <path d="M32 1v10M32 53v10M1 32h10M53 32h10" strokeWidth="4" strokeLinecap="round" />
            </g>
            <circle cx="32" cy="32" r="12" fill="none" stroke="currentColor" strokeWidth="2" opacity=".7" />
          </svg>
        )}
        <span className="reticle-tag">ALVO</span>
      </div>
      <div ref={dot} className="reticle-dot" data-out="true" aria-hidden />
    </>
  );
}
