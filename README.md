<div align="center">

# 🎮 Offline Arcade — Suíte de Mini-Jogos Mobile-First (PWA)

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![PWA](https://img.shields.io/badge/PWA-Offline_First-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![Firebase Ready](https://img.shields.io/badge/Firebase-Extensible-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)

**🇧🇷 Português (Brasil)** | **🇺🇸 English**

Desenvolvido integralmente com **Google Antigravity** seguindo Arquitetura de 3 Camadas (`/directives`, `/execution`, `/documentation`).

</div>

---

## 🇧🇷 Visão Geral (Português)

**Offline Arcade** é uma suíte de 4 mini-jogos casuais projetada com foco **Mobile-First**, **60fps**, interação *one-handed*, viewport travado (`100dvh`, `overscroll-behavior: none`), áudio procedural via **Web Audio API** e funcionamento **100% offline** como PWA instalável.

### 🕹️ Jogos Incluídos

1. **➡️ Remova as Setas (Arrow Escape Puzzle)**
   - 4 dificuldades (`10×10` Fácil, `15×15` Médio, `20×20` Difícil e `25×25` Extra-Difícil) com **100% da grade ocupada** e funil progressivo de possibilidades livres.
   - Linhas pretas sobre tabuleiro claro, saída fluida em 60fps pelo trilho original, Zoom & Pan, 3 corações, 3 dicas, **Guias** e botão **Grade (`#`)** de 5s com linhas azuis de trajeto.
   - Retomada automática de partida em andamento em `localStorage` para todos os 4 jogos.
2. **⚓ Batalha Naval (Naval Tactical)**
   - 4 dificuldades com tabuleiro e frota escalonados: `10×10` Fácil (**7 navios**), `15×15` Médio (**10 navios**), `20×20` Difícil (**13 navios**) e `25×25` Extra-Difícil (**16 navios**).
   - Posicionamento inicial manual (ou Aleatório) em bandeja agrupada pelas 5 classes com contador, preview translúcido **único** centralizado no cursor/toque, rotação pelo centro (Girar/`R`/botão direito), arraste direto de navios já fixados, Zoom & Pan, objetos navios vetoriais **Azuis** (jogador) e **Vermelhos** (adversário), alternância automática das telas por turno (Ataque ↔ Sua Frota Azul) com **tempo configurável da jogada da IA** (`⏱ 1s–5s`, padrão `3s`), tiro extra ao acertar e **IA em 4 níveis** (Recruta → Caçadora → Mapa de Calor → Almirante).
   - Fundos atmosféricos verticais `9:16` em tela cheia atrás de todos os 4 jogos.
3. **♠️ Paciência Spider (Cassino Luxo)**
   - 4 dificuldades com redução progressiva de montes na mesa (`8` Fácil `1` naipe → `7` Médio `2` naipes → `6` Difícil `3` naipes → `5` Extra-Difícil `4` naipes), somando 52 cartas (4 sequências K→Ás).
   - Cartas estilo **Cassino Clássico Luxo** (face marfim com moldura dourada, ilustrações nobres `A/J/Q/K`, verso Azul-Real & Ouro ornamentado), espaços maiores responsivos (`ResizeObserver`), **Tap-to-Move**, **Drag-and-Drop** e **Desfazer** ilimitado.
4. **⚽ Futebol de Botão 3x3 (Flick Table Soccer)**
   - Física 2D customizada determinística com sub-stepping (`1/120s`), controle *Slingshot*, partículas e redes com balanço.
   - Campanha **1P vs IA** (com seleções e tabelas nas paredes no modo Difícil), modo **2P Local (Pass-and-Play)** e regra configurável de tacada extra.

### 🤖 Desenvolvimento com Google Antigravity

- **Plataforma:** **Google Antigravity** (Orquestração Agêntica Multi-Camadas)
- **Agentes & Modos Utilizados:**
  - `Agente Orquestrador` (Arquitetura de 3 Camadas: `/directives`, `/execution`, `/documentation`)
  - `Planejamento & Entrevista (/grill-me)` (Alinhamento de escopo, UX e balanceamento)
  - `Modo Autônomo (/goal)` (Execução contínua até QA completo)
  - `Subagente Browser` (Validação visual e interativa em viewports mobile `360x800` e `390x844`)
- **Skills & Ferramentas:** `agente-orquestrador`, `Antigravity-kit (ag-kit)`, `Vitest`, `Vite PWA (Workbox)`.

### 📁 Estrutura do Projeto

```text
├── frontend/          # Aplicação React + Vite + TypeScript + Tailwind + Zustand + PWA
├── backend/           # Camada Express extensível (ISyncService pronto para Firebase)
├── directives/        # Camada 1: SOPs de arquitetura, motores e protocolo de QA
├── execution/         # Camada 3: Scripts determinísticos de verificação e QA
├── documentation/     # Arquitetura e histórico integral de prompts (promptHistory.md)
└── README.md
```

### 🚀 Como Executar

```bash
# 1. Instalar dependências e rodar o frontend
cd frontend
npm install
npm run dev

# 2. Executar suíte completa de QA (Typecheck, Vitest, 150 níveis Remova as Setas e Build PWA)
cd ..
node execution/run_full_qa.mjs
```

---

## 🇺🇸 Overview (English)

**Offline Arcade** is a **Mobile-First**, **60fps** Progressive Web App featuring 4 casual mini-games engineered for one-handed play, locked viewport (`100dvh`, `overscroll-behavior: none`), procedural **Web Audio API** sound effects, and **100% offline** persistence via `localStorage`.

### 🕹️ Included Mini-Games

1. **Arrow Escape Puzzle**: Reverse-constructive level generator guaranteeing **100% solvability**, 3 hearts, 3 free hints per level, grid guides, and smooth SVG animations.
2. **Naval Tactical (Battleship)**: Scaled grids and fleets across 4 difficulties (`10×10` with **7 ships**, `15×15` with **10 ships**, `20×20` with **13 ships**, `25×25` with **16 ships**), tactile setup with grouped 5-class tray, single center-anchored ghost preview & center rotation, placed-ship dragging, alternating turn views (Attack ↔ Your Blue Fleet) with configurable AI display duration (`1s–5s`, default `3s`), extra shot on hit, and **4-tier adaptive AI** (Recruit → Hunter → Heatmap → Admiral).
3. **Spider Solitaire (Casino Luxury)**: 4 difficulties progressively reducing table columns while adding suits (`8` cols / `1` suit Easy → `7` cols / `2` suits Normal → `6` cols / `3` suits Hard → `5` cols / `4` suits Extra-Hard, 52 cards total), luxury ivory-and-gold cards with Royal-Blue filigree backs, larger responsive card slots, smart **Tap-to-Move**, **Drag-and-Drop**, and unlimited **Undo**.
4. **Flick Table Soccer 3x3**: Deterministic 2D physics (`1/120s` sub-stepping), slingshot aiming, **1P Campaign vs AI** (including wall bank shots on Hard), **2P Local (Pass-and-Play)**, and configurable extra-turn rule.

### 🤖 Built with Google Antigravity

- **Platform:** **Google Antigravity** (3-Layer Agentic Architecture)
- **Agents & Skills:** `agente-orquestrador`, `/grill-me`, `/goal`, `browser` subagent, `Antigravity-kit (ag-kit)`.

### 🚀 Quick Start

```bash
cd frontend
npm install
npm run dev

# Full deterministic QA pipeline
cd ..
node execution/run_full_qa.mjs
```
