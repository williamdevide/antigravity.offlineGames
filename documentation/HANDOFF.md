# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v3.0.0` (publicada em `main` no GitHub e sincronizada na `vmoracle`).
- **Status:** 10 jogos jogáveis 100% offline em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), com QA (`run_full_qa.mjs`) e revisões visuais mobile (`390x844`) aprovados.

## Concluído nesta Sessão
1. Instaladas skills de `awesome-gamedev-agent-skills` (`router` + disciplinas) e `impeccable`; criada regra `.agents/rules/gamedev-router.md` e `documentation/DESIGN.md`.
2. Redesign completo das 4 telas (Splash, Configurações, Hub de 10 jogos com filtros + **favoritos em ordem alfabética no topo** e Seleção de Dificuldade) em **Bege Conforto** (Claro) e **Dark Milkfed** (Escuro) com tipografia mobile ampliada.
3. Melhorias nos jogos existentes: bolinha azul sensível à pressão em `ArrowsGame.tsx`; botão `Curva ON/OFF` na partida + sistema de Campeonato (9 rivais, bônus `+6/+8/+10/+15 ⭐`, temporadas) em `SoccerGame.tsx`.
4. Implementados 6 novos jogos com motores puros, IA, trilha chiptune, capas/fundos `.webp` e testes Vitest: `chess`, `checkers` (seletor 🇧🇷 BR / 🇺🇸 US), `sudoku`, `colorsort`, `ludo` e `backgammon`.
5. Atualizada versão para `v3.0.0`, `CHANGELOG.md` e `README.md`.
6. **Overhaul Anime de Avatares, Roupas, Pets e Casa:** substituídos os SVGs genéricos por sprites anime `.webp` (`pennomi`), equipamentos (`Ravenmore`), pets (`GameArt2D`, `Bucci.O`), 4 cenários trocáveis (`Spiral Atlas` — Dia, Noite, Cozinha, Jardim), moldura em madeira (`Polyhaven`), manifesto `documentation/asset-manifest.json` e créditos no `DeveloperModal`.
7. **Gamão Aprimorado (`BackgammonVisuals.tsx` + `audio.ts`):** peças torneadas em marfim/ébano, dados 3D com pintas, palco animado de rolagem, voo animado de peças/capturas e áudio procedural realista de madeira.

## Decisões Técnicas Relevantes
- `useGameStore.ts` inclui `bonusStars`, `checkersVariant`, `soccerChampionship` e `houseRoomTheme` com migração retrocompatível da v2.
- `run_full_qa.mjs` valida 13 arquivos de teste (46 testes Vitest), 100 níveis de solvabilidade Setas, typecheck e artefatos PWA.

## Próximos Passos Imediatos
- Repositório público: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v3.0.0`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- Pronto para novos jogos, melhorias ou correções no próximo ciclo.
