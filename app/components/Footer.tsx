"use client";

import { useEffect, useRef } from "react";
import { profile } from "../data";
import { useLang } from "./LanguageProvider";

// Rodapé com fundo em imagem/vídeo (a janelinha agora fica na seção 04).
//
// Fundo: passe `image` (ex.: "/footer/wallpaper.webp") e/ou `video`
// (ex.: "/footer/wallpaper.mp4"). Sem nenhum dos dois, usa um fundo
// animado em CSS no estilo do site.
// O vídeo só é baixado e tocado quando o rodapé aparece na tela.
export function Footer({ image, video }: { image?: string; video?: string }) {
  const { t } = useLang();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; // fica só a imagem (poster)
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) el.play().catch(() => {});
        else el.pause();
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <footer className="cv-auto relative isolate overflow-hidden border-t-4 border-blood bg-ink px-6 py-14 sm:px-12">
      {/* ---------- fundo ---------- */}
      <div className="absolute inset-0 -z-10" aria-hidden>
        {video ? (
          <video
            ref={videoRef}
            className="h-full w-full object-cover"
            src={video}
            poster={image}
            muted
            loop
            playsInline
            preload="none"
          />
        ) : image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading="lazy" decoding="async" className="footer-pan h-full w-full object-cover" />
        ) : (
          <>
            <div className="spotlight absolute inset-0" />
            <div className="footer-stripes stripes absolute -inset-[50%] text-pop/[0.07]" />
            <div className="checker-floor absolute bottom-0 left-1/2 h-[70%] w-[220%] -translate-x-1/2 opacity-30" />
          </>
        )}
        {/* escurece o fundo para o texto ficar legível */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/40" />
        <div className="halftone halftone-fade absolute inset-0 text-pop/30" />
      </div>


      {/* ---------- linha final ---------- */}
      <div className="flex flex-col items-center justify-between gap-2 font-text text-xs text-paper/70 sm:flex-row">
        <span>
          © 2026 {profile.name} · {t.ui.rights}
        </span>
        <a href="#topo" className="hover:text-pop">
          {t.ui.backToTop}
        </a>
      </div>
    </footer>
  );
}
