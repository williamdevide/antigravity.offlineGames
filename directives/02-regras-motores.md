# Diretiva 02 — Regras e Contratos dos Motores de Jogo

## Jogo 1: Remova as Setas (Arrow Escape Puzzle v2)
- **Formatos & Progressão (4 Dificuldades)**: Seletor persistido em `DifficultyModal` (`gridFormatMode`):
  - **Retrato Mobile (Padrão, proporcional ao celular):** `easy` **`10×15`** (`150` células), `normal` **`12×18`** (`216`), `hard` **`15×22`** (`330`), `extraHard` **`18×26`** (`468`).
  - **Quadrada Clássica:** `10×10` (`100`), `15×15` (`225`), `20×20` (`400`), `25×25` (`625`).
- **Preenchimento 100%, Pontas Reforçadas e Física Visual**:
  - Todas as `cols × rows` células originais da grade são ocupadas por setas (zero células vazias, zero sobreposição) via Forward-Peeling + heurística de Warnsdorff.
  - Linhas em tinta escura (`#111827`) sobre papel claro com **pontas flecha amplas** (`buildHeadFromVector`, `headSize` `0.44–0.48` ~2,2× a espessura da haste `0.20–0.24`), ajustadas via `ResizeObserver` à tela mobile, deslizando em 60fps pelo trilho original + Zoom & Pan.
- **Regras de Partida & Auxílio**: 3 vidas (corações) por nível, 3 dicas gratuitas por nível, botão `Guias` e botão `Grade (#)` (5s com linhas azuis tracejadas até a borda).
- **Retomada Persistente**: Estado salvo no `localStorage` (`offline-arcade-sessions-v1`) por dificuldade e formato (`${diff}-${gridFormatMode}`) para Retrato/Quadrada.

## Jogo 2: Batalha Naval (Naval Tactical v2)
- **Grade Configurável (Retrato / Quadrada) & Frota Escalonada (4 Dificuldades)**:
  - **Retrato Mobile (Padrão):** `easy` **`10×15`**, `normal` **`12×18`**, `hard` **`15×22`**, `extraHard` **`18×26`** (ou **Quadrada** `10×10` a `25×25`), auto-ajustada via `ResizeObserver` com células 100% quadradas ocupando melhor a altura mobile sem estouro inferior.
  - **Frotas:** `easy` **7 navios** (IA Recruta), `normal` **10 navios** (IA Caçadora), `hard` **13 navios** (IA Mapa de Calor) e `extraHard` **16 navios** (IA Almirante).
- **Posicionamento, Navios e Câmera**: Tabuleiro inicia vazio para posicionamento tátil em bandeja agrupada pelas 5 classes (badges `x1`, `x2`... e contador `colocados/total`), com preview translúcido **único** centralizado no ponteiro (`centerToShipOrigin`) exibido somente enquanto o cursor/toque estiver dentro do tabuleiro (`[data-ship-preview]`; ao sair com o cursor do grid, inclusive para a barra superior ou `mouseleave` do documento, a peça translúcida some imediatamente), rotação preservando o centro (`rotateOriginAroundCenter`) via botão Girar/tecla `R`/botão direito/clique rápido em navio selecionado, arraste direto de navios já posicionados, auto-ajuste nas bordas, botões Fixar, Aleatório e Limpar, permitindo navios adjacentes. Objetos navios vetoriais contínuos em **Azul** (jogador) e **Vermelho** (adversário) + Zoom & Pan (`1.0×` a `3.2×`).
- **Regra de Turnos, Alternância de Telas & Tempo da IA**: Tiro extra imediato ao acertar um navio (válido para jogador e IA). Durante o combate, o tabuleiro principal alterna automaticamente entre o **Radar de Ataque (Inimigo)** na vez do jogador e a **Sua Frota (Azul)** em tamanho grande na vez do computador, destacando o último disparo de cada turno. O tempo de exibição da jogada do computador é configurável pelo botão `⏱ Xs` no HUD (`1s` a `5s`, padrão **`3s`**, persistido em `useGameStore`), segurando o tempo integral ao fim do turno da IA e metade dele (`mín. 900ms`) entre tiros extras consecutivos.
- **Fundos Imersivos**: Os 4 jogos utilizam fundos verticais `9:16` em tela cheia atrás dos tabuleiros (`GameBackdrop`).

## Jogo 3: Paciência Spider (Cassino Luxo)
- **Configuração Escalonada de 5 a 8 Montes (52 cartas = 4 sequências K→Ás)**:
  - `easy` (Fácil): **8 colunas** na mesa, **1 naipe** (`♠ × 4`), 3 lotes de 8 no monte (`24` monte + `28` mesa).
  - `normal` (Médio): **7 colunas** na mesa, **2 naipes** (`♠, ♥ × 2`), 3 lotes de 7 no monte (`21` monte + `31` mesa).
  - `hard` (Difícil): **6 colunas** na mesa, **3 naipes** (`♠, ♥, ♣, ♠`), 4 lotes de 6 no monte (`24` monte + `28` mesa).
  - `extraHard` (Extra-Difícil): **5 colunas** na mesa, **4 naipes** (`♠, ♥, ♣, ♦`), 5 lotes de 5 no monte (`25` monte + `27` mesa).
- **Visual, Cartas Reais & Distribuição Animada**: 52 cartas clássicas ilustradas reais embarcadas localmente em WebP offline (`frontend/public/cards/{suit}-{rank}.webp`, retratos clássicos em `K/Q/J` e naipes fiéis `A..10`), verso Azul-Real & Ouro com filigrana SVG (`SpiderCardView.tsx`), 4 slots de baralhos completados ampliados em proporção de baralho (`[data-spider-foundations]`, exibindo o Rei do naipe completo), cálculo dinâmico de altura (`1.48×` coluna) e sobreposição via `ResizeObserver` sem overflow. Ao clicar no `Monte`, o lote é distribuído em cascata rápida (`~55ms` por coluna) com cartas voando visualmente do botão `Monte` para cada pilha (`[data-spider-dealing]`).
- **Controles**: Tap-to-Move inteligente + Drag-and-Drop completo + Undo ilimitado contabilizado nos movimentos + `Dica`.

## Jogo 4: Futebol de Botão v2 (Seleções, Atributos & Física 2D)
- **Jogadores em Campo por Dificuldade**: `easy` (**3×3**), `normal` (**3×3**), `hard` (**4×4** com tabelas) e `extraHard` (**5×5**).
- **10 Seleções Históricas & Lendas**: Brasil, Argentina, Alemanha, Inglaterra, França, Estados Unidos, Camarões, Japão, Espanha e Itália — cada seleção exibe sua bandeira vetorial no botão (`flags.tsx`), identidade tática distinta e 5 craques lendários (`teams.ts`) com atributos reais de **Velocidade**, **Força**, **Destreza** (efeito automático Magnus em raspões na bola) e **Energia** (`3` a `6` jogadas antes de cansar com debuff `-25%`, recuperando `+1` ao descansar em turno de colega e `100%` após gol).
- **Canvas 100% Redondo & Gol Completo**: Arena medida por `ResizeObserver` preservando razão exata `360/560` (círculos perfeitos sem distorção oval), bola realista com gomos rotacionando por `rollAngle` e gol validado apenas quando a bola ultrapassa integralmente a linha (`ball.y + radius <= FIELD_TOP` ou `ball.y - radius >= FIELD_BOTTOM`), cabendo inteira dentro da rede (`GOAL_DEPTH = 38`).
- **Formatos, Pré-Jogo, Formação Tática, Bola Curva & Assistente**: Tela Pré-Jogo para escolher seleção, **formação tática inicial** (`getFormationsForPlayerCount`: 4 opções dedicadas por número de jogadores `3`, `4` ou `5` com miniatura SVG de meio-campo), adversário/2P, condição de vitória (**3 Gols**, **5 Gols** ou **3 Minutos** com **Gol de Ouro** se empatado), toggle persistido de **Bola Curva (`Sim/Não`)** (controla spin/efeito Magnus na colisão e simulação em `physics.ts`) e toggle de **Setas (`Sim/Não`)** sincronizado com o **Modo Assistente (`ON/OFF`)** que desenha ricochetes e trajetória prevista da bola (`simulateAimPreview`).
