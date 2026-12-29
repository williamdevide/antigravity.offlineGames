# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v4.3.0` (Fase 7 integrada em `main`, tag anotada `v4.3.0`, enviada para GitHub / Auto-Deploy `vmoracle`).
- **Status:** **META ATINGIDA — 50/50 jogos jogáveis 100% offline** em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), visual de app nativo (5 abas, 4 temas Milkfed, fontes offline), loop de retenção + energia, Casa 2.5D estilo Toca World, polimento AAA e blindagem IP/Play Store.

## Concluído na Última Sessão (`v4.3.0` — Fase 7: Lote 3, `36 → 50 jogos`)
1. **14 Novos Jogos Finais (`36 → 50`):**
   - **Puzzles Avançados (8):** `kakuro`, `kenken`, `mahjong` (camadas 3D + geração reversa), `pegsolitaire` (invariante de Klein), `tangram` (16 silhuetas verificadas), `sokoban` (20 fases verificadas via BFS), `hexapuzzle` (3 eixos axiais) e `sliding15` (paridade de inversões + bloco).
   - **Cartas Play Store-Safe (3):** `buraco` (1v1, 104 cartas, morto/canastra), `blackjack` (Pontos de Mesa / Risco da Rodada — zero termos proibidos) e `hearts` (1v3, Atirar na Lua).
   - **Palavras PT-BR (3):** `hangman` (minimalista clean), `anagram` (24 desafios + extras `termo/wordsPtBr`) e `crossword` (16 grades validadas).
2. **Arte, Áudio & Polimentos `/unslop`:**
   - **14 capas `.webp 512×640`** (`15.7–37.5 KB` cada) via Playwright supersampled + FFmpeg `libwebp` (cota Nano Banana em `429`). Total: **50/50 capas**.
   - Nova trilha chiptune `zen` (`utils/audio.ts`), `isNew: true` exclusivo nos 14 novos jogos e contadores dinâmicos `/50`.
   - Polimentos da Fase 6 concluídos: `Hand` SVG em `CoachMarkOverlay.tsx`, singular `"1 vitória"` em `DifficultyModal.tsx`, 8 filtros visíveis no desktop em `HubScreen.tsx`, `audioEngine.playTone()` em `SimonGame.tsx` e resize dinâmico em `SnakeGame.tsx`.
   - Blindagem Play Store: `spider` → `"Paciência Clássica"`, `"Dealer"` padronizado em `blackjack`, comentário higienizado em `audio.ts`.
   - **QA & Segurança:** auditoria `wdk-auditor-seguranca` (**0 Críticos, 0 Altos**); `node execution/run_full_qa.mjs` aprovado **100%** (backend/frontend tsc, **29/29 arquivos / 221/221 testes Vitest**, solvabilidade Setas, build PWA `220 entries`, `4336.95 KiB`).

## Decisões Técnicas Relevantes & Upgrades Opcionais
- Quando a cota do Nano Banana resetar, é possível opcionalmente fazer upgrade 3D das capas geradas localmente (`brickbreaker`, `memory`, `blackjack` — cujo selo `21` tem leve sombra dupla — e as demais 13 da Fase 7).
- `utils/audio.ts` pode ganhar método `dispose()` opcional para HMR/teardown em testes.

## Próximos Passos Imediatos (Fase 8 — `v5.0.0`)
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v4.3.0`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- **Fase 8 — Prontidão Google Play Store & Monetização Ética (`v5.0.0`):** Capacitor Android (AAB), `IRewardProvider` real (anúncios premiados opt-in + Assinatura Energia Ilimitada + cosméticos via Play Billing), consentimento UMP/LGPD e checklist Play Console.
