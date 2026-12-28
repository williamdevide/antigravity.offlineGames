# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v4.1.0` (Fase 5 integrada em `main`, enviada para GitHub / Auto-Deploy `vmoracle`).
- **Status:** **22 jogos jogáveis 100% offline** em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), sobre fundação modular para 50 jogos, visual de app nativo (5 abas, 4 temas Milkfed, fontes offline), loop de retenção + energia, Casa 2.5D estilo Toca World, polimento AAA e IP segura para Play Store.

## Concluído nesta Sessão (`v4.1.0` — Fase 5: Lote 1, `10 → 22 jogos`)
1. **12 Novos Jogos & Motores Compartilhados (`shared/cardEngine.ts`, `shared/gridEngine.ts`):**
   - **Cartas (5):** `klondike`, `freecell`, `pyramid`, `truco` (Truco Paulista completo: 40 cartas, Vira/Manilhas, empache, 1→3→6→9→12, Mão de 11/Ferro) e `colorcards` (108 cartas, `+2`/`Pular`/`Inverter`/`Curinga`/`+4`, botão `ÚLTIMA!`).
   - **Puzzles & Arcade (4):** `game2048`, `minesweeper` (1º toque 3×3 seguro), `blockblast` (10×10) e `flow` (100% solucionável).
   - **Palavras & Lógica PT-BR (3):** `termo` (2.190 palavras PT-BR acentuadas + Palavra do Dia), `wordsearch` (12 temas, 8 direções) e `nonogram` (23 pixel arts + procedural).
2. **Arte 3D & Plataforma:**
   - **12 capas 3D `.webp`** (`512×640`, `< 52 KB` cada) em `frontend/public/covers/`.
   - 4 novas trilhas chiptune em `utils/audio.ts`, **8 filtros no Hub** (`Cartas` e `Palavras` separados), `React.lazy` + `coachTip` nos 22 plugins e contadores dinâmicos `/22` em `ProfileScreen` e `HouseDecorLayer`.

## Decisões Técnicas Relevantes
- Branch `feat/phase5-batch1-12-games` (`c524d96`) integrada via fast-forward em `main`.
- No ambiente Windows de laboratório (`Aluno`), `esbuild.exe` em `E:\` é bloqueado (`spawn EPERM`); typecheck (`tsc -b --noEmit`) e smoke tests (`node --experimental-strip-types`) rodam localmente, enquanto build Vite/Workbox e QA visual acontecem na `vmoracle`.

## Próximos Passos Imediatos
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v4.1.0`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- Próxima entrega do roadmap: **Fase 6 — Expansão Lote 2 (22 → 36 jogos: Clássicos de Tabuleiro & Ação Arcade)**.
