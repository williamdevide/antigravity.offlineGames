# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v3.0.6` (hotfix de deploy em `main`, enviado para GitHub / A.C.O. `vmoracle`).
- **Status:** 10 jogos jogáveis 100% offline em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), sobre fundação modular para 50 jogos.

## Concluído nesta Sessão (`v3.0.5` → `v3.0.6`)
1. **Fase 1 — Fundação Modular (`v3.0.5`):** `registry.ts` (`React.lazy` + `preloadGame`), `GameConfigPanels.tsx`, `sessionStorage.ts` (cache em memória + IndexedDB + migração silenciosa), `useGameStore.ts` (`gamePrefs`), 4 ícones PNG (`192`, `512`, `maskable-512`, `apple-touch-icon`) e Workbox em 2 camadas.
2. **Correções de Deploy na `vmoracle` (`v3.0.6`):**
   - `backend/server.mjs` (ESM puro) + `"start": "node server.mjs"` resolvendo `ERR_NO_TYPESCRIPT` no `Node.js v22.22.1` da VM (fim do crash-loop do `app-arcade.service`).
   - `frontend/vite.config.ts` otimizado (`build.reportCompressedSize: false`, `sourcemap: false` no Vite e Workbox) para evitar timeout de 420s na VM Micro e emitir `dist/sw.js` completo.

## Decisões Técnicas Relevantes
- A `vmoracle` (`vm-wdk-amd-x86`, 1 OCPU / 951 MB RAM) roda `npm install --omit=dev` + `npm start` no `/backend` e `npm run build` no `/frontend` com timeout de 420s.
- No ambiente Windows de laboratório (`Aluno`), `esbuild.exe` em `E:\` é bloqueado (`spawn EPERM`); validação de build PWA ocorre na `vmoracle`.

## Próximos Passos Imediatos
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v3.0.6`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- Após confirmar `v3.0.6` (`sw.js` + `app-arcade.service` online), iniciar **Fase 2 — Transformação Visual ("Cara de App Nativo")**.
