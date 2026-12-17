# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v3.0.2` (publicada em `main` no GitHub e sincronizada na `vmoracle`).
- **Status:** 10 jogos jogáveis 100% offline em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), com QA (`run_full_qa.mjs`) e revisões visuais mobile (`390x844`) aprovados.

## Concluído nesta Sessão
1. **Configurações (`SettingsModal.tsx`):** removidos os botões redundantes de tema, mantendo apenas o toggle `Modo Escuro`.
2. **Gamão (`engine.ts`, `BackgammonGame.tsx`, `GameResultModal.tsx`, `useGameStore.ts`):** cliques maiores nas pontas, destinos combinados (soma de 2 dados e `2×`/`3×`/`4×` em duplas), bear-off direto ao tocar, rastro dourado + arco de voo parabólico e **6 estrelas** em dobro ao vencer Gamão perfeito.
3. **Ludo (`ludo/engine.ts`, `LudoVisuals.tsx`, `LudoGame.tsx`, `DifficultyModal.tsx`):** **Vermelho (Você)** sempre inferior esquerdo, escolha de **Amigos + Robôs**, estilos de peça (**Humano**, **Carro**, **Avião**, **Bicicleta**), dado 3D rolando e movimento casa a casa.
4. **Avatares Corpo Inteiro, Caminhada & Fim de Fase (`AvatarCanvas.tsx`, `HouseShopModal.tsx`, `GameResultModal.tsx`):** 6 avatares corpo inteiro + spritesheets de 4 quadros (`pzuh` CC0) e caminhada do Gato/Cão com clique para mover na Casa, além de botões `50–54px` e textos ampliados ao concluir/pausar fases.
5. **Ordene as Cores (`colorsort/engine.ts`, `ColorSortVisuals.tsx`, `ColorSortGame.tsx`, `audio.ts`):** disposições e quantidades variáveis de tubos (`single-shelf`, `double-shelf`, `pyramid`, `v-arc`, `lab-triple`), 5 mecânicas especiais (Blocos Ocultos `?`, Pano Protetor, Tubo Congelado, Cor Exclusiva e Cadeado de Cor), líquido com menisco ondulado, tubo inclinando com jato animado e som procedural de líquido enchendo.

## Decisões Técnicas Relevantes
- `useGameStore.ts` persiste `ludoPieceStyle`, `ludoHumans`, `ludoBots` e eleva o limite de `completeLevel` até `6` estrelas.
- `run_full_qa.mjs` valida 13 arquivos de teste (51 testes Vitest), 100 níveis de solvabilidade Setas, typecheck e artefatos PWA.

## Próximos Passos Imediatos
- Repositório público: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v3.0.2`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- Pronto para próximos ciclos de evoluções ou correções.
