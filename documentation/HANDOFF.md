# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v4.1.0` (Fase 5 integrada em `main`, enviada para GitHub / Auto-Deploy `vmoracle`).
- **Status:** **22/50 jogos jogáveis 100% offline** em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), sobre fundação modular para 50 jogos, visual de app nativo (5 abas, 4 temas Milkfed, fontes offline), loop de retenção + energia, Casa 2.5D estilo Toca World, polimento AAA e IP segura para Play Store.

## Concluído na Última Sessão (`v4.1.0` — Fase 5: Lote 1, `10 → 22 jogos`)
1. **12 Novos Jogos & Motores Compartilhados (`shared/cardEngine.ts`, `shared/gridEngine.ts`):**
   - **Cartas (5):** `klondike`, `freecell`, `pyramid`, `truco` (Truco Paulista completo) e `colorcards` (108 cartas, botão `ÚLTIMA!`).
   - **Puzzles & Arcade (4):** `game2048`, `minesweeper`, `blockblast` (10×10) e `flow`.
   - **Palavras & Lógica PT-BR (3):** `termo` (2.190 palavras PT-BR + Palavra do Dia), `wordsearch` (12 temas, 8 direções) e `nonogram` (23 pixel arts + procedural).
2. **Arte 3D, Plataforma & Roadmap Salvo:**
   - **12 capas 3D `.webp`** (`512×640`, `< 52 KB` cada) em `frontend/public/covers/`.
   - 4 novas trilhas chiptune (`audio.ts`), **8 filtros no Hub**, `React.lazy` + `coachTip` nos 22 plugins e contadores dinâmicos `/22`.
   - Roadmap completo das 8 fases e especificação aprovada da Fase 6 salvos em `documentation/ROADMAP_50_JOGOS.md`.

## Decisões Técnicas Relevantes
- No ambiente Windows de laboratório (`Aluno`), `esbuild.exe` em `E:\` é bloqueado (`spawn EPERM`); `tsc -b --noEmit` e smoke tests (`node --experimental-strip-types`) rodam localmente, enquanto build Vite/Workbox e QA visual acontecem na `vmoracle` via Auto-Deploy.
- **Pendente p/ Fase 6:** guarda em `handleOpenGameModal` (`App.tsx`) durante fade-out do Hub e ajuste responsivo das 7 colunas do `KlondikeGame.tsx` em `390px`.

## Próximos Passos Imediatos (Retomada em Outro PC)
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v4.1.0`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- **Fase 6 (`22 → 36 jogos`, `v4.2.0`):** catálogo dos **14 jogos já aprovado** (7 Tabuleiros 1P/2P + 7 Ação Arcade 60fps). Detalhes completos e comando de retomada em `documentation/ROADMAP_50_JOGOS.md`.
