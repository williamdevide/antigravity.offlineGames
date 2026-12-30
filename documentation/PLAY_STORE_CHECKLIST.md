# Checklist de Publicação — Google Play Store (Offline Arcade Games)

> Guia acionável da **Fase 8 (`v5.1.1`)** para preparar, assinar, enviar e promover o **1º Lançamento 100% Gratuito** do app **Offline Arcade Games** (`com.milkfeddevs.offlinearcade`) na Google Play Store (`VITE_MONETIZATION_MODE=store_free`, zero anúncios, zero compras no app, `AD_ID` removido e conformidade LGPD).

---

## 1. Resumo Técnico do Aplicativo

| Campo | Valor |
| --- | --- |
| Nome do app | `Offline Arcade` / `Offline Arcade Games` |
| Desenvolvedor | `Milkfed Devs` |
| Package ID (`applicationId`) | `com.milkfeddevs.offlinearcade` |
| SDK Android | `minSdk 24` • `compileSdk 36` • `targetSdk 36` |
| Símbolos nativos (`.aab`) | `ndk { debugSymbolLevel 'FULL' }` em `buildTypes.release` |
| Esquema de `versionCode` | `major * 10000 + minor * 100 + patch` (ex.: `5.1.0` → `50100`, `5.1.1` → `50101`) |
| Modo de monetização (1º lançamento) | `VITE_MONETIZATION_MODE=store_free` • `VITE_BILLING_PROVIDER=none` (100% gratuito) |
| Permissões ativas | `INTERNET`, `ACCESS_NETWORK_STATE`, `VIBRATE` |
| Permissões removidas / bloqueadas | `com.google.android.gms.permission.AD_ID` removida explicitamente (`tools:node="remove"`). Sem câmera, microfone, localização, contatos, fotos ou storage externo. |
| URL de Privacidade | `https://arcade.147.15.2.73.sslip.io/privacy.html` (arquivo `frontend/public/privacy.html`) |
| URL de Termos | `https://arcade.147.15.2.73.sslip.io/terms.html` (arquivo `frontend/public/terms.html`) |
| Contato de suporte / DPO | `williamdevide@gmail.com` |
| Classificação alvo (IARC) | Livre (Brasil / ClassInd) • Everyone (ESRB) • PEGI 3 |
| Público-alvo recomendado na Console | **13+ / Maiores de 13 anos** (evita requisitos extras de *Designed for Families* no 1º lançamento, mantendo o app com classificação Livre para toda a família) |

---

## 2. Ficha da Loja (ASO) e Assets Gráficos

### 2.1 Pacote Gráfico Pronto (`documentation/play-store/`)

Todos os arquivos de upload da Ficha da Loja ficam centralizados em `documentation/play-store/`:

| Asset | Caminho no repositório | Especificação Google Play |
| --- | --- | --- |
| Ícone do app (Hi-Res) | `documentation/play-store/icon-512x512.png` | `512×512` px, PNG 32-bit, `< 1 MB` |
| Gráfico de recursos (Feature Graphic) | `documentation/play-store/feature-graphic-1024x500.png` | `1024×500` px, PNG, `< 1 MB` (obrigatório) |
| Screenshot 01 — Hub 50 Jogos | `documentation/play-store/screenshots/01-hub-50-jogos.png` | `1080×1920` px (9:16), PNG, `< 8 MB` |
| Screenshot 02 — Cartas & Truco | `documentation/play-store/screenshots/02-cartas-truco.png` | `1080×1920` px (9:16), PNG, `< 8 MB` |
| Screenshot 03 — Palavras & Termo | `documentation/play-store/screenshots/03-palavras-termo.png` | `1080×1920` px (9:16), PNG, `< 8 MB` |
| Screenshot 04 — Puzzles & Lógica | `documentation/play-store/screenshots/04-puzzles-logica.png` | `1080×1920` px (9:16), PNG, `< 8 MB` |
| Screenshot 05 — Minha Casa 2.5D | `documentation/play-store/screenshots/05-minha-casa-25d.png` | `1080×1920` px (9:16), PNG, `< 8 MB` |
| Screenshot 06 — Diário & Temas | `documentation/play-store/screenshots/06-diario-temas.png` | `1080×1920` px (9:16), PNG, `< 8 MB` |

### 2.2 Português (BR)

- **Título (`<= 30` caracteres — 24 chars):**
  `Offline Arcade: 50 Jogos`
- **Descrição curta (`<= 80` caracteres — 78 chars):**
  `50 jogos casuais offline em um só app. Sem conta, leve, grátis e sem internet.`
- **Descrição completa:**

```text
Jogue 50 clássicos e desafios rápidos em um único aplicativo leve, acolhedor e 100% offline!

O Offline Arcade Games reúne tabuleiro, raciocínio, puzzles, palavras, cartas e ação arcade para você se divertir no ônibus, em viagens, no intervalo ou no modo avião — sem precisar criar conta, sem anúncios e sem depender de Wi-Fi.

Destaques:
• 50 jogos 100% gratuitos disponíveis offline desde o primeiro acesso.
• Zero anúncios e zero compras obrigatórias: jogue no seu ritmo e ganhe estrelas jogando.
• Zero cadastro obrigatório: seu progresso, estrelas e recordes ficam salvos no seu aparelho.
• 4 temas visuais confortáveis (incluindo Bege Conforto e modo escuro) e interface pensada para jogar com uma mão.
• Minha Casa 2.5D personalizável com avatares, pets e móveis conquistados com estrelas do próprio jogo.
• Desafios diários, missões e conquistas para cada estilo de jogador.
• Classificação Livre: zero apostas, zero dinheiro real e zero caixas de recompensa pagas.

Dúvidas ou sugestões? Escreva para williamdevide@gmail.com
Desenvolvido por Milkfed Devs.
```

### 2.3 Inglês (EN-US)

- **Title (`<= 30` chars — 29 chars):**
  `Offline Arcade: 50 Mini Games`
- **Short description (`<= 80` chars — 80 chars):**
  `50 fun offline mini games in one lightweight app. Play anytime, no Wi-Fi needed.`
- **Full description:**

```text
Enjoy 50 classic and bite-sized casual games in one lightweight, cozy, 100% offline arcade!

Offline Arcade Games brings together board games, logic puzzles, word games, cards, and quick arcade challenges built for one-handed play — perfect for flights, commutes, or airplane mode with no account required.

Highlights:
• 50 free games playable completely offline from day one.
• No ads and no in-app purchases in this free release: earn stars purely by playing.
• No mandatory sign-up: progress, stars, and high scores stay locally on your device.
• 4 comfortable visual themes (warm paper light & dark modes) with crisp typography.
• Cozy Room 2.5D customization with avatars, pets, and furniture earned by playing.
• Daily challenges, missions, and achievements across every game category.
• Family-friendly: no gambling, no real-money payouts, and no paid loot boxes.

Support: williamdevide@gmail.com
Built by Milkfed Devs.
```

---

## 3. Catálogo de Produtos (Fase 8.2 Futura — Desativado no 1º Lançamento Gratuito)

> **Status no 1º Lançamento (`v5.1.1`, `VITE_MONETIZATION_MODE=store_free`):**
> **Compras no app: NÃO.** Nenhuma tela de preço em `R$`, assinatura ou pacote pago é exibida no app. O catálogo de 6 SKUs abaixo permanece preservado em `frontend/src/services/rewardProvider.ts` apenas para ativação futura na **Fase 8.2** (quando Google Play Billing nativo e Conta de Comerciante estiverem configurados).

| Product ID (SKU) | Tipo na Play Console (Fase 8.2) | Nome amigável | Preço BRL | Conteúdo / Política Ética |
| --- | --- | --- | --- | --- |
| `vip_monthly` | Assinatura (mensal) | VIP Mensal | R$ 9,90/mês | Energia ∞, zero anúncios, `+3` dicas extras/dia e `1` Escudo de Ofensiva/semana. |
| `vip_annual` | Assinatura (anual) | Clube VIP Anual | R$ 49,90/ano | ~R$ 4,16/mês (58% OFF), Energia ∞, zero anúncios, `+5` dicas/dia, `2` Escudos/semana, `+200` estrelas/ano e 3 exclusivos do Clube (`av-club-cyber`, `pet-phoenix`, `furn-sofa-club-lounge`). |
| `vip_lifetime` | Produto único (não consumível) | VIP Fundador Vitalício | R$ 99,90 | Compra única sem mensalidades, Energia ∞, zero anúncios, `+3` dicas/dia eternas, Selo Coroa Dourada Vitalícia e 3 exclusivos Vitalício (`av-eternal-sovereign`, `pet-slime-crown`, `furn-rug-royal-crest`). |
| `pack_founder_kit` | Produto único (não consumível) | Kit Fundador | R$ 14,90 | Kit cosmético exclusivo + 150 ⭐ + 5 💡 (100% não-P2W). |
| `pack_stars_100` | Produto único (consumível) | Pacote 100 Estrelas | R$ 4,90 | Entrega imediata de +100 estrelas virtuais recreativas. |
| `pack_stars_300` | Produto único (consumível) | Pacote 300 Estrelas | R$ 11,90 | Entrega imediata de +300 estrelas virtuais recreativas. |

**Checklist Play Billing (somente ao habilitar Fase 8.2 no futuro):**
- [ ] Configurar conta de comerciante na Play Console, ativar os 6 SKUs e revisar preços por país/moeda.
- [ ] Configurar período de carência (*Grace Period*) de 7 dias nas assinaturas `vip_monthly` e `vip_annual`.
- [ ] Testar compra, cancelamento e botão **Restaurar Compras** com contas de *License Testing*.
- [ ] Remover a diretiva `tools:node="remove"` de `AD_ID` apenas se/quando AdMob real for habilitado em versão futura, atualizando simultaneamente o formulário Data Safety e a declaração de Anúncios.

---

## 4. Declarações da Play Console — Anúncios, Data Safety e Público-Alvo (1º Lançamento `store_free`)

> **Build atual (`VITE_MONETIZATION_MODE=store_free`, `VITE_BILLING_PROVIDER=none`):**
> O SDK AdMob **não é inicializado**, nenhuma compra em dinheiro real é oferecida e a permissão `com.google.android.gms.permission.AD_ID` é removida no manifesto final via `tools:node="remove"`. O progresso fica **100% local** no aparelho (com Android Auto Backup gerenciado pelo próprio sistema operacional e Cofre na Nuvem desabilitado por padrão).

### 4.1 Declaração de Anúncios (App Content → Ads)

- **Meu app contém anúncios?** → **Não** (*No, my app does not contain ads*).
- **Advertising ID (`AD_ID`):** declarar **Não** (o manifesto já remove `com.google.android.gms.permission.AD_ID` com `tools:node="remove"`, garantindo conformidade no merged manifest do `.aab`).

### 4.2 Formulário Data Safety (Segurança de Dados — Google Play)

| Pergunta da Play Console | Resposta exata (`store_free`) |
| --- | --- |
| O app coleta ou compartilha algum dos tipos de dados exigidos? | **Não** — progresso 100% local no aparelho + Android Auto Backup gerenciado pelo sistema; Cofre na Nuvem (`VITE_CLOUD_SYNC_URL`) desabilitado por padrão; AdMob desativado e `AD_ID` removido. |
| O app permite criar conta? | **Não** (100% sem login/cadastro). |
| Backup em 3 camadas (informativo) | **Android Auto Backup** (gerenciado pelo Google/Android), **Backup Portátil Offline** (arquivo/código local assinado SHA-256, zero servidor) e **Cofre na Nuvem Opcional** (desabilitado por padrão no build da loja). |
| URL da Política de Privacidade | `https://arcade.147.15.2.73.sslip.io/privacy.html` |
| URL dos Termos de Uso | `https://arcade.147.15.2.73.sslip.io/terms.html` |
| Contato de suporte / exclusão local / DPO | `williamdevide@gmail.com` |
| Localização, Contatos, Câmera, Microfone, Fotos, Áudio, Saúde, SMS, Financeiro, IDs de publicidade | **Não coletados e não compartilhados.** |

### 4.3 Público-Alvo e Conteúdo (Target Audience)

- **Faixa etária recomendada no 1º lançamento:** marcar **13–15, 16–17 e 18+** (**Maiores de 13 anos / 13+**).
  - **Motivo:** evita as exigências adicionais e revisões extras do programa *Designed for Families* no 1º lançamento, mantendo o aplicativo com classificação indicativa **Livre / Everyone / PEGI 3** acessível para toda a família.
- **O app pode atrair crianças inadvertidamente?** → Revisar conformidade visual da ficha da loja para evitar bandeira de *Appeal to children* caso não deseje aderir ao *Families Policy* neste primeiro release.

---

## 5. IARC / Classificação Indicativa Livre

Respostas exatas para o questionário IARC na Play Console (categoria *Jogos* — 1º lançamento `store_free`):

- [ ] **Violência:** Não (apenas abstrações lúdicas de tabuleiro/arcade sem sangue ou dano real).
- [ ] **Linguagem imprópria:** Não.
- [ ] **Conteúdo sexual / Nudez:** Não.
- [ ] **Substâncias controladas (álcool, tabaco, drogas):** Não.
- [ ] **Jogos de azar / Apostas simuladas ou reais:** **Não** (zero apostas, zero cassino real, zero dinheiro real).
- [ ] **Compras no app:** **Não** (1º lançamento 100% gratuito; catálogo de 6 SKUs reservado para Fase 8.2 futura).
- [ ] **Itens aleatórios pagos (Loot Boxes):** **Não**.
- [ ] **Interação entre usuários / Chat / UGC:** **Não**.
- [ ] **Compartilhamento de localização física:** **Não**.

Resultado esperado: **Livre (ClassInd)** / **Everyone (ESRB)** / **PEGI 3**.

---

## 6. Criação da Keystore de Release (`keytool` + Base64)

> **Segurança:** gere a keystore **fora da pasta do repositório** e faça backup criptografado em cofre de senhas. **Nunca** commite arquivos `.jks`, `.keystore` ou senhas no Git.

### 6.1 Gerar a keystore (OpenJDK 21 / `keytool`)

**Windows (PowerShell):**
```powershell
$keystorePath = "$HOME\milkfed-offline-arcade-release.jks"
keytool -genkeypair -v `
  -keystore $keystorePath `
  -alias milkfed_offline_arcade `
  -keyalg RSA -keysize 2048 -validity 10000
```

**macOS / Linux:**
```bash
keytool -genkeypair -v \
  -keystore ~/milkfed-offline-arcade-release.jks \
  -alias milkfed_offline_arcade \
  -keyalg RSA -keysize 2048 -validity 10000
```

### 6.2 Converter para Base64 (para GitHub Actions Secret)

**Windows (PowerShell — copia direto para a área de transferência sem salvar arquivo):**
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\milkfed-offline-arcade-release.jks")) | Set-Clipboard
```

**macOS / Linux:**
```bash
base64 -w 0 ~/milkfed-offline-arcade-release.jks
# (no macOS: base64 -i ~/milkfed-offline-arcade-release.jks | tr -d '\n')
```

---

## 7. GitHub Actions Secrets, Variáveis e Upload Opcional

Configure em **GitHub → Settings → Secrets and variables → Actions**:

| Nome | Tipo | Exemplo / Origem | Obrigatório para `.aab` assinado? |
| --- | --- | --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Secret | Saída Base64 do arquivo `.jks` | **Sim** (sem ele gera `.apk` debug) |
| `ANDROID_KEYSTORE_PASSWORD` | Secret | Senha do keystore definida no `keytool` | **Sim** |
| `ANDROID_KEY_ALIAS` | Secret | Ex.: `milkfed_offline_arcade` | **Sim** |
| `ANDROID_KEY_PASSWORD` | Secret | Senha da chave privada do alias | **Sim** |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | Secret | Conteúdo JSON bruto da Service Account do Google Cloud com acesso à Play Developer API | **Opcional** (habilita upload automático do `.aab` como `draft` via `r0adkll/upload-google-play@v1` quando `play_track` é `internal` ou `alpha`) |
| `ADMOB_APP_ID_ANDROID` | Secret/Var | Placeholder de teste `ca-app-pub-3940256099942544~3347511713` (inativo em `store_free`) | Opcional (Fase 8.2) |
| `VITE_ADMOB_REWARDED_ID_ANDROID` | Secret/Var | Placeholder de teste `ca-app-pub-3940256099942544/5224354917` (inativo em `store_free`) | Opcional (Fase 8.2) |
| `VITE_MONETIZATION_MODE` | Variable | `store_free` (padrão), `sandbox` ou `native` | Opcional (`store_free` é o padrão no CI) |
| `VITE_BILLING_PROVIDER` | Variable | `none` (padrão), `sandbox` ou `play_billing` | Opcional (`none` é o padrão no CI) |
| `VITE_SUPPORT_EMAIL` | Variable | `williamdevide@gmail.com` | Opcional (`williamdevide@gmail.com` é o padrão no CI) |
| `VITE_CLOUD_SYNC_URL` | Variable | Vazio (desabilitado no 1º lançamento) ou URL HTTPS do Cofre na Nuvem | Opcional |
| `SYNC_DATA_DIR` | Env (backend) | `./data/vaults` (diretório de persistência dos cofres anônimos) | Opcional (backend) |

### Disparo manual (`workflow_dispatch`) em `.github/workflows/android-build.yml`

- **`monetization_mode`** (`store_free` | `sandbox` | `native`, padrão `store_free`): define o modo compilado no bundle web.
- **`play_track`** (`none` | `internal` | `alpha`, padrão `none`): quando configurado como `internal` ou `alpha` **e** o secret `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` + segredos da keystore estiverem presentes, o workflow envia automaticamente o `.aab` assinado para a Google Play Console com `status: draft`. Sem o secret (ou com `play_track=none`), o step é ignorado sem falhar o build.
- **Nota Google Play API:** o primeiro upload de um novo `applicationId` (`com.milkfeddevs.offlinearcade`) sempre precisa ser feito **manualmente** uma única vez pela interface web da Play Console antes que o upload via Service Account funcione.

---

## 8. Fluxo Closed Testing (12 testadores / 14 dias) → Produção

Para contas pessoais criadas após novembro de 2023 na Google Play Console, a aprovação para Produção exige **Teste Fechado** contínuo:

1. **Publicar e conferir páginas legais**
   - [ ] Confirmar que `https://arcade.147.15.2.73.sslip.io/privacy.html` e `https://arcade.147.15.2.73.sslip.io/terms.html` abrem via HTTPS sem erros (status `200`) e exibem o contato `williamdevide@gmail.com`.
   - [ ] *(Somente Fase 8.2 futura)* Publicar `app-ads.txt` na raiz do domínio do desenvolvedor quando ativar AdMob real.
2. **Gerar build `.aab` assinado**
   - [ ] Sincronizar versão (`node execution/bump_version.mjs patch` para `5.1.1` → `versionCode 50101`).
   - [ ] Criar e enviar tag `v5.1.1` (ou disparar `workflow_dispatch` em `.github/workflows/android-build.yml` com `monetization_mode=store_free`).
   - [ ] Baixar o artifact `offline-arcade-release-aab` (`.aab` assinado com símbolos nativos `FULL` e `AD_ID` removido).
3. **Configurar Ficha da Loja e Teste Fechado (Closed Testing)**
   - [ ] Enviar os assets de `documentation/play-store/` (`icon-512x512.png`, `feature-graphic-1024x500.png` e os 6 screenshots `1080×1920`).
   - [ ] Preencher **Anúncios = Não**, **Data Safety = Não coleta/compartilha dados**, **IARC = Livre / Compras no app = Não**, **Público-Alvo = 13+**.
   - [ ] Criar faixa **Closed testing** e fazer o primeiro upload manual do `.aab`.
   - [ ] Adicionar lista com **pelo menos 12 testadores reais** (recomenda-se 15–20 para margem de segurança contra saídas).
   - [ ] Enviar o link de opt-in e confirmar que os **12+ testadores permaneceram inscritos e ativos por 14 dias consecutivos**.
   - [ ] Coletar feedback de instalação, abertura offline, 50 jogos, Minha Casa 2.5D e backup local.
4. **Revisar qualidade antes da Produção**
   - [ ] Analisar **Pre-launch report** (crashes, ANRs, acessibilidade, telas cortadas em 360px/390px/tablets) e confirmar ausência de avisos sobre símbolos de depuração nativos ou `AD_ID`.
   - [ ] Corrigir qualquer erro crítico e subir patch (incrementando `versionCode`).
5. **Solicitar acesso e lançar em Produção**
   - [ ] Após 14 dias completos, responder ao questionário de solicitação de Produção na Play Console (com resumo do feedback recebido e correções aplicadas).
   - [ ] Após aprovação, fazer **rollout gradual**: `10%` → monitorar 48h (Android Vitals) → `25%` → `50%` → `100%`.
