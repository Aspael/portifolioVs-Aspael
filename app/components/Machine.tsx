"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { profile } from "../data";
import { useLang } from "./LanguageProvider";
import { Art3D, type Art } from "./Art3D";
import { Modal } from "./Handbook";
import { GithubIcon, LinkedinIcon, MailIcon } from "./SocialIcons";
import { playKey, playVend } from "./sounds";

/* Máquina de lanches da calçada. Cada produto é uma parte do currículo:
   latas = contatos, barras de chocolate = experiência, salgadinhos =
   habilidades (uma prateleira por grupo). Clicar no produto, ou digitar o
   código no teclado, faz a mola girar, o pacote cair e a gaveta mostrar o que
   ele guarda. */

type Product = {
  code: string;
  kind: "can" | "bar" | "bag";
  name: string;
  /** de que parte do currículo ele vem */
  group: string;
  title: string;
  text: string;
  skill?: string;
  art?: Art;
  Icon?: typeof GithubIcon;
  href?: string;
};
type Shelf = { letter: string; label: string; items: Product[] };

const DROP_MS = 950;
const COLORS = 4; // variações de embalagem no CSS

function useShelves(): Shelf[] {
  const { t } = useLang();
  return useMemo(() => {
    const contacts = [
      { name: "LinkedIn", text: "/in/george-lucas-leitao", href: profile.linkedin, Icon: LinkedinIcon },
      { name: "GitHub", text: `@${profile.handle}`, href: profile.github, Icon: GithubIcon },
      ...(profile.email ? [{ name: t.ui.email, text: profile.email, href: `mailto:${profile.email}`, Icon: MailIcon }] : []),
    ].map((c) => ({ ...c, kind: "can" as const, title: c.name, group: t.ui.machineContact }));
    const work = t.experience.map((x) => ({
      kind: "bar" as const,
      name: x.org,
      title: x.role,
      text: [x.org, x.place, x.period].filter(Boolean).join(" · "),
      art: x.icon as Art,
      group: t.ui.workTitle,
    }));
    const rows: { label: string; items: Omit<Product, "code">[] }[] = [
      { label: `${t.ui.machineContact} + ${t.ui.workTitle}`, items: [...contacts, ...work] },
      ...t.arsenal.map((g) => ({ label: g.group, items: g.items.map((s) => ({ kind: "bag" as const, name: s.name, title: s.name, text: s.desc, skill: s.icon, group: t.ui.skillsTitle })) })),
    ];
    return rows.map((r, j) => {
      const letter = "ABCDEFGH"[j];
      return { letter, label: r.label, items: r.items.map((p, i) => ({ ...p, code: `${letter}${i + 1}` })) };
    });
  }, [t]);
}

function Pack({ p }: { p: Product }) {
  const color = (p.code.charCodeAt(0) + Number(p.code.slice(1))) % COLORS;
  return (
    <span className={`vm-pack vm-${p.kind}`} data-color={color} data-long={p.name.length > 14}>
      <span className="vm-logo">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG pequeno, sem otimização */}
        {p.skill && <img src={`/skills/${p.skill}.svg`} alt="" draggable={false} />}
        {p.art && <Art3D name={p.art} size={128} />}
        {p.Icon && <p.Icon className="size-full" />}
      </span>
      <span className="vm-brand">{p.name}</span>
    </span>
  );
}

/** Mola que segura (e empurra) o pacote */
function Coil() {
  return (
    <svg className="vm-coil" viewBox="0 0 80 18" preserveAspectRatio="none" aria-hidden>
      <path d="M2 9c0-9 14-9 14 0s-9 9-9 0 16-9 16 0-9 9-9 0 16-9 16 0-9 9-9 0 16-9 16 0-9 9-9 0 16-9 16 0-9 9-9 0 16-9 16 0-9 9-9 0 18-9 18 0" />
    </svg>
  );
}

export function MachineModal({ onClose }: { onClose: () => void }) {
  const { t } = useLang();
  const shelves = useShelves();
  const all = shelves.flatMap((s) => s.items);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState(false);
  const [falling, setFalling] = useState<string | null>(null);
  const [out, setOut] = useState<string | null>(null); // o que está na gaveta
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const buy = (p: Product) => {
    if (falling) return;
    playVend();
    setTyped(p.code);
    setError(false);
    setOut(null);
    setFalling(p.code);
    timer.current = window.setTimeout(() => {
      setFalling(null);
      setOut(p.code);
      setTyped("");
    }, DROP_MS);
  };
  const press = (k: string) => {
    if (falling) return;
    const letter = /[A-Z]/.test(k);
    const next = letter ? k : typed + k;
    const p = all.find((x) => x.code === next);
    if (p) return buy(p);
    const bad = !letter; // número sem letra, ou código que não existe
    playKey(!bad);
    setError(bad);
    setTyped(bad ? "" : next);
  };

  const got = all.find((p) => p.code === out);
  const screen = error ? t.ui.machineError : falling ? t.ui.machineWait : got ? t.ui.machineTake : typed ? `${typed}_` : t.ui.machinePick;

  return (
    <Modal label={t.ui.machineTitle} onClose={onClose} width="max-w-5xl">
      <div className="vm mt-8">
        <p className="vm-sign">{t.ui.machineTitle}</p>
        <div className="vm-body">
          {/* vitrine */}
          <div className="vm-glass">
            {shelves.map((s) => (
              <section key={s.letter} className="vm-shelf" aria-label={s.label}>
                <p className="vm-shelf-name">{s.label}</p>
                <div className="vm-row">
                  {s.items.map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      className="vm-slot"
                      data-kind={p.kind}
                      data-falling={falling === p.code}
                      aria-disabled={falling !== null}
                      aria-label={`${p.code}: ${p.name} (${p.group})`}
                      onClick={() => buy(p)}
                    >
                      <span className="vm-stack" aria-hidden>
                        <Pack p={p} />
                        <Pack p={p} />
                      </span>
                      <Coil />
                      <span className="vm-tag" aria-hidden>{p.code}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <span className="vm-shine" aria-hidden />
          </div>

          {/* painel: visor, teclado e moedeiro */}
          <div className="vm-panel">
            <p className="vm-screen" data-error={error} role="status">{screen}</p>
            <div className="vm-keys">
              {[...shelves.map((s) => s.letter), "1", "2", "3", "4", "5", "6", "7", "8"].map((k) => (
                <button key={k} type="button" className="vm-key" data-letter={/[A-Z]/.test(k)} onClick={() => press(k)}>
                  {k}
                </button>
              ))}
            </div>
            <div className="vm-coin" aria-hidden>
              <i />
              <span>{t.ui.machineFree}</span>
            </div>
          </div>
        </div>

        {/* gaveta: acompanha a rolagem, então o produto sempre aparece */}
        <div className="vm-tray" data-full={!!got} aria-live="polite">
          {got ? (
            <div key={got.code} className="vm-got">
              <span className="vm-got-pack" aria-hidden>
                <Pack p={got} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="vm-got-group">{got.code} · {got.group}</p>
                <p className="vm-got-title">{got.title}</p>
                <p className="vm-got-text">{got.text}</p>
              </div>
              {got.href && (
                <a className="vm-open" href={got.href} target="_blank" rel="noreferrer" onClick={() => playKey(true)}>
                  {t.ui.machineOpen}
                </a>
              )}
            </div>
          ) : (
            <p className="vm-flap" style={{ "--shake": falling ? 1 : 0 } as CSSProperties}>{t.ui.machinePush}</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
