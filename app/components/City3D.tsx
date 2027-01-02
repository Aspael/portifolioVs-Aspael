"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { City, RoomSpot, StreetProp } from "./city/engine";
import type { Place } from "./city/world";

/** Ligação entre o passeio (página) e o motor 3D */
export type Explore = {
  /** comandos do motor; null enquanto o 3D não está no ar */
  city: RefObject<City | null>;
  room: number | null;
  walking: boolean;
  face: number;
  dark: boolean;
  /** passeando: o personagem diminui para deixar ver a cidade */
  free: boolean;
  onNear: (i: number) => void;
  onRoom: (i: number | null) => void;
  onSpot: (s: RoomSpot) => void;
  onProp: (p: StreetProp) => void;
  onSit: (on: boolean) => void;
  onSpawn: () => void;
  onStep: (indoors: boolean) => void;
  onFade: (dark: boolean) => void;
};

/* Tela (canvas) da cidade 3D. O motor (three.js) só é baixado aqui, depois da
   página pronta. Se o aparelho não der conta, avisa com onStatus(false) e o
   cenário em PNG continua no lugar. */
export function City3D({ night, paused, places, explore, onStatus }: { night: boolean; paused: boolean; places: Place[]; explore: Explore; onStatus: (on: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const city = useRef<City | null>(null);
  const isPaused = useRef(paused);
  // valores mais recentes, sem refazer a cena quando mudam
  const now = useRef({ places, explore });
  useEffect(() => {
    now.current = { places, explore };
  });
  const remote = explore.city;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let gone = false;
    // um canvas novo por cena: um contexto WebGL descartado não pode ser reaproveitado
    const canvas = document.createElement("canvas");
    canvas.className = "vn-gl-canvas";
    el.append(canvas);
    const move = (e: PointerEvent) => city.current?.pointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);

    // espera a página ficar ociosa: a primeira fala não engasga
    const idle = new Promise<void>((ok) => ("requestIdleCallback" in window ? window.requestIdleCallback(() => ok(), { timeout: 1500 }) : setTimeout(ok, 400)));
    Promise.all([import("./city/engine"), idle])
      .then(([{ createCity }]) => {
        if (gone) return;
        city.current = createCity(canvas, {
          night,
          // lugar do personagem sem o parallax do mouse: na cena 3D ele fica preso ao chão
          anchor: () => {
            const char = el.closest(".vn")?.querySelector<HTMLElement>(".vn-char");
            const layer = char?.closest<HTMLElement>(".vn-layer");
            if (!char || !layer) return null;
            const r = char.getBoundingClientRect();
            const m = new DOMMatrix(getComputedStyle(layer).transform);
            return new DOMRect(r.x - m.e, r.y - m.f, r.width, r.height);
          },
          calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          places: now.current.places,
          room: now.current.explore.room,
          onNear: (i) => now.current.explore.onNear(i),
          onRoom: (i) => now.current.explore.onRoom(i),
          onSpot: (s) => now.current.explore.onSpot(s),
          onProp: (p) => now.current.explore.onProp(p),
          onSit: (on) => now.current.explore.onSit(on),
          onSpawn: () => now.current.explore.onSpawn(),
          onStep: (indoors) => now.current.explore.onStep(indoors),
          onFade: (v) => now.current.explore.onFade(v),
          onReady: () => {
            remote.current = city.current;
            canvas.dataset.on = "true";
            onStatus(true);
          },
          onFail: () => {
            remote.current = null;
            onStatus(false);
          },
        });
        city.current.pause(isPaused.current);
        if (window.matchMedia("(pointer: fine)").matches) window.addEventListener("pointermove", move, { passive: true });
      })
      .catch(() => {
        if (!gone) onStatus(false);
      });

    return () => {
      gone = true;
      window.removeEventListener("pointermove", move);
      city.current?.dispose();
      city.current = remote.current = null;
      now.current.explore.onFade(false);
      now.current.explore.onProp(null);
      now.current.explore.onSit(false);
      canvas.remove();
    };
  }, [night, onStatus, remote]);

  useEffect(() => city.current?.setPlaces(places), [places]);

  useEffect(() => {
    isPaused.current = paused;
    city.current?.pause(paused);
  }, [paused]);

  return <div ref={box} className="vn-gl" aria-hidden />;
}
