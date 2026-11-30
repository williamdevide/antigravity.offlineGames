# Diretiva 02 — Regras e Contratos dos Motores de Jogo

## Jogo 1: Remova as Setas (Arrow Escape Puzzle v2)
- **Tabuleiro e Progressão (4 Dificuldades)**:
  - `easy` (Fácil): Grade fixa `10×10` (100 células), maior oferta de saídas livres iniciais.
  - `normal` (Médio): Grade fixa `15×15` (225 células), bloqueios intermediários.
  - `hard` (Difícil): Grade fixa `20×20` (400 células), funil restrito de saídas livres.
  - `extraHard` (Extra-Difícil): Grade fixa `25×25` (625 células), funil extremo (1–2 saídas iniciais livres).
- **Preenchimento 100%, Estilo e Física Visual**:
  - Todas as `N×N` células originais da grade são ocupadas por setas (zero células vazias, zero sobreposição) via algoritmo Forward-Peeling com heurística de Warnsdorff.
  - Linhas sempre pretas (`#111827`) sobre fundo claro estilo papel, com animação em `requestAnimationFrame` atualizada diretamente via refs (60fps reais, arranque suave + cruzeiro natural) percorrendo todo o trilho de pontos originais até sair do tabuleiro + Zoom & Pan interativo.
- **Regras de Partida & Auxílio**: 3 vidas (corações) por nível, 3 dicas gratuitas por nível, botão `Guias` e botão `Grade (#)` (usos ilimitados com timer automático de 5s exibindo linhas azuis finas até a borda).
- **Retomada Persistente**: Estado salvo no `localStorage` (`offline-arcade-sessions-v1`) para os 4 jogos, retomando exatamente de onde parou ao sair e voltar ou recarregar o app.

## Jogo 2: Batalha Naval (Naval Tactical v2)
- **Tabuleiro e Frota Escalonada (4 Dificuldades)**:
  - `easy` (Fácil): Grid `10×10`, **7 navios** (1 Porta-Aviões `5`, 1 Encouraçado `4`, 1 Cruzador `3`, 2 Submarinos `3`, 2 Destróiers `2` = 22 casas), IA Recruta.
  - `normal` (Médio): Grid `15×15`, **10 navios** (1 Porta-Aviões, 2 Encouraçados, 2 Cruzadores, 2 Submarinos, 3 Destróiers = 31 casas), IA Caçadora com alinhamento de eixo.
  - `hard` (Difícil): Grid `20×20`, **13 navios** (2 Porta-Aviões, 2 Encouraçados, 3 Cruzadores, 3 Submarinos, 3 Destróiers = 42 casas), IA Mapa de Calor Probabilístico.
  - `extraHard` (Extra-Difícil): Grid `25×25`, **16 navios** (2 Porta-Aviões, 3 Encouraçados, 3 Cruzadores, 4 Submarinos, 4 Destróiers = 51 casas), IA Almirante (mapa de calor cúbico otimizado por comprimentos distintos + busca espaçada adaptativa).
- **Posicionamento, Navios e Câmera**: Tabuleiro inicia vazio para posicionamento tátil em bandeja agrupada pelas 5 classes (badges `x1`, `x2`... e contador `colocados/total`), com preview translúcido **único** centralizado no ponteiro (`centerToShipOrigin`, sem segunda imagem duplicada: na grade exibe apenas `[data-ship-preview]`; fora da grade exibe apenas `[data-cursor-ship]`), rotação preservando o centro (`rotateOriginAroundCenter`) via botão Girar/tecla `R`/botão direito/clique rápido em navio selecionado, arraste direto de navios já posicionados, auto-ajuste nas bordas, botões Fixar, Aleatório e Limpar, permitindo navios adjacentes. Objetos navios vetoriais contínuos em **Azul** (jogador) e **Vermelho** (adversário) + Zoom & Pan (`1.0×` a `3.2×`).
- **Regra de Turnos, Alternância de Telas & Tempo da IA**: Tiro extra imediato ao acertar um navio (válido para jogador e IA). Durante o combate, o tabuleiro principal alterna automaticamente entre o **Radar de Ataque (Inimigo)** na vez do jogador e a **Sua Frota (Azul)** em tamanho grande na vez do computador, destacando o último disparo de cada turno. O tempo de exibição da jogada do computador é configurável pelo botão `⏱ Xs` no HUD (`1s` a `5s`, padrão **`3s`**, persistido em `useGameStore`), segurando o tempo integral ao fim do turno da IA e metade dele (`mín. 900ms`) entre tiros extras consecutivos.
- **Fundos Imersivos**: Os 4 jogos utilizam fundos verticais `9:16` em tela cheia atrás dos tabuleiros (`GameBackdrop`).

## Jogo 3: Paciência Spider (Cassino Luxo)
- **Configuração Escalonada de 5 a 8 Montes (52 cartas = 4 sequências K→Ás)**:
  - `easy` (Fácil): **8 colunas** na mesa, **1 naipe** (`♠ × 4`), 3 lotes de 8 no monte (`24` monte + `28` mesa).
  - `normal` (Médio): **7 colunas** na mesa, **2 naipes** (`♠, ♥ × 2`), 3 lotes de 7 no monte (`21` monte + `31` mesa).
  - `hard` (Difícil): **6 colunas** na mesa, **3 naipes** (`♠, ♥, ♣, ♠`), 4 lotes de 6 no monte (`24` monte + `28` mesa).
  - `extraHard` (Extra-Difícil): **5 colunas** na mesa, **4 naipes** (`♠, ♥, ♣, ♦`), 5 lotes de 5 no monte (`25` monte + `27` mesa).
- **Visual & Layout Responsivo**: Cartas estilo **Cassino Clássico Luxo** (`SpiderCardView.tsx`: face marfim com moldura dourada, artes vetoriais para `A/J/Q/K`, verso Azul-Real & Ouro com filigrana SVG), largura expandida (`max-w-3xl`) e cálculo dinâmico de altura (`1.48×` coluna, `68px`–`156px`) e sobreposição vertical via `ResizeObserver` sem overflow.
- **Controles**: Tap-to-Move inteligente + Drag-and-Drop completo + Undo ilimitado contabilizado nos movimentos + `Dica`.

## Jogo 4: Futebol de Botão 3x3 (Flick Table Soccer)
- **Física 2D Determinística**: Sub-stepping fixo (`FIXED_DT = 1/120s`), colisões círculo-círculo elásticas e círculo-segmento/trave, atrito exponencial e detecção de gol quando o centro da bola cruza a linha de gol.
- **Controles e Modos**: Controle *Slingshot* por toque. Padrão de 1 tacada alternada com toggle configurável para tacada extra ao acertar a bola sem falta.
- **Progressão**: Campanha 1P vs IA (Nível 1 a 50+ contra seleções/clubes; Fácil até 2 gols, Normal/Difícil até 3 gols) + modo **2P Local (Pass-and-Play)**.
