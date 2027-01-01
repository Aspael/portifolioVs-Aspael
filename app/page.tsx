"use client";

import { useCallback, useState } from "react";
import { profile } from "./data";
import { HandbookModal, type Tab } from "./components/Handbook";
import { DialogueBox, type DialogueState } from "./components/DialogueBox";
import { VNScene } from "./components/VNScene";
import { LangToggle, useLang } from "./components/LanguageProvider";

function Hero({ covered, onOpenHandbook }: { covered: boolean; onOpenHandbook: (tab?: Tab) => void }) {
  const { t, lang } = useLang();
  // Fala atual da caixa: a cena reage a ela (hologramas, cartões, pulinho do personagem...)
  const [dialogue, setDialogue] = useState<DialogueState>({ index: 0, typing: true });

  return (
    <section id="topo" className="relative isolate flex min-h-svh flex-col justify-between overflow-hidden px-6 pt-24 pb-10 sm:px-12">
      {/* cenário de visual novel (o tablet do personagem abre o Handbook) */}
      <VNScene beat={dialogue.index} talking={dialogue.typing} covered={covered} onOpenHandbook={onOpenHandbook} />

      {/* Título só para leitores de tela e buscadores (a página precisa de um h1) */}
      <h1 className="sr-only">
        {profile.name} — {t.role}
      </h1>

      <div className="mt-auto w-full md:ml-auto md:mr-4 md:w-[min(48rem,56vw)]">
        <DialogueBox
          key={lang}
          speaker={profile.name}
          lines={t.dialogue}
          hint={t.dialogueHint}
          ariaLabel={t.dialogueAria}
          onChange={setDialogue}
        />
      </div>
    </section>
  );
}

export default function Home() {
  // Aba com que o Handbook abre; null = fechado
  const [handbook, setHandbook] = useState<Tab | null>(null);
  const openHandbook = useCallback((tab: Tab = "profile") => setHandbook(tab), []);
  const closeHandbook = useCallback(() => setHandbook(null), []);

  return (
    <>
      <LangToggle />
      <main>
        <Hero covered={handbook !== null} onOpenHandbook={openHandbook} />
      </main>

      {handbook && <HandbookModal tab={handbook} onClose={closeHandbook} />}
    </>
  );
}
