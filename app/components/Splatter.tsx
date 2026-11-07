// Respingo de "sangue" rosa em estilo pop, desenhado só com formas simples.
// Valores fixos (sem Math.random) para o HTML do servidor e do cliente baterem.

// Núcleo irregular: vários círculos sobrepostos
const core = [
  [0, 0, 30], [18, -10, 22], [-16, 12, 20], [8, 20, 16], [-20, -14, 15], [26, 12, 12],
];
// Tentáculos: ângulo, comprimento, largura na base, raio da gota na ponta
const tendrils = [
  [12, 72, 10, 7], [63, 50, 8, 5], [118, 84, 9, 6], [171, 56, 11, 6],
  [207, 92, 7, 5], [262, 62, 10, 7], [318, 78, 8, 5],
];
// Gotas soltas: x, y, raio
const drops = [
  [-70, -40, 5], [-86, 10, 3], [60, -70, 4], [86, -30, 6], [40, 82, 4], [-30, 86, 6],
  [-62, 60, 3], [92, 46, 3], [-90, -76, 2.5], [20, -94, 3], [76, 76, 2], [-48, -84, 4],
];

export function Splatter({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-100 -100 200 200" className={className} aria-hidden fill="currentColor">
      {core.map(([x, y, r], i) => (
        <circle key={`c${i}`} cx={x} cy={y} r={r} />
      ))}
      {tendrils.map(([a, len, w, r], i) => (
        <g key={`t${i}`} transform={`rotate(${a})`}>
          <path d={`M0,${-w} Q${len * 0.55},${-w * 0.35} ${len},-1.2 L${len},1.2 Q${len * 0.55},${w * 0.35} 0,${w} Z`} />
          <circle cx={len + r * 0.4} r={r} />
        </g>
      ))}
      {drops.map(([x, y, r], i) => (
        <circle key={`d${i}`} cx={x} cy={y} r={r} />
      ))}
    </svg>
  );
}
