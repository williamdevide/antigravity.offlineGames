# Changelog — Offline Arcade Games

## [5.1.4] - 2026-12-30

### Fixed
- **Tela de abertura (SplashScreen) travada no Android (`nativeBridge.ts`, `capacitor.config.ts`, `App.tsx`):**
  - Removido `/* @vite-ignore */` de `importOptionalNativeModule` usando imports estáticos literais para `@capacitor/splash-screen`, `@capacitor/status-bar`, `@capacitor/app`, `@capacitor/haptics` e `@capacitor-community/admob` + fallback direto via `window.Capacitor.Plugins`, corrigindo o `import(a)` que falhava no Android WebView e impedindo `SplashScreen.hide()`, `StatusBar`, `Haptics` e o botão Voltar nativo de funcionarem.
  - Atualizado `capacitor.config.ts` para `launchAutoHide: true` (`launchShowDuration: 600`, `fadeOutDuration: 200`) como proteção garantida contra travamento na splash.
  - No app nativo Android (`isNativePlatform()`), a 2ª splash HTML redundante é pulada para abrir diretamente nos 50 jogos.
  - Adicionado teste unitário `frontend/src/services/__tests__/nativeBridge.test.ts` (`versionCode 50104`).

## [5.1.3] - 2026-12-30

### Fixed
- **Compatibilidade Android 16 / Google Play (`frontend/android/variables.gradle`, `frontend/android/gradle.properties`):**
  - Elevados `compileSdkVersion` e `targetSdkVersion` de `35` para **`36`** (`versionCode 50103`), atendendo ao nível mínimo de API exigido pela Google Play Console, com `android.suppressUnsupportedCompileSdk=36` para AGP `8.7.2`.

## [5.1.2] - 2026-12-30

### Fixed
- **Compatibilidade com Proteção Automática do Google Play (`frontend/android/variables.gradle`):**
  - Atualizado `minSdkVersion` de `23` para `24` (`versionCode 50102`), atendendo ao requisito obrigatório da Proteção Automática da Google Play Console.

## [5.1.1] - 2026-12-30

### Added & Changed
- **Prontidão Google Play Store (1º Lançamento 100% Gratuito — `store_free`):**
  - **Modo `store_free` (`rewardProvider.ts`):** `RewardProviderMode` ampliado com `StoreFreeRewardProvider`, helpers `getMonetizationMode()`, `isStoreFreeMode()` e `isMonetizationUiEnabled()`. No modo `store_free`, `initializeAds()` é no-op seguro (sem carregar AdMob), e anúncios/compras ficam desativados (`unavailable`).
  - **UI limpa para aprovação (`EnergyModal`, `HouseShopModal`, `ConsentModal`, `SettingsModal`, `GameResultModal`, `ProfileScreen`, `BackupVaultModal`, `App.tsx`):** oculta botões de anúncios, planos/kits em `R$`, badge Sandbox, Restaurar compras e itens exclusivos de VIP não possuídos; mantém energia por tempo/troca de estrelas e toda a loja por estrelas ganhas jogando.
  - **Blindagem Android (`AndroidManifest.xml`, `build.gradle`):** removida permissão `com.google.android.gms.permission.AD_ID` via `tools:node="remove"` e adicionado `ndk { debugSymbolLevel 'FULL' }` em `release` (`versionCode 50101`).
  - **CI/CD Play Store (`.github/workflows/android-build.yml`):** inputs `play_track` (`none|internal|alpha`) e `monetization_mode` (default `store_free`), além de step condicional `r0adkll/upload-google-play@v1` para futuros uploads automáticos.
  - **Privacidade, Termos & E-mail oficial:** atualizado para `williamdevide@gmail.com` em `privacy.html`, `terms.html`, `TermsModal.tsx`, `DeveloperModal.tsx`, `rewardProvider.ts`, `.env.example` e `PLAY_STORE_CHECKLIST.md`, explicitando ausência de anúncios, `AD_ID` e compras neste 1º lançamento gratuito.
  - **Pacote Gráfico da Ficha da Loja (`documentation/play-store/`):** `icon-512x512.png`, `feature-graphic-1024x500.png` e 6 screenshots mobile `1080×1920` validados.

## [5.1.0] - 2026-12-29

### Added
- **Expansão & Redesign Unificado Vetorial HD (Chibi Toy-3D):**
  - **Avatares (`6 → 12`):** novos `av-chef` (Chef Brioche), `av-skater` (Kaito Skate), `av-mage` (Sora Arcana), `av-pirate` (Capitã Brisa), `av-club-cyber` (Nova Clube — exclusivo `vip_annual`) e `av-eternal-sovereign` (Soberano Eterno — exclusivo `vip_lifetime`).
  - **Pets (`6 → 12`):** novos `pet-capy` (Capivara Zen), `pet-panda` (Panda Bambu), `pet-penguin` (Pinguim Polar), `pet-axolotl` (Axolote Rosa), `pet-phoenix` (Fênix Solar — exclusivo `vip_annual`) e `pet-slime-crown` (Slime Coroa — exclusivo `vip_lifetime`).
  - **Móveis (`16 → 30`, `6` por slot):** +`furn-rug-tatami`, `furn-rug-cloud`, `furn-rug-royal-crest` (exclusivo `vip_lifetime`), `furn-sofa-hammock`, `furn-sofa-gaming`, `furn-sofa-club-lounge` (exclusivo `vip_annual`), `furn-lamp-sakura`, `furn-lamp-lava`, `furn-lamp-sun`, `furn-poster-cat`, `furn-poster-trophy`, `furn-poster-window-space`, `furn-corner-vinyl` e `furn-corner-aquarium` — todos com SVG artesanal explícito em `HouseDecorLayer.tsx` (zero fallback genérico).
  - **`CosmeticArt.tsx` (novo):** `AvatarVectorArt` e `PetVectorArt` em estilo Chibi Toy-3D HD com `useId()` sanitizado, gradientes, brilho especular, olhos piscando, arcos `^ ^` no humor `happy`, postura `sitting` e animação de caminhada — aplicados tanto na Minha Casa (`AvatarCanvas.tsx`) quanto nos cards de palco radial da Loja (`HouseShopModal.tsx`).
- **Diferenciação Efetiva `vip_annual` vs `vip_lifetime`:**
  - `vip_monthly`: **R$ 9,90/mês** (`+3` dicas/dia, `1` Escudo/semana).
  - `vip_annual` (**Clube VIP Anual**): **R$ 49,90/ano** (`Mais completo • 58% OFF`, **`+5` dicas/dia**, **`2` Escudos/semana**, **`+200` estrelas/ano** 1×/ano e **3 exclusivos**: `av-club-cyber`, `pet-phoenix`, `furn-sofa-club-lounge`).
  - `vip_lifetime` (**VIP Fundador Vitalício**): **R$ 99,90 único** (`Para sempre`, **`+3` dicas/dia eternas**, Selo Coroa Dourada e **3 exclusivos**: `av-eternal-sovereign`, `pet-slime-crown`, `furn-rug-royal-crest`).
  - Combo `vip_annual` + `vip_lifetime` entrega o melhor dos dois mundos (6 exclusivos + `+5` dicas/dia + `2` Escudos/sem). Itens exclusivos bloqueiam compra por estrelas (`exclusive_required`).
  - `EnergyModal.tsx` e `ProfileScreen.tsx` exibem comparativo e selos dinâmicos (`Clube VIP Anual`, `VIP Vitalício`, `VIP Vitalício + Clube`, `VIP Mensal`).
- **Proteção em 3 Camadas na Troca de Celular (Zero Login Obrigatório):**
  - **Camada 1 (Nativo Android):** `backup_rules.xml`, `data_extraction_rules.xml` (Android 12+) e `AndroidManifest.xml` configurados para Auto Backup/Device Transfer (excluindo `cache/`).
  - **Camada 2 (Backup Portátil Offline):** `backupService.ts` com export/import de arquivo `.arcade-backup.json` e código `ARC1.<payload>.<sha256>` com verificação estrita de integridade SHA-256 (Web Crypto + fallback JS puro).
  - **Camada 3 (Cofre na Nuvem Opcional):** `backend/server.mjs` + `syncService.ts` com `FileBackedSyncService` atômico em disco (`SYNC_DATA_DIR`, padrão `./data/vaults` no `.gitignore`), PIN em hash `crypto.scryptSync` + salt 16 bytes + `timingSafeEqual`, rate limit (`10` falhas / `15 min` → `429`), limite `256kb`, endpoints `POST /api/vault/save` e `POST /api/vault/restore`, cliente `cloudVaultService.ts` (com verificação SHA-256 e schema no restore) e modal `BackupVaultModal.tsx` acessível via Perfil e Configurações.
- **Compliance & Docs:** `privacy.html`, `terms.html` (zero CDNs, Art. 18 LGPD), `PLAY_STORE_CHECKLIST.md`, `.env.example` e `frontend/.env.example` sincronizados com os novos SKUs e Cofre em 3 Camadas.

### Fixed & Polished
- **`HouseShopModal.tsx`:** barra de recarga rápida agora exibe `Energia Ilimitada (VIP ativo)` quando VIP está ativo (em vez de `Atual: 64 / 50`).
- **`cosmetics.ts`:** descrição de `out-tuxedo` higienizada (removida menção a `"cassino"`).
- **Segurança (`cloudVaultService.ts`):** validação de checksum SHA-256 e schema via `parseAndVerifyBackup` adicionada no retorno de `restoreSnapshotFromCloudVault`.

### Tests & QA
- `node execution/run_full_qa.mjs`: exit `0` (`31/31` arquivos / `247/247` testes Vitest, incluindo `backupVault.test.ts` com 11 testes e novos testes em `cosmetics.test.ts`, `monetization.test.ts` e `retention.test.ts`; PWA `219 entries`, `4576.41 KiB`).

## [5.0.0] - 2026-12-29

### Added
- **Fase 8 — Prontidão Google Play Store & Monetização Ética (8/8 fases concluídas):**
  - **Empacotamento Capacitor 7 Android (`frontend/android/`):** `appId: com.milkfeddevs.offlinearcade`, `appName: Offline Arcade`, `@capacitor/core@7.6.11`, `@capacitor/app`, `@capacitor/haptics`, `@capacitor/status-bar`, `@capacitor/splash-screen` e `@capacitor-community/admob@7.2.0`. Permissões mínimas (`INTERNET`, `ACCESS_NETWORK_STATE`, `VIBRATE`), `signingConfigs.release` condicional via variáveis de ambiente, `admobAppId` via placeholder com fallback oficial Google Test ID, ícones adaptativos (`mipmap-*`) e 11 splash screens gerados via FFmpeg.
  - **CI Android (`.github/workflows/android-build.yml`):** build automatizado em nuvem (`workflow_dispatch` e tags `v*.*.*`) com Node 22, Java 21 Temurin, typecheck, testes, build, `cap sync`, assinatura opcional via Secrets (`bundleRelease` `.aab` ou `assembleDebug` `.apk`), `permissions: contents: read`, fallbacks alinhados (`sandbox`, `suporte@milkfeddevs.com`) e limpeza `if: always()` do keystore temporário.
  - **Monetização Ética em 3 Pilares (`frontend/src/services/rewardProvider.ts`):**
    1. Anúncios premiados 100% opt-in quando online (`+15` energia, `+2` dicas, `Dobrar estrelas 2×` em vitória; zero banners/intersticiais forçados; cooldown `120s`, limites diários `6`/`5`).
    2. Passe Energia Ilimitada / VIP (`vip_monthly` R$ 9,90/mês, `vip_annual` R$ 59,90/ano, `vip_lifetime` R$ 39,90 — energia ilimitada, zero anúncios, `+3` dicas diárias, selo `VIP Apoiador`).
    3. Kits não-P2W (`pack_founder_kit` R$ 14,90, `pack_stars_100` R$ 4,90, `pack_stars_300` R$ 11,90).
    - `WebSandboxRewardProvider` funcional para testes web/debug sem cobrança real + `NativeRewardProvider` pronto para plugar AdMob/Play Billing via `.env`.
  - **Native Bridge (`frontend/src/services/nativeBridge.ts`):** seguro para Web/Node/Vitest (imports dinâmicos protegidos), integração de botão Voltar Android com pilha de modais, sincronização de StatusBar nos 4 temas Milkfed, SplashScreen e Haptics nativo.
  - **Compliance LGPD / UMP & Play Store:**
    - `frontend/public/privacy.html` e `frontend/public/terms.html` (HTML5 estático responsivo, zero CDNs externos, `prefers-color-scheme: light/dark`, Art. 18 LGPD) excluídos do SPA fallback via `navigateFallbackDenylist` no Workbox.
    - `ConsentModal.tsx` anti-dark-patterns (botões de mesmo peso visual, Pocket Arcade Legível v2.1), `TermsModal.tsx` atualizado (Seções 5 e 6), `.env.example`, `frontend/.env.example` e `documentation/PLAY_STORE_CHECKLIST.md` (ASO PT-BR/EN, 6 SKUs, Data Safety, IARC Livre, Keystore, GitHub Secrets, Closed Testing 12 testadores / 14 dias).
  - **Integração UI & Store (`useGameStore.ts`):** `privacyConsent`, `vipPlanId`, `ownedProductIds`, `rewardedAdsLog`, `lastVipDailyHintsDate`, preservação de compras/consentimento em `resetProgress()`, `EnergyModal`, `HouseShopModal` (`Apoio & Kits`), `GameResultModal` (`Dobrar estrelas`), `SettingsModal` (`Privacidade e LGPD` + `Restaurar compras`) e `ProfileScreen` (`VIP Apoiador`).
  - **Versionamento Android:** `execution/bump_version.mjs` atualizado para sincronizar `versionName` e `versionCode` (`major*10000 + minor*100 + patch`) em `frontend/android/app/build.gradle`.
  - **Testes:** novo `monetization.test.ts` (9 testes) + asserts de retenção (`30/30` arquivos, `231/231` testes Vitest passando).

### Security & Notes
- Auditoria `wdk-auditor-seguranca`: zero segredos/keystores reais, permissões Android mínimas, zero dark patterns, zero `text-[6..11px]` nos novos/alterados `.tsx`, links `target="_blank"` com `rel="noopener noreferrer"`.
- `NativeRewardProvider` mantém billing nativo em retorno seguro `unavailable` até a ativação final do plugin Google Play Billing na Play Console.

## [4.3.2] - 2026-12-29

### Fixed
- **Mahjong (`390×844`):** barra de ações superior compactada no mobile (`Tempo` visível em `sm:+`, `px-2.5` nos botões `Dica` e `Embaralhar`) para eliminar o corte lateral de `14px` no botão `Embaralhar` (`404px → <= 390px`).
- **HubScreen (`390×844`):** subtítulo do header compactado para `Offline • 50 jogos` no mobile (`100% Offline • 50 jogos` em `sm:+`), evitando truncamento com reticências.

## [4.3.1] - 2026-12-29

### Changed & Polished
- **Reavaliação Tipográfica & Visual Mobile — Pocket Arcade Legível (50/50 jogos + 17 telas globais + `DESIGN.md` v2.1):**
  - **Nos 50 jogos (`frontend/src/games/`):** ocorrências `<= 11px` reduzidas de **`209 → 16` (-92,3%**, zero em UI geral — restando apenas micro-células físicas de grade/tubo em `Kakuro`, `KenKen`, `Nonogram`, `Sudoku`, `ColorSortVisuals` e `BackgammonVisuals`); `text-xs` (`12px`) reduzido de **`234 → 45` (-80,8%)**.
  - **Nos componentes globais (`frontend/src/components/`):** ocorrências CSS `<= 11px` reduzidas de **`86 → 0` (-100%)** e `text-xs` de **`110 → 5` (-95,5%**, apenas badge de dificuldade no `GameHud` e labels compactos na `BottomNavBar`).
  - **`GameHud.tsx` em 2 faixas no mobile (`< sm`):** Linha 1 com Voltar + Título `16px` sem corte + controles; Linha 2 com badge de dificuldade (`12px`) e subtítulo/meta (`13px`) sem truncar; linha única ampla em `sm:+`.
  - **Destaques editoriais para leitura ativa (`15px–16px`, `border-l-4 border-l-[#FF6B00]`):** card da **Pista** na **Forca PT-BR (`HangmanGame.tsx`)**, faixa de pista ativa em **Palavras Cruzadas (`CrosswordGame.tsx`)**, pista/tema em **Anagrama (`AnagramGame.tsx`)**, chips em **Caça-Palavras (`WordSearchGame.tsx`)**, e **faixas ampliadas de pista ativa** em **`KakuroGame.tsx`**, **`KenKenGame.tsx`** e **`NonogramGame.tsx`**.
  - **Arcade & Canvas:** `SoccerGame.tsx` (nomes no canvas `8px → 13px`, lobby/placar/toggles legíveis), `BrickBreakerGame.tsx` (`ctx.font` mínimo `13px–14px`), `SimonGame.tsx` (faixa `"Ouça..." / "Sua vez!"` `16px–18px`).
  - **Remoção de emojis em rótulos/banners:** `Ludo` (`🛡️`), `Minesweeper` (`⛏️`/`🚩`), `Termo` (`✓` → ícone `Check`).
  - **`DifficultyModal.tsx`:** título do Hero sem truncar no mobile (`text-xl leading-tight sm:text-2xl`).
  - **Auditoria & QA:** `node execution/run_full_qa.mjs` aprovado (`exit 0`, **29/29 arquivos / 221/221 testes Vitest**, build PWA `220 entries`, `4348.56 KiB`) e `wdk-auditor-seguranca` aprovado sem bloqueios (`0 Crítico | 0 Alto | 0 Médio`).

## [4.3.0] - 2026-12-29

### Added & Changed
- **Expansão Lote 3 — Meta Atingida: 50/50 Jogos 100% Offline (`36 → 50 jogos`):**
  - **Puzzles Avançados (8):**
    - **Kakuro (`kakuro`):** somas cruzadas determinísticas `5×5` a `8×8`, pistas diagonais, notas, dica, desfazer e validação em tempo real.
    - **KenKen / Calcudoku (`kenken`):** Quadrado Latino particionado em gaiolas aritméticas (`+`, `−`, `×`, `÷`), bordas destacadas, notas e dica.
    - **Mahjong Solitaire (`mahjong`):** empilhamento 3D real em camadas (`36/56/72/104` peças), geração reversa 100% solucionável, peças em SVG vetorial nítido e embaralhar.
    - **Resta Um (`pegsolitaire`):** variantes matematicamente validadas (Cruz Compacta, Cruz Inglesa, Diamante e Europeu) com desfazer e bônus no centro.
    - **Tangram (`tangram`):** 7 peças oficiais, 16 silhuetas verificadas sem sobreposição, drag em SVG com `setPointerCapture`, rotação ±45°, espelhar e encaixe magnético com simetria.
    - **Sokoban (`sokoban`):** 20 fases curadas com soluções verificadas por BFS/replay (`U/D/L/R`), swipe + D-pad + teclado e desfazer ilimitado.
    - **Hexa Puzzle (`hexapuzzle`):** grade hexagonal axial (`19/37/61` hexágonos), limpeza nos 3 eixos (`q`, `r`, `s`), combos multiplicadores e modo livre pós-meta.
    - **Quebra-Cabeça 15 (`sliding15`):** grades `3×3`/`4×4`/`5×5`, `isSolvableBoard` por paridade de inversões, deslizamento em bloco na linha/coluna e cronômetro.
  - **Cartas Play Store-Safe (3):**
    - **Buraco Aberto (`buraco`):** 1v1 vs Bot, 2 baralhos (104 cartas), 11 mão + 11 morto, coringa `2`, canastra limpa (+200)/suja (+100), batida e IA escalada.
    - **Blackjack 21 (`blackjack`):** 100% Play Store-safe (zero linguagem de aposta/dinheiro/cassino — apenas Pontos de Mesa, Risco da Rodada 10/25/50 e Meta de Pontos), Pedir/Parar/Dobrar/Dividir e Dealer soft 17.
    - **Copas (`hearts`):** 1P vs 3 Bots, passagem rotativa, abertura com `2♣`, quebra de Copas, `Q♠=+13` e Atirar na Lua.
  - **Palavras PT-BR (3):**
    - **Forca PT-BR (`hangman`):** temas PT-BR com pistas curtas, normalização de acentos, SVG minimalista clean (sem violência gráfica), séries 3–5 palavras e dica.
    - **Anagrama PT-BR (`anagram`):** 24 desafios curados (6 por dificuldade), palavras extras via `termo/wordsPtBr`, embaralhar/dica e bônus na palavra-chave.
    - **Palavras Cruzadas PT-BR (`crossword`):** 16 grades (`5×5` a `9×9`) com interseções 100% validadas, alternância H/V, dica e teclado compacto + físico.
- **Arte, Áudio & Polimentos `/unslop`:**
  - **14 novas capas `.webp`** (`512×640`, `15.7–37.5 KB` cada) em `frontend/public/covers/` — totalizando **50/50 capas**.
  - Nova trilha chiptune **`zen`** em `utils/audio.ts` para os 8 puzzles da Fase 7 (`cards` para cartas, `words` para palavras).
  - Selo `isNew: true` exclusivo nos 14 lançamentos da Fase 7.
  - `CoachMarkOverlay.tsx`: emoji substituído pelo ícone vetorial `Hand`.
  - `DifficultyModal.tsx`: concordância singular/plural (`"1 vitória"` vs `"5 vitórias"`).
  - `HubScreen.tsx`: 8 abas de categoria expandidas sem truncamento no desktop (`1280×800`).
  - `SimonGame.tsx`: reutiliza `audioEngine.playTone()` (eliminando segundo `AudioContext`).
  - `SnakeGame.tsx`: resize dinâmico do `<canvas>` ao redimensionar `1280px → 390px`.
  - Blindagem Play Store adicional: `spider` atualizado de `"Cartas Cassino"` para `"Paciência Clássica"`, terminologia `"Dealer"` padronizada em `blackjack` e comentário higienizado em `audio.ts`.

## [4.2.0] - 2026-12-29

### Added & Changed
- **Expansão Lote 2 — 14 Novos Jogos 100% Offline (`22 → 36 jogos`):**
  - **Tabuleiros & Mesa Clássicos 1P/2P (7):**
    - **Dominó Clássico (`domino`):** 28 peças duplo-seis, compra do monte, trava por menor soma, escolha de ponta e handoff em 2P.
    - **Ligue 4 (`connect4`):** grade 7×6 com queda animada, destaque das 4 peças vencedoras e IA Minimax Alpha-Beta.
    - **Reversi / Othello (`reversi`):** tabuleiro 8×8, virada animada nas 8 direções, passe automático e IA posicional.
    - **Gomoku (`gomoku`):** grade 15×15 responsiva com zoom (`1×/1.5×`), destaque da última jogada e IA heurística rápida.
    - **Jogo da Velha Turbo (`tictactoe`):** 4 variantes via `TicTacToeConfigPanel` (`3×3 Clássico` invencível, `3×3 Infinito` FIFO, `4×4`, `5×5`).
    - **Mancala / Kalah (`mancala`):** semeadura anti-horária animada, turno extra, captura oposta e IA Minimax.
    - **Pontos e Caixas (`dotsandboxes`):** grades `3×3` a `6×6` em SVG responsivo, hitbox ampla, turno extra e IA tática de cadeias.
  - **Ação Arcade & Reflexo 60fps (7):**
    - **Cobrinha Neon (`snake`):** 3 arenas via `SnakeConfigPanel` (`Clássico`, `Sem Paredes`, `Turbo`), fila de 2 direções, swipe + D-pad + teclado.
    - **Quebra-Blocos (`brickbreaker`):** fases determinísticas, raquete tátil, power-ups (`multiball`, `wide`, `laser`) e anti-loop horizontal.
    - **Voo Arcade (`flappy`):** 1 toque/Espaço, física estável 60fps, rampa progressiva e medalhas Bronze/Prata/Ouro/Platina.
    - **Air Hockey 2D (`airhockey`):** física de disco com sub-steps, Bot calibrado (`1p`) e **multi-touch real (`pointerId`) frente a frente** (`2p`).
    - **Jogo da Memória (`memory`):** grades `4×3` a `6×6`, 18 ícones SVG `lucide-react`, flip 3D, combos (`1p`) e turno extra (`2p`).
    - **Genius Musical (`simon`):** 4 tons Web Audio reais (`E4`, `C#4`, `A4`, `E5`), pausa automática da música de fundo e velocidade progressiva.
    - **Acerte o Alvo (`whack`):** grade `3×3`/`3×4`, 60s, robôs normais/dourados/bombas em SVG e combos (`timersRef` com cleanup completo).
- **Plataforma, Arte 3D & Áudio:**
  - Novo motor reutilizável `games/shared/canvasLoop.ts` (`clampDt`, `syncCanvasDpr` `maxDpr=2`, `createCanvasLoop`).
  - **14 novas capas `.webp`** (`512×640`, `< 55 KB` cada) em `frontend/public/covers/` — 12 geradas via Nano Banana 3D e 2 em fallback vetorial local (`brickbreaker.webp`, `memory.webp`).
  - **2 novas trilhas chiptune** em `utils/audio.ts` (`tabletop` e `reflex`) + método público `playTone`.
  - Selo `isNew: true` movido exclusivamente para os 14 lançamentos da Fase 6; `ConfigPanel` contextual para `tictactoe` e `snake` persistido em `gamePrefs`.

### Fixed
- **Rotação do Desafio Diário (`retention.ts`):** passo multiplicador alterado de `3` para `7` (coprimo de `36` e `50`), garantindo cobertura de 100% dos 36 jogos em dias consecutivos.
- **Guarda de navegação (`App.tsx`):** bloqueada abertura acidental de modal durante o *fade-out* do Hub (`routeScreen !== 'hub'`).
- **Responsividade em `390px` (`KlondikeGame.tsx`):** `overflow-x-hidden`, `min-w-0` nos grids de 7 colunas e recálculo de `colWidth`/`fanOffset` para eliminar overflow horizontal no mobile.
- **Suíte de testes headless (`cardsSolitaire.test.ts`, `gamePrefs.test.ts`):** corrigidas 2 falhas pré-existentes no Vitest/Node 22, liberando `run_full_qa.mjs` com 25/25 arquivos e 171/171 testes aprovados.

## [4.1.0] - 2026-12-28

### Added & Changed
- **Expansão Lote 1 — 12 Novos Jogos 100% Offline (`10 → 22 jogos`):**
  - **Cartas (5):**
    - **Paciência Klondike (`klondike`):** 7 colunas, compra 1/3 por dificuldade, 4 fundações A→K, auto-completar, desfazer e dica.
    - **FreeCell (`freecell`):** 52 cartas abertas, 4 células livres, fórmula oficial de *supermove* e auto-subir.
    - **Pirâmide (`pyramid`):** pirâmide de 7 linhas, pares soma 13, Rei 1 toque e reciclagens por dificuldade.
    - **Truco Paulista (`truco`):** baralho limpo de 40 cartas, Vira + Manilhas (`♣ > ♥ > ♠ > ♦`), empache, escalada `1→3→6→9→12` (Aceitar/Correr/Aumentar), Mão de 11, Mão de Ferro e IA calibrada com blefe.
    - **Cores & Números (`colorcards`):** 108 cartas originais SVG/CSS, `+2`, `Inverter`, `Pular`, `Curinga`, `+4`, 1–3 bots e botão pulsante `ÚLTIMA!`.
  - **Puzzles & Arcade (4):** **2048 (`game2048`)**, **Campo Minado (`minesweeper`)** com 1º toque 3×3 seguro e *flood-fill*, **Block Blast 10×10 (`blockblast`)** com combo linha+coluna e **Flow: Ligue os Pontos (`flow`)** com níveis 100% solucionáveis.
  - **Palavras & Lógica PT-BR (3):** **Termo PT-BR (`termo`)** com 2.190 palavras únicas acentuadas e Palavra do Dia, **Caça-Palavras PT-BR (`wordsearch`)** com 12 temas em 8 direções e **Nonogram / Picross (`nonogram`)** com 23 *pixel arts* + gerador procedural.
- **Plataforma, Motores Compartilhados & Arte 3D:**
  - Motores reutilizáveis `games/shared/cardEngine.ts` e `games/shared/gridEngine.ts`.
  - **12 capas 3D arcade exclusivas `.webp`** (`512×640`, `< 52 KB` cada, total `409.4 KB`) em `frontend/public/covers/`.
  - 4 novas trilhas chiptune em `utils/audio.ts` (`cards`, `words`, `arcade`, `logic`).
  - **8 filtros no Hub** (`Todos`, `Favoritos`, `2 Jogadores`, `Cartas`, `Puzzles`, `Palavras`, `Tabuleiros`, `Ação`), `React.lazy` com `coachTip` automático para os 22 plugins e contadores dinâmicos `/22` no Perfil e na Estante de Troféus.

## [4.0.3] - 2026-12-28

### Added & Changed
- **Minha Casa 2.5D estilo Toca World (`housePhysics.ts`, `AvatarCanvas.tsx`, `HouseDecorLayer.tsx`, `HouseShopModal.tsx`, `useGameStore.ts`):**
  - Cenário redesenhado em camadas reais (parede 0–65% com janela panorâmica `.webp`, rodapé 65–68% e piso texturizado 68–100%), limites rígidos de chão (`y ∈ [71%, 95%]`), pegar-e-soltar com gravidade + *squash & stretch* e sombra projetada no piso.
  - Y-sorting real por profundidade, escala por perspectiva (`0.88×–1.06×`), snap para **sentar no sofá**, luminária clicável (acende/apaga luz quente), colisão suave Avatar↔Pet, **3 objetos interativos arrastáveis** (`controle`, `bola`, `petisco`) entregáveis ao Avatar/Pet e skeleton suave nas miniaturas de ambiente.
- **Polimento AAA dos 10 Jogos (`gameFeel.ts`, `CoachMarkOverlay.tsx`, `registry.ts`, `App.tsx`, `DifficultyModal.tsx`, `GameHud.tsx`, `HubScreen.tsx`):**
  - Tutorial rápido de 1º movimento automático nos 10 jogos (salvo em `gamePrefs`), kit compartilhado de *game feel*/maestria (`Bronze`/`Prata`/`Ouro`/`Lendário`), card de Histórico & Maestria no `DifficultyModal`, ajuste de espaçamento do `GameHud` em `390px` e *fade* lateral nas pílulas de categoria da `HubScreen`.
- **Blindagem Jurídica / IP para Google Play (`soccer/teams.ts`, `TermsModal.tsx`, `soccer.test.ts`):**
  - Substituídos todos os 50 nomes reais de atletas por nomes fictícios originais (com teste automatizado de proteção) e atualizado o item 3 dos Termos de Uso.

## [4.0.2] - 2026-12-28

### Fixed
- **Crash ao abrir `EnergyModal` (`EnergyModal.tsx`, `retention.ts`):**
  - Corrigido loop infinito (`Minified React error #185`) mantendo `updatedAt` estável em `computeRegeneratedEnergy` quando a energia já está cheia (`>= 50`) e isolando `onClose` via `useRef` no `useEffect` do modal.
- **Polimento do header do `Diário` (`DailyScreen.tsx`):**
  - Subtítulo ajustado para `"Desafio, missões e medalhas"` (sem truncamento em `390×844`) e removido emoji duplicado ao lado do ícone vetorial do Escudo Semanal.

## [4.0.1] - 2026-12-28

### Added & Changed
- **Sistema de Energia & Economia Ética (`retention.ts`, `rewardProvider.ts`, `EnergyModal.tsx`, `useGameStore.ts`):**
  - Implementado sistema de energia (`50/50 ⚡` iniciais), gasto de `-5 ⚡` **apenas ao iniciar nova partida** (retomar sessão salva é grátis), recarga offline `+1 ⚡ / 3 min`, recarga grátis diária (`+15 ⚡`), troca `5 ⭐ → +15 ⚡`, fichas de dica e camada preparatória `IRewardProvider` com prévia ética do futuro **Passe Energia Ilimitada**.
  - Removida a punição de `-1 ⭐` em derrotas (`recordDefeat` agora preserva as estrelas e reinicia apenas a sequência atual de vitórias; `GameResultModal` e `GamePauseModal` atualizados).
- **Loop Diário, Ofensiva & 30 Conquistas (`DailyScreen.tsx`, `BottomNavBar.tsx`, `HubScreen.tsx`, `ProfileScreen.tsx`):**
  - Nova **5ª aba `Diário`** na `BottomNavBar` com badge de recompensas prontas.
  - Desafio do Dia 100% offline (seed `YYYY-MM-DD`, `+5 ⭐ +10 ⚡ +1 💡`), Calendário de Ofensiva 7 dias com **Escudo Semanal** automático, 3 Missões Diárias + Baú Diário (`+8 ⭐ +15 ⚡ +1 💡`) e **30 Conquistas** filtráveis e resgatáveis.
- **Minha Casa 2.0 & Expansão da Loja (`furniture.ts`, `HouseDecorLayer.tsx`, `HouseShopModal.tsx`):**
  - Adicionados **5 slots decorativos reais** (`Tapete`, `Sofá`, `Luminária`, `Quadro`, `Cantinho`) com **16 móveis SVG artesanais**, **Estante de Troféus automática** exibindo maestria por jogo, nova categoria **`Móveis`** e card de Recarga Rápida de Energia na Loja.

## [4.0.0] - 2026-12-28

### Added & Changed
- **Fase 2 — Transformação Visual ("Cara de App Nativo", linguagem Pocket Arcade Tátil):**
  - **`DESIGN.md` & 4 Temas Oficiais Milkfed (`index.css`, `types/game.ts`, `useGameStore.ts`):** suporte completo a **Bege Conforto** (padrão), **Claro Puro**, **Dark Milkfed** e **Grafite Titânio** com sincronização de `data-theme`, `.dark` (`isDarkTheme`) e `meta[name="theme-color"]` (`getThemeColor`), além de seletor visual 2×2 com mini-preview em `ProfileScreen` e `SettingsModal`.
  - **Fontes 100% Offline (`main.tsx`, `package.json`):** empacotamento local de `@fontsource/plus-jakarta-sans` (pesos `500`–`800`) e `@fontsource/jetbrains-mono` (`600`–`700`) para placares, temporizadores e versões sem requisições externas.
  - **App Shell + Bottom Navigation Bar (`BottomNavBar.tsx`, `ProfileScreen.tsx`, `HouseShopModal.tsx`, `App.tsx`):** navegação fixa em 4 abas (**Jogos**, **Casa**, **Loja** e **Perfil**) com indicador animado (`layoutId`), modo `embedded` na Casa/Loja, tela de Perfil com Hero de Avatar+Pet/estatísticas/temas/atalhos e **History API (`pushState`/`popstate`)** para o botão Voltar no Android.
  - **Nova Home Escalável (`HubScreen.tsx`):** removidos rodapé institucional de site e card panorâmico da Casa; adicionados header compacto com `.pt-safe`, busca instantânea, botão tátil 3D **"Surpreenda-me"** (`.arcade-btn-3d`), carrossel horizontal **"Continuar Jogando"** (`.no-scrollbar`, `snap-x`) e 6 pílulas deslizáveis de categoria (`Todos`, `Favoritos`, `2 Jogadores`, `Tabuleiro`, `Puzzle`, `Cartas & Ação`).
  - **Modais, HUD & Splash Nativa (`GameHud.tsx`, `GameResultModal.tsx`, `GamePauseModal.tsx`, `SettingsModal.tsx`, `DeveloperModal.tsx`, `TermsModal.tsx`, `SplashScreen.tsx`):** unificação completa nos tokens Milkfed, `.pt-safe`/`.pb-safe`, botões táteis `.arcade-btn-3d`, **Bottom Sheets** com alça superior e fechamento por `Esc` em `DeveloperModal`/`TermsModal`, e Splash acelerada (`~420ms`) para visitas recorrentes.

## [3.0.7] - 2026-12-28

### Fixed
- **Deploy rápido na VM Micro (`frontend/package.json`, `frontend/vite.config.ts`):**
  - Separado `tsc -b` do script `"build"` (`"build": "vite build"`, mantendo `"typecheck": "tsc -b --noEmit"` no `run_full_qa.mjs`), eliminando o timeout de 420s na `vmoracle` (1 OCPU / 951 MB RAM).
  - Simplificados os `urlPattern` do Workbox `runtimeCaching` para `RegExp` literais, garantindo serialização segura e emissão completa de `dist/sw.js`.

## [3.0.6] - 2026-12-28

### Fixed
- **Backend compatível com Node v22.22.1 sem TypeScript nativo (`backend/server.mjs`, `backend/package.json`):**
  - Adicionado `backend/server.mjs` em ESM puro (zero `--experimental-strip-types`) e atualizado `"start": "node server.mjs"`, resolvendo `ERR_NO_TYPESCRIPT` e eliminando o loop de reinicialização do `app-arcade.service` na `vmoracle`.
- **Otimização de Build PWA para VM Micro (`frontend/vite.config.ts`):**
  - Adicionado `build.reportCompressedSize: false` e `sourcemap: false` (no Vite e no Workbox) para reduzir uso de CPU/RAM e evitar timeout de 420s no A.C.O., garantindo emissão completa de `dist/sw.js`.

## [3.0.5] - 2026-12-28

### Added & Changed
- **Fase 1 — Fundação Modular para 50 Jogos (`registry.ts`, `GameConfigPanels.tsx`, `DifficultyModal.tsx`, `App.tsx`, `HubScreen.tsx`):**
  - Criado **Game Plugin Registry** (`frontend/src/games/registry.ts`) com carregamento sob demanda via `React.lazy` + `<Suspense>` e pré-carregamento ao abrir o modal de dificuldade, removendo todos os imports estáticos de jogos em `App.tsx`.
  - Extraídos painéis específicos de configuração (`GridFormatConfigPanel`, `CheckersConfigPanel`, `LudoConfigPanel`, `SoccerConfigPanel`) para `frontend/src/components/difficulty/GameConfigPanels.tsx`.
- **Persistência IndexedDB & Store Escalável (`sessionStorage.ts`, `useGameStore.ts`):**
  - Migração das sessões de partida para **cache em memória + IndexedDB assíncrono** (`offline-arcade-sessions-db`) com migração automática silenciosa do `localStorage` legado e fallback seguro.
  - Adicionada camada `gamePrefs` (`getGamePref`, `setGamePref`, `patchGamePrefs`) no `useGameStore` com 100% de retrocompatibilidade e proteção contra prototype pollution.
- **PWA em 2 Camadas, Ícones PNG & Backend (`vite.config.ts`, `index.html`, `backend/`):**
  - Gerados ícones PNG reais (`192×192`, `512×512`, `maskable 512×512` e `apple-touch-icon 180×180`) e atualizado o manifest (`#F5EFEB`).
  - Workbox configurado em 2 camadas: precache enxuto do App Shell + capas e `runtimeCaching` `CacheFirst` sob demanda para assets pesados dos jogos.
  - Adicionados scripts `"start"` e `"start:prod"` em `backend/package.json` (corrigindo inicialização `systemd` na `vmoracle`) e generalizado `GameId = string` em `backend/src/services/syncService.ts`.

## [3.0.4] - 2026-12-17

### Changed
- **Seleção de Dificuldade (`DifficultyModal.tsx` + `index.css`):**
  - Card principal ajustado com altura fixa (`h-[26rem]`) e slot reservado para o selo *"Partida salva em andamento"*, eliminando variação de altura entre dificuldades.
  - Barra do slider de dificuldade ampliada (`24px` de altura e thumb `38px`), botões com cantos mais arredondados (`rounded-2xl`) e tipografia ampliada em toda a tela.
- **Setas (`ArrowsGame.tsx` + `types/game.ts`):**
  - Jogo renomeado de *"Remova as Setas"* para **"Setas"** no catálogo, título em jogo, manifesto Vite, testes, diretivas e documentação ativa.
  - Barra superior ampliada com corações de vidas (`32px`), controles de zoom (`40px`) e contador de setas em fonte maior para melhor legibilidade e toque.

## [3.0.3] - 2026-12-17

### Added & Changed
- **Ludo — Peças Ampliadas, Círculos no Castelo, Duplas Protegidas, 1/6 e Bate-e-Volta (`LudoGame` + `LudoVisuals` + `ludo/engine` + `ludo/ai` + `DifficultyModal`):**
  - **Visual ampliado e castelos simétricos:** peças redimensionadas para preencher ~85% do bloco no tabuleiro, posicionadas no centro de círculos simétricos coloridos dentro dos 4 castelos; células ocupadas agrupam por cor (lado a lado / grade 2×2) com selo `×N` e escudo protetor `🛡️`.
  - **Regras oficiais solicitadas:** saída do castelo ao tirar **1 ou 6** (somente o 6 concede jogada extra), **duplas protegidas** (2+ peças iguais adversárias na mesma casa não voltam ao castelo) e **bate-e-volta** ao ultrapassar o centro no final da trilha (avança até o centro e volta a diferença de casas com animação passo a passo).
  - **Melhorias modernas de UX:** estrelas SVG nítidas nas 4 casas seguras, setas direcionais nas entradas, prévia de destino e arco de bate-e-volta, auto-mover inteligente quando há apenas 1 opção efetiva, controle de velocidade **1× / 2×**, banners de eventos especiais e **Modo Rápido** opcional na tela pré-jogo (inicia com 1 peça já fora).

## [3.0.2] - 2026-12-17

### Added & Changed
- **Ordene as Cores — Fases Dinâmicas, 5 Mecânicas Especiais, Líquidos & Animação de Despejo (`ColorSortGame` + `ColorSortVisuals` + `colorsort/engine`):**
  - **Disposições e quantidades variáveis:** catálogo ampliado para 12 cores contrastantes com 5 layouts de bancada (`single-shelf`, `double-shelf`, `pyramid`, `v-arc`, `lab-triple`) variando progressivamente por fase e dificuldade.
  - **5 mecânicas especiais progressivas (sem soft-lock):** **Blocos Ocultos (`?`)** revelados ao chegar no topo, **Pano Protetor** liberado após concluir X tubos, **Tubo Congelado** que derrete após X despejos, **Cor Exclusiva** que aceita apenas uma cor específica e **Cadeado por Chave de Cor** destrancado ao completar a cor-chave.
  - **Visual de líquido e inclinação animada:** tubos de ensaio realistas com borda de vidro, menisco ondulado SVG animado, reflexos especulares, bolhas e animação do tubo voando/inclinando com jato contínuo de tinta e gotículas ao despejar.
  - **Áudio procedural de líquido (`audioEngine.playPour` + `playUnlockSpecial`):** fluxo contínuo filtrado em subida de frequência com borbulhas orgânicas ao encher o vidro e chime cristalino ao liberar tubos especiais.

## [3.0.1] - 2026-12-16

### Added & Changed
- **Avatares de Corpo Inteiro & Caminhada Fluida (`AvatarCanvas` + `HouseShopModal`):**
  - 6 personagens completos cabeça-aos-pés (`320×400` RGBA, CC0 `pzuh / GameArt2D`) com folhas horizontais de caminhada/corrida de 4 quadros (`1280×400`) e caminhada animada para Gato e Cachorro (`1024×256`).
  - Movimentação por clique em **Minha Casa**: toque no Avatar ou Pet e depois em qualquer ponto da sala para marcar o destino no chão e caminhar com passos fluidos até lá.
- **Gamão — Cliques Facilitados, Combos de 2/3/4 Dados, Bear-Off Direto & 6 Estrelas:**
  - Pontas maiores e mais fáceis de clicar, exibição de destinos simples e combinados (soma de 2 dados ou `2×`/`3×`/`4×` em duplas), *bear-off* direto ao tocar na peça, arco de passagem com rastro dourado e prêmio em dobro (**6 estrelas**) no Gamão perfeito.
- **Ludo — Vermelho Inferior Esquerdo, Amigos + Robôs & Peças Temáticas:**
  - Tabuleiro rotacionado colocando **Você (Vermelho)** sempre no canto inferior esquerdo.
  - Seleção flexível de **Amigos + Robôs**, 4 estilos de peça (**Humano**, **Carro**, **Avião**, **Bicicleta**), dado 3D animado e avanço casa a casa.
- **Botões e Tipografia Ampliados nos Modais de Fim de Fase e Pausa (`GameResultModal` + `GamePauseModal`):** botões maiores (`50px–54px`), textos ampliados e palco de resultado exibindo o avatar de corpo inteiro.

### Fixed
- **Configurações (`SettingsModal`):** removidos os botões redundantes de tema abaixo do bloco de toggles, mantendo exclusivamente o switch tátil **Modo Escuro** (`Bege Conforto` / `Dark Milkfed`).

## [3.0.0] - 2026-12-16

### Added
- **6 novos jogos completos 100% offline** com capas e fundos ilustrados `.webp`, trilhas chiptune 8-bit dedicadas e persistência de partida:
  - **Xadrez** (regras FIDE completas, roque, *en passant*, promoção, IA Alpha-Beta e 2P local).
  - **Damas** com seletor persistente de bandeiras **🇧🇷 Brasileiras** (captura p/ trás e Dama voadora) e **🇺🇸 Americanas** (vs. IA e 2P local).
  - **Sudoku** 9×9 com solução única garantida, modo Lápis, destaque inteligente e 3 vidas.
  - **Ordene as Cores** (tubos de ensaio com líquidos coloridos, geração solucionável, desfazer, dica e `+1 Tubo`).
  - **Ludo** (1P vs 3 bots ou 2–4 amigos locais, casas seguras com estrela, captura e bônus no 6).
  - **Gamão** (24 pontas, barra central, duplas = 4 lances, *bear-off*, IA e 2P local).
- **Futebol de Botão — Campeonato & Bola Curva na Partida:** card de Campeonato (9 seleções adversárias, bônus escalonado de estrelas `+6/+8/+10/+15 ⭐` e ciclo de temporadas) + botão `Curva ON/OFF` direto na barra superior da partida.
- **Favoritos no Hub e Tela de Dificuldade:** botão de favoritar (`Heart`) com persistência local; jogos favoritados sobem automaticamente para o topo em **ordem alfabética** antes dos jogos normais.
- **Nova Capa do Sudoku com Números:** ilustração `.webp` exibindo a grade 9×9 com dígitos nítidos de Sudoku.
- **Remova as Setas — Indicador Tátil de Pressão:** bolinha azul sensível à pressão ao posicionar/clicar sobre o tabuleiro.
- **Gamão — Cliques Facilitados, Combos de 2/3/4 Dados, Bear-Off Direto & 6 Estrelas (`BackgammonGame` + `BackgammonVisuals`):**
  - Som procedural em WebAudio (`playDice()` com 7 quiques em madeira e `playPieceMove()` com deslize/batida e impacto de captura).
  - Fichas torneadas em marfim/ébano com anéis concêntricos, dados 3D com pintas (`1..6`), palco animado de rolagem sobre o tabuleiro (`DiceRollStage`) e voo em arco parabólico com rastro dourado.
  - Seleção facilitada com barra tátil nas pontas, pré-visualização de destinos únicos e combinados (soma de 2 dados ou `2×`/`3×`/`4×` em duplas), retirada (*bear-off*) direta ao tocar na peça e recompensa em dobro (**6 estrelas**) ao vencer sem o adversário retirar nenhuma peça.
- **Ludo — Mesa Customizável, Vermelho Inferior Esquerdo & Peças Temáticas (`LudoGame` + `LudoVisuals`):**
  - Tabuleiro rotacionado colocando **Você (Vermelho)** sempre no canto inferior esquerdo.
  - Configuração livre de **Amigos + Robôs** (`2 a 4` jogadores no total) e seletor de estilo das peças (**Humano**, **Carro**, **Avião**, **Bicicleta**).
  - Palco animado de rolagem do dado (`LudoDiceOverlay`) e movimento passo a passo das peças casa por casa.
- **Avatares de Corpo Inteiro & Caminhada Fluida (`AvatarCanvas` + `HouseShopModal`):**
  - 6 personagens completos cabeça-aos-pés (`320×400` RGBA, CC0 `pzuh / GameArt2D`) com folhas horizontais de caminhada/corrida de 4 quadros (`1280×400`) e spritesheets animadas de caminhada para Gato e Cachorro (`1024×256`).
  - Movimentação fluida por clique em **Minha Casa**: toque no Avatar ou Pet e depois em qualquer ponto da sala para vê-lo girar, marcar o destino no chão (`data-house-waypoint`) e caminhar com passos animados até o ponto escolhido.
- **Overhaul Anime de Avatares, Equipamentos, Pets e Casa (`HouseShopModal` + `AvatarCanvas`):**
  - 8 equipamentos/auras ilustrados (`Ravenmore`), 6 pets ilustrados (`GameArt2D`, `Bucci.O`, OpenGameArt) e selos de raridade (`COMUM`, `RARO`, `ÉPICO`, `LENDÁRIO`).
  - 4 cenários de sala trocáveis estilo Visual Novel (`Spiral Atlas`: Quarto Dia, Quarto Noite, Cozinha e Jardim) com moldura em textura de madeira (`Polyhaven`), manifesto de proveniência (`documentation/asset-manifest.json`) e créditos Open Art no `DeveloperModal`.
- **Skills e Regra de Desenvolvimento:** instalação de `awesome-gamedev-agent-skills` e `impeccable`, além da regra permanente `.agents/rules/gamedev-router.md` e `documentation/DESIGN.md`.

### Changed
- **Redesign Mobile-First das 4 telas core** combinando inspiração pocket arcade com a paleta **Milkfed** (**Bege Conforto** no Claro + **Dark Milkfed** no Escuro):
  - `SplashScreen`: barra de progresso com porcentagem animada (`0%–100%`) e faixa multicolorida.
  - `SettingsModal`: tela cheia com sliders grossos, toggles `✓`/`×` (Música, Modo Escuro, Vibração) e widget `60 FPS`.
  - `HubScreen`: top bar fixa, Minha Casa no topo, filtros (`Todos`, `Tabuleiro`, `Puzzle`, `Ação/Cartas`) e grade rolável de 10 capas `.webp`.
  - `DifficultyModal`: tela cheia com mascote reativo ao nível, slider de 4 paradas, botão `?` de regras rápidas, botões `Jogue vs. Robô` / `Jogue vs. Amigo`.
- **Botões e Tipografia Ampliados nos Modais de Fim de Fase e Pausa (`GameResultModal` + `GamePauseModal`):** botões maiores (`50px–54px` de altura) com fonte `text-base` de alto contraste e palco ampliado exibindo o avatar de corpo inteiro.
- Melhorias de tipografia e contraste mobile em botões, labels e HUD (`GameHud`, `HouseShopModal`, `SoccerGame`).

### Fixed
- **Configurações:** removidos os botões redundantes de tema abaixo do bloco de toggles, mantendo exclusivamente o switch tátil de Modo Escuro (`Bege Conforto` / `Dark Milkfed`).
- Ajuste de contraste da bolinha animada `60 FPS` no modo claro e eliminação de barra de rolagem horizontal nas pílulas de filtro do Hub.
- Inclusão de `bonusStars` no cálculo de saldo da `HouseShopModal`.
