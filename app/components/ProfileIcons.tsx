// Ícones do Dev Handbook: traço fino, geométrico, estilo neon / sci-fi.
// Herdam a cor do texto (currentColor); o brilho neon vem do CSS (.hb-neon).

type IconProps = { className?: string };

function Base({ className = "size-5", children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

// relógio com marcações de órbita
export const AgeIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="7.5" />
    <path d="M12 8v4l2.8 1.8" />
    <path d="M12 1.5v2M12 20.5v2M1.5 12h2M20.5 12h2" />
  </Base>
);

// marcador de mapa com base de radar
export const PinIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 18s5.5-4.9 5.5-9.3a5.5 5.5 0 0 0-11 0C6.5 13.1 12 18 12 18z" />
    <circle cx="12" cy="8.7" r="1.8" />
    <path d="M5 21.5h14M8 19.5h8" />
  </Base>
);

// terminal
export const CodeIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="2.5" y="4" width="19" height="16" rx="1.5" />
    <path d="M6.5 9.5l3 2.5-3 2.5M12 15h5" />
  </Base>
);

export const CapIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M2 9.5l10-5 10 5-10 5z" />
    <path d="M6 11.5v4.5c3 2 9 2 12 0v-4.5M22 9.5v5" />
  </Base>
);

// átomo (interesses: full stack + LLMs)
export const SparkIcon = (p: IconProps) => (
  <Base {...p}>
    <ellipse cx="12" cy="12" rx="10" ry="3.8" />
    <ellipse cx="12" cy="12" rx="10" ry="3.8" transform="rotate(60 12 12)" />
    <ellipse cx="12" cy="12" rx="10" ry="3.8" transform="rotate(-60 12 12)" />
    <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
  </Base>
);

// lâmpada (ideia / imaginação) — animada via .hb-idea
export const IdeaIcon = (p: IconProps) => (
  <Base {...p}>
    <path className="hb-bulb" d="M8.5 14.5A5 5 0 1 1 15.5 14.5c-.9.8-1.5 1.6-1.5 2.5h-4c0-.9-.6-1.7-1.5-2.5z" />
    <path d="M10 20h4M10.5 22.5h3" />
    <path className="hb-rays" d="M12 1v1.5M3.5 4.5l1 1M20.5 4.5l-1 1M1.5 11H3M21 11h1.5" />
  </Base>
);

// alerta (odeia)
export const BanIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3l9.5 17h-19z" />
    <path d="M12 10v4.5M12 17.3v.2" />
  </Base>
);

// transmissão / mensagem (frase do rodapé)
export const CommsIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 4.5h18v11.5H10l-5 4v-4H3z" />
    <path d="M7.5 10.2h.01M12 10.2h.01M16.5 10.2h.01" strokeWidth="2.4" />
  </Base>
);

// robô (RPA / automação)
export const BotIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="4" y="7" width="16" height="12" rx="2" />
    <path d="M12 3v4M9 12h.01M15 12h.01M9.5 16h5M2 12v3M22 12v3" />
  </Base>
);

// gráfico (dados)
export const ChartIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 3v18h18" />
    <path d="M7 15l4-4 3 3 6-7" />
  </Base>
);

// seta de link externo
export const ExternalIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </Base>
);
