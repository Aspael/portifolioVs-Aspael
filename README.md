# Portfólio de George Lucas

Portfólio interativo em formato de visual novel. O visitante anda com o personagem por uma cidade 3D em tempo real e entra nos prédios, um para cada projeto. Ele também conversa com o visitante e carrega um tablet: ao tocar nele, abre o **Handbook**, com perfil, habilidades, projetos e contato.

![Cena inicial à noite](docs/prints/cena-noite.jpg)

## Destaques

- **Cidade 3D procedural** em WebGL, com prédios, rua e texturas gerados no navegador.
- **Passeio**: `←` `→` (ou `A` `D`) andam, `E` entra no prédio ou abre o código, `Esc` sai. `F` usa a máquina de lanches (contatos, habilidades e experiência) ou senta no banco. No celular, os mesmos comandos em botões.
- **Uma sala por projeto**, com telão, painéis da stack e um objeto temático.
- **Dia e noite** conforme a hora de Manaus (noite das 18h às 6h).
- **Português e inglês**, com a escolha salva no navegador.
- **Cenário reserva em PNG**, que aparece enquanto o 3D carrega ou quando o aparelho não dá conta dele.
- **Qualidade automática**: a resolução do 3D diminui se a taxa de quadros cair.
- **Acessibilidade**: respeita a preferência por movimento reduzido, e o Handbook fecha com `Esc`.

## Prints

### Cena inicial

| Dia | Noite |
| --- | --- |
| ![Cena de dia](docs/prints/cena-dia.jpg) | ![Cena de noite](docs/prints/cena-noite.jpg) |

### Handbook

| Perfil | Habilidades |
| --- | --- |
| ![Aba de perfil](docs/prints/perfil.jpg) | ![Aba de habilidades](docs/prints/habilidades.jpg) |

| Projetos | Contato |
| --- | --- |
| ![Aba de projetos](docs/prints/projetos.jpg) | ![Aba de contato](docs/prints/contato.jpg) |

### Celular

<img src="docs/prints/celular.jpg" alt="Cena inicial no celular" width="280">

## Tecnologias

- [Next.js 16](https://nextjs.org) e [React 19](https://react.dev)
- [TypeScript](https://www.typescriptlang.org)
- [Tailwind CSS 4](https://tailwindcss.com)
- [three.js](https://threejs.org)

## Como rodar

Requer Node.js 20.9 ou mais recente.

```bash
git clone https://github.com/Aspael/portifolioVs-Aspael.git
cd portifolioVs-Aspael
npm install
npm run dev
```

Abra <http://localhost:3000>.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm start` | Serve a build de produção |
| `npm run lint` | Verifica o código com ESLint |

Para ver um período específico sem esperar a hora, use `/?vn=dia` ou `/?vn=noite`.

## Estrutura

```text
app/
├── data.ts               # todo o conteúdo do portfólio (pt e en)
├── page.tsx              # página única: cena, diálogo e Handbook
├── globals.css           # estilos e animações
└── components/
    ├── VNScene.tsx       # cena: personagem, cenário e relógio
    ├── DialogueBox.tsx   # caixa de diálogo
    ├── Handbook.tsx      # tablet com as abas
    ├── Machine.tsx       # máquina de lanches: contatos, habilidades e experiência
    ├── Controls.tsx      # teclado e botões do passeio
    ├── sounds.ts         # sons: passos, porta, banco e tablet
    ├── City3D.tsx        # carrega o motor 3D sob demanda
    └── city/             # motor da cidade
        ├── engine.ts     # cena, câmera e laço de animação
        ├── geometry.ts   # prédios e rua procedurais
        ├── world.ts      # letreiros e salas dos projetos
        ├── steps.ts      # poeira dos passos
        ├── wfc.ts        # fachadas por colapso de função de onda
        ├── facade.ts     # mistura de texturas e interiores das janelas
        ├── textures.ts   # texturas PBR procedurais
        ├── sky.ts        # dispersão atmosférica
        └── post.ts       # pós-processamento
public/                   # imagens 3D, personagem e ícones
docs/prints/              # imagens deste README
```

## Como editar o conteúdo

Textos, projetos, habilidades e links ficam em [`app/data.ts`](app/data.ts). Cada texto existe em português (`pt`) e inglês (`en`).

## Contato

- GitHub: [@Aspael](https://github.com/Aspael)
- LinkedIn: [george-lucas-leitao](https://www.linkedin.com/in/george-lucas-leitao/)
