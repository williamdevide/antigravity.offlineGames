# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v4.0.2` (hotfix do `EnergyModal` e polimento da Fase 3 em `main`, enviada para GitHub / Auto-Deploy `vmoracle`).
- **Status:** 10 jogos jogáveis 100% offline em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), com fundação modular para 50 jogos, visual de app nativo (5 abas, 4 temas Milkfed, fontes offline) e loop completo de retenção + energia + Minha Casa 2.0.

## Concluído nesta Sessão (`v4.0.1` — Fase 3)
1. **Sistema de Energia & Economia Ética (`retention.ts`, `rewardProvider.ts`, `EnergyModal.tsx`, `useGameStore.ts`):**
   - `50/50 ⚡` iniciais, `-5 ⚡` somente em **nova partida** (retomar sessão salva é grátis), recarga offline `+1 ⚡ / 3 min`, recarga grátis diária (`+15 ⚡`), troca `5 ⭐ → +15 ⚡`, fichas de dica e `IRewardProvider` com prévia ética do futuro Passe Energia Ilimitada.
   - `recordDefeat` não remove mais estrelas (protege o saldo e zera apenas `currentWinStreak`).
2. **Loop Diário, Ofensiva & 30 Conquistas (`DailyScreen.tsx`, `BottomNavBar.tsx`, `HubScreen.tsx`, `ProfileScreen.tsx`):**
   - 5ª aba `Diário` com badge de recompensas prontas (`getUnclaimedDailyAndAchievementCount`), Desafio do Dia determinístico (`YYYY-MM-DD`, `+5⭐ +10⚡ +1💡`), Calendário 7 dias com Escudo Semanal automático, 3 Missões Diárias + Baú Diário (`+8⭐ +15⚡ +1💡`) e 30 Conquistas resgatáveis.
3. **Minha Casa 2.0 (`furniture.ts`, `HouseDecorLayer.tsx`, `HouseShopModal.tsx`):**
   - 5 slots decorativos reais (`Tapete`, `Sofá`, `Luminária`, `Quadro`, `Cantinho`) com 16 móveis SVG artesanais, Estante de Troféus automática (`data-house-trophy-shelf`), aba `Móveis` e Recarga Rápida de Energia na Loja.

## Decisões Técnicas Relevantes
- Branch `feat/phase3-retention-economy-house` (`0f02204`) integrada via fast-forward em `main`.
- No ambiente Windows de laboratório (`Aluno`), `esbuild.exe` em `E:\` é bloqueado (`spawn EPERM`); validação de build PWA e QA visual acontecem via `vmoracle`.

## Próximos Passos Imediatos
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v4.0.2`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- Próxima entrega do roadmap: **Fase 4 — Polimento AAA dos 10 jogos atuais** (`GameShell`, CoachMark, Juice, estatísticas, ajustes menores do `GameHud` e revisão jurídica de nomes de seleções/craques).
