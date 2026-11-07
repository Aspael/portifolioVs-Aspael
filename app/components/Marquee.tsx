// Carrossel infinito de cartões inclinados.
// A trilha tem duas cópias da lista e anda -50%, então o loop é contínuo.
// Passar o mouse pausa o carrossel e destaca o cartão.

const tones = {
  light: ["bg-ink text-paper", "bg-pop text-ink", "bg-paper text-ink"],
  dark: ["bg-paper text-ink", "bg-blood text-paper", "bg-acid text-ink"],
};

export function Marquee({
  words,
  className = "",
  reverse = false,
  tone = "light",
  numbered = true,
}: {
  words: string[];
  className?: string;
  reverse?: boolean;
  tone?: "light" | "dark";
  numbered?: boolean;
}) {
  // Listas curtas são repetidas para a faixa sempre cobrir telas largas
  const list = words.length < 6 ? [...words, ...words] : words;
  const row = (copy: number) =>
    list.map((w, j) => {
      const i = j % words.length;
      return (
      <span
        key={`${copy}-${j}`}
        className={`carousel-card slant-tag mx-3 flex shrink-0 items-baseline gap-3 px-5 py-1.5 pr-9 shadow-[4px_4px_0_rgba(0,0,0,0.5)] ${tones[tone][j % 3]} ${j % 2 ? "rotate-2" : "-rotate-2"}`}
      >
        {numbered && <span className="font-text text-xs font-bold opacity-70">{String(i + 1).padStart(2, "0")}</span>}
        {w}
      </span>
      );
    });

  return (
    <div className={`carousel overflow-hidden border-y-4 border-ink py-3 ${className}`} aria-label={words.join(", ")} role="marquee">
      <div className={`marquee-track ${reverse ? "reverse" : ""} font-display text-2xl tracking-widest whitespace-nowrap sm:text-3xl`}>
        <div className="flex py-1" aria-hidden>{row(0)}</div>
        <div className="flex py-1" aria-hidden>{row(1)}</div>
      </div>
    </div>
  );
}
