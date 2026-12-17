# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v3.0.4` (bump concluído; publicação GitHub/vmoracle conforme status da sessão).
- **Status:** 10 jogos jogáveis 100% offline em PWA (Vite + React 19 + TS + Zustand + Tailwind v4). Typecheck `backend` e `frontend` aprovados (`0`).

## Concluído nesta Sessão
1. **Seleção de Dificuldade (`DifficultyModal.tsx`, `index.css`):**
   - Card principal com altura fixa (`h-[26rem]`) e slot reservado para *"Partida salva em andamento"*, evitando oscilação vertical.
   - Slider ampliado (`24px` de altura, thumb `38px`), botões `rounded-2xl` e tipografia aumentada.
2. **Setas (`ArrowsGame.tsx`, `types/game.ts`, `vite.config.ts`, `arrows.test.ts`):**
   - Renomeado de *"Remova as Setas"* para **"Setas"** no catálogo, UI, manifesto, testes, diretivas e scripts.
   - HUD superior ampliado: corações (`32px`), controles de zoom (`40px`) e contador de setas em fonte maior.

## Decisões Técnicas Relevantes
- `bump_version.mjs patch` sincronizou `frontend/package.json`, `backend/package.json` e `frontend/src/version.ts` para `3.0.4`.
- Neste ambiente Windows, `esbuild` pode falhar com `spawn EPERM` ao executar Vitest/Vite e `~/.ssh/config` pode não estar presente para `vmoracle`.

## Próximos Passos Imediatos
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v3.0.4`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- Caso `run_full_qa.mjs`, `git push` ou `ssh vmoracle` falhem neste ambiente, rodar QA/push/deploy na máquina principal com `esbuild` e SSH configurados.
