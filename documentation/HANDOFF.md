# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v3.0.3` (publicada em `main` no GitHub e sincronizada na `vmoracle`).
- **Status:** 10 jogos jogáveis 100% offline em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), com QA (`run_full_qa.mjs`) e revisões visuais mobile (`390x844`) aprovados.

## Concluído nesta Sessão
1. **Ludo (`ludo/engine.ts`, `ludo/ai.ts`, `LudoVisuals.tsx`, `LudoGame.tsx`, `DifficultyModal.tsx`, `useGameStore.ts`):**
   - Peças maiores (~85% do bloco), círculos simétricos nos 4 castelos com peças centralizadas e agrupamento visual por cor (`×N` + escudo `🛡️`).
   - Saída com **1 ou 6** (jogada extra apenas no 6), **proteção de 2+ peças iguais** na pista e **bate-e-volta** animado no final da trilha.
   - Estrelas SVG nas casas seguras, prévia de destino + arco de bate-e-volta, auto-mover inteligente, botão **1× / 2×**, banners de eventos e **Modo Rápido** (1 peça fora) no pré-jogo.
2. **Entregas anteriores consolidadas:** **Ordene as Cores** (`v3.0.2` com 5 layouts e 5 mecânicas especiais + líquido e áudio procedural), **Avatares Corpo Inteiro** (`v3.0.1`), **Gamão** (`6★` e bear-off direto) e **Configurações**.

## Decisões Técnicas Relevantes
- `useGameStore.ts` persiste `ludoPieceStyle`, `ludoHumans`, `ludoBots`, `ludoQuickMode` e `ludoFastMode`.
- `run_full_qa.mjs` valida 13 arquivos de teste (53 testes Vitest), 100 níveis de solvabilidade Setas, typecheck e artefatos PWA.

## Próximos Passos Imediatos
- Repositório público: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v3.0.3`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- Pronto para próximos ciclos de evoluções ou correções.
