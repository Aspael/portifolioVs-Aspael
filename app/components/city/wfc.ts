/* Colapso de função de onda (wave function collapse).

   Cada casa da grade começa podendo ser qualquer peça. A cada passo, a casa
   com menos opções (menor entropia) é sorteada, e as vizinhas perdem as peças
   que não encaixam nela, em cascata, até tudo estar decidido. O resultado é
   sempre novo e sempre coerente: um cano nunca termina no meio da parede, uma
   sacada larga sempre tem as duas metades. */

/** Encaixes: duas peças só ficam lado a lado se os lados que se tocam são iguais */
export type Tile = { name: string; weight: number; up: string; down: string; left: string; right: string; /** só no térreo / só no topo */ only?: "bottom" | "top" };

const OPP = { up: "down", down: "up", left: "right", right: "left" } as const;
type Side = keyof typeof OPP;
const SIDES: [Side, number, number][] = [["up", 0, 1], ["down", 0, -1], ["left", -1, 0], ["right", 1, 0]];

/** Devolve o nome da peça em [linha][coluna] (linha 0 = embaixo) */
export function collapse(w: number, h: number, tiles: Tile[], edge: Partial<Record<Side, string[]>>, r: () => number): string[][] {
  for (let attempt = 0; attempt < 12; attempt++) {
    const cells = Array.from({ length: w * h }, (_, i) => {
      const x = i % w;
      const y = (i / w) | 0;
      return tiles.filter((t) =>
        SIDES.every(([s, dx, dy]) => {
          const inside = x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h;
          return inside || !edge[s] || edge[s].includes(t[s]);
        }) && (t.only !== "bottom" || y === 0) && (t.only !== "top" || y === h - 1));
    });
    const spread = (start: number) => {
      const queue = [start];
      while (queue.length) {
        const i = queue.pop()!;
        const x = i % w;
        const y = (i / w) | 0;
        for (const [s, dx, dy] of SIDES) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const n = ny * w + nx;
          const open = new Set(cells[i].map((t) => t[s]));
          const left = cells[n].filter((t) => open.has(t[OPP[s]]));
          if (left.length === cells[n].length) continue;
          cells[n] = left;
          if (!left.length) return false; // contradição: recomeça
          queue.push(n);
        }
      }
      return true;
    };
    let ok = cells.every((c, i) => c.length > 0 && spread(i));
    while (ok) {
      let best = -1;
      let low = Infinity;
      cells.forEach((c, i) => {
        if (c.length < 2) return;
        // entropia de Shannon, com um ruído mínimo para desempatar
        const sum = c.reduce((a, t) => a + t.weight, 0);
        const e = Math.log(sum) - c.reduce((a, t) => a + t.weight * Math.log(t.weight), 0) / sum + r() * 1e-3;
        if (e < low) {
          low = e;
          best = i;
        }
      });
      if (best < 0) return Array.from({ length: h }, (_, y) => cells.slice(y * w, (y + 1) * w).map((c) => c[0].name));
      let k = r() * cells[best].reduce((a, t) => a + t.weight, 0);
      cells[best] = [cells[best].find((t) => (k -= t.weight) <= 0) ?? cells[best][0]];
      ok = spread(best);
    }
  }
  return Array.from({ length: h }, () => Array<string>(w).fill("window"));
}

const t = (name: string, weight: number, up = "-", down = "-", left = "-", right = "-", only?: Tile["only"]): Tile => ({ name, weight, up, down, left, right, only });

/** Peças da fachada */
export const FACADE: Tile[] = [
  t("window", 7),
  t("planter", 1.6),
  t("ac", 1.2),
  t("shutter", 1.3),
  t("balcony", 0.9),
  t("balconyL", 0.8, "-", "-", "-", "b"),
  t("balconyR", 0.8, "-", "-", "b", "-"),
  // cano: sobe do térreo até o telhado, sem interrupção
  t("pipe", 0.8, "p", "p"),
  // escada de incêndio: contínua e presa ao topo
  t("stairs", 0.9, "s", "s"),
  t("stairsEnd", 0.35, "s", "-"),
];
