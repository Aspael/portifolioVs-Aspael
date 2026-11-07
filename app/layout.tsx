import type { Metadata } from "next";
import { Anton, M_PLUS_1p, Press_Start_2P, Space_Mono, VT323 } from "next/font/google";
import "./globals.css";
import { content, profile } from "./data";
import { LanguageProvider } from "./components/LanguageProvider";
import { Reticle } from "./components/Reticle";

// Só os pesos realmente usados (menos arquivos de fonte para baixar).
// A fonte de código aparece só mais abaixo, então não é pré-carregada.
const anton = Anton({ variable: "--nf-anton", weight: "400", subsets: ["latin"], display: "swap" });
const text = M_PLUS_1p({ variable: "--nf-text", weight: ["400", "700"], subsets: ["latin"], display: "swap" });
// Fontes pixeladas do Dev Handbook (seção Perfil, abaixo da dobra)
const pixel = Press_Start_2P({ variable: "--nf-pixel", weight: "400", subsets: ["latin"], display: "swap", preload: false });
const vt = VT323({ variable: "--nf-vt", weight: "400", subsets: ["latin"], display: "swap", preload: false });
const code = Space_Mono({ variable: "--nf-code", weight: ["400", "700"], subsets: ["latin"], display: "swap", preload: false });

export const metadata: Metadata = {
  title: `${profile.name} — ${content.pt.role}`,
  description: `Portfólio de ${profile.name}: ${content.pt.role}. Perfil, habilidades, projetos e contato.`,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${anton.variable} ${text.variable} ${code.variable} ${pixel.variable} ${vt.variable} antialiased`}
    >
      <body className="min-h-svh">
        <LanguageProvider>{children}</LanguageProvider>
        <Reticle src="/cursor/mira.webp" />
      </body>
    </html>
  );
}
