# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v4.0.3` (Fase 4 integrada em `main`, enviada para GitHub / Auto-Deploy `vmoracle`).
- **Status:** 10 jogos jogáveis 100% offline em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), sobre fundação modular para 50 jogos, visual de app nativo (5 abas, 4 temas Milkfed, fontes offline), loop de retenção + energia, **Casa 2.5D estilo Toca World**, polimento AAA e IP segura para Play Store.

## Concluído nesta Sessão (`v4.0.3` — Fase 4)
1. **Minha Casa 2.5D estilo Toca World (`housePhysics.ts`, `AvatarCanvas.tsx`, `HouseDecorLayer.tsx`, `HouseShopModal.tsx`, `useGameStore.ts`):**
   - Parede (`0–65%`) + janela panorâmica `.webp` + rodapé (`65–68%`) + piso texturizado (`68–100%`), `FLOOR_MIN_Y=71`, `FLOOR_MAX_Y=95`, gravidade + *squash & stretch*, sombra projetada no piso, Y-sorting real (`display: contents`), escala por perspectiva (`0.88–1.06`), snap sentado no sofá, luminária clicável, colisão suave Avatar↔Pet, 3 props interativos (`gamepad`, `ball`, `treat`) e skeleton nas miniaturas de ambiente.
2. **Polimento AAA (`gameFeel.ts`, `CoachMarkOverlay.tsx`, `registry.ts`, `App.tsx`, `DifficultyModal.tsx`, `GameHud.tsx`, `HubScreen.tsx`):**
   - Tutorial automático de 1º movimento (`CoachMarkOverlay`, persistido em `gamePrefs[gameId].coachSeen`) para os 10 jogos e futuros 50.
   - Card de Histórico & Maestria no `DifficultyModal`, ajuste de espaçamento do `GameHud` em `390px` e *fade* lateral nas pílulas da `HubScreen`.
3. **Blindagem Jurídica / IP (`soccer/teams.ts`, `TermsModal.tsx`, `soccer.test.ts`):**
   - 50 jogadores fictícios originais substituindo nomes reais de atletas + teste automatizado + Termos de Uso atualizados.

## Decisões Técnicas Relevantes
- Branch `feat/phase4-aaa-polish-toca-house` (`6c8b717`) integrada via fast-forward em `main`.
- No ambiente Windows de laboratório (`Aluno`), `esbuild.exe` em `E:\` é bloqueado (`spawn EPERM`); validação de build PWA e QA visual acontecem na `vmoracle`.

## Próximos Passos Imediatos
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v4.0.3`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- Próxima entrega do roadmap: **Fase 5 — Expansão Lote 1 (10 → 22 jogos: Motores de Cartas & Puzzles Clássicos)**.
