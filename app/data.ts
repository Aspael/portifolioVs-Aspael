// ============================================================
//  EDITE AQUI: todo o conteúdo do portfólio vive neste arquivo.
//  Cada texto existe em português (pt) e inglês (en).
//  Fonte: github.com/Aspael (README do perfil + repositórios)
// ============================================================

export type Lang = "pt" | "en";
export const langs: Lang[] = ["pt", "en"];

export const profile = {
  name: "GEORGE LUCAS",
  shortName: "GEORGE",
  handle: "Aspael",
  birthDate: "2004-01-04", // a idade é calculada a partir daqui (ano-mês-dia)
  avatar: "https://avatars.githubusercontent.com/u/140275151?v=4",
  email: "", // opcional: preencha para aparecer o botão de e-mail
  github: "https://github.com/Aspael",
  linkedin: "https://www.linkedin.com/in/george-lucas-leitao/",
};

export type CaseStatus = "done" | "wip" | "archived";
export type CaseCategory = "ia" | "rpa" | "backend" | "data";
export const caseCategories: CaseCategory[] = ["ia", "rpa", "backend", "data"];

type CaseBase = { repo: string; category: CaseCategory; stack: string[]; status: CaseStatus; demo?: string; featured?: boolean };
type CaseText = { title: string; summary: string };
export type Case = CaseBase & CaseText;

export type Experience = { role: string; org: string; place?: string; period?: string; icon: "laptop" | "robot" };

const gh = (repo: string) => `https://github.com/Aspael/${repo}`;

const caseBase: CaseBase[] = [
  { repo: gh("ParadgmaControll"), category: "ia", stack: ["Python", "FastAPI", "Next.js", "Kotlin", "MCP"], status: "wip", featured: true },
  { repo: gh("Neurix"), category: "ia", stack: ["TypeScript", "Node.js", "CLI", "LLMs"], status: "wip", featured: true },
  { repo: gh("SteamMLChain"), category: "ia", stack: ["Python", "LangChain", "FastAPI", "Vue", "scikit-learn"], status: "done", demo: "https://steamcost.vercel.app", featured: true },
  { repo: gh("ML-STEAMCOST"), category: "data", stack: ["Python", "scikit-learn", "LangChain", "Jupyter"], status: "done" },
  { repo: gh("GrammatikLint"), category: "ia", stack: ["Python", "FastAPI", "spaCy"], status: "done" },
  { repo: gh("Bookmarkk"), category: "ia", stack: ["TypeScript", "NestJS", "Next.js", "OpenRouter"], status: "wip", featured: true },
  { repo: gh("rpa-portal-transparencia"), category: "rpa", stack: ["Python", "Playwright", "FastAPI", "n8n", "RAG"], status: "wip", featured: true },
  { repo: gh("between-them-entre-eles-"), category: "ia", stack: ["Vue", "LLMs"], status: "done", featured: true },
  { repo: gh("DATA-VALIDATION-API"), category: "backend", stack: ["TypeScript", "Node.js", "Rust"], status: "done", featured: true },
  { repo: gh("web-doctor"), category: "backend", stack: ["TypeScript", "CLI"], status: "done" },
  { repo: gh("DETECTOR_PHISHING"), category: "rpa", stack: ["Python", "RPA"], status: "done" },
  { repo: gh("NEAR-ml-etl"), category: "data", stack: ["Python", "ETL"], status: "done" },
  { repo: gh("NOTA-FISCAL_AUTOMA-O"), category: "rpa", stack: ["Python"], status: "done" },
  { repo: gh("repo-testers"), category: "backend", stack: ["Python", "CI/CD"], status: "done" },
  { repo: gh("enem_bahia_analise-de-dados"), category: "data", stack: ["Python", "pandas", "Jupyter"], status: "archived" },
  { repo: gh("SOLID"), category: "backend", stack: ["TypeScript"], status: "archived" },
];

const pt = {
  langName: "Português",
  role: "Desenvolvedor de IA · LLMs, Agentes e RAG",
  area: "Programador Supremo",
  location: "Manaus, Amazonas · Brasil",
  interests: "Desenvolvimento full stack e LLMs",
  likes: "Usar a criatividade e a imaginação",
  dislikes: "Alucinação de IA",
  dialogue: [
    "Olá! Seja bem-vindo ao meu portfólio.",
    "Sou desenvolvedor de IA, com foco em LLMs, agentes e sistemas RAG.",
    "Construo aplicações que unem modelos de linguagem, dados confiáveis e engenharia de software sólida.",
    "No meu tablet você encontra meu perfil, minhas habilidades e meus principais projetos.",
    "Toque no meu tablet para abri-lo.",
    "Ou ande pela cidade com ← → (ou os botões): cada prédio guarda um projeto meu. Na máquina de lanches estão meus contatos, habilidades e experiência.",
  ],
  // Experiência profissional. `period` é opcional, ex.: "2026 – atual"
  experience: [
    { role: "Estagiário de Tecnologia da Informação", org: "TRE", place: "Tribunal Regional Eleitoral", icon: "laptop" },
    { role: "Jovem Aprendiz de Produção", org: "Gree", icon: "robot" },
  ] as Experience[],
  dialogueHint: "clique para continuar",
  dialogueAria: "Avançar diálogo",
  stats: [
    { label: "ENGENHARIA DE PROMPT", value: 5, rank: "AVANÇADO" },
    { label: "AGENTES E RAG", value: 5, rank: "AVANÇADO" },
    { label: "AVALIAÇÃO DE MODELOS", value: 4, rank: "SÓLIDO" },
    { label: "DESENVOLVIMENTO BACKEND", value: 4, rank: "SÓLIDO" },
    { label: "AUTOMAÇÃO DE PROCESSOS", value: 4, rank: "SÓLIDO" },
  ],
  arsenal: [
    {
      group: "IA E LLMs",
      items: [
        { name: "Python", desc: "Linguagem principal para IA, automação e back-end.", icon: "python" },
        { name: "LLMs", desc: "Integração de modelos de linguagem em aplicações reais.", icon: "llms" },
        { name: "Agentes de IA", desc: "Agentes que planejam, usam ferramentas e executam tarefas.", icon: "agents" },
        { name: "RAG", desc: "Respostas fundamentadas em bases de conhecimento próprias.", icon: "rag" },
        { name: "Engenharia de Prompt", desc: "Instruções e contexto projetados para respostas consistentes.", icon: "prompt" },
        { name: "LangChain", desc: "Orquestração de cadeias, ferramentas e memória em LLMs.", icon: "langchain" },
        { name: "Hugging Face", desc: "Modelos, conjuntos de dados e pipelines de código aberto.", icon: "huggingface" },
        { name: "PyTorch", desc: "Treinamento e ajuste de modelos de aprendizado profundo.", icon: "pytorch" },
      ],
    },
    {
      group: "BACKEND E INFRAESTRUTURA",
      items: [
        { name: "FastAPI", desc: "APIs rápidas e tipadas para servir modelos e serviços.", icon: "fastapi" },
        { name: "Bancos de Dados Vetoriais", desc: "Busca semântica por embeddings, a base dos sistemas RAG.", icon: "vectordb" },
        { name: "Jupyter", desc: "Exploração de dados e prototipação de experimentos.", icon: "jupyter" },
        { name: "Docker", desc: "Ambientes reproduzíveis, do desenvolvimento à produção.", icon: "docker" },
        { name: "Git", desc: "Versionamento e colaboração em código.", icon: "git" },
        { name: "Linux", desc: "Servidores, terminal e automação de ambiente.", icon: "linux" },
      ],
    },
    {
      group: "WEB E AUTOMAÇÃO",
      items: [
        { name: "TypeScript", desc: "JavaScript tipado, mais seguro e fácil de manter.", icon: "typescript" },
        { name: "Node.js", desc: "Back-end em JavaScript para APIs e ferramentas.", icon: "nodedotjs" },
        { name: "NestJS", desc: "APIs estruturadas e modulares em Node.js.", icon: "nestjs" },
        { name: "Next.js", desc: "Aplicações web em React com renderização no servidor.", icon: "nextdotjs" },
        { name: "Vue", desc: "Interfaces reativas e componentizadas.", icon: "vuedotjs" },
        { name: "Playwright", desc: "Automação de navegador e coleta de dados (RPA).", icon: "playwright" },
        { name: "n8n", desc: "Orquestração de fluxos de trabalho e integrações.", icon: "n8n" },
      ],
    },
  ],
  cases: [
    {
      title: "Paradgma",
      summary: "Controle o PC pelo celular: saúde da máquina, tela ao vivo, comandos e agentes de IA como o Claude Code, sem expor o computador na internet.",
    },
    {
      title: "Neurix",
      summary: "Ferramenta de terminal que calcula tokens, custo em dólar e real, janela de contexto e a VRAM necessária para rodar LLMs.",
    },
    {
      title: "Steam Agent",
      summary: "Equipe de quatro agentes de IA que consulta 55.769 jogos da Steam e estima a chance de um jogo ser bem avaliado.",
    },
    {
      title: "ML SteamCost",
      summary: "Modelo de machine learning que prevê, antes do lançamento, se um jogo da Steam será bem avaliado, seguindo o CRISP-DM.",
    },
    {
      title: "GrammatikLint",
      summary: "Corretor gramatical para apoiar a alfabetização, com entrada por voz, suporte a Libras e processamento local.",
    },
    {
      title: "Bookmarkk",
      summary:
        "Plataforma de anotações com apoio de IA para organizar e estudar assuntos extensos, como enredos de livros, universos de jogos ou conteúdos acadêmicos.",
    },
    {
      title: "RPA Portal da Transparência",
      summary:
        "Automação que coleta dados de programas sociais do Portal da Transparência por estado, período e programa, com orquestração no n8n, RAG e MCP.",
    },
    {
      title: "Between Them",
      summary:
        "Sistema multiagente em que agentes de IA com perfis distintos analisam um mesmo contexto, debatem entre si e registram seus votos.",
    },
    {
      title: "API de Validação de Dados",
      summary: "API de validação de dados em Node.js que utiliza Rust via FFI e expressões regulares para obter alto desempenho.",
    },
    {
      title: "Web Doctor",
      summary: "Ferramenta de linha de comando que analisa projetos HTML, CSS e JavaScript e atribui uma nota de 0 a 10, com recomendações de melhoria.",
    },
    { title: "Detector de Phishing", summary: "Automação RPA para identificar tentativas de phishing." },
    { title: "NEAR ML ETL", summary: "Processo de extração, transformação e carga de dados para aprendizado de máquina." },
    { title: "Automação de Notas Fiscais", summary: "Automação do processamento de notas fiscais." },
    { title: "Repo Testers", summary: "Laboratório de testes de software com integração e entrega contínuas." },
    { title: "Análise do ENEM na Bahia", summary: "Análise de dados do ENEM no estado da Bahia com Python e pandas." },
    { title: "SOLID", summary: "Aplicação prática dos princípios SOLID de orientação a objetos." },
  ] as CaseText[],
  ui: {
    langAria: "Idioma",
    // Cena de visual novel (seção inicial)
    vnDay: "DIA",
    vnNight: "NOITE",
    vnClose: "FECHAR",
    vnHolo: ["LLMs", "AGENTES", "RAG"],
    vnTablet: "Abrir o tablet",
    // Passeio pela cidade
    xpLeft: "Andar para a esquerda",
    xpRight: "Andar para a direita",
    xpEnter: "ENTRAR",
    xpLeave: "SAIR",
    xpCode: "VER CÓDIGO",
    xpSpawn: "VOLTAR AO SPAWN",
    xpWalk: "ANDAR",
    xpHint: "Ande pela cidade: segure ◀ ▶ ou use ← →",
    xpMachine: "VER MÁQUINA",
    xpSit: "SENTAR",
    xpStand: "LEVANTAR",
    xpBench: "Banco da praça",
    xpSound: "EFEITOS",
    ambience: "AMBIENTE",
    settings: "Configurações",
    machineTitle: "Máquina de lanches",
    machineContact: "Contatos",
    machinePick: "ESCOLHA",
    machineWait: "SAINDO...",
    machineTake: "RETIRE ABAIXO",
    machineError: "CÓDIGO INVÁLIDO",
    machineFree: "GRÁTIS",
    machinePush: "EMPURRE",
    machineOpen: "ABRIR ↗",
    workTitle: "Experiência",
    xpRoom: "Ande pela sala para ver a stack. No terminal do fundo, o código; na porta, a saída.",
    contact: "CONTATO",
    marquee2: ["ABERTO A OPORTUNIDADES", "PROJETOS AUTÔNOMOS", "COLABORAÇÕES"],
    section: "SEÇÃO",
    profileKicker: "PERFIL PROFISSIONAL",
    profileTitle: "Tablet",
    tabProfile: "Perfil",
    all: "TODOS",
    caseShort: { ia: "IA", rpa: "RPA", backend: "BACKEND", data: "DADOS" } as Record<CaseCategory, string>,
    card: "DEV PROFILE",
    cardSub: "PERFIL DE DESENVOLVEDOR",
    attributes: "VER ATRIBUTOS",
    ageUnit: "anos",
    fName: "NOME",
    fRole: "TALENTO",
    fEducation: "FORMAÇÃO",
    fInterests: "INTERESSES",
    fAge: "IDADE",
    fLikes: "GOSTA",
    fDislikes: "ODEIA",
    fLocation: "LOCAL",
    levels: "COMPETÊNCIAS",
    outOf: "de 5",
    skillsKicker: "TECNOLOGIAS",
    skillsTitle: "Habilidades",
    skillsHint: "Passe o mouse ou clique para selecionar",
    skillLabel: "HABILIDADE",
    casesKicker: "TRABALHOS",
    casesTitle: "Projetos",
    project: "PROJETO",
    featured: "DESTAQUE",
    viewCode: "CÓDIGO ↗",
    viewLive: "VER ONLINE ↗",
    casesHint: "Escolha uma categoria e passe o mouse sobre um projeto",
    caseCategory: {
      ia: "INTELIGÊNCIA ARTIFICIAL",
      rpa: "RPA E AUTOMAÇÃO",
      backend: "BACKEND E FERRAMENTAS",
      data: "DADOS",
    } as Record<CaseCategory, string>,
    allRepos: "TODOS OS REPOSITÓRIOS ↗",
    status: { done: "CONCLUÍDO", wip: "EM ANDAMENTO", archived: "ARQUIVADO" } as Record<CaseStatus, string>,
    email: "E-MAIL",
    rights: "Todos os direitos reservados",
    backToTop: "VOLTAR AO TOPO ▲",
    footerTitle: "ALÉM DE IA,",
    footerText: "também estou disponível para desenvolvimento de software.",
    footerTags: ["SISTEMAS WEB", "APIs", "AUTOMAÇÕES", "FERRAMENTAS"],
  },
};

export type Content = typeof pt & { education?: string };

const en: Content = {
  langName: "English",
  role: "AI Developer · LLMs, Agents & RAG",
  education: "Associate Degree in Computer Science",
  area: "Ultimate Programmer",
  location: "Manaus, Amazonas · Brazil",
  interests: "Full stack development and LLMs",
  likes: "Using creativity and imagination",
  dislikes: "AI hallucinations",
  dialogue: [
    "Hello! Welcome to my portfolio.",
    "I'm an AI developer focused on LLMs, agents and RAG systems.",
    "I build applications that combine language models, reliable data and solid software engineering.",
    "On my tablet you'll find my profile, my skills and my main projects.",
    "Tap my tablet to open it.",
    "Or walk around the city with ← → (or the buttons): each building holds one of my projects. The snack machine has my contacts, skills and experience.",
  ],
  experience: [
    { role: "Information Technology Intern", org: "TRE", place: "Regional Electoral Court (Brazil)", icon: "laptop" },
    { role: "Production Apprentice", org: "Gree", icon: "robot" },
  ],
  dialogueHint: "click to continue",
  dialogueAria: "Advance dialogue",
  stats: [
    { label: "PROMPT ENGINEERING", value: 5, rank: "ADVANCED" },
    { label: "AGENTS & RAG", value: 5, rank: "ADVANCED" },
    { label: "MODEL EVALUATION", value: 4, rank: "PROFICIENT" },
    { label: "BACKEND DEVELOPMENT", value: 4, rank: "PROFICIENT" },
    { label: "PROCESS AUTOMATION", value: 4, rank: "PROFICIENT" },
  ],
  arsenal: [
    {
      group: "AI & LLMs",
      items: [
        { name: "Python", desc: "Main language for AI, automation and backend.", icon: "python" },
        { name: "LLMs", desc: "Integrating language models into real applications.", icon: "llms" },
        { name: "AI Agents", desc: "Agents that plan, use tools and carry out tasks.", icon: "agents" },
        { name: "RAG", desc: "Answers grounded in custom knowledge bases.", icon: "rag" },
        { name: "Prompt Engineering", desc: "Instructions and context designed for consistent answers.", icon: "prompt" },
        { name: "LangChain", desc: "Orchestrating chains, tools and memory for LLMs.", icon: "langchain" },
        { name: "Hugging Face", desc: "Open-source models, datasets and pipelines.", icon: "huggingface" },
        { name: "PyTorch", desc: "Training and fine-tuning deep learning models.", icon: "pytorch" },
      ],
    },
    {
      group: "BACKEND & INFRASTRUCTURE",
      items: [
        { name: "FastAPI", desc: "Fast, typed APIs for serving models and services.", icon: "fastapi" },
        { name: "Vector Databases", desc: "Semantic search over embeddings, the backbone of RAG.", icon: "vectordb" },
        { name: "Jupyter", desc: "Data exploration and experiment prototyping.", icon: "jupyter" },
        { name: "Docker", desc: "Reproducible environments, from development to production.", icon: "docker" },
        { name: "Git", desc: "Version control and code collaboration.", icon: "git" },
        { name: "Linux", desc: "Servers, shell and environment automation.", icon: "linux" },
      ],
    },
    {
      group: "WEB & AUTOMATION",
      items: [
        { name: "TypeScript", desc: "Typed JavaScript, safer and easier to maintain.", icon: "typescript" },
        { name: "Node.js", desc: "JavaScript backend for APIs and tooling.", icon: "nodedotjs" },
        { name: "NestJS", desc: "Structured, modular Node.js APIs.", icon: "nestjs" },
        { name: "Next.js", desc: "React web apps with server rendering.", icon: "nextdotjs" },
        { name: "Vue", desc: "Reactive, component-based interfaces.", icon: "vuedotjs" },
        { name: "Playwright", desc: "Browser automation and data collection (RPA).", icon: "playwright" },
        { name: "n8n", desc: "Workflow orchestration and integrations.", icon: "n8n" },
      ],
    },
  ],
  cases: [
    {
      title: "Paradgma",
      summary: "Control your PC from your phone: machine health, live screen, commands and AI agents such as Claude Code, without exposing the computer to the internet.",
    },
    {
      title: "Neurix",
      summary: "Terminal tool that calculates tokens, cost in dollars and reais, context window usage and the VRAM needed to run LLMs.",
    },
    {
      title: "Steam Agent",
      summary: "Team of four AI agents that queries 55,769 Steam games and estimates a game's chance of being well reviewed.",
    },
    {
      title: "ML SteamCost",
      summary: "Machine learning model that predicts, before launch, whether a Steam game will be well reviewed, following CRISP-DM.",
    },
    {
      title: "GrammatikLint",
      summary: "Grammar checker that supports literacy learning, with voice input, Brazilian Sign Language support and local processing.",
    },
    {
      title: "Bookmarkk",
      summary:
        "AI-assisted note-taking platform for organizing and studying extensive subjects, such as book plots, game universes or academic content.",
    },
    {
      title: "RPA Transparency Portal",
      summary:
        "Automation that collects Brazilian social program data from the Transparency Portal by state, period and program, orchestrated with n8n, RAG and MCP.",
    },
    {
      title: "Between Them",
      summary:
        "Multi-agent system in which AI agents with distinct profiles analyze the same context, debate with each other and cast their votes.",
    },
    {
      title: "Data Validation API",
      summary: "Node.js data validation API that uses Rust via FFI and regular expressions for high performance.",
    },
    {
      title: "Web Doctor",
      summary: "Command-line tool that analyzes HTML, CSS and JavaScript projects and assigns a score from 0 to 10, with improvement recommendations.",
    },
    { title: "Phishing Detector", summary: "RPA automation for identifying phishing attempts." },
    { title: "NEAR ML ETL", summary: "Extract, transform and load pipeline for machine learning." },
    { title: "Invoice Automation", summary: "Automated processing of Brazilian invoices (notas fiscais)." },
    { title: "Repo Testers", summary: "Software testing lab with continuous integration and delivery." },
    { title: "ENEM Bahia Analysis", summary: "Data analysis of Brazil's ENEM exam in the state of Bahia using Python and pandas." },
    { title: "SOLID", summary: "Practical application of the SOLID object-oriented design principles." },
  ],
  ui: {
    langAria: "Language",
    // Visual novel scene (opening section)
    vnDay: "DAY",
    vnNight: "NIGHT",
    vnClose: "CLOSE",
    vnHolo: ["LLMs", "AGENTS", "RAG"],
    vnTablet: "Open the tablet",
    // City walk
    xpLeft: "Walk left",
    xpRight: "Walk right",
    xpEnter: "ENTER",
    xpLeave: "LEAVE",
    xpCode: "VIEW SOURCE",
    xpSpawn: "BACK TO SPAWN",
    xpWalk: "WALK",
    xpHint: "Walk the city: hold ◀ ▶ or use ← →",
    xpMachine: "VIEW MACHINE",
    xpSit: "SIT",
    xpStand: "STAND UP",
    xpBench: "Street bench",
    xpSound: "EFFECTS",
    ambience: "AMBIENCE",
    settings: "Settings",
    machineTitle: "Snack machine",
    machineContact: "Contacts",
    machinePick: "CHOOSE",
    machineWait: "VENDING...",
    machineTake: "TAKE BELOW",
    machineError: "INVALID CODE",
    machineFree: "FREE",
    machinePush: "PUSH",
    machineOpen: "OPEN ↗",
    workTitle: "Experience",
    xpRoom: "Walk around the room to see the stack. The terminal at the end opens the source; the door takes you out.",
    contact: "CONTACT",
    marquee2: ["OPEN TO OPPORTUNITIES", "FREELANCE PROJECTS", "COLLABORATIONS"],
    section: "SECTION",
    profileKicker: "PROFESSIONAL PROFILE",
    profileTitle: "Tablet",
    tabProfile: "Profile",
    all: "ALL",
    caseShort: { ia: "AI", rpa: "RPA", backend: "BACKEND", data: "DATA" },
    card: "DEV PROFILE",
    cardSub: "DEVELOPER PROFILE",
    attributes: "VIEW ATTRIBUTES",
    ageUnit: "years old",
    fName: "NAME",
    fRole: "TALENT",
    fEducation: "EDUCATION",
    fInterests: "INTERESTS",
    fAge: "AGE",
    fLikes: "LIKES",
    fDislikes: "DISLIKES",
    fLocation: "LOCATION",
    levels: "SKILL LEVELS",
    outOf: "out of 5",
    skillsKicker: "TECHNOLOGIES",
    skillsTitle: "Skills",
    skillsHint: "Hover or click to select",
    skillLabel: "SKILL",
    casesKicker: "WORK",
    casesTitle: "Projects",
    project: "PROJECT",
    featured: "FEATURED",
    viewCode: "SOURCE ↗",
    viewLive: "LIVE DEMO ↗",
    casesHint: "Pick a category, then hover over a project",
    caseCategory: {
      ia: "ARTIFICIAL INTELLIGENCE",
      rpa: "RPA & AUTOMATION",
      backend: "BACKEND & TOOLS",
      data: "DATA",
    },
    allRepos: "ALL REPOSITORIES ↗",
    status: { done: "COMPLETED", wip: "IN PROGRESS", archived: "ARCHIVED" },
    email: "EMAIL",
    rights: "All rights reserved",
    backToTop: "BACK TO TOP ▲",
    footerTitle: "BEYOND AI,",
    footerText: "I'm also available for software development.",
    footerTags: ["WEB SYSTEMS", "APIs", "AUTOMATIONS", "TOOLING"],
  },
};

export const content: Record<Lang, Content> = { pt, en };

export function getCases(lang: Lang): Case[] {
  return caseBase.map((b, i) => ({ ...b, ...content[lang].cases[i] }));
}
