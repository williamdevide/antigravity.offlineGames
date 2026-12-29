# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v4.2.0` (Fase 6 integrada em `main`, tag anotada `v4.2.0`, enviada para GitHub / Auto-Deploy `vmoracle`).
- **Status:** **36/50 jogos jogáveis 100% offline** em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), sobre fundação modular para 50 jogos, visual de app nativo (5 abas, 4 temas Milkfed, fontes offline), loop de retenção + energia, Casa 2.5D estilo Toca World, polimento AAA e IP segura para Play Store.

## Concluído na Última Sessão (`v4.2.0` — Fase 6: Lote 2, `22 → 36 jogos`)
1. **14 Novos Jogos & Motor `shared/canvasLoop.ts`:**
   - **Tabuleiros 1P/2P (7):** `domino`, `connect4`, `reversi`, `gomoku`, `tictactoe` (`classic3`/`infinite3`/`grid4`/`grid5`), `mancala` e `dotsandboxes`.
   - **Ação Arcade & Reflexo 60fps (7):** `snake` (`classic`/`portal`/`turbo`), `brickbreaker`, `flappy`, `airhockey` (multi-touch `pointerId` 2P frente a frente), `memory`, `simon` (pausa automática da música de fundo) e `whack`.
2. **Arte 3D, Integração & Correções:**
   - **14 capas `.webp`** (`512×640`, `< 55 KB` cada) em `frontend/public/covers/` (12 Nano Banana 3D + 2 fallback local: `brickbreaker.webp` e `memory.webp`).
   - `TicTacToeConfigPanel` e `SnakeConfigPanel` em `GameConfigPanels.tsx` (persistidos via `gamePrefs`), 2 novas trilhas chiptune (`tabletop`, `reflex`) + `playTone`, `isNew: true` apenas nos 14 novos jogos e contadores `/36` dinâmicos.
   - Passo do Desafio Diário corrigido (`3 → 7`, cobrindo 100% dos 36 jogos em dias seguidos).
   - **Fixes da Fase 5 concluídos:** guarda `routeScreen !== 'hub'` em `handleOpenGameModal` (`App.tsx`) e layout das 7 colunas de `KlondikeGame.tsx` em `390px`.
   - **QA & Segurança:** auditoria `wdk-auditor-seguranca` sem achados Críticos/Altos (timeout cleanup corrigido em `WhackGame.tsx`); `node execution/run_full_qa.mjs` aprovado **100%** (backend/frontend tsc, **25/25 arquivos / 171/171 testes Vitest**, solvabilidade Setas, build Vite/Workbox `166 entries`).

## Decisões Técnicas Relevantes
- Em `gamePrefs.test.ts`, shim mínimo in-memory de `localStorage`/`window` para compatibilidade com o `localStorage` experimental do Node 22 no Vitest.
- **Upgrade opcional futuro:** quando a cota do Nano Banana resetar, regenerar `brickbreaker.webp` e `memory.webp` no padrão 3D das outras 12 capas.
- **Micro-polimentos opcionais:** `SimonGame.tsx` pode futuramente reutilizar `audioEngine.playTone()` em vez de abrir segundo `AudioContext` (já possui `ctx.close()` limpo no unmount); `KlondikeGame.tsx` tem 2 `setTimeout` de UI sem cleanup no unmount.

## Próximos Passos Imediatos (Retomada em Outro PC)
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v4.2.0`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- **Fase 7 (`36 → 50 jogos`, `v4.3.0`):** refinar lista final dos +14 jogos (Puzzles avançados, Cartas e Palavras PT-BR) via `/grill-me` conforme `documentation/ROADMAP_50_JOGOS.md`.
