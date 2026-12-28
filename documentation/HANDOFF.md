# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v3.0.5` (Fase 1 integrada em `main`, enviada para GitHub / Auto-Deploy `vmoracle`).
- **Status:** 10 jogos jogáveis 100% offline em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), agora sobre fundação modular escalável para 50 jogos.

## Concluído nesta Sessão (Fase 1 — Fundação Modular)
1. **Game Plugin Registry & Lazy Loading (`registry.ts`, `GameConfigPanels.tsx`, `DifficultyModal.tsx`, `App.tsx`, `HubScreen.tsx`):**
   - Zero imports estáticos dos 10 jogos em `App.tsx`; carregamento via `React.lazy` + `<Suspense>` e `preloadGame()` ao abrir o modal.
   - Painéis específicos (`GridFormat`, `Checkers`, `Ludo`, `Soccer`) extraídos preservando layout e 16/16 atributos `data-*`.
2. **Persistência IndexedDB & `gamePrefs` (`sessionStorage.ts`, `useGameStore.ts`):**
   - Cache em memória + IndexedDB assíncrono (`offline-arcade-sessions-db`) com migração silenciosa do `localStorage` legado, `hydrateGameSessions()`, `subscribeSessionsChange()` e fallback sem IDB.
   - Camada `gamePrefs` (`getGamePref`, `setGamePref`, `patchGamePrefs`) sanitizada contra prototype pollution e retrocompatível com actions legadas.
3. **PWA 2 Camadas, Ícones PNG & Backend (`vite.config.ts`, `index.html`, `backend/`):**
   - PNGs `192×192`, `512×512`, `maskable-512` (`#F5EFEB`) e `apple-touch-icon` (`180×180`) + manifest atualizado.
   - Workbox com precache enxuto (App Shell + capas/marca/ícones) e `runtimeCaching` `CacheFirst` para assets pesados dos jogos.
   - Scripts `"start"` e `"start:prod"` em `backend/package.json` e `GameId = string` em `syncService.ts` + validação defensiva em `POST /api/sync`.

## Decisões Técnicas Relevantes
- Branch `feat/phase1-modular-foundation` (`bd51ba5`) integrada via fast-forward em `main`.
- No ambiente Windows de laboratório (`Aluno`), `esbuild.exe` em `E:\` é bloqueado (`spawn EPERM`); validação de build PWA e Vitest transferida para `vmoracle` via Auto-Deploy A.C.O.

## Próximos Passos Imediatos
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v3.0.5`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- Após validar `v3.0.5` em produção, iniciar **Fase 2 — Transformação Visual ("Cara de App Nativo")**.
