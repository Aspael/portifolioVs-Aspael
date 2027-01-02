"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCases, profile } from "./data";
import { HandbookModal, type Tab } from "./components/Handbook";
import { DialogueBox, type DialogueState } from "./components/DialogueBox";
import { VNScene } from "./components/VNScene";
import { MachineModal } from "./components/Machine";
import { playDoorClose, playDoorOpen, playSit, playStep, playTablet, playTap, setMuted, wakeAudio } from "./components/sounds";
import { Controls } from "./components/Controls";
import { Close3D } from "./components/Art3D";
import { LangToggle, useLang } from "./components/LanguageProvider";
import type { City, RoomSpot, StreetProp } from "./components/city/engine";

function Hero({ covered, onOpenHandbook, onOpenMachine }: { covered: boolean; onOpenHandbook: (tab?: Tab) => void; onOpenMachine: () => void }) {
  const { t, lang } = useLang();
  const cases = useMemo(() => getCases(lang), [lang]);
  // Fala atual da caixa: a cena reage a ela (hologramas, cartões, pulinho do personagem...)
  const [dialogue, setDialogue] = useState<DialogueState>({ index: 0, typing: true });

  /* Passeio. Com o 3D no ar quem manda é o motor (city), que avisa onde o
     personagem está; sem 3D, andar troca o prédio em frente e entrar mostra o
     projeto na caixa de diálogo. */
  const city = useRef<City | null>(null);
  const [near, setNear] = useState(0); // projeto do prédio em frente
  const [room, setRoom] = useState<number | null>(null); // dentro de qual projeto
  const [spot, setSpot] = useState<RoomSpot>(null);
  const [dark, setDark] = useState(false);
  const [dir, setDir] = useState(0);
  const [face, setFace] = useState(1);
  const [talk, setTalk] = useState(true); // conversa de apresentação na tela
  const [walked, setWalked] = useState(false); // já descobriu que dá para andar
  const [streetProp, setProp] = useState<StreetProp>(null);
  const [sitting, setSitting] = useState(false);
  const [sound, setSound] = useState(true);
  const door = useRef(false); // o escurecer da tela é uma porta (e não a volta ao início)
  // sem 3D, a máquina de lanches é a parada depois do último prédio
  const prop = near === cases.length ? "machine" : streetProp;
  const project = cases[room ?? Math.min(near, cases.length - 1)];

  const walk = useCallback((d: number) => {
    city.current?.walk(d);
    setDir(d);
    if (!d) return;
    wakeAudio();
    setWalked(true);
    setFace(d);
    setTalk(false); // começou a andar: a cidade fica livre
  }, []);

  useEffect(() => {
    if (!dir || room !== null) return;
    const next = () => {
      if (!city.current) setNear((n) => (n + dir + cases.length + 1) % (cases.length + 1));
    };
    const first = window.setTimeout(next, 60); // um toque curto já anda um prédio
    const id = window.setInterval(next, 750);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [dir, room, cases.length]);

  const enterRoom = useCallback((i: number | null) => {
    setRoom(i);
    setSpot(i !== null && city.current ? "door" : null); // sem 3D não há porta: o botão abre o código e o X sai
    setFace(1);
    setTalk(i !== null); // ao entrar, ele apresenta o projeto
  }, []);
  const leave = useCallback(() => {
    if (room === null) return;
    if (city.current) {
      door.current = true;
      city.current.leave();
    } else {
      playDoorClose();
      enterRoom(null);
    }
  }, [room, enterRoom]);
  const actOnProp = useCallback(() => {
    if (room !== null) return;
    if (sitting) {
      playSit(false);
      city.current?.sit(false);
    }
    else if (prop === "machine") onOpenMachine();
    else if (prop === "bench") {
      setTalk(false);
      city.current?.sit(true);
    }
  }, [room, sitting, prop, onOpenMachine]);
  const respawn = useCallback(() => {
    setFace(1);
    setSpot(null);
    setTalk(true); // no ponto de partida, a apresentação volta
  }, []);
  const spawn = useCallback(() => {
    door.current = false;
    if (city.current) return city.current.spawn();
    enterRoom(null);
    setNear(0);
    respawn();
  }, [enterRoom, respawn]);
  // a tela escurece quando a porta abre e clareia quando ela fecha
  const fade = useCallback((v: boolean) => {
    setDark(v);
    if (!door.current) return;
    if (v) playDoorOpen();
    else {
      playDoorClose();
      door.current = false;
    }
  }, []);
  const sit = useCallback((on: boolean) => {
    setSitting(on);
    if (on) playSit(true);
  }, []);
  const toggleSound = useCallback((on: boolean) => {
    setMuted(!on);
    setSound(on);
    playTap(); // confirma que o som voltou (calado, não toca)
  }, []);
  const action = useCallback(() => {
    if (sitting || (room === null && near === cases.length)) actOnProp();
    else if (room === null) {
      setTalk(false);
      if (city.current) {
        door.current = true;
        wakeAudio();
        city.current.enter();
      } else {
        playDoorOpen();
        enterRoom(near);
      }
    } else if (spot === "door") leave();
    else window.open(cases[room].repo, "_blank", "noopener");
  }, [room, near, spot, cases, sitting, leave, enterRoom, actOnProp]);

  const inside = room !== null;
  const lines = inside ? [project.summary, `Stack: ${project.stack.join(", ")}.`, t.ui.xpRoom] : t.dialogue;

  return (
    <section id="topo" className="relative isolate flex min-h-svh flex-col justify-between overflow-hidden px-6 pt-24 pb-5 sm:px-12 sm:pb-8">
      {/* cenário de visual novel (o tablet do personagem abre o Handbook) */}
      <VNScene
        beat={talk && !inside ? dialogue.index : -1}
        talking={talk && dialogue.typing}
        covered={covered}
        onOpenHandbook={onOpenHandbook}
        explore={{ city, room, walking: dir !== 0, face, dark, free: !talk || inside, onNear: setNear, onRoom: enterRoom, onSpot: setSpot, onProp: setProp, onSit: sit, onSpawn: respawn, onStep: playStep, onFade: fade }}
      />

      {/* Título só para leitores de tela e buscadores (a página precisa de um h1) */}
      <h1 className="sr-only">
        {profile.name} — {t.role}
      </h1>

      {inside && <Close3D label={t.ui.xpLeave} onClick={leave} className="xp-close" />}

      <div className="mt-auto w-full md:ml-auto md:mr-4 md:w-[min(48rem,56vw)]">
        {talk && (
          <DialogueBox
            key={`${lang}-${room}`}
            speaker={profile.name}
            lines={lines}
            hint={t.dialogueHint}
            ariaLabel={t.dialogueAria}
            onChange={setDialogue}
          />
        )}
        {!walked && <p className="xp-hint">{t.ui.xpHint}</p>}
        <div className="relative mt-4 flex items-center md:justify-end">
          <Controls
            label={sitting ? t.ui.xpStand : !inside && near === cases.length ? t.ui.xpMachine : !inside ? t.ui.xpEnter : spot === "door" ? t.ui.xpLeave : t.ui.xpCode}
            title={sitting ? t.ui.xpBench : !inside && near === cases.length ? t.ui.machineTitle : project.title}
            disabled={covered || dark}
            onWalk={walk}
            onAction={action}
            onProp={actOnProp}
            onBack={leave}
            pulse={!walked}
          />
          {!talk && (
            <div className="xp-float">
              <button type="button" className="xp-chip xp-sound" aria-pressed={sound} aria-label={t.ui.xpSound} title={t.ui.xpSound} onClick={() => toggleSound(!sound)}>
                {sound ? "🔊" : "🔇"}
              </button>
              <button type="button" className="xp-chip" disabled={dark} onClick={spawn}>
                ↺ {t.ui.xpSpawn}
              </button>
              {!inside && !sitting && streetProp && (
                <button type="button" className="xp-chip xp-prop" disabled={dark} onClick={actOnProp}>
                  <kbd>F</kbd> {streetProp === "machine" ? t.ui.xpMachine : t.ui.xpSit}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  // Aba com que o Handbook abre; null = fechado
  const [handbook, setHandbook] = useState<Tab | null>(null);
  const openHandbook = useCallback((tab: Tab = "profile") => {
    playTablet(true);
    setHandbook(tab);
  }, []);
  const [machine, setMachine] = useState(false);
  const openMachine = useCallback(() => setMachine(true), []);
  const closeMachine = useCallback(() => setMachine(false), []);
  const closeHandbook = useCallback(() => {
    playTablet(false);
    setHandbook(null);
  }, []);

  return (
    <>
      <LangToggle />
      <main>
        <Hero covered={handbook !== null || machine} onOpenHandbook={openHandbook} onOpenMachine={openMachine} />
      </main>

      {handbook && <HandbookModal tab={handbook} onClose={closeHandbook} />}
      {machine && <MachineModal onClose={closeMachine} />}
    </>
  );
}
