# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v3.0.7` (em `main`, enviada para GitHub / deploy via A.C.O. na `vmoracle`).
- **Status:** 10 jogos jogáveis 100% offline em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), sobre fundação modular para 50 jogos.

## Concluído nesta Sessão (`v3.0.5` → `v3.0.7`)
1. **Fase 1 — Fundação Modular (`v3.0.5`):** `registry.ts` (`React.lazy` + `preloadGame`), `GameConfigPanels.tsx`, `sessionStorage.ts` (cache em memória + IndexedDB + migração silenciosa), `useGameStore.ts` (`gamePrefs`), 4 ícones PNG (`192`, `512`, `maskable-512`, `apple-touch-icon`) e Workbox em 2 camadas.
2. **Backend ESM puro (`v3.0.6`):** `backend/server.mjs` + `"start": "node server.mjs"` resolvendo `ERR_NO_TYPESCRIPT` no Node v22.22.1 da `vmoracle`.
3. **Build rápido na VM Micro (`v3.0.7`):** `frontend/package.json` separado em `"typecheck": "tsc -b --noEmit"` e `"build": "vite build"` + `urlPattern` como `RegExp` literal no Workbox para concluir bem abaixo do timeout de 420s do A.C.O. e emitir `dist/sw.js`.

## Decisões Técnicas Relevantes
- `execution/run_full_qa.mjs` continua rodando `npm run typecheck` (`tsc -b --noEmit`) antes de `npm run build` (`vite build`).
- No ambiente Windows de laboratório (`Aluno`), `esbuild.exe` em `E:\` é bloqueado (`spawn EPERM`); validação de build PWA ocorre na `vmoracle`.

## Próximos Passos Imediatos
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v3.0.7`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- Após validar `v3.0.7` (`sw.js`, PNGs, `manifest.webmanifest`, `app-arcade.service`), iniciar **Fase 2 — Transformação Visual ("Cara de App Nativo")**.
