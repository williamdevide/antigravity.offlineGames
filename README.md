<div align="center">

# 🎮 Offline Arcade Games — Milkfed Devs (PWA)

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

**Offline Arcade Games** (por **Milkfed Devs**) é uma suíte de 4 mini-jogos casuais projetada com foco **Mobile-First**, **60fps**, interação *one-handed*, Splash Screen surreal de abertura, Logo exclusiva, card panorâmico **Minha Casa** com avatar e pet em estilo **Chibi de jogo mobile** e **reposicionamento interativo por arraste/toque** na sala (`Virar` + `Centro`), **Loja de Brindes por Estrelas** (**20 itens**: 6 Avatares, 8 Roupas e 6 Pets Chibi em SVG cel-shaded), animações de **Vitória e Derrota**, modais de **Dados do Desenvolvedor (Milkfed Devs)**, **Termos de Uso & Privacidade Offline**, **Configurações** (efeitos, **músicas retrô chiptune 8-bit por jogo**, tema claro/escuro e vibração) e funcionamento **100% offline** como PWA instalável.

### 🕹️ Jogos Incluídos

1. **➡️ Remova as Setas (Arrow Escape Puzzle)**
   - Grades configuráveis entre **Retrato Mobile (padrão `10×15`, `12×18`, `15×22`, `18×26`)** e **Quadrada (`10×10` a `25×25`)** com **100% da grade ocupada**, ajuste proporcional automático (`ResizeObserver`) e **pontas das setas ampliadas** para leitura nítida no celular.
   - Linhas em tinta escura sobre tabuleiro claro, saída fluida em 60fps pelo trilho original, Zoom & Pan, 3 corações, 3 dicas, **Guias** e botão **Grade (`#`)** de 5s com linhas azuis de trajeto.
   - Retomada automática de partida em andamento em `localStorage` para todos os 4 jogos.
2. **⚓ Batalha Naval (Naval Tactical)**
   - Grades configuráveis entre **Retrato Mobile (`10×15` a `18×26`, células quadradas em tela cheia)** e **Quadrada (`10×10` a `25×25`)** nas 4 dificuldades com frota escalonada: Fácil (**7 navios**), Médio (**10 navios**), Difícil (**13 navios**) e Extra-Difícil (**16 navios**).
   - Posicionamento inicial manual (ou Aleatório) em bandeja agrupada pelas 5 classes com contador, preview translúcido **único** centralizado no cursor/toque que desaparece automaticamente ao sair do tabuleiro, rotação pelo centro (Girar/`R`/botão direito), arraste direto de navios já fixados, Zoom & Pan, objetos navios vetoriais **Azuis** (jogador) e **Vermelhos** (adversário), alternância automática das telas por turno (Ataque ↔ Sua Frota Azul) com **tempo configurável da jogada da IA** (`⏱ 1s–5s`, padrão `3s`), tiro extra ao acertar e **IA em 4 níveis** (Recruta → Caçadora → Mapa de Calor → Almirante).
   - Fundos atmosféricos verticais `9:16` em tela cheia atrás de todos os 4 jogos.
3. **♠️ Paciência Spider (Cassino Luxo)**
   - 4 dificuldades com redução progressiva de montes na mesa (`8` Fácil `1` naipe → `7` Médio `2` naipes → `6` Difícil `3` naipes → `5` Extra-Difícil `4` naipes), somando 52 cartas (4 sequências K→Ás).
   - 52 cartas clássicas ilustradas reais em WebP offline (figuras reais em `K/Q/J` e naipes autênticos `A..10`, verso Azul-Real & Ouro), áreas ampliadas para os 4 baralhos completados (`K→Ás`), espaços maiores responsivos (`ResizeObserver`), distribuição animada em cascata saindo do botão `Monte` para cada coluna, **Tap-to-Move**, **Drag-and-Drop** e **Desfazer** ilimitado.
4. **⚽ Futebol de Botão v2 (Seleções, Atributos & Física 2D)**
   - Escala por dificuldade: **Fácil e Normal (`3×3`)**, **Difícil (`4×4`)** e **Extra-Difícil (`5×5`)**, com **10 seleções históricas** (Brasil, Argentina, Alemanha, Inglaterra, França, EUA, Camarões, Japão, Espanha, Itália), bandeiras nos botões, **5 lendas históricas** por país e **4 formações táticas iniciais** selecionáveis por tamanho de time (`3`, `4` ou `5` jogadores).
   - Atributos reais de **Velocidade**, **Força**, **Destreza** (efeito automático Magnus opcional em raspões) e **Energia** (`+1` descansando, `100%` pós-gol, `-25%` cansado), toggles pré-jogo de **Bola Curva (`Sim/Não`)** e **Setas (`Sim/Não`)**, campo `1:1` **100% redondo**, bola realista rotativa, gol completo dentro da rede, formatos **3 Gols / 5 Gols / 3 Minutos (Gol de Ouro)** e **Modo Assistente (`ON/OFF`)** com ricochete nas paredes e trajetória da bola.
   - Controles padronizados nos 4 jogos: **Pausar** (congela tempo, IA, física e música retrô), **Sair da Partida** (conta como derrota com `-1 ⭐` no saldo) e **Reiniciar**, além de penalidade de `1 ⭐` por derrota na loja de brindes.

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

**Offline Arcade Games** by **Milkfed Devs** is a **Mobile-First**, **60fps** Progressive Web App featuring a surreal splash screen, a panoramic **My House** card on the hub (2× width, ~0.5× height) showcasing your dressed **game-style Chibi SVG** avatar & pet with **interactive drag/tap room repositioning & horizontal flip** synced live to the hub, a **Rewards Shop** (**20 unlockable items** across 6 Chibi Avatars, 8 Outfits, and 6 Pets earned with level stars), custom **Victory & Defeat animations**, **5 catchy 8-bit/16-bit retro chiptune tracks** (Hub/House + 1 per game), dedicated developer & terms modals, full settings, and 4 offline mini-games with `localStorage` persistence.

### 🕹️ Included Mini-Games

1. **Arrow Escape Puzzle**: Configurable **Portrait Mobile (`10×15`, `12×18`, `15×22`, `18×26` default)** and **Square (`10×10` to `25×25`)** levels guaranteeing **100% fill & solvability**, bold flared arrowheads for effortless mobile readability, auto-fitted `ResizeObserver` viewport, Zoom & Pan, 3 hearts, 3 hints, Guides, and 5s `# Grid` ray preview.
2. **Naval Tactical (Battleship)**: Configurable **Portrait Mobile (`10×15` to `18×26`)** and **Square (`10×10` to `25×25`)** grids across 4 scaled fleets (**7, 10, 13, 16 ships**), tactile setup with grouped 5-class tray, single center-anchored ghost preview that automatically hides when leaving the board, center rotation, placed-ship dragging, alternating turn views (Attack ↔ Your Blue Fleet) with configurable AI display duration (`1s–5s`, default `3s`), extra shot on hit, and **4-tier adaptive AI** (Recruit → Hunter → Heatmap → Admiral).
3. **Spider Solitaire (Casino Luxury)**: 4 difficulties progressively reducing table columns while adding suits (`8` cols / `1` suit Easy → `7` cols / `2` suits Normal → `6` cols / `3` suits Hard → `5` cols / `4` suits Extra-Hard, 52 cards total), 52 real classic illustrated cards bundled offline in WebP (authentic court artwork & pips with Royal-Blue filigree backs), enlarged 4 foundation slots (`K→A`), larger responsive card slots, sequential deal cascade out of the `Monte` deck button, smart **Tap-to-Move**, **Drag-and-Drop**, and unlimited **Undo**.
4. **Flick Table Soccer v2 (10 National Teams & Legends)**: Scales from `3×3` (Easy/Normal) to `4×4` (Hard) and `5×5` (Extra-Hard), featuring 10 nations with vector flags, 5 historic legends each, **4 selectable tactical formations per team size** (`3`, `4`, or `5` players) with half-pitch SVG previews, pre-match **Curve Ball (`Sim/Não`)** & **Arrows (`Sim/Não`)** toggles, physics attributes (Speed, Power, Dexterity Magnus curl, Stamina fatigue/recovery), true 1:1 round canvas, full goal-line clearance, 3D rotating ball, **3/5 Goals or 3-Min Golden Goal** formats, and **Assistant Mode** showing wall bank shots and ball path. Plus unified **Pause**, **Surrender (counts as defeat `-1 ⭐`)**, and **Restart** controls across all 4 games.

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
