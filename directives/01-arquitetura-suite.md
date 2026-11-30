# Diretiva 01 — Arquitetura da Suíte Offline Arcade Games

## 1. Visão Geral
A suíte **Offline Arcade Games** (desenvolvida pela **Milkfed Devs**) é uma Progressive Web App (PWA) 100% offline-first, mobile-first, projetada para rodar a 60fps em dispositivos móveis (`360×680`, `360×800`, `390×844` e superiores) com aproveitamento máximo de tela, fontes e alvos táteis ampliados e proteção contra estouros inferiores (`.pb-safe` com `env(safe-area-inset-bottom)` + `ResizeObserver` sem `overscroll-behavior`).

## 2. Identidade Visual, Splash e Institucionais
- **Marca (`/frontend/public/brand/`):** Logo oficial (`logo.webp`) e imagem surreal de abertura (`splash-bg.webp`).
- **Splash Screen (`SplashScreen.tsx`):** Abertura animada (`~2,2s`, tocável para entrar imediatamente) exibindo logo, título `Offline Arcade Games` e assinatura `Milkfed Devs • v${APP_VERSION}`.
- **Modais do Hub (`HubScreen.tsx` + `App.tsx`):** Acesso direto a **Dados do Desenvolvedor (`DeveloperModal.tsx` — Milkfed Devs)**, **Termos de Uso & Privacidade Offline (`TermsModal.tsx`)**, **Configurações (`SettingsModal.tsx`)** com sliders independentes para **Volume dos Efeitos**, **Volume da Música Retrô**, **Tema Preferido** e **Vibração**, além do card panorâmico **Minha Casa** (dobro da largura e metade da altura de um card de jogo) e modal **Minha Casa & Loja de Brindes (`HouseShopModal.tsx`)**.

## 3. Arquitetura de 3 Camadas (Agente Orquestrador)
- **Camada 1 (`/directives`)**: Procedimentos Operacionais Padrão (SOPs) definindo arquitetura, regras dos motores, QA e protocolo de publicação/versionamento.
- **Camada 2 (Orquestração IA)**: Interpreta as diretivas, coordena o desenvolvimento modular dos jogos e executa autorrecuperação em caso de falhas.
- **Camada 3 (`/execution`)**: Scripts determinísticos em Node.js e Python/Playwright para verificação de solvabilidade, bump de versão e QA completo.

## 4. Estrutura do Repositório
- `/frontend`: Aplicação React + Vite + TypeScript + Tailwind CSS + Framer Motion + Zustand + `vite-plugin-pwa`.
- `/backend`: Camada Node.js/Express extensível com contrato `ISyncService` pronto para plugar Firebase Auth/Firestore sem bloquear o modo offline.
- `/documentation`: `promptHistory.md` e `architecture.md`.
- `/directives` e `/execution`: SOPs e ferramentas determinísticas.

## 5. Princípios de UX, Economia de Estrelas & Trilha Sonora Retrô
- Tema padrão **Arcade Clean Moderno** (claro tátil vibrante) com toggle persistente para modo escuro (`.dark`).
- Persistência em `localStorage` via Zustand (`offline-arcade-storage-v1`) salvando progresso por jogo e dificuldade (`easy`, `normal`, `hard`, `extraHard`), saldo gastável de estrelas (`spentStars` + `lostStars` independentes do histórico de estrelas dos jogos; derrotas e desistências descontam `1 ⭐` via `recordDefeat(1)`, limitado a `0`), catálogo de **20 brindes** (`6` Avatares, `8` Roupas e `6` Pets em SVG estilo **Chibi Anime/Game** em `AvatarCanvas.tsx`), posicionamento persistido na sala (`houseAvatarPos`, `housePetPos` com coordenadas `x`, `y` e espelhamento `flipX` interativos por arraste ou clique na **Minha Casa** em `HouseShopModal.tsx` e espelhados no card panorâmico em `HubScreen.tsx`), preferências de som (`sfxVolume`, `musicVolume`), vibração e configurações de cada jogo.
- Controles unificados de partida (`GameHud.tsx` + `GamePauseModal.tsx`): além de `<` (*Voltar ao menu*, mantendo salvamento automático `"Em andamento"`), **todos os 4 jogos** possuem botões compactos de **Pausar** (congela física, relógios, IA e trilha sonora via `audioEngine.setPaused`), **Sair da Partida (Derrota)** com confirmação rápida (`-1 ⭐`) e **Reiniciar Partida**.
- Áudio procedural retrô chiptune via Web Audio API (`audio.ts`) com **5 temas exclusivos** (Hub/Casa + 1 música chiclete por jogo), pausa automática em aba oculta e SFX completos (`playPurchase`, `playEquip`, `playVictory`, `playDefeat`).
- Feedback de fim de fase em `GameResultModal.tsx` com animações dedicadas de **Vitória** (confetes, brilho dourado, estrelas saltando e avatar/pet comemorando) e **Derrota** (shake horizontal, gotas retrô, avatar/pet cabisbaixo e badge `data-lost-stars-badge`), além de detecção automática de **Sem Jogadas** no Paciência Spider (`hasAnySpiderMove`).
