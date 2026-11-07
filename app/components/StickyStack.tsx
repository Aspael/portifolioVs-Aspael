"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

// Transição em camadas entre seções: cada camada fica "presa" quando o fim
// dela chega ao fim da tela, e a próxima sobe por cima.
//
// - `index`: posição da camada (0, 1, 2...). Define a ordem de empilhamento
//   e o nome da linha do tempo de rolagem (--stack-N).
// - `last`: a última camada não fica presa (nada sobe por cima dela).
// - `edge`: mostra a borda listrada no topo (desligue quando a camada já
//   começa com um elemento que serve de borda, como a faixa do carrossel).
// - `softIn`: a chegada desta camada é mais leve (sombra menor).
// - `softOut`: quando a próxima sobe por cima, esta afunda/escurece menos.
// - `stick={false}`: não fica presa; a próxima só segue a rolagem normal.
// - `cover={false}`: não sobe por cima da anterior; entra com um fade leve.
//
// Todas as camadas precisam ser irmãs dentro de um <StackScope>.

export const stackName = (i: number) => `--stack-${i}`;

export function StackScope({ count, children }: { count: number; children: ReactNode }) {
  const scope = Array.from({ length: count }, (_, i) => stackName(i)).join(", ");
  return <div style={{ timelineScope: scope } as CSSProperties}>{children}</div>;
}

export function StackLayer({
  index,
  last = false,
  edge = true,
  softIn = false,
  softOut = false,
  stick = true,
  cover = true,
  children,
}: {
  index: number;
  last?: boolean;
  edge?: boolean;
  softIn?: boolean;
  softOut?: boolean;
  stick?: boolean;
  cover?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // `top` negativo na medida certa: seções mais altas que a tela são
  // vistas por inteiro antes de ficarem presas.
  useEffect(() => {
    const el = ref.current;
    if (!el || last || !stick) return;
    const update = () => {
      el.style.top = `${Math.min(0, window.innerHeight - el.offsetHeight)}px`;
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [last, stick]);

  const over = index > 0 && cover; // sobe por cima da anterior
  const under = !last && stick; // é coberta pela próxima
  const next = { animationTimeline: stackName(index + 1) } as CSSProperties;

  return (
    <div
      ref={ref}
      className={`relative bg-ink ${under ? "sticky top-0" : ""} ${over ? (softIn ? "stack-over stack-over-soft" : "stack-over") : ""} ${index > 0 && !cover ? "stack-light-in" : ""}`}
      style={{ zIndex: index + 1, ...(over ? ({ viewTimelineName: stackName(index) } as CSSProperties) : {}) }}
    >
      <div className={under ? (softOut ? "stack-under stack-soft" : "stack-under") : ""} style={under ? next : undefined}>
        {children}
      </div>
      {/* escurece enquanto a próxima camada sobe por cima */}
      {under && <div className={`stack-shade ${softOut ? "stack-soft" : ""} pointer-events-none absolute inset-0 z-30 bg-ink`} style={next} aria-hidden />}
      {/* borda de cima listrada e recortada */}
      {over && edge && <div className="stack-edge pointer-events-none absolute inset-x-0 top-0 z-30 h-4" aria-hidden />}
    </div>
  );
}
