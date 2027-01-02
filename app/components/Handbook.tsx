"use client";

import { useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { caseCategories, getCases, profile, type CaseCategory } from "../data";
import { playTap } from "./sounds";
import { useLang } from "./LanguageProvider";
import { Art3D, Close3D, type Art } from "./Art3D";
import { ExternalIcon } from "./ProfileIcons";
import { GithubIcon, LinkedinIcon, MailIcon } from "./SocialIcons";
import { SkillBullets } from "./SkillBullets";

export type Tab = "profile" | "skills" | "cases" | "work" | "contact";

// Idade calculada a partir da data de nascimento (YYYY-MM-DD), com base na data de hoje
function ageFrom(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const now = new Date();
  const month = now.getMonth() + 1;
  const hadBirthday = month > m || (month === m && now.getDate() >= d);
  return now.getFullYear() - y - (hadBirthday ? 0 : 1);
}

// A idade não muda com a página aberta: não há o que assinar
const noSubscribe = () => () => {};
const readAge = () => ageFrom(profile.birthDate);

const idx = (i: number) => ({ "--i": i }) as CSSProperties;

function PanelTitle({ children }: { children: ReactNode }) {
  return (
    <p className="mb-3 flex items-center gap-2 font-pixel text-[10px] text-acid">
      <span className="hb-arrow-bob" aria-hidden>
        ▶
      </span>
      {children}
      <span className="hb-caret inline-block h-3 w-2 bg-acid" aria-hidden />
    </p>
  );
}

// Ícone de tecnologia (SVG colorido) redesenhado como neon: vira máscara pintada com a cor do texto
function Glyph({ icon, className = "size-6" }: { icon: string; className?: string }) {
  return (
    <span className="hb-glow inline-block" aria-hidden>
      <span className={`hb-glyph block ${className}`} style={{ "--src": `url(/skills/${icon}.svg)` } as CSSProperties} />
    </span>
  );
}

// Filtros em pílula (grupos de habilidades, categorias de projetos)
function Chips<T extends string | number>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="mb-3 flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-md border px-2.5 py-1.5 font-pixel text-[8px] uppercase transition-colors ${
            value === o.id ? "border-acid bg-acid text-ink" : "border-pop/50 text-pop hover:bg-pop hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Aba: Perfil ---------------- */
function ProfilePanel({ booted, onGo }: { booted: boolean; onGo: (tab: Tab) => void }) {
  const { t } = useLang();
  // Calculada no navegador: a página é estática, então a idade não fica "congelada" na data do build
  const age = useSyncExternalStore(noSubscribe, readAge, () => null);

  const fields: { icon: Art; label: string; value: string; tone?: "hate" | "idea" }[] = [
    { icon: "cake", label: t.ui.fAge, value: age === null ? "··" : `${age} ${t.ui.ageUnit}` },
    { icon: "pin", label: t.ui.fLocation, value: t.location },
    { icon: "laptop", label: t.ui.fRole, value: t.area },
    ...(t.education ? [{ icon: "cap" as const, label: t.ui.fEducation, value: t.education }] : []),
    { icon: "brain", label: t.ui.fInterests, value: t.interests },
    { icon: "bulb", label: t.ui.fLikes, value: t.likes, tone: "idea" },
    { icon: "ban", label: t.ui.fDislikes, value: t.dislikes, tone: "hate" },
  ];

  const shortcuts: { tab: Tab; label: string; art: Art }[] = [
    { tab: "skills", label: t.ui.skillsTitle, art: "drum" },
    { tab: "cases", label: t.ui.casesTitle, art: "folder" },
    { tab: "contact", label: t.ui.contact, art: "dish" },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* ficha do nome (sem foto) */}
      <div className="self-start">
        <PanelTitle>{t.ui.fName}</PanelTitle>
        <div className="hb-item rounded-lg border-2 border-pop/40 bg-ink/50 p-4 sm:p-5" style={idx(0)}>
          <p className="font-pixel text-[8px] tracking-widest text-pop">@{profile.handle.toUpperCase()}</p>
          <h3 className="mt-2 font-display text-4xl leading-none tracking-wide uppercase sm:text-5xl">{profile.name}</h3>
          <p className="mt-3 font-vt text-xl leading-tight text-paper/80">{t.role}</p>
        </div>

        {/* bancada 3D: robô, notebook e chip */}
        <div className="hb-item hb-desk mt-4" style={idx(1)} aria-hidden>
          <Art3D name="robot" size={260} className="hb-desk-robot" />
          <Art3D name="laptop" size={260} className="hb-desk-laptop" />
          <Art3D name="chip" size={160} className="hb-desk-chip" />
          <Art3D name="brain" size={128} className="hb-desk-spark" />
        </div>

        {/* atalhos para as outras abas */}
        <div className="mt-4 grid grid-cols-3 gap-3">
          {shortcuts.map((s, i) => (
            <button key={s.tab} type="button" onClick={() => onGo(s.tab)} style={idx(2 + i)} className="hb-item hb-key group">
              <Art3D name={s.art} size={128} className="size-14 transition-transform group-hover:-translate-y-1 group-hover:scale-110 sm:size-16" />
              <span className="font-pixel text-[6px] uppercase sm:text-[8px]">{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="self-start">
        <PanelTitle>{t.ui.attributes}</PanelTitle>
        <ul className="overflow-hidden rounded-lg border-2 border-paper/15 bg-ink/40">
          {fields.map((f, i) => (
            <li
              key={f.label}
              style={idx(i)}
              className={`${booted ? "hb-item" : "hb-row"} group flex items-center gap-3 border-b border-paper/10 px-3 py-2.5 transition-colors last:border-b-0 odd:bg-paper/[0.04] hover:bg-pop hover:text-ink`}
            >
              <Art3D name={f.icon} size={96} className="size-10 shrink-0 transition-transform group-hover:scale-125 group-hover:-rotate-6" />
              <div className="min-w-0 flex-1">
                <p className={`font-pixel text-[8px] leading-relaxed group-hover:text-ink ${f.tone === "hate" ? "text-blood" : "text-pop"}`}>
                  {f.label}
                </p>
                <p className="font-vt text-xl leading-tight">{f.value}</p>
              </div>
              <span className="opacity-0 transition-opacity group-hover:opacity-100" aria-hidden>
                ◀
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ---------------- Aba: Projetos ----------------
   Lista à esquerda, leitura do projeto selecionado à direita e a stack
   em ícones neon. */
const catArt: Record<CaseCategory, Art> = { ia: "chip", rpa: "robot", backend: "server", data: "chart" };

// Ícones (em /public/skills) das tecnologias da stack
const stackIcon: Record<string, string> = {
  TypeScript: "typescript",
  NestJS: "nestjs",
  "Next.js": "nextdotjs",
  Python: "python",
  Playwright: "playwright",
  FastAPI: "fastapi",
  n8n: "n8n",
  RAG: "rag",
  Vue: "vuedotjs",
  LLMs: "llms",
  "Node.js": "nodedotjs",
  Jupyter: "jupyter",
  LangChain: "langchain",
  MCP: "agents",
  CLI: "linux",
};

function CasesPanel() {
  const { t, lang } = useLang();
  const cases = getCases(lang);
  const [cat, setCat] = useState<CaseCategory | "all">("all");
  const list = cat === "all" ? cases : cases.filter((c) => c.category === cat);
  const [sel, setSel] = useState(cases[0].repo);
  const current = list.find((c) => c.repo === sel) ?? list[0];
  const n = list.indexOf(current);
  const statusTone = { done: "text-acid border-acid/60", wip: "text-pop border-pop/60", archived: "text-paper/50 border-paper/30" };
  const pad = (v: number) => String(v).padStart(2, "0");

  return (
    <div className="grid grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      {/* categorias + lista de projetos */}
      <div>
        <PanelTitle>{t.ui.casesTitle}</PanelTitle>
        <Chips
          options={[{ id: "all" as const, label: t.ui.all }, ...caseCategories.map((c) => ({ id: c, label: t.ui.caseShort[c] }))]}
          value={cat}
          onChange={setCat}
        />
        <ul key={cat} className="hb-scroll max-h-[340px] overflow-hidden overflow-y-auto rounded-lg border-2 border-paper/15 bg-ink/40">
          {list.map((c, i) => {
            const on = c.repo === current.repo;
            return (
              <li key={c.repo} className="hb-item border-b border-paper/10 last:border-b-0" style={idx(i * 0.5)}>
                <button
                  type="button"
                  aria-pressed={on}
                  onMouseEnter={() => setSel(c.repo)}
                  onFocus={() => setSel(c.repo)}
                  onClick={() => setSel(c.repo)}
                  className={`group flex w-full items-center gap-3 px-3 py-2 text-left transition-colors ${
                    on ? "bg-paper/10 text-acid" : "odd:bg-paper/[0.04] hover:bg-pop hover:text-ink"
                  }`}
                >
                  <span className={`font-pixel text-[8px] ${on ? "text-acid" : "text-pop group-hover:text-ink"}`}>{pad(i + 1)}</span>
                  <Art3D name={catArt[c.category]} size={64} className="-my-1 size-7 shrink-0" />
                  <span className="min-w-0 flex-1 truncate font-vt text-xl leading-tight">{c.title}</span>
                  {c.featured && <span className={on ? "text-acid" : "text-acid group-hover:text-ink"} aria-label={t.ui.featured}>★</span>}
                  <span className={on ? "hb-arrow-bob" : "opacity-0"} aria-hidden>
                    ◀
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 font-pixel text-[7px] leading-relaxed text-paper/40">{t.ui.casesHint}</p>
      </div>

      {/* leitura do projeto selecionado */}
      <div>
        <PanelTitle>
          {t.ui.project} {pad(n + 1)}/{pad(list.length)}
        </PanelTitle>
        <div key={current.repo} className="hb-switch rounded-lg border-2 border-pop/40 bg-ink/50 p-3 sm:p-4" aria-live="polite">
          <div className="flex items-center gap-4">
            <Art3D key={current.category} name={catArt[current.category]} size={200} className="hb-pop3d size-20 shrink-0 sm:size-24" />
            <div className="min-w-0">
              <p className="font-pixel text-[8px] leading-relaxed text-pop">
                {t.ui.caseCategory[current.category]}
                {current.featured && <span className="ml-2 text-acid">★ {t.ui.featured}</span>}
              </p>
              <p className="font-display text-lg leading-none min-[380px]:text-2xl tracking-wide uppercase sm:text-4xl">{current.title}</p>
            </div>
          </div>
          <p className="mt-3 font-vt text-lg leading-tight text-paper/80">{current.summary}</p>
          <span className={`mt-3 inline-block rounded-sm border px-1.5 py-0.5 font-pixel text-[7px] ${statusTone[current.status]}`}>
            {t.ui.status[current.status]}
          </span>
        </div>

        {/* stack em ícones neon, como a grade de habilidades */}
        <p className="mt-4 mb-2 font-pixel text-[8px] text-acid">STACK</p>
        <ul key={`s-${current.repo}`} className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {current.stack.map((s, i) => (
            <li key={s} className="hb-item" style={idx(i * 0.5)}>
              <span title={s} className="hb-neon grid aspect-square w-full place-items-center gap-1 rounded-md p-1 text-pop">
                {stackIcon[s] ? <Glyph icon={stackIcon[s]} className="size-5 sm:size-6" /> : <span className="font-pixel text-[9px] text-acid">{s.slice(0, 3).toUpperCase()}</span>}
                <span className="max-w-full truncate font-pixel text-[6px] text-paper/70">{s}</span>
              </span>
            </li>
          ))}
        </ul>

        {/* links do projeto */}
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {[
            { label: t.ui.viewCode, href: current.repo, Icon: GithubIcon },
            ...(current.demo ? [{ label: t.ui.viewLive, href: current.demo, Icon: ExternalIcon }] : []),
          ].map(({ label, href, Icon }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noreferrer"
              className="group flex items-center gap-3 rounded-lg border border-paper/15 bg-ink/40 p-2.5 transition-colors hover:border-pop hover:bg-pop hover:text-ink"
            >
              <span className="hb-neon grid size-8 shrink-0 place-items-center rounded-md text-pop group-hover:bg-ink">
                <Icon className="size-4" />
              </span>
              <span className="font-pixel text-[9px]">{label}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Aba: Experiência ---------------- */
export function ExperiencePanel() {
  const { t } = useLang();
  return (
    <div className="p-4 sm:p-6">
      <PanelTitle>{t.ui.workTitle.toUpperCase()}</PanelTitle>
      <ol className="grid gap-4">
        {t.experience.map((x, i) => (
          <li key={x.org} className="hb-item flex items-center gap-4 rounded-lg border-2 border-pop/40 bg-ink/50 p-4" style={idx(i)}>
            <Art3D name={x.icon} size={200} className="size-20 shrink-0 sm:size-24" />
            <div className="min-w-0">
              <p className="font-display text-3xl leading-none tracking-wide text-acid uppercase sm:text-4xl">{x.org}</p>
              <p className="mt-2 font-vt text-2xl leading-tight">{x.role}</p>
              {(x.place || x.period) && <p className="font-vt text-lg leading-tight text-paper/60">{[x.place, x.period].filter(Boolean).join(" · ")}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------------- Aba: Contato ---------------- */
export function ContactPanel() {
  const { t } = useLang();
  const links = [
    { label: "LINKEDIN", sub: "/in/george-lucas-leitao", href: profile.linkedin, Icon: LinkedinIcon },
    { label: "GITHUB", sub: `@${profile.handle}`, href: profile.github, Icon: GithubIcon },
    ...(profile.email ? [{ label: t.ui.email, sub: profile.email, href: `mailto:${profile.email}`, Icon: MailIcon }] : []),
  ];

  return (
    <div className="grid grid-cols-1 gap-6 p-4 *:min-w-0 sm:p-6 lg:grid-cols-[auto_1fr] lg:items-center">
      {/* sinal de transmissão */}
      <div className="hb-item relative mx-auto grid size-48 place-items-center" style={idx(0)} aria-hidden>
        <span className="hb-ping absolute inset-0 rounded-full border-2 border-pop" />
        <span className="hb-ping absolute inset-0 rounded-full border-2 border-pop [animation-delay:0.8s]" />
        <Art3D name="dish" size={360} className="hb-float size-40" />
      </div>

      <div>
        <PanelTitle>{t.ui.contact}</PanelTitle>
        <p className="hb-item font-display text-3xl tracking-tight text-pop sm:text-4xl" style={idx(1)}>
          {t.ui.footerTitle}
        </p>
        <p className="hb-item font-vt text-2xl leading-tight" style={idx(2)}>
          {t.ui.footerText}
          <span className="blink ml-1 text-acid" aria-hidden>
            ▌
          </span>
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {t.ui.footerTags.map((tag, i) => (
            <li key={tag} className="hb-item rounded-sm border border-acid/50 px-2 py-1 font-pixel text-[8px] text-acid" style={idx(3 + i * 0.5)}>
              {tag}
            </li>
          ))}
        </ul>
        <div className="mt-5 grid grid-cols-1 gap-2 *:min-w-0 sm:grid-cols-2">
          {links.map(({ label, sub, href, Icon }, i) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noreferrer"
              style={idx(5 + i)}
              className="hb-item group flex items-center gap-3 rounded-lg border border-paper/15 bg-ink/40 p-3 transition-colors hover:border-pop hover:bg-pop hover:text-ink"
            >
              <span className="hb-neon grid size-10 shrink-0 place-items-center rounded-md text-pop group-hover:bg-ink">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-pixel text-[9px]">{label}</span>
                <span className="block truncate font-vt text-lg leading-tight text-paper/60 group-hover:text-ink/80">{sub}</span>
              </span>
              <ExternalIcon className="size-4 shrink-0 opacity-50 group-hover:opacity-100" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Aparelho ---------------- */
export function Handbook({ initialTab = "profile" }: { initialTab?: Tab }) {
  const { t } = useLang();
  const [tab, setTab] = useState<Tab>(initialTab);
  // depois da primeira troca de aba, as animações não esperam mais a tela "ligar"
  const [booted, setBooted] = useState(false);

  const tabs: { id: Tab; label: string; art: Art }[] = [
    { id: "profile", label: t.ui.tabProfile, art: "badge" },
    { id: "skills", label: t.ui.skillsTitle, art: "drum" },
    { id: "cases", label: t.ui.casesTitle, art: "folder" },
    { id: "work", label: t.ui.workTitle, art: "laptop" },
    { id: "contact", label: t.ui.contact, art: "dish" },
  ];
  const current = tabs.find((x) => x.id === tab)!;
  const go = (id: Tab) => {
    setTab(id);
    setBooted(true);
  };

  // A grade mais forte acompanha o mouse pela tela
  const trackGrid = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  return (
    <div className="hb-device relative mx-auto max-w-6xl" onClick={(e) => (e.target as Element).closest("button, a") && playTap()}>
      {/* luzes e alto-falante, por cima da moldura 3D */}
      <div className="hb-top" aria-hidden>
        <span className="hb-led size-2.5 rounded-full bg-pop" />
        <span className="size-2.5 rounded-full bg-acid" />
        <span className="size-2.5 rounded-full bg-paper/30" />
        <span className="hb-speaker" />
      </div>

      {/* a tela avança sobre a parte de dentro da moldura */}
      <div className="hb-inner">
        <div onPointerMove={trackGrid} className="hb-screen group/screen relative overflow-hidden rounded-[10px] bg-[#130e0e] text-paper">
          {/* conteúdo que "liga" como uma TV */}
          <div className="hb-power relative">
            <div className="hb-grid pointer-events-none absolute inset-0" />
            <div className="hb-grid hb-grid-glow pointer-events-none absolute inset-0" />

            {/* barra de status */}
            <div className="relative flex items-center justify-between gap-3 bg-pop px-4 py-2 text-ink">
              <span className="font-pixel text-[11px] leading-none sm:text-sm">
                {t.ui.card}
                <span key={tab} className="hb-switch ml-3 hidden text-[8px] sm:inline-block">
                  · {tab === "profile" ? t.ui.cardSub : current.label.toUpperCase()}
                </span>
              </span>
              <span className="flex items-center gap-1.5 font-pixel text-[8px]" aria-hidden>
                <svg viewBox="0 0 28 14" className="h-3 w-6">
                  <rect x="1" y="1" width="23" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                  <rect x="4" y="4" width="17" height="6" fill="currentColor" />
                  <rect x="25" y="4.5" width="2" height="5" fill="currentColor" />
                </svg>
                100%
              </span>
            </div>

            <div className="relative grid grid-cols-1 *:min-w-0 md:grid-cols-[212px_1fr]">
              {/* menu de abas: trocam o conteúdo da tela */}
              <div
                role="tablist"
                aria-label={t.ui.card}
                className="flex gap-1 overflow-x-auto border-b-2 border-paper/10 p-2 md:flex-col md:border-r-2 md:border-b-0 md:p-3"
              >
                {tabs.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    role="tab"
                    id={`hb-tab-${x.id}`}
                    aria-selected={tab === x.id}
                    aria-controls="hb-panel"
                    onClick={() => go(x.id)}
                    className={`hb-tab flex shrink-0 items-center gap-2 rounded-md px-2.5 py-2.5 text-left font-pixel text-[9px] uppercase ${
                      tab === x.id ? "bg-paper text-ink" : "text-paper/70"
                    }`}
                  >
                    <Art3D name={x.art} size={64} className="hb-tab-art size-7 md:size-9" />
                    <span className="hb-tab-label">{x.label}</span>
                  </button>
                ))}
              </div>

              {/* conteúdo da aba: troca com efeito de "mudar de canal" */}
              <div
                key={tab}
                id="hb-panel"
                role="tabpanel"
                aria-labelledby={`hb-tab-${tab}`}
                className={`relative md:min-h-[460px] ${booted ? "hb-switch" : ""}`}
              >
                {tab === "profile" && <ProfilePanel booted={booted} onGo={go} />}
                {tab === "skills" && <SkillBullets />}
                {tab === "cases" && <CasesPanel />}
                {tab === "work" && <ExperiencePanel />}
                {tab === "contact" && <ContactPanel />}
              </div>
            </div>

          </div>

          {/* camadas de vidro: linhas de varredura, reflexo e vinheta */}
          <div className="hb-scan pointer-events-none absolute inset-0" aria-hidden />
          <div className="hb-glare pointer-events-none absolute inset-0" aria-hidden />
          {/* tela de boot ao ligar */}
          <div className="hb-boot pointer-events-none absolute inset-0 grid place-items-center bg-[#130e0e]" aria-hidden>
            <span className="font-pixel text-xs text-pop sm:text-sm">{t.ui.card}</span>
          </div>
        </div>
      </div>

      {/* botões físicos 3D do aparelho */}
      <div className="hb-buttons" aria-hidden>
        <Art3D name="btn-pop" size={64} />
        <span className="hb-speaker" />
        <Art3D name="btn-acid" size={64} />
      </div>
    </div>
  );
}

/* ---------------- Janela do aparelho ----------------
   O Handbook não é mais uma seção: abre por cima da página quando o
   visitante toca no tablet do personagem (ou num cartão da cena).
   Fecha no botão, no Esc ou clicando fora do aparelho. */
export function HandbookModal({ tab, onClose }: { tab: Tab; onClose: () => void }) {
  const { t } = useLang();
  return (
    <Modal label={t.ui.profileTitle} onClose={onClose} width="max-w-6xl">
      {/* "reveal" ligado: o aparelho liga como uma TV toda vez que abre */}
      <div className="reveal pt-8" data-shown="true">
        <Handbook initialTab={tab} />
      </div>
    </Modal>
  );
}

/** Janela por cima da página (tablet e máquina de lanches) */
export function Modal({ label, onClose, width, children }: { label: string; onClose: () => void; width: string; children: ReactNode }) {
  const { t } = useLang();

  useEffect(() => {
    // devolve o foco a quem abriu (o tablet) e trava a rolagem da página
    const opener = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      root.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="hb-modal fixed inset-0 z-[80] overflow-y-auto bg-ink/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="flex min-h-full items-center justify-center p-3 sm:p-8">
        <div className={`hb-modal-body relative w-full ${width}`} onClick={(e) => e.stopPropagation()}>
          <Close3D label={t.ui.vnClose} onClick={onClose} className="absolute -top-2 right-1 z-10 sm:-top-6 sm:-right-3" autoFocus />
          {children}
        </div>
      </div>
    </div>
  );
}
