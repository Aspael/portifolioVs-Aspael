import Image from "next/image";

/* Objetos 3D do site: PNGs com transparência em public/3d, todos renderizados
   com a mesma luz, a mesma paleta e o mesmo contorno de tinta do personagem.
   Já saem no tamanho certo e bem leves, então vão direto, sem o otimizador.
   São decorativos (alt vazio): o texto ao lado é que dá o significado. */
export type Art =
  | "badge" | "ban" | "brain" | "btn-acid" | "btn-pop" | "bulb" | "cake" | "cap" | "chart"
  | "chip" | "close" | "db" | "dish" | "drum" | "emote-0" | "emote-1" | "emote-2" | "folder" | "laptop"
  | "moon" | "pin" | "rays" | "robot" | "server" | "sun";

/** Botão de fechar: só o X, modelado em 3D */
export function Close3D({ label, onClick, className = "", autoFocus }: { label: string; onClick: () => void; className?: string; autoFocus?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`close3d ${className}`} aria-label={label} title={label} autoFocus={autoFocus}>
      <Art3D name="close" size={192} className="h-full w-full" />
    </button>
  );
}

export function Art3D({ name, size, className = "" }: { name: Art; size: number; className?: string }) {
  return <Image src={`/3d/${name}.png`} alt="" width={size} height={size} draggable={false} unoptimized loading="eager" className={`art3d ${className}`} />;
}
