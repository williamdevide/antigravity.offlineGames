<div align="center">

# 🎮 Offline Arcade Games — Milkfed Devs (PWA v3.0.0)

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![PWA](https://img.shields.io/badge/PWA-Offline_First-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

**🇧🇷 Português (Brasil)** | **🇺🇸 English**

Desenvolvido integralmente com **Google Antigravity** seguindo Arquitetura de 3 Camadas (`/directives`, `/execution`, `/documentation`).

</div>

---

## 🇧🇷 Visão Geral (Português)

**Offline Arcade Games v3.0.0** (por **Milkfed Devs && Reqs Lords**) é uma suíte **Mobile-First**, **60fps** e **100% offline** (PWA instalável) com **10 mini-jogos completos**, identidade visual **Bege Conforto (Claro)** + **Dark Milkfed (Escuro)**, tela de abertura com barra percentual, Configurações em tela cheia com widget 60 FPS, Hub rolável em 2 colunas com filtros de categoria, Seleção de Dificuldade em tela cheia com mascote reativo, **Minha Casa & Loja de Brindes** (20 itens Chibi em SVG) e **12 trilhas retrô chiptune 8-bit/16-bit**.

### 🕹️ Os 10 Jogos Incluídos

1. **➡️ Remova as Setas**: Grades Retrato (`10×15+`) e Quadrada (`10×10`–`25×25`) 100% solucionáveis, indicador tátil azul sensível à pressão ao tocar nas setas, Zoom & Pan, 3 vidas, Dica, Guias e Grade (`#`) de 5s.
2. **⚽ Futebol de Botão**: 10 seleções históricas, **Campeonato** contra os 9 rivais com bônus escalonado de estrelas (`+6/+8/+10/+15 ⭐`) e temporadas contínuas, botão **Curva ON/OFF** na partida, Modo Assistente, 4 formações táticas e modo 2P local.
3. **⚓ Batalha Naval**: Grades Retrato e Quadrada, posicionamento tátil por bandeja, ghost único centralizado, IA em 4 níveis (Recruta → Almirante) e tempo configurável.
4. **♠️ Paciência Spider**: 52 cartas ilustradas em WebP offline, 1 a 4 naipes, distribuição em cascata, Tap-to-Move, Drag-and-Drop e Desfazer ilimitado.
5. **♟️ Xadrez (Novo)**: Regras FIDE completas (roque, *en passant*, promoção, xeque-mate e empates), IA Alpha-Beta em 4 níveis e modo 2P local.
6. **🔴 Damas (Novo)**: Seletor com bandeira **🇧🇷 Damas Brasileiras** (captura p/ trás + Dama voadora) e **🇺🇸 Damas Americanas**, captura obrigatória em cadeia, IA e 2P local.
7. **🔢 Sudoku (Novo)**: Gerador 9×9 com solução única garantida, modo Lápis (anotações), destaque inteligente, 3 vidas e dicas.
8. **🧪 Ordene as Cores (Novo)**: Tubos de ensaio em vidro com líquidos coloridos (4 a 10 cores), níveis garantidamente solucionáveis, Desfazer, Dica e `+1 Tubo Extra`.
9. **🎲 Ludo (Novo)**: 1P + 3 bots ou **2 a 4 Amigos Locais**, dado animado, casas seguras (⭐), captura e chegada exata.
10. **🪵 Gamão (Novo)**: Tabuleiro clássico de 24 pontas, 15 pedras, duplas (4 lances), barra central, *bear-off*, IA e 2P local.

### 🤖 Desenvolvimento com Google Antigravity

- **Plataforma:** **Google Antigravity** (Orquestração Agêntica Multi-Camadas)
- **Agentes & Modos:** `agente-orquestrador`, `/grill-me`, `/goal`, `browser` subagent (`390x844`), `image-generator`
- **Skills:** `router` (`awesome-gamedev-agent-skills`), `impeccable`, `wdk-milkfed`, `wdk-design-director`, `wdk-release-semver`, `game-ui-ux`, `puzzle`, `game-ai`, `game-feel`

### 🚀 Como Executar & QA

```bash
cd frontend && npm install && npm run dev

# QA completo (Typecheck Backend/Frontend, 43 testes Vitest, 100 níveis Setas, Build PWA)
cd .. && node execution/run_full_qa.mjs
```

---

## 🇺🇸 Overview (English)

**Offline Arcade Games v3.0.0** by **Milkfed Devs && Reqs Lords** is a **Mobile-First**, **60fps**, **100% offline** Progressive Web App packing **10 complete mini-games**, dual **Bege Conforto (Light)** & **Dark Milkfed** themes, full-screen Settings and Difficulty screens with a reactive mascot, a 2-column scrollable Hub with category filters, **My House & Rewards Shop** (20 Chibi SVG items), and **12 custom 8-bit/16-bit chiptune tracks**.

### 🕹️ 10 Included Games
1. **Arrow Escape Puzzle** (with pressure-sensitive blue touch indicator)
2. **Flick Table Soccer** (9-rival Championship with star bonuses + in-match Curve ON/OFF toggle + 2P)
3. **Naval Tactical (Battleship)**
4. **Spider Solitaire**
5. **Chess** (full FIDE rules + Alpha-Beta AI + 2P)
6. **Checkers** (Brazilian 🇧🇷 flying kings & American 🇺🇸 rules selector + 2P)
7. **Sudoku** (unique-solution 9×9 + pencil notes)
8. **Color Sort** (solvable test-tube liquid puzzle + extra tube)
9. **Ludo** (1P + 3 bots or 2–4 local players)
10. **Backgammon** (full classic rules, bar, bear-off, AI + 2P)

### 🚀 Quick Start

```bash
cd frontend && npm install && npm run dev
cd .. && node execution/run_full_qa.mjs
```
