"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { useLang } from "./LanguageProvider";

/* Controles do passeio: teclado (setas ou A/D, E para agir,
   F para a máquina ou o banco, Esc para sair) e
   os mesmos comandos em botões, para celular e mouse. */
export function Controls({
  label,
  title,
  disabled,
  onWalk,
  onAction,
  onProp,
  onBack,
  pulse,
}: {
  /** o que o botão de ação faz agora (entrar, sair, código) */
  label: string;
  title: string;
  /** tablet aberto por cima, ou porta se abrindo */
  disabled: boolean;
  onWalk: (dir: number) => void;
  onAction: () => void;
  /** máquina ou banco ao alcance */
  onProp: () => void;
  onBack: () => void;
  /** ninguém andou ainda: as setas chamam a atenção */
  pulse: boolean;
}) {
  const { t } = useLang();
  const held = useRef<number[]>([]); // direções apertadas; vale a mais recente

  // as ações mudam a cada prédio; por referência, a tecla segurada continua valendo
  const act = useRef({ onAction, onProp, onBack });
  useEffect(() => {
    act.current = { onAction, onProp, onBack };
  });

  useEffect(() => {
    if (disabled) return;
    const keys = held.current;
    const dirOf = (e: KeyboardEvent) => (e.code === "ArrowLeft" || e.code === "KeyA" ? -1 : e.code === "ArrowRight" || e.code === "KeyD" ? 1 : 0);
    const set = (d: number, on: boolean) => {
      const i = keys.indexOf(d);
      if (i >= 0) keys.splice(i, 1);
      if (on) keys.push(d);
      onWalk(keys.at(-1) ?? 0);
    };
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const d = dirOf(e);
      if (d) {
        e.preventDefault();
        if (!e.repeat) set(d, true);
      } else if (e.code === "KeyE" || e.code === "ArrowUp") {
        e.preventDefault();
        if (!e.repeat) act.current.onAction();
      } else if (e.code === "KeyF") {
        if (!e.repeat) act.current.onProp();
      } else if (e.code === "Escape") act.current.onBack();
    };
    const up = (e: KeyboardEvent) => {
      const d = dirOf(e);
      if (d) set(d, false);
    };
    const release = () => {
      keys.length = 0;
      onWalk(0);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      release();
    };
  }, [disabled, onWalk]);

  const pad = (d: number) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      onWalk(d);
    },
    onPointerUp: () => onWalk(0),
    onPointerCancel: () => onWalk(0),
    onLostPointerCapture: () => onWalk(0),
    // acionado pelo teclado ou leitor de tela: um passo
    onClick: (e: { detail: number }) => {
      if (e.detail) return;
      onWalk(d);
      window.setTimeout(() => onWalk(0), 500);
    },
    onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
  });

  return (
    <div className="xp-pad" data-pulse={pulse}>
      <button type="button" className="xp-btn" disabled={disabled} aria-label={t.ui.xpLeft} {...pad(-1)}>
        <span aria-hidden>◀</span>
        <small>{t.ui.xpWalk}</small>
      </button>
      <button type="button" className="xp-act" disabled={disabled} onClick={onAction}>
        <kbd>E</kbd>
        <span>
          <b>{label}</b>
          <small>{title}</small>
        </span>
      </button>
      <button type="button" className="xp-btn" disabled={disabled} aria-label={t.ui.xpRight} {...pad(1)}>
        <span aria-hidden>▶</span>
        <small>{t.ui.xpWalk}</small>
      </button>
    </div>
  );
}
