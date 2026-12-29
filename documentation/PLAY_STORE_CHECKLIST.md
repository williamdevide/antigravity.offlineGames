# Checklist de Publicação — Google Play Store (Offline Arcade Games)

> Guia acionável da **Fase 8 (`v5.0.0`)** para preparar, assinar, enviar e promover o app **Offline Arcade Games** (`com.milkfeddevs.offlinearcade`) na Google Play Store com monetização ética e conformidade LGPD.

---

## 1. Resumo Técnico do Aplicativo

| Campo | Valor |
| --- | --- |
| Nome do app | `Offline Arcade` / `Offline Arcade Games` |
| Desenvolvedor | `Milkfed Devs` |
| Package ID (`applicationId`) | `com.milkfeddevs.offlinearcade` |
| Esquema de `versionCode` | `major * 10000 + minor * 100 + patch` (ex.: `4.3.2` → `40302`, `5.0.0` → `50000`) |
| Permissões mínimas | `INTERNET`, `ACCESS_NETWORK_STATE`, `VIBRATE` |
| Permissões bloqueadas | Sem câmera, microfone, localização, contatos, fotos ou storage externo |
| URL de Privacidade | `https://<seu-dominio>/privacy.html` (arquivo `frontend/public/privacy.html`) |
| URL de Termos | `https://<seu-dominio>/terms.html` (arquivo `frontend/public/terms.html`) |
| Contato de suporte / DPO | `suporte@milkfeddevs.com` |
| Classificação alvo | Livre (Brasil / ClassInd) • Everyone (ESRB) • PEGI 3 |

---

## 2. Ficha da Loja (ASO)

### 2.1 Português (BR)

- **Título (`<= 30` caracteres — 24 chars):**
  `Offline Arcade: 50 Jogos`
- **Descrição curta (`<= 80` caracteres — 78 chars):**
  `50 jogos casuais offline em um só app. Sem conta, leve, grátis e sem internet.`
- **Descrição completa:**

```text
Jogue 50 clássicos e desafios rápidos em um único aplicativo leve, acolhedor e 100% offline!

O Offline Arcade Games reúne tabuleiro, raciocínio, puzzles, cartas e ação arcade para você se divertir no ônibus, em viagens, no intervalo ou no modo avião — sem precisar criar conta e sem depender de Wi-Fi.

Destaques:
• 50 jogos gratuitos disponíveis offline desde o primeiro acesso.
• Zero cadastro obrigatório: seu progresso, estrelas e recordes ficam salvos no seu aparelho.
• 4 temas visuais confortáveis (incluindo Bege Conforto e modo escuro) e interface pensada para jogar com uma mão.
• Minha Casa personalizável com avatares, pets e móveis conquistados jogando.
• Desafios diários, missões e conquistas para cada estilo de jogador.
• Classificação Livre: zero apostas, zero dinheiro real e zero caixas de recompensa pagas.

Monetização transparente e opcional:
• Você pode aproveitar os 50 jogos gratuitamente sem assistir a anúncios obrigatórios.
• Anúncios premiados são 100% opcionais e respeitam sua escolha de privacidade (LGPD: não personalizados ou personalizados).
• Passe VIP e pacotes cosméticos/estrelas são opcionais, processados com segurança pela Google Play.

Dúvidas ou sugestões? Escreva para suporte@milkfeddevs.com
Desenvolvido por Milkfed Devs.
```

### 2.2 Inglês (EN-US)

- **Title (`<= 30` chars — 29 chars):**
  `Offline Arcade: 50 Mini Games`
- **Short description (`<= 80` chars — 80 chars):**
  `50 fun offline mini games in one lightweight app. Play anytime, no Wi-Fi needed.`
- **Full description:**

```text
Enjoy 50 classic and bite-sized casual games in one lightweight, cozy, 100% offline arcade!

Offline Arcade Games brings together board games, logic puzzles, cards, and quick arcade challenges built for one-handed play — perfect for flights, commutes, or airplane mode with no account required.

Highlights:
• 50 free games playable completely offline.
• No mandatory sign-up: progress, stars, and high scores stay on your device.
• 4 comfortable visual themes (warm paper light & dark modes) with crisp typography.
• Cozy Room customization with avatars, pets, and furniture earned by playing.
• Daily challenges, missions, and achievements across every game category.
• Family-friendly: no gambling, no real-money payouts, and no paid loot boxes.

Ethical & optional monetization:
• Play all 50 games for free with no forced interstitial ads.
• Rewarded ads are strictly optional and follow your privacy consent choice (non-personalized or personalized).
• Optional VIP Pass and cosmetic/star packs are handled securely through Google Play Billing.

Support: suporte@milkfeddevs.com
Built by Milkfed Devs.
```

---

## 3. Catálogo de Produtos (Google Play Console — 6 SKUs)

Configure os produtos exatamente com os IDs abaixo (sincronizados com `frontend/src/services/rewardProvider.ts`):

| Product ID (SKU) | Tipo na Play Console | Nome amigável | Preço BRL | Conteúdo / Política Ética |
| --- | --- | --- | --- | --- |
| `vip_monthly` | Assinatura (mensal) | VIP Mensal | R$ 9,90/mês | Energia ∞, zero anúncios, `+3` dicas extras/dia e `1` Escudo de Ofensiva/semana. |
| `vip_annual` | Assinatura (anual) | Clube VIP Anual | R$ 49,90/ano | ~R$ 4,16/mês (58% OFF), Energia ∞, zero anúncios, `+5` dicas/dia, `2` Escudos/semana, `+200` estrelas/ano e 3 exclusivos do Clube (`av-club-cyber`, `pet-phoenix`, `furn-sofa-club-lounge`). |
| `vip_lifetime` | Produto único (não consumível) | VIP Fundador Vitalício | R$ 99,90 | Compra única sem mensalidades, Energia ∞, zero anúncios, `+3` dicas/dia eternas, Selo Coroa Dourada Vitalícia e 3 exclusivos Vitalício (`av-eternal-sovereign`, `pet-slime-crown`, `furn-rug-royal-crest`). |
| `pack_founder_kit` | Produto único (não consumível) | Kit Fundador | R$ 14,90 | Kit cosmético exclusivo + 150 ⭐ + 5 💡 (100% não-P2W). |
| `pack_stars_100` | Produto único (consumível) | Pacote 100 Estrelas | R$ 4,90 | Entrega imediata de +100 estrelas virtuais recreativas. |
| `pack_stars_300` | Produto único (consumível) | Pacote 300 Estrelas | R$ 11,90 | Entrega imediata de +300 estrelas virtuais recreativas. |

**Checklist Play Billing:**
- [ ] Ativar todos os 6 SKUs e revisar preços por país/moeda.
- [ ] Configurar período de carência (*Grace Period*) de 7 dias nas assinaturas `vip_monthly` e `vip_annual`.
- [ ] Testar compra, cancelamento e botão **Restaurar Compras** com contas de *License Testing*.
- [ ] Manter `VITE_MONETIZATION_MODE=sandbox` e `VITE_BILLING_PROVIDER=sandbox` até que a integração nativa de produção esteja validada com IDs reais.

---

## 4. Formulário Data Safety (Segurança de Dados — Google Play)

> **Importante:** mesmo sem coletar dados em servidor próprio, o uso do SDK **Google AdMob** (quando online e ativo) e da **Google Play Billing** exige transparência sobre dados técnicos coletados automaticamente por esses SDKs.

| Pergunta da Play Console | Resposta recomendada |
| --- | --- |
| O app coleta ou compartilha algum dos tipos de dados exigidos? | **Sim** (SDKs de terceiros: Google AdMob para anúncios opcionais e Google Play Billing para compras; e, somente se o usuário ativar manualmente o Cofre na Nuvem opcional, um snapshot de progresso de jogo vinculado a código anônimo `ARC-XXXX-XXXX` + hash `scrypt` do PIN). Nenhum e-mail, nome ou login é coletado. |
| Backup em 3 camadas | **Android Auto Backup** (conta Google do aparelho), **Backup Portátil Offline** (arquivo/código local assinado SHA-256, zero servidor) e **Cofre na Nuvem Opcional** (`VITE_CLOUD_SYNC_URL` / `SYNC_DATA_DIR`, sem dados pessoais). |
| Todos os dados coletados são criptografados em trânsito? | **Sim** (HTTPS/TLS pelos SDKs do Google). |
| O app permite criar conta? | **Não** (100% sem login/conta obrigatória). |
| O usuário pode solicitar exclusão de dados / revogar consentimento? | **Sim** — consentimento revogável em *Perfil → Configurações → Privacidade e Anúncios*, dados locais apagáveis nas configurações do Android/app e suporte em `suporte@milkfeddevs.com`. |
| Tipo: **IDs de dispositivo ou outros IDs** (AdMob) | Coletado: **Sim** (somente online/com anúncio opcional) • Compartilhado: **Sim** (Google AdMob) • Efêmero: Não • Obrigatório: **Não** (usuário pode jogar offline) • Finalidade: Publicidade ou marketing, Prevenção de fraudes e segurança. |
| Tipo: **Atividade no app / Diagnóstico / Falhas** (AdMob SDK) | Coletado: **Sim** (interações básicas de exibição de anúncio/desempenho do SDK) • Obrigatório: **Não** • Finalidade: Análise básica do SDK, Publicidade e prevenção a fraudes. |
| Tipo: **Informações financeiras / Histórico de compras** | Processado pela **Google Play Billing**; a Milkfed Devs **não coleta nem armazena** dados de cartão. Marcar histórico de compras apenas se registrar pedidos em backend próprio. |
| Localização, Contatos, Câmera, Microfone, Fotos, Áudio, Saúde, SMS | **Não coletados.** |

Referência oficial para revisar antes do envio: *Google Play SDK Index → Google Mobile Ads (AdMob) Data Safety disclosure*.

---

## 5. IARC / Classificação Indicativa Livre

Respostas para o questionário IARC na Play Console:

- [ ] **Violência:** Não (apenas abstrações lúdicas de tabuleiro/arcade sem sangue ou dano real).
- [ ] **Linguagem imprópria:** Não.
- [ ] **Conteúdo sexual / Nudez:** Não.
- [ ] **Substâncias controladas (álcool, tabaco, drogas):** Não.
- [ ] **Jogos de azar / Apostas simuladas ou reais:** **Não** (zero apostas, zero cassino real, zero dinheiro real).
- [ ] **Compras no app:** **Sim** (compras digitais opcionais e transparentes via Google Play).
- [ ] **Itens aleatórios pagos (Loot Boxes):** **Não** (todos os pacotes listam os itens exatos entregues).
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

## 7. GitHub Actions Secrets e Variáveis

Configure em **GitHub → Settings → Secrets and variables → Actions**:

| Nome | Tipo | Exemplo / Origem | Obrigatório para `.aab` assinado? |
| --- | --- | --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Secret | Saída Base64 do arquivo `.jks` | **Sim** (sem ele gera `.apk` debug) |
| `ANDROID_KEYSTORE_PASSWORD` | Secret | Senha do keystore definida no `keytool` | **Sim** |
| `ANDROID_KEY_ALIAS` | Secret | Ex.: `milkfed_offline_arcade` | **Sim** |
| `ANDROID_KEY_PASSWORD` | Secret | Senha da chave privada do alias | **Sim** |
| `ADMOB_APP_ID_ANDROID` | Secret/Var | ID real do app no AdMob (`ca-app-pub-...~...`); fallback: `ca-app-pub-3940256099942544~3347511713` | Recomendado (usa ID de teste se vazio) |
| `VITE_ADMOB_REWARDED_ID_ANDROID` | Secret/Var | Bloco Rewarded real (`ca-app-pub-.../...`); fallback: `ca-app-pub-3940256099942544/5224354917` | Recomendado (usa ID de teste se vazio) |
| `VITE_MONETIZATION_MODE` | Variable | `sandbox` (testes) ou `native` (produção Android) | Recomendado (`sandbox` padrão) |
| `VITE_BILLING_PROVIDER` | Variable | `sandbox` (testes) ou `play_billing` (quando ativado) | Recomendado (`sandbox` padrão) |
| `VITE_SUPPORT_EMAIL` | Variable | `suporte@milkfeddevs.com` | Opcional |
| `VITE_CLOUD_SYNC_URL` | Variable | Vazio (desabilitado) ou URL HTTPS do Cofre na Nuvem opcional | Opcional |
| `SYNC_DATA_DIR` | Env (backend) | `./data/vaults` (diretório de persistência dos cofres anônimos) | Opcional (backend) |

> **Atenção:** nunca use IDs reais do AdMob para clicar nos próprios anúncios durante testes. Cadastre seu dispositivo como *Test Device* no console do AdMob ou mantenha os IDs de teste do Google.

---

## 8. Fluxo Closed Testing (12 testadores / 14 dias) → Produção

Para contas pessoais criadas após novembro de 2023 na Google Play Console, a aprovação para Produção exige **Teste Fechado** contínuo:

1. **Publicar páginas legais**
   - [ ] Confirmar que `https://<seu-dominio>/privacy.html` e `https://<seu-dominio>/terms.html` abrem via HTTPS sem erros (status `200`).
   - [ ] Confirmar que `app-ads.txt` está publicado na raiz do domínio do desenvolvedor quando ativar AdMob real.
2. **Gerar build `.aab` assinado**
   - [ ] Sincronizar versão (`node execution/bump_version.mjs major` para `5.0.0` → `versionCode 50000`).
   - [ ] Criar e enviar tag `v5.0.0` (ou disparar `workflow_dispatch` no workflow `.github/workflows/android-build.yml`).
   - [ ] Baixar o artifact `.aab` gerado pelo GitHub Actions.
3. **Configurar Teste Fechado (Closed Testing)**
   - [ ] Criar faixa **Closed testing** e fazer upload do `.aab`.
   - [ ] Adicionar lista com **pelo menos 12 testadores reais** (recomenda-se 15–20 para margem de segurança contra saídas).
   - [ ] Enviar o link de opt-in e confirmar que os **12+ testadores permaneceram inscritos e ativos por 14 dias consecutivos**.
   - [ ] Coletar feedback de instalação, abertura offline, consentimento LGPD, 50 jogos e tela de loja/restauração.
4. **Revisar qualidade antes da Produção**
   - [ ] Analisar **Pre-launch report** (crashes, ANRs, acessibilidade, telas cortadas em 360px/390px/tablets).
   - [ ] Corrigir qualquer erro crítico e subir patch (incrementando `versionCode`).
   - [ ] Validar `Data Safety`, `IARC`, capturas de tela e ícone 512×512 na Play Console.
5. **Solicitar acesso e lançar em Produção**
   - [ ] Após 14 dias completos, responder ao questionário de solicitação de Produção na Play Console (com resumo do feedback recebido e correções aplicadas).
   - [ ] Após aprovação, fazer **rollout gradual**: `10%` → monitorar 48h (Android Vitals) → `25%` → `50%` → `100%`.
