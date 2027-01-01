import type { CSSProperties } from "react";

/* Nome em letras recortadas: cada uma com tamanho, giro e altura próprios, e
   algumas em negativo. A variação é fixa (servidor e navegador iguais). */
const CUTS = [
  { s: 1.22, r: -6, y: 0 }, { s: 0.92, r: 4, y: 2, inv: true }, { s: 1.08, r: -2, y: -1 }, { s: 0.96, r: 5, y: 1 },
  { s: 1.16, r: -4, y: 0, inv: true }, { s: 0.9, r: 3, y: 2 }, { s: 1.12, r: -3, y: -1 },
];

export function CutText({ text }: { text: string }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span className="cut" aria-hidden>
        {[...text].map((ch, i) => {
          if (ch === " ") return <span key={i} className="cut-gap" />;
          const c = CUTS[i % CUTS.length];
          return (
            <span key={i} className={c.inv ? "cut-inv" : undefined} style={{ fontSize: `${c.s}em`, rotate: `${c.r}deg`, translate: `0 ${c.y}px` } as CSSProperties}>
              {ch}
            </span>
          );
        })}
      </span>
    </>
  );
}
