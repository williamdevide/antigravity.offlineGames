# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v5.1.4` (`versionCode 50104`, `com.milkfeddevs.offlinearcade`) — **50/50 jogos offline** em Teste Interno (ativo) e Teste Fechado (em análise) na Google Play Console.
- **Status:** PWA + **Capacitor 7 Android** (`targetSdk 36`, `compileSdk 36`, `minSdk 24`, `AD_ID` removido, `debugSymbolLevel 'FULL'`, `launchAutoHide: true`, plugins empacotados corretamente sem `@vite-ignore`), modo `store_free` ativo e e-mail oficial `williamdevide@gmail.com`.

## Concluído nesta Sessão (`v5.1.1`)
1. **Blindagem Play Store (`store_free`):** `StoreFreeRewardProvider`, `isStoreFreeMode()` e UI limpa sem preços em `R$`, anúncios, badge sandbox ou consentimento AdMob em `EnergyModal`, `HouseShopModal`, `ConsentModal`, `SettingsModal`, `GameResultModal`, `ProfileScreen`, `BackupVaultModal` e `App.tsx`.
2. **Android & CI/CD:** `tools:node="remove"` em `AD_ID`, `ndk { debugSymbolLevel 'FULL' }`, `.github/workflows/android-build.yml` com default `store_free` + upload condicional `r0adkll/upload-google-play@v1`, e 4 secrets `ANDROID_KEYSTORE_*` configurados no GitHub Actions.
3. **Compliance & Assets:** `privacy.html`, `terms.html`, modais e `PLAY_STORE_CHECKLIST.md` atualizados para `williamdevide@gmail.com`; `icon-512x512.png`, `feature-graphic-1024x500.png` e 6 screenshots `1080×1920` em `documentation/play-store/`.

## Decisões Técnicas Relevantes
- 1º envio na Play Console em modo **100% gratuito (`store_free`)** para aprovação rápida; catálogo de 6 SKUs / AdMob preservado para evolução futura (Fase 8.2).
- Upload Keystore `.jks` gerada **fora do repositório** (`C:\Users\Aluno\.android-keys\`) — usuário deve copiar para cofre pessoal.

## Próximos Passos Imediatos
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v5.1.1`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`/privacy.html` e `/terms.html` públicos).
- Acompanhar build `.aab` assinado `v5.1.1` no GitHub Actions, validar com `jarsigner`, e publicar na **Google Play Console** (Teste Interno + Teste Fechado).
