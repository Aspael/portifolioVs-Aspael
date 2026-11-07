"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { content, langs, type Content, type Lang } from "../data";

const STORAGE_KEY = "lang";

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: Content };
const LanguageContext = createContext<Ctx | null>(null);

// Pequena "store" do idioma escolhido, salva no localStorage.
// O HTML do servidor é sempre PT; no navegador vale a escolha salva.
const listeners = new Set<() => void>();
let memoryLang: Lang | null = null;

function readLang(): Lang {
  if (memoryLang) return memoryLang;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && (langs as string[]).includes(saved)) return saved as Lang;
  } catch {}
  return "pt";
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, readLang, () => "pt" as Lang);

  useEffect(() => {
    document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    memoryLang = l;
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {}
    listeners.forEach((cb) => cb());
  }, []);

  return <LanguageContext.Provider value={{ lang, setLang, t: content[lang] }}>{children}</LanguageContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLang precisa estar dentro de <LanguageProvider>");
  return ctx;
}

export function LangToggle() {
  const { lang, setLang, t } = useLang();
  return (
    <div
      role="group"
      aria-label={t.ui.langAria}
      className="slant-tag fixed top-4 left-4 z-[56] flex -rotate-3 bg-ink p-1 pr-6 font-display text-lg tracking-widest shadow-[4px_4px_0_var(--color-blood)] md:top-6 md:left-6"
    >
      {langs.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          title={content[l].langName}
          className={`px-3 py-0.5 transition-colors ${
            lang === l ? "bg-pop text-ink" : "text-paper hover:text-acid"
          }`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
