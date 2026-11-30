# 📜 Histórico de Prompts (Prompt History)

Registro integral dos prompts e decisões da sessão, mantido conforme as diretrizes do Agente Orquestrador.

---

## Sessão 1 — 2026-11-29

### Prompt 1 (Usuário)
```text
/agente-orquestrador /grill-me /goal execute o projeto.md e crie nossa aplicação
```

### Entrevista de Alinhamento (/grill-me) — Perguntas & Respostas Confirmadas

1. **Arquitetura e Persistência da Suíte:**
   - **Pergunta:** Para alinhar o `projeto.md` (jogos offline com `localStorage`), o `agente-orquestrador` (3 camadas) e a estrutura padrão (`/frontend`, `/backend`, `/documentation`), como prefere estruturar a arquitetura e persistência da suíte?
   - **Resposta escolhida:** `Frontend 100% offline-first (PWA + localStorage) em /frontend, com /directives, /execution, /documentation e /backend preparado como camada extensível (sem exigir credenciais Firebase agora)`

2. **Direção Visual e Tema:**
   - **Pergunta:** Qual direção visual e tema você prefere para a identidade da suíte de mini-jogos?
   - **Resposta escolhida:** `Arcade Clean Moderno (tema claro tátil e vibrante por padrão + toggle para modo escuro), com paleta única por jogo e alto contraste em telas mobile`

3. **Configuração do Paciência Spider:**
   - **Pergunta:** No Paciência Spider, o `projeto.md` especifica 8 colunas ergonômicas para telas estreitas de celular. Qual configuração de baralho e duração de partida você prefere?
   - **Resposta escolhida:** `Spider Mobile Rápido (8 colunas, 52 cartas = 4 sequências K→Ás, 3 compras de 8 cartas no monte e Undo ilimitado contabilizado nos movimentos)`

4. **Motor e Modos do Futebol de Botão 3x3:**
   - **Pergunta:** No Futebol de Botão 3x3, qual combinação de motor físico, regra de turnos e modos de jogo você prefere?
   - **Resposta escolhida:** `Física 2D customizada determinística (60fps, zero peso extra), 1 tacada alternada como padrão (com toggle configurável para tacada extra ao acertar a bola) + modo bônus 2P local (Pass-and-Play) além da campanha vs IA`

5. **Balanceamento de Batalha Naval e Remova as Setas:**
   - **Pergunta:** Para fechar o balanceamento da Batalha Naval e do Remova as Setas, qual conjunto de regras você prefere?
   - **Resposta escolhida:** `Batalha Naval com tiro extra ao acertar navio (estilo clássico dinâmico) + Remova as Setas com 3 vidas por nível e 3 dicas gratuitas por nível (recarregam ao vencer/reiniciar)`

6. **Nível de Verificação Automatizada (/goal & /execution):**
   - **Pergunta:** Para o modo `/goal` e os scripts da Camada 3 (`/execution`), qual nível de verificação automatizada você exige antes de considerarmos a aplicação 100% concluída?
   - **Resposta escolhida:** `QA Completo: testes unitários (Vitest) das engines dos 4 jogos + script em /execution validando 100% de solvabilidade do Remova as Setas (100+ níveis) + build PWA limpo + teste visual/interativo em navegador nos viewports 360x800 e 390x844`

---

### Documento de Referência Original (`projeto.md`)
Baseado na especificação de Suíte de Mini-Jogos Casuais Mobile-First (PWA) com os 4 jogos: *Remova as Setas*, *Batalha Naval*, *Paciência Spider* e *Futebol de Botão 3x3*.

### Log de Execução & Verificação (/goal)
- **Fase 1 (Shell Mobile-First & 3 Camadas):** `/frontend`, `/backend`, `/directives`, `/execution`, `/documentation` e `README.md` criados e configurados com `.agents` (`ag-kit init`).
- **Fases 2 a 5 (Motores & UI dos 4 Jogos):** Implementados *Remova as Setas*, *Batalha Naval*, *Paciência Spider* e *Futebol de Botão 3x3* com áudio procedural Web Audio API, háptica e persistência `localStorage`.
- **Fase 6 (QA Completo):**
  - `node execution/run_full_qa.mjs`: Typecheck Backend/Frontend sem erros, Vitest `11/11` aprovados, `150/150` níveis de *Remova as Setas* solúveis e Build PWA (`manifest.webmanifest` + `sw.js`) validado.
  - `python execution/verify_mobile_viewports.py`: Auditoria real via Playwright nos viewports `360x800` e `390x844` aprovada sem erros de console e sem overflow (`documentation/qa-screenshots/`).

---

## Sessão 2 — 2026-11-29 (Evolução: 4 Capas 3D + Upgrade Remova as Setas v2)

### Prompt 2 (Usuário)
```text
/agente-orquestrador /grill-me /goal avamos melhorar cada um dos jogos agora, para cada jogo quero que seja gerada uma imagem de capa sensacional para atrair nossos jogadores.
no jogo de setas quero no no nivel facil a grade seja de 10x10, no médio, 15x15, no dificil 20x20 e no extra-dificil 25x25, todas as linhas serão pretas, e quando clicar nelas deve dar o efeito que elas andaram e percorreram todos os pontos correspondentes até sair e não o efeito atual de sair no formato original. sempre as linhas devem ocupar todos os pontos originais da grade. e nos niveis de facil a extra-dificil o numero de possibilidades livres deve ficar cada vez mais desafiador
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Organização:** Fazer nesta rodada as 4 capas + o grande upgrade completo do *Remova as Setas*, evoluindo os demais jogos um por um depois.
2. **Direção Artística das Capas:** Arte Arcade 3D Estilizada & Vibrante (estilo Apple Arcade, sem texto na imagem).
3. **Precisão em 20×20 e 25×25:** Incluir Zoom & Pan interativo (pinça, arraste e botões `-` / `Reset` / `+`).
4. **Contraste no Modo Escuro:** Fundo do tabuleiro sempre claro estilo papel preservando linhas sempre pretas (`#111827`).
5. **Dificuldades no Seletor:** Habilitar os 4 níveis (`Fácil 10×10`, `Médio 15×15`, `Difícil 20×20`, `Extra-Difícil 25×25`) especificamente no *Remova as Setas* agora, mantendo 3 níveis nos outros jogos.

### Log de Execução & Verificação (v2)
- Capas geradas via `image-generator` e otimizadas em WebP (`/frontend/public/covers/*.webp`).
- Motor Forward-Peeling + Warnsdorff (`engine.ts`) + animação em trilho (`pathAnimation.ts`) + Zoom & Pan (`ArrowsGame.tsx`).
- `node execution/run_full_qa.mjs`: `11/11` testes Vitest + `100/100` níveis `10×10` a `25×25` aprovados em `1392.5ms` + build PWA (`17 entries`).
- `python execution/verify_mobile_viewports.py`: Playwright `360x800` e `390x844` aprovados sem erros e sem overflow.

---

## Sessão 3 — 2026-11-29 (Evolução v3: Capas Full-Bleed, Retomada Persistente, Saída Fluida e Botão Grade #)

### Prompt 3 (Usuário)
```text
/agente-orquestrador /grill-me /goal nas capas dos jogos faça as imagens ocuparem quase todo o card,  deve ser visualmente mais atrativo.
nos jogos se eu sair e voltar retoma de onde estiver parado. no de setas a saida das setas deve ser mais fluida e natural. alem do botão guias deve haver uma botão grade (simbolo de #) que exibe o caminho que será percorrido por cada seta restante (uma linha azul fina) para ajudar a escolher o correto, ela fica ativa por 5 segundos e dai desliga
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Retomada Persistente:** Salvar estado exato no `localStorage` (`offline-arcade-sessions-v1`) para todos os 4 jogos, exibindo `"Em andamento"` no seletor e `"Continuar →"` no Hub; Reiniciar ou concluir limpa a sessão.
2. **Botão Grade (`#`):** Usos ilimitados com timer regressivo visual de 5s, exibindo linha azul fina da ponta de cada seta restante até a borda.
3. **Capas no Hub:** Full-Bleed Poster Card (imagem 100% do card, gradiente escuro suave na base para título branco, nível e CTA, e badges em glassmorphism no topo).

### Log de Execução & Verificação (v3)
- `frontend/src/utils/sessionStorage.ts`: Persistência por jogo/dificuldade integrada em todos os 4 jogos + `HubScreen.tsx` Full-Bleed + `DifficultyModal.tsx`.
- `ArrowsGame.tsx`: Camadas memoizadas + animação 60fps via DOM refs sem re-renders por frame + botão `Grade (#)` de 5s.
- `node execution/run_full_qa.mjs`: `13/13` testes Vitest + `100/100` níveis `10×10` a `25×25` aprovados em `1451.1ms` + build PWA (`17 entries`).
- `python execution/verify_mobile_viewports.py`: `360x800` e `390x844` aprovados validando Full-Bleed, `Grade (#)` 5s, remoção de seta, retomada pós-reload e 0 overflow.

---

## Sessão 4 — 2026-11-29 (Evolução v4: Batalha Naval Profissional 10×10–25×25 + Fundos Imersivos nos 4 Jogos)

### Prompt 4 (Usuário)
```text
/agente-orquestrador /grill-me /goal agora vamos para a batalha naval, quero primeiro a tarefa de posicionar meus navios, no nivel facil grade de 10x10, medio, 15x15, dificil 20x20 e extra-dificil 25x25. quero os navios com objetos igual nos jogos profissionais (os meus são azuis e do adversário vermelhos). conforme a dificuldade aumenta quero o computador mais inteligente em suas jogadas.
nos 4 jogos, quero imagens de fundo fora do tabuleiro ocupando todo o fundo da tela
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Frota:** Manter sempre os 5 navios clássicos (`5, 4, 3, 3, 2`) em todos os tamanhos (`10×10` a `25×25`).
2. **Posicionamento & Precisão:** Iniciar com tabuleiro vazio para posicionar os 5 navios + botões Girar H/V, Aleatório e Limpar + Zoom & Pan interativo no setup e combate.
3. **Regra de Adjacência:** Clássica tradicional (permite navios adjacentes sem sobreposição).
4. **Fundos dos 4 Jogos:** Gerar 4 imagens verticais (`9:16`) exclusivas e atmosféricas em WebP (`/frontend/public/backgrounds/`), cobrindo 100% do fundo da tela atrás dos tabuleiros.

### Log de Execução & Verificação (v4)
- Fundos 9:16 gerados via `image-generator`, otimizados em WebP e integrados via `GameBackdrop.tsx` nos 4 jogos.
- `ShipSvg.tsx`: Navios vetoriais top-down contínuos (Azuis para jogador, Vermelhos para adversário) + `ai.ts` com 4 níveis até IA Almirante (`extraHard`).
- `node execution/run_full_qa.mjs`: `14/14` testes Vitest + `100/100` níveis `Remova as Setas` + build PWA (`25 entries`, `909.63 KiB`).
- `python execution/verify_mobile_viewports.py`: `360x800` e `390x844` aprovados validando 4 fundos 9:16 e Batalha Naval `10×10` e `25×25`.

---

## Sessão 5 — 2026-11-29 (Evolução v5: Preview Translúcido no Mouse + Grade + Rotação ao Vivo na Batalha Naval)

### Prompt 5 (Usuário)
```text
/agente-orquestrador /grill-me /goal quando estou posicionando meus navios, ao clicar no modelo, ele já aparece translucido no mouse e na grade conforme escolho a posição e se clico para girar ele aparece ele girado
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Experiência Híbrida Mouse + Touch:** No mouse o fantasma translúcido acompanha o cursor e encaixa na grade (1 clique fixa); no toque já aparece translúcido na grade, acompanha o arraste, gira ao vivo e confirma com 2º toque ou botão `Fixar`.
2. **Bordas, Colisão & Atalhos:** Auto-ajuste suave nas bordas (`clampShipOrigin`), preview azul quando válido / vermelho quando colide, rotação via botão `Girar`, tecla `R` e clique direito.

### Log de Execução & Verificação (v5)
- `engine.ts`: `clampShipOrigin` e `findBestPreviewOrigin` + `ShipSvg.tsx`: `data-ship-orientation`.
- `BattleshipGame.tsx`: Ghost preview em tempo real no cursor (`[data-cursor-ship]`) e na grade (`[data-ship-preview]`), botão `Fixar`, tecla `R` e clique direito.
- `node execution/run_full_qa.mjs`: `15/15` testes Vitest + `100/100` níveis Setas + build PWA (`25 entries`, `915.08 KiB`).
- `python execution/verify_mobile_viewports.py`: `360x800` e `390x844` aprovados validando preview mouse+grade, rotação ao vivo e fixação.

### Prompt 6 (Usuário — Complemento)
```text
depois que eu posiciono, ainda posso arrasta-lo nas posições livres
```
- **Implementado:** Arraste direto de qualquer navio já fixado na grade (`draggingPlacedRef` em `BattleshipGame.tsx`) mantendo o ponto de agarre, preview translúcido e retorno seguro caso solte em área ocupada.
- **Verificado:** `node execution/run_full_qa.mjs` (`15/15` Vitest, `100/100` Setas, build PWA) e `python execution/verify_mobile_viewports.py` (`360×800` e `390×844` validando drag-and-drop real do `carrier` já posicionado).

### Prompt 7 (Usuário)
```text
na hora da partida deve exibir as duas telas alteranadas, conforme a vez de quem for. assim eu vejo as minhas jogas e as do computador
```
- **Implementado:** Alternância automática das duas telas grandes por turno em `BattleshipGame.tsx` (`CombatStep`: `player_ready` → `player_water_pause` → `ai_thinking` → `ai_water_pause`) com abas superiores (`Ataque (Inimigo)` ↔ `Sua Frota (Azul)`), anel pulsante no último disparo e placar compacto no rodapé.
- **Verificado:** `node execution/run_full_qa.mjs` (`15/15` Vitest, `100/100` Setas, build PWA) e `python execution/verify_mobile_viewports.py` (`360×800` e `390×844` comprovando a troca automática para `[data-combat-view="player"]` na vez da IA e retorno automático para `[data-combat-view="enemy"]`).

### Prompt 8 (Usuário)
```text
conforme subirmos o nivel de dificuldade pode subir tambem as quantidades de navios. no nivel facil devem ser 7 navios (1 porta aviões, 1 encouraçado, 1 cruzador, 2 submarinos e 2 destroir)
```
- **Decisões de Frota Escalonada:**
  - **Fácil (`10×10`):** **7 navios** (1 Porta-Aviões, 1 Encouraçado, 1 Cruzador, 2 Submarinos, 2 Destróiers = 22 casas).
  - **Médio (`15×15`):** **10 navios** (1 Porta-Aviões, 2 Encouraçados, 2 Cruzadores, 2 Submarinos, 3 Destróiers = 31 casas).
  - **Difícil (`20×20`):** **13 navios** (2 Porta-Aviões, 2 Encouraçados, 3 Cruzadores, 3 Submarinos, 3 Destróiers = 42 casas).
  - **Extra-Difícil (`25×25`):** **16 navios** (2 Porta-Aviões, 3 Encouraçados, 3 Cruzadores, 4 Submarinos, 4 Destróiers = 51 casas).
- **Implementado:** `engine.ts` (`ShipClass`, `buildFleetFromCounts`, `getBattleshipConfig`), `ShipSvg.tsx` (renderização via `shipClass ?? shipId.split('-')[0]`), `ai.ts` (`chooseHeatmapShot` agrupando comprimentos distintos via `Map`), `DifficultyModal.tsx`, e `BattleshipGame.tsx` (validação de sessão compatível + bandeja agrupada das 5 classes com badges e seleção automática da próxima instância livre).
- **Verificado:** `node execution/run_full_qa.mjs` (`15/15` Vitest com `battleship.test.ts` em `983ms`, `100/100` Setas, PWA `25 entries` / `925.36 KiB`) e `python execution/verify_mobile_viewports.py` (`360×800` e `390×844` validando `7/7` no Fácil e `16/16` no Extra-Difícil sem overflow).

### Prompt 9 (Usuário)
```text
/agente-orquestrador /grill-me /goal o translucido do navio esta pelo meio do navio e exibe uma segunda imagem pela ponta do navio, deixe somente a pelo meio do navio. 
o girar na hora de posicionar, 
o tempo de exibição da jogada do computador esta muito curto, deixe configuravel, com padrão de 3 segundos.
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Rotação no Posicionamento:** Girar sempre pelo centro do navio (`rotateOriginAroundCenter`) em vez da ponta, funcionando com botão `Girar`, tecla `R`, clique direito e clique rápido em navio já selecionado/fixado.
2. **Configuração de Tempo da Jogada da IA:** Botão compacto (`⏱ 3s`) no topo da Batalha Naval (`GameHud` `extraRight`) abrindo opções rápidas `[1s, 2s, 3s padrão, 4s, 5s]` salvas automaticamente na store (`localStorage`).
3. **Comportamento em Tiro Extra da IA:** Tempo completo configurado (`battleshipAiTurnSeconds`, padrão `3s`) ao final da vez da IA antes de devolver a tela ao jogador, e metade dele (`mín. 900ms`) entre tiros extras consecutivos.

### Log de Execução & Verificação (v6)
- `engine.ts`: Adicionados `centerToShipOrigin` e `rotateOriginAroundCenter`.
- `useGameStore.ts`: Adicionados `battleshipAiTurnSeconds` (padrão `3`) e `setBattleshipAiTurnSeconds` (clamp `1..5`).
- `BattleshipGame.tsx`: Preview translúcido exclusivo pelo centro (dentro da grade exibe só `[data-ship-preview]`; fora da grade exibe só `[data-cursor-ship]`), rotação pelo centro, e máquina de turnos com `ai_hit_pause` + `ai_water_pause` + seletor `⏱ Xs` no HUD.
- `node execution/run_full_qa.mjs`: Typecheck Backend/Frontend limpo, **`16/16` testes Vitest** aprovados em `2.63s` (`battleship.test.ts`: `6` testes em `831ms`), `100/100` níveis *Remova as Setas*, PWA `25 entries` (`928.87 KiB`).
- `python execution/verify_mobile_viewports.py`: **`360×800` e `390×844` 100% aprovados** validando preview único sem duplicidade, rotação via `R` e botão `Girar`, tempo padrão `3s` → configurável `1s` e alternância de turnos com `0 overflow` e `0` erros.

### Prompt 10 (Usuário — Instrução Permanente de Publicação)
```text
/agente-orquestrador /grill-me /goal coloque essa instrução como ermanente em nosso contexto, sempre que eu pedir para publicar nosso projeto, acrescenta um numero na versão (1.2.3 onde 1 diz respeito a nova interface e grandes alterações, 2 diz respeito a novos jogos e 3 diz respeito a correções e mudanças dentro dos jogos) , depois sobe para o github e verifica se esta igual na vmoracle e atualiza tudo
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Destinos GitHub & `vmoracle`:** Registrar usando o remote `origin` do GitHub e o alias SSH `vmoracle` (via `~/.ssh/config`), confirmando a pasta/serviço da VM na primeira publicação (sem gravar senhas ou chaves no repositório).
2. **Sincronização de Versão (`MAJOR.MINOR.PATCH`):** Sincronizar `frontend/package.json`, `backend/package.json` e `frontend/src/version.ts` via script `execution/bump_version.mjs` com reset de dígitos menores (`1.2.3 -> 1.3.0` / `2.0.0`).
- **Registrado permanentemente em:** `.agents/rules/publish-protocol.md`, `.agents/memory/MEMORY.md`, `.agents/memory/project-conventions.md`, `directives/04-publicacao-versionamento.md`, `frontend/src/version.ts` e `execution/bump_version.mjs` (versão inicial mantida em `1.0.0`).

### Prompt 11 (Usuário — Paciência Spider v2)
```text
/agente-orquestrador /grill-me /goal no de paciencia spider quero cartas mais bonitas, e espaços maiores para as cartas. niveis facil, medio, dificil e extra-dificil aumentam a dificuldade e diminuem o numero de montes que eu tenho
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Redução de Montes e Aumento de Naipes (4 níveis, 52 cartas = 4 sequências K→Ás):**
   - **Fácil (`easy`):** **8 montes** na mesa • **1 naipe** (`♠ × 4`) • 3 lotes no monte (`24` + `28` = 52).
   - **Médio (`normal`):** **7 montes** na mesa • **2 naipes** (`♠, ♥ × 2`) • 3 lotes no monte (`21` + `31` = 52).
   - **Difícil (`hard`):** **6 montes** na mesa • **3 naipes** (`♠, ♥, ♣, ♠`) • 4 lotes no monte (`24` + `28` = 52).
   - **Extra-Difícil (`extraHard`):** **5 montes** na mesa • **4 naipes** (`♠, ♥, ♣, ♦`) • 5 lotes no monte (`25` + `27` = 52).
2. **Estilo Visual das Cartas:** **Cassino Clássico Luxo** (face marfim com moldura dourada, artes vetoriais para `A / J / Q / K`, verso Azul-Real & Ouro com filigrana SVG) e área da mesa ampliada (`max-w-3xl`, cartas `68px`–`156px` ajustadas via `ResizeObserver`).

### Log de Execução & Verificação (Spider v2)
- `game.ts`, `DifficultyModal.tsx`, `engine.ts`, `SpiderCardView.tsx`, `SpiderGame.tsx`: 4 níveis habilitados com rótulo `Médio`, 5–8 colunas e visual Cassino Luxo responsivo.
- `node execution/run_full_qa.mjs`: Typecheck Backend/Frontend limpo, **`16/16` testes Vitest** aprovados em `2.50s`, `100/100` níveis *Remova as Setas*, PWA `25 entries` (`939.04 KiB`).
- `python execution/verify_mobile_viewports.py`: **`360×800` e `390×844` 100% aprovados** validando Fácil (`8` montes), Extra-Difícil (`5` montes, compra `Monte (5)` → `Monte (4)`), cartas Cassino Luxo e `0 overflow` + `0` erros.

### Prompt 12 (Usuário — 1ª Publicação: GitHub + `vmoracle` para teste real no celular)
```text
/agente-orquestrador /grill-me /goal vamos subir esse projeto para a minha vmoracle e para o github, quero testar real no celular
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Repositório GitHub:** Criar repositório público `antigravity.offlineGames` via `github-local` e configurar como remote `origin` (branch `main`).
2. **Deploy na `vmoracle`:** Configurar alias SSH `vmoracle` (`ubuntu@147.15.2.73`), pasta `/var/www/projects/arcade` e Caddy `/etc/caddy/sites.d/arcade.caddy` com HTTPS automático em `https://arcade.147.15.2.73.sslip.io`.
3. **Versão da 1ª Publicação:** Incrementar `patch` para **`v1.0.1`** via `node execution/bump_version.mjs patch` seguindo `.agents/rules/publish-protocol.md` (Git local `4fbdb902c7e39417b7e9c2170f812e8ba79d72ec`, paridade 100% na `vmoracle` validada com HTTP `200`).

### Prompts 13 e 14 (Usuário — Plataforma *Offline Arcade Games* + *Futebol de Botão v2*)
```text
/agente-orquestrador /grill-me /goal precisamos de uma tela splash de abertura. quero que o nome da nossa plataforma de jogos fique Offline Arcade Games. crie inclusive um logo e uma imagem surreal para a tela de splash. no hub de jogos precisamos de um botão para dados do desenvolvedor (utilize nossa tela da Milkfed Devs. quero também termos de uso e uma tela de configurações com (volume dos efeitos, volume de musica, tema preferido, usar ou nao vibração.
```
```text
/agente-orquestrador /grill-me /goal vamos agora para o de futebol de botão:
modo facil e normal com 3 jogadores, dificil com 4 e extra-dificil com 5 jogadores em campo.
alem de esclher o nivel de dificuldade deve-se escolher a seleção também (Brasil, Argentina,Alemanha, Inglaterra, França, Estados-Unidos, Camarões, Japão, Espanha, Itália) cada jogador e cada seleção tem atributos (velocidade, força, destreza, energia...)
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Ordem de Execução:** Implementar em sequência Plataforma *Offline Arcade Games* (Splash, Logo, Milkfed Devs, Termos e Configurações) + upgrade completo do *Futebol de Botão v2*.
2. **Splash, Logo & Áudio Offline:** Splash animada (`~2,2s`, tocável para pular) em `/brand/splash-bg.webp`, logo `/brand/logo.webp`, som procedural com `sfxVolume` + música ambiente Lo-Fi offline com `musicVolume`, além de Tema e Vibração em `SettingsModal.tsx`.
3. **Institucionais:** Tela dedicada da **Milkfed Devs** (`DeveloperModal.tsx`) e **Termos de Uso & Privacidade Offline** (`TermsModal.tsx`) acessíveis direto no Hub e nas Configurações.
4. **Futebol de Botão v2:** Pré-Jogo para escolha de seleção (10 países com bandeiras e Lendas Históricas), escalonamento `3/3/4/5` por dificuldade, atributos com Energia (`+1` descansando, `100%` após gol, `-25%` cansado) e Destreza (efeito automático em raspão), gol completo, bola realista rotativa, formato `3 Gols / 5 Gols / 3 Min (Gol de Ouro)`, canvas 100% redondo (`1:1`) e **Modo Assistente (`ON/OFF`)** com ricochete nas paredes.

### Log de Execução & Verificação (Plataforma & Futebol v2)
- `node execution/run_full_qa.mjs`: Typecheck Backend/Frontend limpo, **`19/19` testes Vitest** aprovados em `2.77s` (`soccer.test.ts`: `5` testes em `39ms`), `100/100` níveis *Remova as Setas*, PWA `29 entries` (`1064.59 KiB`).
- `python execution/verify_mobile_viewports.py`: **`360×800` e `390×844` 100% aprovados** com `0 overflow` e `0` erros validando Splash, Milkfed Devs, Termos, Configurações, Pré-Jogo, proporção 1:1 sem distorção oval no campo (`3×3` e `5×5`) e demais jogos.

---

### Prompts 15, 16 e 17 (Usuário — Refinamentos Naval, Spider Cartas Reais & Cascata, Futebol Formações)
```text
/agente-orquestrador /grill-me /goal na batalha naval, se estiver colocando as peças em jogo, mas sair com o cursor do tabuleiro, some a peça translucida (exemplo se for clicar no voltar)
no baralho, reis, valetes e damas exibir as imagens nas cartas (use para todas as cartas imagens reais). aumente o tamanho da área para onde vão os baralhos completados.
reinicie o prompt de melhorias do jogo de botão, foi onde cortamos as respostas.
```
```text
/agente-orquestrador /grill-me /goal no de paciencia spider, ao clicar para carregar um monte de um efeito de colocar as cartas como se elas saissem do montem e fossem distribuidas para cada pilha
```
```text
/agente-orquestrador /grill-me /goal no de futebol, de acordo com o numero de jogadores tambem posso escolher a formação do time para serem distribuidos inicialmente
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Futebol de Botão:** Manter integralmente a entrega v2 já aprovada e adicionar seleção de **formação tática** adaptada ao número de jogadores em campo (`3`, `4` ou `5`).
2. **Formações Táticas (`getFormationsForPlayerCount`):** 4 formações dedicadas por tamanho (`3`, `4` e `5` jogadores) com miniatura SVG interativa no Pré-Jogo aplicando a distribuição inicial na largada e após cada gol.
3. **Batalha Naval:** Ao mover o cursor para fora do tabuleiro (ou sair do documento via `mouseleave`), a peça translúcida desaparece imediatamente, reaparecendo centralizada somente dentro do grid.
4. **Paciência Spider:** Todas as 52 cartas usando imagens clássicas reais em WebP offline (`/cards/{suit}-{rank}.webp`), pré-cacheadas pelo Workbox PWA, 4 slots de fundação ampliados (`K→A`) e animação sequencial rápida (`~55ms` de escalonamento por pilha) com as cartas saindo do botão `Monte` até cada coluna.

### Log de Execução & Verificação (Refinamentos v2.1)
- `node execution/run_full_qa.mjs`: Typecheck Backend/Frontend limpo, **`20/20` testes Vitest** aprovados em `2.75s` (`soccer.test.ts`: `6` testes validando formações e posições iniciais), `100/100` níveis *Remova as Setas* (`1221.9ms`), PWA `133 entries` (`1575.63 KiB`, incluindo `cards/*.webp`).
- `python execution/verify_mobile_viewports.py`: **`360×800` e `390×844` 100% aprovados** com `0 overflow`, ocultação da peça translúcida fora do grid na Batalha Naval, imagens reais e fundações ampliadas + distribuição animada do `Monte` no Spider e seletor de formações táticas `1:1` no Futebol de Botão.

---

### Prompt 18 (Usuário — Músicas Retrô, Animações Vitória/Derrota, Economia de Estrelas, Brindes e Minha Casa)
```text
/agente-orquestrador /grill-me /goal em todos os jogos quero musicas (crie as musicas estilos games retro, simples e chiclete). ao ganhar cada fase de cada jogo quero uma animação simples de vitoria, e ao perder uma animação de derrota.
quero acumlar estrelas ao passar cada nivel de cada jogo, e poder trocar essas estrelas por brindes (avatares, pets, roupas) em uma sessão especifica do jogo, esses avatares e pets e roupas aparecem na tela principal e tem tambem uma sessão (como se fosse um card de jogo, mas com metade da altura e dobro da largura, que representa minha casa, onde vejo meu avatar.
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Estilo Visual:** SVG modular ilustrado em camadas (estilo chibi/arcade) permitindo combinar ao vivo qualquer Avatar + Roupa + Pet dentro da Minha Casa, Loja e modais de fim de jogo.
2. **Card Panorâmico no Hub:** **"Minha Casa"** posicionada acima dos 4 cards de jogos com o dobro da largura e ~metade da altura (`col-span-2`, `grid-rows-[0.52fr_1fr_1fr]`), exibindo o avatar vestido + pet no cenário da casa + botão direto para **Brindes ⭐**, mantendo 0 rolagem no Hub mobile.
3. **Carteira & Catálogo de Brindes:** Saldo gastável independente do histórico de estrelas dos jogos (`getAvailableStars`), 2 itens iniciais grátis (`av-astro`, `out-casual`) e catálogo com **20 brindes** (`6` Avatares, `8` Roupas e `6` Pets) entre **3 e 25 estrelas**.
4. **Trilhas Chiptune & Fim de Fase:** **5 temas chiptune 8-bit/16-bit** exclusivos (Hub/Casa e 1 por jogo) + animações dedicadas de **Vitória** (confetes, brilho, estrelas e avatar comemorando) e **Derrota** (shake horizontal, chuva retrô e avatar cabisbaixo), inclusive detectando **Sem Jogadas** no Paciência Spider.

### Log de Execução & Verificação (Músicas Retrô, Minha Casa & Loja)
- `node execution/run_full_qa.mjs`: Typecheck Backend/Frontend limpo, **`23/23` testes Vitest** aprovados em `2.86s` (`cosmetics.test.ts`: `3` testes validando catálogo de `20` itens, dedução de saldo e troca entre `6` trilhas retrô), `100/100` níveis *Remova as Setas* (`1312.7ms`), PWA `133 entries` (`1631.48 KiB`).
- `python execution/verify_mobile_viewports.py`: **`360×800` e `390×844` 100% aprovados** com `0 overflow`, validando proporção panorâmica do card `[data-hub-house-card]` (`2×` largura / `~0.5×` altura) e abertura da `Loja de Brindes` (`Avatares`, `Roupas`, `Pets`), além dos 4 jogos.

---

### Prompt 19 (Usuário — Toggles Bola Curva/Setas no Futebol, Pausar/Sair em Todos os Jogos e Perda de Estrelas em Derrotas)
```text
/agente-orquestrador /grill-me /goal no futebol nas opções antes da partida exibe se vai querer bola curva ou não, setas ou não. nas partidas de todos os jogos alem do botão para reiniciar partida, deve ter um botão para pausar partida e um para sair da partida (conta como derrota). derrotas fazem o jogador perder estrelas
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Penalidade de Estrelas em Derrotas:** Toda derrota (em jogo ou desistência) desconta **1 estrela** do saldo disponível via `recordDefeat(1)` (mínimo `0`, sem gerar dívida negativa, sem remover brindes desbloqueados e exibindo `-1 ⭐` no modal de derrota).
2. **Controles no HUD (`GameHud` + `GamePauseModal`):** Mantém `<` salvando *Em andamento*, e exibe `⏸ Pausar`, `🚩 Sair (Derrota)` (com confirmação rápida `-1 ⭐`) e `↻ Reiniciar` em todos os 4 jogos, congelando física, cronômetros, IA e música retrô durante a pausa.
3. **Pré-Jogo do Futebol de Botão:** Dois toggles persistidos (`Bola Curva: Sim/Não` em `soccerCurveEnabled` e `Setas: Sim/Não` sincronizado com `soccerAssistantMode`), desativando completamente o efeito lateral/Magnus em `physics.ts` quando desligado.

### Log de Execução & Verificação (Pausa, Desistência, Bola Curva & Penalidade)
- `node execution/run_full_qa.mjs`: Typecheck Backend/Frontend limpo, **`23/23` testes Vitest** aprovados em `3.23s` (validando `recordDefeat(1)`, piso `0` sem dívida e `stepSoccerPhysics(..., false)` com spin zero), `100/100` níveis *Remova as Setas* (`1309.6ms`), PWA `133 entries` (`1645.83 KiB`).
- `python execution/verify_mobile_viewports.py`: **`360×800` e `390×844` 100% aprovados** com `0 overflow`, validando Pausa (`[data-pause-modal]`), Sair como Derrota (`[data-surrender-modal]` → `[data-defeat-animation]` + `[data-lost-stars-badge]`), HUD da Batalha Naval com `⏱ 3s` + Pausar/Sair e toggles `Bola Curva` / `Setas` no Pré-Jogo do Futebol.

---

### Prompt 20 (Usuário — Ergonomia Mobile, Fontes/Botões Maiores, Grades Retangulares e Pontas das Setas)
```text
/agente-orquestrador /grill-me /goal percebi que ao rodar no celular muitas coisas estão pequenas. melhore os tamanhos de fontes e botões, ocupe melhor a tela, cuidado com estouros na parte de baixo da tela. alem disso as grades utilizadas na batalha naval e nas setas talvez possam ser configuraveis, para ficarem proporcionais a tela mobile, por exemplo, no facil, ao inves de 10x10, talvez permitir 10x15 e assim sucessivamente para as outras dificuldades. no jogo das setas tambem, as pontas das setas estão muito pequenas no celular, mal da para distinguir qual lado é o da ponta, melhore.
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Grades Configuráveis (`Retrato Mobile` vs `Quadrada Clássica`):** Seletor persistido em `DifficultyModal` (`gridFormatMode`) com **Retrato Mobile** padrão (`10×15`, `12×18`, `15×22`, `18×26`) e **Quadrada Clássica** (`10×10` a `25×25`) tanto no *Remova as Setas* quanto na *Batalha Naval* (motor, IA e sessão salvos para `cols × rows`).
2. **Pontas das Setas Marcantes:** Haste mais limpa (`0.20–0.24`) com **ponta flecha alargada** (`headSize` `0.44–0.48`, mais de `2×` a espessura da haste) facilitando leitura instantânea em telas pequenas.
3. **Ergonomia Mobile & Proteção Inferior:** Margens laterais reduzidas (`px-2`), fontes e botões táteis ampliados em toda a plataforma, tabuleiros proporcionais auto-ajustados via `ResizeObserver` e `.pb-safe` (`env(safe-area-inset-bottom)`), garantindo `0 overflow` inclusive em viewport curto **`360×680`**.

### Log de Execução & Verificação (Ergonomia Mobile & Grades Retangulares)
- `node execution/run_full_qa.mjs`: Typecheck Backend/Frontend limpo, **`25/25` testes Vitest** aprovados em `3.36s` (incluindo testes para grades Retrato `10×15` a `18×26` em `arrows.test.ts` e `battleship.test.ts`), `100/100` níveis *Remova as Setas* (`1533.2ms`), PWA `133 entries` (`1650.32 KiB`).
- `python execution/verify_mobile_viewports.py`: **`360×680`, `360×800` e `390×844` 100% aprovados** com `0 overflow`, validando seletor `Retrato`/`Quadrada`, grades `10×15` na Batalha Naval e Remova as Setas e leitura nítida sem estouro inferior.

---

### Prompt 21 (Usuário — Visual Chibi Anime/Game & Reposicionamento Interativo na Minha Casa)
```text
/agente-orquestrador /grill-me /goal melhore o visual dos avatares, roupas e pets, quero algo parecido com personagens de jogos chibi, alem disso posso clicar e reposiciona-los na sala.
```

### Entrevista de Alinhamento (/grill-me) — Decisões Confirmadas
1. **Direção Visual Chibi Anime/Jogo Mobile (`AvatarCanvas.tsx`):** Reconstrução completa em SVG dos **6 Avatares** (`av-astro`, `av-luna`, `av-robo`, `av-ninja`, `av-wizard`, `av-king`), **8 Roupas** (`out-casual`..`out-royal`), **6 Pets** (`pet-cat`..`pet-dragon`) e do cenário **Minha Casa** (`HomeSceneBackdrop` com fliperama retrô, pufe gamer, janela noturna com cortina, prateleira com colecionáveis, tapete oval e assoalho de madeira) com olhos grandes expressivos com brilho duplo (`ChibiEye`), rubor radial, sombreamento cel-shading e franja em camadas.
2. **Interação Híbrida na Sala (`HouseShopModal.tsx`, `useGameStore.ts` e `HubScreen.tsx`):** Suporte simultâneo a **arraste livre (drag)** e **clicar para selecionar + tocar no piso/sala para mover** para Avatar e Pet, além dos botões **`Virar`** (`flipX`) e **`Centro`** (`resetHousePositions`), com persistência em `houseAvatarPos` e `housePetPos` (`x: 12..88`, `y: 54..92`) e espelhamento proporcional ao vivo no card **Minha Casa** da tela principal (`HubScreen.tsx`).

### Log de Execução & Verificação (Visual Chibi & Minha Casa Interativa)
- `node execution/run_full_qa.mjs`: Typecheck Backend/Frontend limpo, **`26/26` testes Vitest** aprovados em `4.20s` (incluindo teste em `cosmetics.test.ts` validando limites da sala `12..88` / `54..92`, `flipX` e `resetHousePositions`), `100/100` níveis *Remova as Setas* (`1541.5ms`), PWA `133 entries` (`1665.25 KiB`, build em `8.35s`).
- `python execution/verify_mobile_viewports.py`: **`360×680`, `360×800` e `390×844` 100% aprovados** com `0 overflow`, validando movimentação ao clicar dentro de `[data-house-stage="true"]`, alternância de direção em `[data-house-flip-btn="true"]`, vitrine da `Loja de Brindes` e renderização inspecionada em screenshots reais (`360x800-house-room.png`, `360x800-shop.png`, `360x800-hub-house.png`).

---

### Prompt 22 (Usuário — Publicação Release v2.0.0)
```text
publicar
```

### Log de Execução & Verificação (Release `v2.0.0`)
- **Incremento de Versão (`major`):** `node execution/bump_version.mjs major` (`1.0.1` → **`2.0.0`** sincronizado em `frontend/package.json`, `backend/package.json` e `frontend/src/version.ts`) refletindo a nova interface completa da plataforma, *Splash Screen*, *Minha Casa* Chibi interativa, trilha sonora retrô, mecânicas de pausa/desistência e evolução multi-jogos.
- `node execution/run_full_qa.mjs`: Typecheck Backend/Frontend limpo (`@2.0.0`), **`26/26` testes Vitest** aprovados em `3.46s`, **`100/100` níveis *Remova as Setas*** (`1321.6ms`), build PWA Vite concluído em `7.69s` (`133 entries`, `1665.25 KiB`).
- **Deploy `vmoracle`:** Gerado bundle da release `v2.0.0`, sincronizado em `/var/www/projects/arcade`, build de produção reconstruído e servidor Caddy recarregado em `https://arcade.147.15.2.73.sslip.io`.
