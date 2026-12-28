# HANDOFF.md — Offline Arcade Games

## Estado Atual e Branch
- **Branch ativa:** `feat/phase1-modular-foundation` (baseada em `main`, versão atual `v3.0.4`, aguardando validação final/merge).
- **Status:** Fase 1 (Fundação Modular para 50 Jogos) concluída e auditada. Typecheck `backend` (`npm run typecheck` + `npm run build`) e `frontend` (`tsc --noEmit` + `tsc -b --noEmit`) aprovados com saída `0`, além de smoke tests reais via Node 22 (`--experimental-strip-types`).

## Concluído na Fase 1 (`feat/phase1-modular-foundation`)
1. **Plugin Registry & Lazy Loading (`frontend/src/games/registry.ts`, `App.tsx`, `DifficultyModal.tsx`, `GameConfigPanels.tsx`, `HubScreen.tsx`):**
   - Criado `GAME_REGISTRY` / `getGamePlugin` / `preloadGame` com `React.lazy` + `<Suspense>` para os 10 jogos (zero imports estáticos em `App.tsx`).
   - Painéis específicos extraídos para `components/difficulty/GameConfigPanels.tsx`; `DifficultyModal.tsx` refatorado preservando 100% do layout (`h-[26rem]`, slider, fontes e 16/16 atributos `data-*`).
   - Teste unitário `frontend/src/games/__tests__/registry.test.ts` adicionado.
2. **Sessões em IndexedDB + Preferências Escaláveis (`sessionStorage.ts`, `useGameStore.ts`):**
   - `sessionStorage.ts`: cache síncrono em memória + persistência assíncrona em IndexedDB (`offline-arcade-sessions-db`, v1), migração silenciosa e idempotente do `localStorage` legado, fallback automático sem `indexedDB` e `hydrateGameSessions` / `subscribeSessionsChange` / `resetSessionsCacheForTests`.
   - `useGameStore.ts`: camada `gamePrefs` (`getGamePref`, `setGamePref`, `patchGamePrefs`) sanitizada no `persist.merge`, preservada em `resetProgress`, mantendo 100% de retrocompatibilidade das ações legadas.
   - Testes `sessionStorage.test.ts` (expandido) e `gamePrefs.test.ts` (novo).
3. **PWA em 2 Camadas & Backend Pronto para 50 Jogos (`vite.config.ts`, `index.html`, `icons/*.png`, `backend/`):**
   - 4 ícones PNG reais gerados em `frontend/public/icons/` (`192`, `512`, `maskable-512` em `#F5EFEB`, `apple-touch-icon` `180`); manifest e `index.html` atualizados.
   - Workbox configurado em 2 camadas: precache enxuto do App Shell/capas/ícones (`globIgnores` para assets pesados) + `runtimeCaching` `CacheFirst` (`game-assets-cache` e `local-fonts-cache`).
   - `backend/package.json` ganhou `"start"` (`node --experimental-strip-types src/index.ts`) e `"start:prod"`; `syncService.ts` generalizou `GameId = string` com `schemaVersion`, `gamePrefs` e `favoriteGames` + validação defensiva em `POST /api/sync`.

## Nota de Ambiente (Sandbox Windows)
- `npx vitest run` e `vite build` falham neste sandbox Windows com `Error: spawn EPERM` no `esbuild`. O código foi validado por `tsc -b --noEmit`, `backend` build e smoke tests reais em Node 22.

## Próximos Passos Imediatos
- Executar `node execution/run_full_qa.mjs` (Vitest + Vite build) fora do sandbox Windows.
- Após aprovação do QA completo, fazer merge de `feat/phase1-modular-foundation` em `main`, aplicar o bump/publicação conforme `publish-protocol.md` e subir para GitHub (`origin`) e `vmoracle`.
