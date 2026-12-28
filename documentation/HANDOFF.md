# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v4.0.0` (em `main`, publicada no GitHub com tag `v4.0.0`).
- **Status:** 10 jogos jogáveis 100% offline em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), sobre fundação modular para 50 jogos e nova interface nativa **Pocket Arcade Tátil (Milkfed Devs)**.

## Concluído nesta Sessão (`v3.0.7` → `v4.0.0`)
1. **Design System & Tokens (`DESIGN.md`, `index.css`, `types/game.ts`, `useGameStore.ts`):**
   - Criado `DESIGN.md` na raiz documentando a linguagem Pocket Arcade Tátil.
   - 4 temas oficiais Milkfed (`bege`, `light`, `dark`, `graphite`) com `THEME_OPTIONS`, `isDarkTheme`, `getThemeColor`, padrão `'bege'` e validação em `persist.merge`.
   - Utilitários nativos `.pt-safe`, `.pb-safe`, `.milkfed-*`, `.arcade-btn-3d` e `.no-scrollbar`.
2. **Fontes 100% Offline (`main.tsx`, `frontend/package.json`):**
   - Empacotadas localmente via `@fontsource/plus-jakarta-sans` (`500`–`800`) e `@fontsource/jetbrains-mono` (`600`–`700`).
3. **App Shell & Nova Home (`BottomNavBar.tsx`, `ProfileScreen.tsx`, `HubScreen.tsx`, `HouseShopModal.tsx`, `SplashScreen.tsx`, `App.tsx`):**
   - Navegação nativa em 4 abas (`Jogos`, `Casa`, `Loja`, `Perfil`), `HouseShopModal` embutido, `ProfileScreen` com Hero Avatar+Pet e seletor visual 2×2 de temas.
   - Nova Home sem rodapé de site, com busca instantânea, botão 3D *"Surpreenda-me"*, carrossel *"Continuar Jogando"* e 6 categorias deslizáveis.
   - Splash rápida (`~420ms`) para visitas recorrentes e **History API (`pushState`/`popstate`)** para botão Voltar do Android.
4. **Modais & HUD Unificados (`GameHud.tsx`, `GameResultModal.tsx`, `GamePauseModal.tsx`, `SettingsModal.tsx`, `DeveloperModal.tsx`, `TermsModal.tsx`):**
   - 100% migrados aos tokens Milkfed, `.pt-safe`/`.pb-safe`, `.arcade-btn-3d`, Bottom Sheets com drag handle e `Esc`, preservando todos os atributos `data-*`.

## Decisões Técnicas Relevantes
- `GameMetadata.filterGroup` mantido em `'board' | 'puzzle' | 'action_cards'` para compatibilidade com todos os jogos; `favorites` e `multiplayer` são filtros virtuais em `GameCategoryFilter`.
- Em Windows de laboratório (`Aluno`), `esbuild.exe` em `E:\` é bloqueado (`spawn EPERM`); typecheck (`tsc`) roda localmente e o build PWA final roda na `vmoracle`.
- Nota de QA: `execution/verify_mobile_viewports.py` ainda referencia seletores legados do Hub (`data-hub-house-card`, `data-hub-dev-btn`, `data-hub-terms-btn`) que migraram para `BottomNavBar`/`ProfileScreen`.

## Próximos Passos Imediatos
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v4.0.0`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- **Imediato:** realizar deploy da `v4.0.0` na `vmoracle` (build PWA + `dist/sw.js` + `app-arcade.service`) e executar QA visual real no navegador (atualizando seletores em `verify_mobile_viewports.py`), seguido pela **Fase 3**.
