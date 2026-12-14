"use client";

import { useCallback, useState } from "react";
import { profile } from "./data";
import { HandbookModal, type Tab } from "./components/Handbook";
import { DialogueBox, type DialogueState } from "./components/DialogueBox";
import { VNScene } from "./components/VNScene";
import { LangToggle, useLang } from "./components/LanguageProvider";
import { Marquee } from "./components/Marquee";
import { Footer } from "./components/Footer";
import { StackLayer, StackScope } from "./components/StickyStack";

function Hero({ onOpenHandbook }: { onOpenHandbook: (tab?: Tab) => void }) {
  const { t, lang } = useLang();
  // Fala atual da caixa: a cena reage a ela (hologramas, cartões, pulinho do personagem...)
  const [dialogue, setDialogue] = useState<DialogueState>({ index: 0, typing: true });

  return (
    <section id="topo" className="relative isolate flex min-h-svh flex-col justify-between overflow-hidden px-6 pt-24 pb-10 sm:px-12">
      {/* cenário de visual novel (o tablet do personagem abre o Handbook) */}
      <VNScene beat={dialogue.index} talking={dialogue.typing} onOpenHandbook={onOpenHandbook} />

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
          onSkip={() => onOpenHandbook()}
          onChange={setDialogue}
        />
      </div>
    </section>
  );
}

export default function Home() {
  const { t } = useLang();
  // Aba com que o Handbook abre; null = fechado
  const [handbook, setHandbook] = useState<Tab | null>(null);
  const openHandbook = useCallback((tab: Tab = "profile") => setHandbook(tab), []);
  const closeHandbook = useCallback(() => setHandbook(null), []);

  return (
    <>
      <LangToggle />
      {/* Cada seção é uma camada: fica presa e a próxima sobe por cima */}
      <StackScope count={2}>
        <main className="contents">
          <StackLayer index={0}>
            <Hero onOpenHandbook={openHandbook} />
          </StackLayer>
        </main>
        <StackLayer index={1} last softIn edge={false}>
          <Marquee className="relative z-10 -mt-2 -rotate-1 bg-acid text-ink" words={t.ui.marquee1} numbered={false} />
          <Footer />
        </StackLayer>
      </StackScope>

      {handbook && <HandbookModal tab={handbook} onClose={closeHandbook} />}
    </>
  );
}
