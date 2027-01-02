"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLang } from "./LanguageProvider";
import { playTap, readPrefs, serverPrefs, setPrefs, subscribePrefs } from "./sounds";

/* Engrenagem ao lado do idioma: abre uma janelinha com os efeitos sonoros, o som
   ambiente e a volta ao ponto de partida. Fecha no Esc, clicando fora ou ao voltar ao spawn. */
export function Settings({ onSpawn, disabled }: { onSpawn: () => void; /** porta se abrindo */ disabled: boolean }) {
  const { t } = useLang();
  const sound = useSyncExternalStore(subscribePrefs, readPrefs, serverPrefs);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const gear = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation(); // o mesmo Esc não pode também sair da sala
      setOpen(false);
      gear.current?.focus();
    };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", key, true);
    };
  }, [open]);

  return (
    <div ref={box} className="cfg">
      <button ref={gear} type="button" className="cfg-gear" aria-label={t.ui.settings} title={t.ui.settings} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path fill="currentColor" fillRule="evenodd" d="M10.1 1h3.8l.6 3 1.9.8 2.6-1.7 2.7 2.7-1.7 2.6.8 1.9 3 .6v3.8l-3 .6-.8 1.9 1.7 2.6-2.7 2.7-2.6-1.7-1.9.8-.6 3h-3.8l-.6-3-1.9-.8L5 22.5 2.3 19.8 4 17.2l-.8-1.9-3-.6v-3.8l3-.6.8-1.9L2.3 5.8 5 3.1l2.6 1.7L9.5 4zM12 8.2a4.3 4.3 0 1 0 0 8.6 4.3 4.3 0 0 0 0-8.6z" />
        </svg>
      </button>
      {open && (
        <div role="dialog" aria-label={t.ui.settings} className="cfg-pop">
          <p className="cfg-title">{t.ui.settings}</p>
          {(["effects", "ambience"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="switch"
              aria-checked={sound[k]}
              className="cfg-row"
              onClick={() => {
                setPrefs({ [k]: !sound[k] });
                playTap();
              }}
            >
              <span>{k === "effects" ? t.ui.xpSound : t.ui.ambience}</span>
              <span className="cfg-switch" aria-hidden />
            </button>
          ))}
          <button
            type="button"
            className="cfg-row"
            disabled={disabled}
            onClick={() => {
              setOpen(false);
              onSpawn();
            }}
          >
            <span>{t.ui.xpSpawn}</span>
            <span aria-hidden>↺</span>
          </button>
        </div>
      )}
    </div>
  );
}
