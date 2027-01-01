"use client";

import { useEffect, useRef } from "react";
import type { City } from "./city/engine";

/* Tela (canvas) da cidade 3D. O motor (three.js) só é baixado aqui, depois da
   página pronta. Se o aparelho não der conta, avisa com onStatus(false) e o
   cenário em PNG continua no lugar. */
export function City3D({ night, paused, onStatus }: { night: boolean; paused: boolean; onStatus: (on: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const city = useRef<City | null>(null);
  const isPaused = useRef(paused);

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
          anchor: () => el.closest(".vn")?.querySelector(".vn-char-talk")?.getBoundingClientRect() ?? null,
          calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onReady: () => {
            canvas.dataset.on = "true";
            onStatus(true);
          },
          onFail: () => onStatus(false),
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
      city.current = null;
      canvas.remove();
    };
  }, [night, onStatus]);

  useEffect(() => {
    isPaused.current = paused;
    city.current?.pause(paused);
  }, [paused]);

  return <div ref={box} className="vn-gl" aria-hidden />;
}
