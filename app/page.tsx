"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { profile } from "./data";
import { Handbook } from "./components/Handbook";
import { DialogueBox, type DialogueState } from "./components/DialogueBox";
import { VNScene } from "./components/VNScene";
import { LangToggle, useLang } from "./components/LanguageProvider";
import { Marquee } from "./components/Marquee";
import { Reveal } from "./components/Reveal";
import { Splatter } from "./components/Splatter";
import { Footer } from "./components/Footer";
import { ContactWindow } from "./components/ContactWindow";
import { StackLayer, StackScope } from "./components/StickyStack";

// Componentes interativos pesados e abaixo da dobra: vão para chunks
// separados, então não pesam no JavaScript inicial da página.
const SkillBullets = dynamic(() => import("./components/SkillBullets").then((m) => m.SkillBullets), {
  loading: () => <div className="min-h-[560px]" aria-hidden />,
});

const ProjectBullets = dynamic(() => import("./components/ProjectBullets").then((m) => m.ProjectBullets), {
  loading: () => <div className="min-h-[560px]" aria-hidden />,
});

function SectionTitle({ kicker, title, tone = "paper" }: { kicker?: string; title: string; tone?: "paper" | "ink" }) {
  return (
    <Reveal className="reveal-title mb-12">
      {kicker && (
        <span className="anim-kicker slant-tag inline-block -rotate-2 bg-acid px-3 py-0.5 pr-6 font-text text-xs font-bold tracking-widest text-ink">
          {kicker}
        </span>
      )}
      <h2
        className={`anim-title mt-2 -rotate-2 font-display text-6xl leading-none tracking-tight uppercase sm:text-8xl ${
          tone === "paper" ? "text-paper" : "text-ink"
        }`}
      >
        {title}
      </h2>
    </Reveal>
  );
}

function Intro() {
  const { t } = useLang();
  // Quando a cortina termina de sair, a intro é removida do DOM. Escondida
  // (visibility: hidden) ela continuava animando o texto gigante sem parar, e o
  // navegador recalculava a página a cada quadro: em telas grandes isso
  // derrubava as animações para ~10 fps.
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <div
      className="intro pointer-events-none fixed inset-0 z-[70] grid place-items-center overflow-hidden bg-pop"
      aria-hidden
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setGone(true);
      }}
    >
      <div className="halftone absolute inset-0 text-ink/15" />
      <div className="intro-slash absolute h-40 w-[150vw] origin-left -rotate-12 bg-ink sm:h-56" />
      <p className="intro-word relative font-display text-7xl tracking-tight text-blood sm:text-9xl lg:text-[11rem]">
        {t.ui.intro}
        <span className="text-paper">!</span>
      </p>
    </div>
  );
}

function Hero() {
  const { t, lang } = useLang();
  // Fala atual da caixa: a cena reage a ela (hologramas, cartões, pulinho do personagem...)
  const [dialogue, setDialogue] = useState<DialogueState>({ index: 0, typing: true });

  return (
    <section id="topo" className="relative isolate flex min-h-svh flex-col justify-between overflow-hidden px-6 pt-24 pb-10 sm:px-12">
      {/* cenário de visual novel */}
      <VNScene beat={dialogue.index} talking={dialogue.typing} />

      {/* Título só para leitores de tela e buscadores (a página precisa de um h1) */}
      <h1 className="sr-only">
        {profile.name} — {t.role}
      </h1>

      <div className="mt-auto w-full md:ml-auto md:mr-4 md:w-[min(48rem,56vw)]">
        <DialogueBox
          key={lang}
          speaker={profile.handle.toUpperCase()}
          lines={t.dialogue}
          hint={t.dialogueHint}
          ariaLabel={t.dialogueAria}
          menu={{ auto: t.ui.vnAuto, log: t.ui.vnLog, skip: t.ui.vnSkip, close: t.ui.vnClose }}
          skipTo="#perfil"
          onChange={setDialogue}
        />
      </div>
    </section>
  );
}

function Perfil() {
  const { t } = useLang();
  return (
    <section id="perfil" className="cv-auto relative isolate overflow-hidden bg-paper px-6 py-24 text-ink sm:px-12">
      <div className="halftone absolute inset-0 -z-10 text-pop/25" />
      <SectionTitle title={t.ui.profileTitle} tone="ink" />
      <Reveal>
        <Handbook />
      </Reveal>
    </section>
  );
}

function Arsenal() {
  const { t } = useLang();
  return (
    <section id="arsenal" className="cv-auto relative isolate overflow-hidden bg-ink px-6 py-24 sm:px-12">
      {/* fundo: holofote rosa, retícula e listras diagonais */}
      <div className="spotlight absolute inset-0 -z-10" />
      <div className="halftone halftone-fade absolute inset-0 -z-10 text-pop/30" />
      <div className="stripes absolute inset-0 -z-10 text-pop/[0.06]" />
      <Splatter className="absolute -right-24 -bottom-20 -z-10 w-[min(70vw,520px)] -rotate-12 text-pop/80" />

      <SectionTitle title={t.ui.skillsTitle} />

      <Reveal>
        <SkillBullets />
      </Reveal>
    </section>
  );
}

function Casos() {
  const { t } = useLang();
  return (
    <section id="casos" className="cv-auto relative isolate overflow-hidden bg-ink px-6 pt-28 pb-24 sm:px-12">
      <div className="halftone halftone-fade absolute inset-0 -z-10 text-blood/40" />
      <div className="stripes absolute inset-0 -z-10 text-blood/[0.05]" />
      <SectionTitle title={t.ui.casesTitle} />

      <Reveal>
        <ProjectBullets />
      </Reveal>

      <a
        href={`${profile.github}?tab=repositories`}
        target="_blank"
        rel="noreferrer"
        className="slant-tag mt-16 inline-block -rotate-2 bg-acid px-6 py-3 pr-10 font-display text-2xl tracking-wider text-ink transition-transform hover:-translate-y-1 hover:bg-pop"
      >
        {t.ui.allRepos}
      </a>
    </section>
  );
}

function Contato() {
  return (
    <section id="contato" className="cv-auto relative isolate overflow-hidden bg-pop px-6 py-28 text-ink sm:px-12">
      <div className="checker absolute inset-0 -z-10 rotate-[-8deg] scale-150 opacity-15" />
      <Splatter className="absolute -top-10 -left-16 -z-10 w-64 text-blood" />
      <Splatter className="absolute -right-12 -bottom-14 -z-10 w-80 rotate-45 text-ink" />
      <ContactWindow />
    </section>
  );
}

export default function Home() {
  const { t } = useLang();
  return (
    <>
      <Intro />
      <LangToggle />
      {/* Cada seção é uma camada: fica presa e a próxima sobe por cima */}
      <StackScope count={6}>
        <main className="contents">
          <StackLayer index={0}>
            <Hero />
          </StackLayer>
          <StackLayer index={1} edge={false} stick={false}>
            <Marquee className="relative z-10 -mt-2 -rotate-1 bg-acid text-ink" words={t.ui.marquee1} numbered={false} />
            <Perfil />
          </StackLayer>
          <StackLayer index={2} edge={false} cover={false} softOut>
            <Marquee className="relative z-10 -mt-2 rotate-1 bg-ink text-paper" reverse tone="dark" words={t.ui.marquee2} numbered={false} />
            <Arsenal />
          </StackLayer>
          <StackLayer index={3} softIn softOut>
            <Casos />
          </StackLayer>
          <StackLayer index={4} softIn softOut>
            <Contato />
          </StackLayer>
        </main>
        <StackLayer index={5} last softIn>
          <Footer />
        </StackLayer>
      </StackScope>
    </>
  );
}
