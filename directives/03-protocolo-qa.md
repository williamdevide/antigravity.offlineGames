# Diretiva 03 — Protocolo de QA e Autorrecuperação

## 1. Critérios Obrigatórios de Aceite
1. **Type-Check TypeScript**: `npx tsc --noEmit` sem erros em `/frontend` e `/backend`.
2. **Testes Unitários (Vitest)**: Cobertura das 4 engines (`arrows`, `battleship`, `spider`, `soccer`) com 100% de aprovação.
3. **Validação Determinística (/execution)**: `node execution/verify_arrows_solvability.mjs` deve comprovar 150/150 níveis (50 Fácil, 50 Normal, 50 Difícil) 100% solúveis e livres de auto-colisão.
4. **Build PWA**: `npm run build` em `/frontend` gerando `dist/` com `manifest.webmanifest` e `sw.js`.
5. **Validação Mobile em Navegador Real**: Testes visuais e funcionais automatizados via `python execution/verify_mobile_viewports.py` (Playwright) nos viewports `360x800` e `390x844`, validando zero erros de console/página, zero overflow (`scrollHeight <= innerHeight`, `scrollWidth <= innerWidth`) e geração de screenshots de evidência em `documentation/qa-screenshots/`.

## 2. Loop de Autorrecuperação (Self-Annealing)
Ao detectar falha em qualquer etapa:
1. Diagnosticar causa raiz nos logs ou testes.
2. Corrigir o código-fonte ou script determinístico em `/execution`.
3. Documentar a correção nesta diretiva se envolver regra operacional.
4. Re-executar o pipeline completo (`execution/run_full_qa.mjs`) até obter código de saída `0`.
