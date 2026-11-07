"use client";

import { useState } from "react";
import { profile } from "../data";
import { useLang } from "./LanguageProvider";
import { Reveal } from "./Reveal";
import { GithubIcon, LinkedinIcon, MailIcon } from "./SocialIcons";

// Janelinha da seção de contato: "liga" como uma tela, flutua de leve
// e, ao clicar em "Vamos conversar", abre os links de contato.
export function ContactWindow() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);

  const links = [
    { label: "LINKEDIN", href: profile.linkedin, Icon: LinkedinIcon },
    { label: "GITHUB", href: profile.github, Icon: GithubIcon },
    ...(profile.email ? [{ label: t.ui.email, href: `mailto:${profile.email}`, Icon: MailIcon }] : []),
  ];
  // "GEORGE LUCAS" → "George Lucas"
  const displayName = profile.name.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase());

  return (
    <Reveal>
      <div className="footer-window relative mx-auto max-w-3xl">
        <div className="-rotate-2 border-4 border-paper bg-ink text-paper shadow-[12px_12px_0_var(--color-blood)]">
          {/* barra da janela */}
          <div className="flex items-center justify-between gap-3 border-b-4 border-paper bg-blood px-4 py-1.5">
            <span className="font-text text-[10px] font-bold tracking-[0.3em] text-paper">
              {t.ui.section} 04 · {t.ui.footerKicker}
            </span>
            <span className="flex gap-1.5" aria-hidden>
              <span className="size-3 -skew-x-12 bg-acid" />
              <span className="size-3 -skew-x-12 bg-pop" />
              <span className="size-3 -skew-x-12 bg-paper" />
            </span>
          </div>

          <div className="relative overflow-hidden p-6 sm:p-10">
            <div className="halftone absolute inset-0 text-blood/25" aria-hidden />
            <div className="footer-scan pointer-events-none absolute inset-x-0 h-16" aria-hidden />
            <div className="relative">
              <p className="win-line font-display text-4xl tracking-tight text-pop sm:text-6xl" style={{ animationDelay: "0.35s" }}>
                {t.ui.footerTitle}
              </p>
              <p className="win-line mt-2 max-w-xl text-lg text-paper sm:text-2xl" style={{ animationDelay: "0.5s" }}>
                {t.ui.footerText}
                <span className="blink ml-1 text-acid" aria-hidden>
                  ▌
                </span>
              </p>
              <ul className="mt-6 flex flex-wrap gap-2">
                {t.ui.footerTags.map((tag, i) => (
                  <li
                    key={tag}
                    className="win-line -skew-x-12 bg-paper px-3 py-0.5 font-display text-lg tracking-wider text-ink"
                    style={{ animationDelay: `${0.65 + i * 0.08}s` }}
                  >
                    {tag}
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                aria-controls="contact-links"
                className={`win-line slant-tag mt-8 inline-block -rotate-2 px-6 py-2 pr-10 font-display text-2xl tracking-wider text-ink transition-transform hover:-translate-y-1 ${
                  open ? "bg-pop" : "bg-acid hover:bg-pop"
                }`}
                style={{ animationDelay: "1s" }}
              >
                {t.ui.footerCta.replace("▶", open ? "▼" : "▶")}
              </button>

              {/* links que aparecem ao clicar */}
              {open && (
                <div id="contact-links" className="mt-8">
                  <div className="flex flex-wrap gap-4">
                    {links.map((l, i) => (
                      <a
                        key={l.label}
                        href={l.href}
                        target={l.href.startsWith("mailto") ? undefined : "_blank"}
                        rel="noreferrer"
                        className="contact-pop slant-tag flex -rotate-2 items-center gap-3 bg-paper px-6 py-2 pr-10 font-display text-2xl tracking-wider text-ink transition-transform hover:-translate-y-1 hover:bg-acid"
                        style={{ animationDelay: `${i * 90}ms` }}
                      >
                        <l.Icon className="size-6 shrink-0" />
                        {l.label}
                      </a>
                    ))}
                  </div>
                  <p className="contact-pop mt-8 text-right font-display text-3xl tracking-wider text-pop" style={{ animationDelay: "200ms" }}>
                    — {profile.handle} <span className="text-paper">({displayName})</span>
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Reveal>
  );
}
