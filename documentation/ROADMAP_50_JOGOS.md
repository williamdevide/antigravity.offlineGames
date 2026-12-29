# Roadmap — Offline Arcade Games (Meta: 50 Jogos + Play Store)

> Documento vivo de planejamento salvo para continuidade entre máquinas.
> **Estado atual:** `v5.1.0` (`main`) • **8/8 fases concluídas** • **50/50 jogos offline** + **12/12/30 cosméticos HD**, **Clube VIP Anual vs Vitalício** e **Cofre 3 Camadas** • Produção: `https://arcade.147.15.2.73.sslip.io`

---

## 1. Visão Geral das 8 Fases

| Fase | Escopo | Versão | Status |
| :--- | :--- | :--- | :--- |
| **1** | **Fundação Modular para 50 Jogos** — Game Plugin Registry (`React.lazy`), IndexedDB sessions + migração silenciosa, `gamePrefs`, PWA Workbox em 2 camadas + 4 ícones PNG, backend ESM `server.mjs` com `GameId` dinâmico | `v3.0.5`–`v3.0.7` | ✅ Concluída |
| **2** | **Transformação Visual "Cara de App Nativo"** — `DESIGN.md`, 4 temas Milkfed (`Bege Conforto`, `Claro Puro`, `Dark Milkfed`, `Grafite Titânio`), fontes offline `@fontsource`, `BottomNavBar`, `ProfileScreen`, novos rails da Home, botão Voltar Android (History API), Bottom Sheets e Splash rápida | `v4.0.0` | ✅ Concluída |
| **3** | **Retenção, Economia Ética & Minha Casa 2.0** — Energia `50/50 ⚡` (`-5 ⚡` só em nova partida; retomar é grátis; `+1 ⚡ / 3 min` offline), `EnergyModal`, zero punição `-1 ⭐` em derrota, 5ª aba `Diário` (Desafio do Dia, 3 missões, Baú, Ofensiva 7 dias + Escudo Semanal, 30 conquistas), `IRewardProvider` com prévia ética do futuro Passe Energia Ilimitada, 5 slots decorativos + 16 móveis SVG + Estante de Troféus | `v4.0.1`–`v4.0.2` | ✅ Concluída |
| **4** | **Polimento AAA dos 10 Jogos + Casa 2.5D estilo Toca World** — `gameFeel.ts`, `CoachMarkOverlay.tsx` automático, card Histórico & Maestria no `DifficultyModal`, ajuste `GameHud` em `390px`, 50 jogadores fictícios (IP-safe) em `soccer/teams.ts` + `TermsModal.tsx`, e Casa 2.5D com física (`housePhysics.ts`, piso `y ∈ [71%, 95%]`, gravidade + *squash & stretch*, Y-sorting, perspectiva, sentar no sofá, luminária clicável, 3 props interativos) | `v4.0.3` | ✅ Concluída |
| **5** | **Expansão Lote 1 (`10 → 22 jogos`)** — motores `cardEngine.ts` e `gridEngine.ts`, 12 novos jogos (`klondike`, `freecell`, `pyramid`, `truco`, `colorcards`, `game2048`, `minesweeper`, `blockblast`, `termo`, `wordsearch`, `nonogram`, `flow`), 12 capas 3D `.webp` (`512×640`), 4 trilhas chiptune, 8 filtros no Hub e contadores dinâmicos `/22` | `v4.1.0` | ✅ Concluída |
| **6** | **Expansão Lote 2 (`22 → 36 jogos`)** — 7 Tabuleiros & Mesa Clássicos (1P/2P) + 7 Ação Arcade & Reflexo 60fps (`canvasLoop.ts`, `TicTacToeConfigPanel`, `SnakeConfigPanel`, 14 capas `.webp`, trilhas `tabletop`/`reflex`, fixes Fase 5 e rotação diária passo 7) | `v4.2.0` | ✅ Concluída |
| **7** | **Expansão Lote 3 (`36 → 50 jogos`)** — +14 jogos finais (8 Puzzles avançados, 3 Cartas Play Store-safe, 3 Palavras PT-BR), 14 capas `.webp`, trilha `zen` e polimentos `/unslop` Fase 6 | `v4.3.0` | ✅ Concluída |
| **8** | **Prontidão Google Play Store & Monetização Ética** — Capacitor 7 Android (`.aab`/`.apk` via GitHub Actions), monetização ética em 3 pilares (rewarded opt-in + Passe VIP + kits não-P2W), `WebSandboxRewardProvider`, `nativeBridge.ts`, consentimento LGPD/UMP anti-dark-patterns, `/privacy.html`, `/terms.html` e `PLAY_STORE_CHECKLIST.md` | `v5.0.0` | ✅ Concluída |

---

## 2. Especificação Concluída — Fase 6 (`22 → 36 jogos`, `v4.2.0`)

> **Status:** ✅ Concluída em `2026-12-29` (`v4.2.0` em `main`), todos os **14 jogos** implementados e integrados na branch `feat/phase6-batch2-14-games`.

### 7 Tabuleiros & Mesa Clássicos (1P vs Bot e 2P Local)
1. `domino` — **Dominó Clássico** (peças 0–6, compra, trava e bater)
2. `connect4` — **Ligue 4** (gravidade animada, Bot Minimax + 2P)
3. `reversi` — **Reversi / Othello** (virada em 8 direções, Bot estratégico + 2P)
4. `gomoku` — **Gomoku (5 em Linha)** (15×15, Bot + 2P)
5. `tictactoe` — **Jogo da Velha Turbo** (3×3 clássico + modo Infinito / 4×4 / 5×5, Bot invencível + 2P)
6. `mancala` — **Mancala (Kalah)** (semeadura, captura e turno extra, Bot + 2P)
7. `dotsandboxes` — **Pontos e Caixas (Timbiriche)** (grade configurável, cadeias de captura, Bot + 2P)

### 7 Ação Arcade & Reflexo 60fps (Canvas / Pointer)
8. `snake` — **Cobrinha Neon** (60fps, swipe + D-pad + teclado, clássico/paredes/turbo)
9. `brickbreaker` — **Quebra-Blocos (Breakout)** (60fps, raquete tátil, power-ups multi-bola/largo/laser, fases)
10. `flappy` — **Voo Arcade (Flappy)** (1 toque, obstáculos dinâmicos, medalhas, velocidade progressiva)
11. `airhockey` — **Air Hockey 2D** (60fps com física de disco, 1P vs Bot e **2P frente a frente na mesma tela**)
12. `memory` — **Jogo da Memória** (4×3 até 6×6, pares SVG temáticos, 1P combo ou 2P local)
13. `simon` — **Genius Musical** (4 cores + tons Web Audio reais, sequência progressiva e modo velocidade)
14. `whack` — **Acerte o Alvo (Whack-a-Bot)** (reflexo 60s, combos, alvos dourados e bombas)

### Requisitos Técnicos, Arte e Ajustes da Fase 6
- **Branch:** `feat/phase6-batch2-14-games` (merge `--ff-only` em `main` após aprovação).
- **Motor compartilhado (opcional):** `frontend/src/games/shared/canvasLoop.ts` (loop 60fps com clamp de `dt` + pausa limpa) para os jogos de ação.
- **Capas 3D:** 14 novas capas `.webp` (`512×640`, `< 100 KB`) em `frontend/public/covers/<id>.webp` (via `image-generator` ou pipeline local Playwright+SVG/CSS 3D no padrão `wordsearch.webp`).
- **Registro e contadores:** `React.lazy` + `coachTip` dos 14 novos jogos em `frontend/src/games/registry.ts`; contadores `/36` atualizam automaticamente via `ALL_GAME_IDS.length`.
- **Micro-ajustes pendentes da Fase 5:**
  - Em `frontend/src/App.tsx`, adicionar guarda `if (navStateRef.current.routeScreen !== 'hub') return;` em `handleOpenGameModal` para impedir abertura acidental de modal durante os 160 ms de *fade-out* do Hub.
  - Em `frontend/src/games/klondike/KlondikeGame.tsx`, revisar largura mínima das 7 colunas em `390px` (evitar `bodyBox` alargando para `542px` no mobile).
- **Release & QA:** `node execution/bump_version.mjs minor` (`4.1.0 → 4.2.0`), atualizar `CHANGELOG.md` e `documentation/HANDOFF.md`, push em `main` com tag `v4.2.0`, aguardar **Auto-Deploy** na `vmoracle` e executar QA real no navegador (`1280×800` e `390×844`).

---

## 3. Escopo Preliminar — Fases 7 e 8

### Fase 7 — Expansão Lote 3 (`36 → 50 jogos`, `v4.3.0`) — ✅ Concluída (`2026-12-29`)
- **8 Puzzles:** `kakuro`, `kenken`, `mahjong`, `pegsolitaire`, `tangram`, `sokoban`, `hexapuzzle`, `sliding15`.
- **3 Cartas (Play Store-safe):** `buraco`, `blackjack`, `hearts`.
- **3 Palavras PT-BR:** `hangman`, `anagram`, `crossword`.

### Fase 8 — Prontidão Google Play Store & Monetização Ética (`v5.0.0`) — ✅ Concluída (`2026-12-29`)
- Empacotamento **Capacitor 7 Android** (`com.milkfeddevs.offlinearcade`), ícones adaptativos, 11 splash screens e CI GitHub Actions (`.github/workflows/android-build.yml`).
- Monetização ética em 3 pilares (`rewardProvider.ts` + `WebSandboxRewardProvider` + `NativeRewardProvider` pronto para AdMob/Play Billing via `.env`).
- Consentimento **LGPD/UMP** anti-dark-patterns (`ConsentModal.tsx`), páginas estáticas `/privacy.html` e `/terms.html` (`navigateFallbackDenylist`) e `documentation/PLAY_STORE_CHECKLIST.md`.

---

## 4. Guia Rápido de Retomada no Outro PC

1. Atualize o repositório local:
   ```bash
   git pull origin main
   ```
2. Leia `documentation/HANDOFF.md` e este arquivo (`documentation/ROADMAP_50_JOGOS.md`).
3. Inicie a próxima sessão com:
   ```text
   /wdk-agente /wdk-total /swarm /grill-me /goal vamos executar a fase 8 conforme documentation/ROADMAP_50_JOGOS.md
   ```
4. **Regras permanentes (`publish-protocol.md`):**
   - `major` = nova UI/arquitetura (`v4.3.0 → v5.0.0`) • `minor` = novos jogos • `patch` = correções/melhorias internas.
   - Sempre usar `node execution/bump_version.mjs <major|minor|patch>`.
   - **Nunca** disparar deploy manual concorrente no A.C.O. enquanto o Auto-Deploy da `vmoracle` (1 OCPU / 951 MB RAM) estiver rodando.
