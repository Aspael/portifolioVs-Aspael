"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
// WebP comprimido (o PNG original tinha 2,5 MB). O next/image ainda gera AVIF/WebP no tamanho certo.
import apresentacao from "../assets/apresentacao.webp";
import { getCases, profile, type CaseCategory } from "../data";
import { useLang } from "./LanguageProvider";
import {
  AgeIcon,
  BanIcon,
  BotIcon,
  CapIcon,
  ChartIcon,
  CodeIcon,
  CommsIcon,
  ExternalIcon,
  IdeaIcon,
  PinIcon,
  SparkIcon,
} from "./ProfileIcons";
import { GithubIcon, LinkedinIcon, MailIcon } from "./SocialIcons";

type Tab = "profile" | "skills" | "cases" | "contact";

// Idade calculada a partir da data de nascimento (YYYY-MM-DD), com base na data de hoje
function ageFrom(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const now = new Date();
  const month = now.getMonth() + 1;
  const hadBirthday = month > m || (month === m && now.getDate() >= d);
  return now.getFullYear() - y - (hadBirthday ? 0 : 1);
}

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

/* ---------------- Retrato "vivo" ----------------
   Camadas por cima da arte: respiração lenta, parallax com o mouse,
   grade HUD andando e pulsando, brilho varrendo a faixa do nome
   e glitch RGB de vez em quando. */

function LivePortrait({ alt }: { alt: string }) {
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
    e.currentTarget.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
  };
  const leave = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty("--px", "0");
    e.currentTarget.style.setProperty("--py", "0");
  };

  return (
    <div
      onPointerMove={move}
      onPointerLeave={leave}
      className="lp relative overflow-hidden rounded-lg border-2 border-paper/20 shadow-[0_10px_30px_rgba(0,0,0,.6)]"
      // Cópia pequena (≈50 KB) só para o glitch, que aparece em fatias por instantes.
      // Antes usava o PNG original de 2,5 MB, sem passar pela otimização do next/image.
      style={{ "--img": "url(/apresentacao-glitch.webp)" } as CSSProperties}
    >
      {/* arte: respira devagar e reage ao mouse */}
      <div className="lp-depth-1">
        <div className="lp-breathe">
          <Image src={apresentacao} alt={alt} sizes="(min-width: 1024px) 40vw, 100vw" placeholder="blur" className="h-auto w-full" />
          {/* glitch RGB ocasional */}
          <span className="lp-glitch lp-glitch-a" aria-hidden />
          <span className="lp-glitch lp-glitch-b" aria-hidden />
        </div>
      </div>

      {/* grade HUD (mais "perto": mexe mais com o mouse) */}
      <div className="lp-depth-2 pointer-events-none absolute -inset-4" aria-hidden>
        <span className="lp-grid absolute inset-0" />
        <span className="lp-grid lp-grid-pulse absolute inset-0" />
      </div>

      {/* brilho varrendo a faixa do nome */}
      <span className="lp-shine pointer-events-none absolute inset-0" aria-hidden />

      {/* linhas de varredura + cantos de mira */}
      <span className="lp-scan pointer-events-none absolute inset-0" aria-hidden />
      <span className="lp-corners pointer-events-none absolute inset-2" aria-hidden />
    </div>
  );
}

/* ---------------- Aba: Perfil ---------------- */
function ProfilePanel({ booted }: { booted: boolean }) {
  const { t } = useLang();
  // Calculada no navegador: a página é estática, então a idade não fica "congelada" na data do build
  const [age, setAge] = useState<number | null>(null);
  useEffect(() => setAge(ageFrom(profile.birthDate)), []);

  const fields: { icon: ReactNode; label: string; value: string; tone?: "hate" | "idea" }[] = [
    { icon: <AgeIcon />, label: t.ui.fAge, value: age === null ? "··" : `${age} ${t.ui.ageUnit}` },
    { icon: <PinIcon />, label: t.ui.fLocation, value: t.location },
    { icon: <CodeIcon />, label: t.ui.fRole, value: t.area },
    ...(t.education ? [{ icon: <CapIcon />, label: t.ui.fEducation, value: t.education }] : []),
    { icon: <SparkIcon />, label: t.ui.fInterests, value: t.interests },
    { icon: <IdeaIcon />, label: t.ui.fLikes, value: t.likes, tone: "idea" },
    { icon: <BanIcon />, label: t.ui.fDislikes, value: t.dislikes, tone: "hate" },
  ];

  return (
    <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div>
        <LivePortrait alt={`${t.ui.photoOf} ${profile.name}`} />
        <p className="mt-4 font-pixel text-[8px] tracking-widest text-pop">{t.ui.fName}</p>
        <h3 className="mt-1 font-display text-4xl leading-none tracking-wide uppercase sm:text-5xl">{profile.name}</h3>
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
              <span
                className={`hb-neon grid size-9 shrink-0 place-items-center rounded-md group-hover:bg-ink ${
                  f.tone === "hate" ? "text-blood" : f.tone === "idea" ? "hb-idea text-acid" : "text-pop"
                }`}
              >
                {f.icon}
              </span>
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

/* ---------------- Aba: Habilidades ---------------- */
function SkillsPanel() {
  const { t } = useLang();
  const all = t.arsenal.flatMap((g) => g.items);
  const [sel, setSel] = useState(all[0].name);
  const current = all.find((s) => s.name === sel) ?? all[0];

  return (
    <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      {/* níveis em barras segmentadas */}
      <div>
        <PanelTitle>{t.ui.levels}</PanelTitle>
        <ul className="grid gap-3.5 rounded-lg border-2 border-paper/15 bg-ink/40 p-4">
          {t.stats.map((s, i) => (
            <li key={s.label} className="hb-item" style={idx(i)}>
              <div className="flex items-center justify-between gap-2 font-pixel text-[7px] leading-relaxed sm:text-[8px]">
                <span className="text-pop">{s.label}</span>
                <span className="shrink-0 text-acid">{s.rank}</span>
              </div>
              <div className="mt-1.5 flex gap-1">
                {Array.from({ length: 5 }, (_, k) => (
                  <span
                    key={k}
                    className={`h-3 flex-1 rounded-[2px] ${k < s.value ? "hb-seg-on" : "bg-paper/10"}`}
                    style={{ "--k": i + k } as CSSProperties}
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* tecnologias: grade de ícones neon + leitura da selecionada */}
      <div>
        <PanelTitle>{t.ui.skillsTitle}</PanelTitle>
        <div key={current.name} className="hb-switch mb-3 flex items-center gap-4 rounded-lg border-2 border-pop/40 bg-ink/50 p-3">
          <span className="hb-neon grid size-14 shrink-0 place-items-center rounded-md text-acid">
            <Glyph icon={current.icon} className="size-8" />
          </span>
          <div className="min-w-0">
            <p className="font-pixel text-[9px] leading-relaxed text-pop">{current.name}</p>
            <p className="font-vt text-lg leading-tight text-paper/80">{current.desc}</p>
          </div>
        </div>
        <ul className="grid grid-cols-5 gap-2 sm:grid-cols-7">
          {all.map((s, i) => (
            <li key={s.name} className="hb-item" style={idx(i * 0.5)}>
              <button
                type="button"
                title={s.name}
                aria-label={s.name}
                aria-pressed={s.name === current.name}
                onMouseEnter={() => setSel(s.name)}
                onFocus={() => setSel(s.name)}
                onClick={() => setSel(s.name)}
                className={`hb-neon hb-tile grid aspect-square w-full place-items-center rounded-md ${
                  s.name === current.name ? "text-acid" : "text-pop"
                }`}
              >
                <Glyph icon={s.icon} className="size-5 sm:size-6" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ---------------- Aba: Projetos ---------------- */
const catIcon: Record<CaseCategory, ReactNode> = {
  ia: <SparkIcon />,
  rpa: <BotIcon />,
  backend: <CodeIcon />,
  data: <ChartIcon />,
};

function CasesPanel() {
  const { t, lang } = useLang();
  const cases = getCases(lang);
  const [cat, setCat] = useState<CaseCategory | "all">("all");
  const list = cat === "all" ? cases : cases.filter((c) => c.category === cat);
  const filters: (CaseCategory | "all")[] = ["all", "ia", "rpa", "backend", "data"];
  const statusTone = { done: "text-acid border-acid/60", wip: "text-pop border-pop/60", archived: "text-paper/50 border-paper/30" };

  return (
    <div className="p-4 sm:p-6">
      <PanelTitle>{t.ui.casesTitle}</PanelTitle>
      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={cat === f}
            onClick={() => setCat(f)}
            className={`rounded-md border px-2.5 py-1.5 font-pixel text-[8px] transition-colors ${
              cat === f ? "border-acid bg-acid text-ink" : "border-pop/50 text-pop hover:bg-pop hover:text-ink"
            }`}
          >
            {f === "all" ? t.ui.all : t.ui.caseShort[f]}
          </button>
        ))}
      </div>

      <ul key={cat} className="hb-scroll grid max-h-[400px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
        {list.map((c, i) => (
          <li key={c.repo} className="hb-item" style={idx(i)}>
            <a
              href={c.demo ?? c.repo}
              target="_blank"
              rel="noreferrer"
              className="group flex h-full items-start gap-3 rounded-lg border border-paper/10 bg-ink/40 p-3 transition-colors hover:border-pop hover:bg-pop hover:text-ink"
            >
              <span className="hb-neon grid size-9 shrink-0 place-items-center rounded-md text-pop group-hover:bg-ink">
                {catIcon[c.category]}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-vt text-xl leading-none">{c.title}</span>
                  {c.featured && <span className="text-acid group-hover:text-ink" aria-label={t.ui.featured}>★</span>}
                </div>
                <p className="mt-1 line-clamp-2 font-vt text-base leading-tight text-paper/60 group-hover:text-ink/80">{c.summary}</p>
                <span className={`mt-2 inline-block rounded-sm border px-1.5 py-0.5 font-pixel text-[7px] group-hover:border-ink group-hover:text-ink ${statusTone[c.status]}`}>
                  {t.ui.status[c.status]}
                </span>
              </div>
              <ExternalIcon className="size-4 shrink-0 opacity-50 group-hover:opacity-100" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- Aba: Contato ---------------- */
function ContactPanel() {
  const { t } = useLang();
  const links = [
    { label: "LINKEDIN", sub: "/in/george-lucas-leitao", href: profile.linkedin, Icon: LinkedinIcon },
    { label: "GITHUB", sub: `@${profile.handle}`, href: profile.github, Icon: GithubIcon },
    ...(profile.email ? [{ label: t.ui.email, sub: profile.email, href: `mailto:${profile.email}`, Icon: MailIcon }] : []),
  ];

  return (
    <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[auto_1fr] lg:items-center">
      {/* sinal de transmissão */}
      <div className="hb-item relative mx-auto grid size-36 place-items-center" style={idx(0)} aria-hidden>
        <span className="hb-ping absolute inset-0 rounded-full border-2 border-pop" />
        <span className="hb-ping absolute inset-0 rounded-full border-2 border-pop [animation-delay:0.8s]" />
        <span className="hb-neon grid size-20 place-items-center rounded-full text-pop">
          <CommsIcon className="size-9" />
        </span>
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
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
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
export function Handbook() {
  const { t } = useLang();
  const [tab, setTab] = useState<Tab>("profile");
  // depois da primeira troca de aba, as animações não esperam mais a tela "ligar"
  const [booted, setBooted] = useState(false);

  const tabs: { id: Tab; label: string }[] = [
    { id: "profile", label: t.ui.tabProfile },
    { id: "skills", label: t.ui.skillsTitle },
    { id: "cases", label: t.ui.casesTitle },
    { id: "contact", label: t.ui.contact },
  ];
  const current = tabs.find((x) => x.id === tab)!;

  // A grade mais forte acompanha o mouse pela tela
  const trackGrid = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  return (
    <div className="hb-device relative mx-auto max-w-6xl rounded-[2.25rem] border-4 border-ink bg-ink p-3 sm:p-5">
      {/* topo do aparelho: luzes, alto-falante, usuário */}
      <div className="flex items-center justify-between px-3 pb-3 sm:px-4">
        <div className="flex items-center gap-1.5" aria-hidden>
          <span className="hb-led size-2.5 rounded-full bg-pop" />
          <span className="size-2.5 rounded-full bg-acid" />
          <span className="size-2.5 rounded-full bg-paper/30" />
        </div>
        <span className="hidden h-1.5 w-24 rounded-full bg-paper/15 shadow-[inset_0_1px_2px_#000] sm:block" aria-hidden />
        {/* espaçador para manter o alto-falante centralizado */}
        <span className="w-[42px]" aria-hidden />
      </div>

      {/* moldura da tela (profundidade) */}
      <div className="hb-bezel rounded-2xl p-1.5 sm:p-2">
        <div onPointerMove={trackGrid} className="hb-screen group/screen relative overflow-hidden rounded-xl bg-[#120d16] text-paper">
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

            <div className="relative grid md:grid-cols-[190px_1fr]">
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
                    onClick={() => {
                      setTab(x.id);
                      setBooted(true);
                    }}
                    className={`hb-tab flex shrink-0 items-center gap-2 rounded-md px-3 py-2.5 text-left font-pixel text-[10px] uppercase ${
                      tab === x.id ? "bg-paper text-ink" : "text-paper/70"
                    }`}
                  >
                    <span className="hb-arrow text-pop" aria-hidden>
                      ▶
                    </span>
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
                {tab === "profile" && <ProfilePanel booted={booted} />}
                {tab === "skills" && <SkillsPanel />}
                {tab === "cases" && <CasesPanel />}
                {tab === "contact" && <ContactPanel />}
              </div>
            </div>

            {/* rodapé da tela: frase */}
            <p className="relative flex items-center border-t-2 border-paper/10 bg-paper px-3 py-2 font-vt text-xl text-ink sm:text-2xl">
              <span className="hb-neon mr-3 inline-grid size-8 place-items-center rounded-md bg-ink align-middle text-pop">
                <CommsIcon />
              </span>
              {t.motto}
            </p>
          </div>

          {/* camadas de vidro: linhas de varredura, reflexo e vinheta */}
          <div className="hb-scan pointer-events-none absolute inset-0" aria-hidden />
          <div className="hb-glare pointer-events-none absolute inset-0" aria-hidden />
          {/* tela de boot ao ligar */}
          <div className="hb-boot pointer-events-none absolute inset-0 grid place-items-center bg-[#120d16]" aria-hidden>
            <span className="font-pixel text-xs text-pop sm:text-sm">{t.ui.card}</span>
          </div>
        </div>
      </div>

      {/* botões físicos do aparelho */}
      <div className="flex items-center justify-between px-6 pt-4" aria-hidden>
        <span className="hb-btn size-6 rounded-full bg-pop" />
        <span className="h-2 w-16 rounded-full bg-paper/15 shadow-[inset_0_1px_2px_#000]" />
        <span className="hb-btn size-6 rounded-full bg-acid" />
      </div>
    </div>
  );
}
