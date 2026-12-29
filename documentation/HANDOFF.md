# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v4.3.2` (Reavaliação Tipográfica & Visual Mobile aplicada nos 50 jogos + telas globais + fixes pós-QA mobile; pronta para a Fase 8).
- **Status:** **50/50 jogos jogáveis 100% offline** em PWA (Vite + React 19 + TS + Zustand + Tailwind v4), visual Pocket Arcade Legível (`DESIGN.md` v2.1), 5 abas, 4 temas Milkfed, fontes offline, retenção + energia, Casa 2.5D e blindagem IP/Play Store.

## Concluído na Última Sessão (`v4.3.1` — Polimento Tipográfico & Visual Mobile)
1. **Régua Pocket Arcade Legível (`DESIGN.md` v2.1):**
   - **50 jogos:** `<=11px` **`209 → 16` (-92,3%**, zero em UI geral — só micro-células de grade/tubo); `text-xs` **`234 → 45` (-80,8%)**.
   - **Telas globais (18 arquivos):** `<=11px` **`86 → 0` (-100%)**; `text-xs` **`110 → 5` (-95,5%)**.
2. **Destaques de UI & Retenção Visual:**
   - `GameHud.tsx` em **2 faixas compactas no mobile** (Título `16px` sem corte + badge `12px` / nível `13px`) e linha única ampla em `sm:+`.
   - Cards de leitura ativa em **`15px–16px` com `border-l-4 #FF6B00`** em `Hangman` (Forca), `Crossword`, `Anagram`, `WordSearch` e faixas ampliadas em `Kakuro`, `KenKen` e `Nonogram`.
   - `SoccerGame` (nomes no canvas `8px → 13px`), `BrickBreaker` (`ctx.font >= 13px`), `DifficultyModal` (título sem truncar) e `SimonGame` (status vibrante `16px–18px`).
   - Emojis residuais removidos de botões/banners em `Ludo`, `Minesweeper` e `Termo`.
   - **QA & Segurança:** `run_full_qa.mjs` **exit 0** (29/29 arquivos, 221/221 testes Vitest, PWA `220 entries`, `4348.56 KiB`) e `wdk-auditor-seguranca` **0 Críticos / 0 Altos / 0 Médios**.

## Decisões Técnicas Relevantes & Upgrades Opcionais
- Em `spider` há 3 referências internas não visíveis ao usuário (`casino-back-`, comentários JSX/JSDoc) que podem ser higienizadas em refatoração futura.
- Capas geradas localmente (`brickbreaker`, `memory`, e as 14 da Fase 7) podem futuramente receber upgrade Nano Banana quando a cota resetar.

## Próximos Passos Imediatos (Fase 8 — `v5.0.0`)
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v4.3.2`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`vmoracle:/var/www/projects/arcade`).
- **Fase 8 — Prontidão Google Play Store & Monetização Ética (`v5.0.0`):** Capacitor Android (AAB), `IRewardProvider` real (anúncios premiados opt-in + Assinatura Energia Ilimitada + cosméticos via Play Billing), consentimento UMP/LGPD e checklist Play Console.
