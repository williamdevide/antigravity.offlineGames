# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v5.0.0` (Fase 8 concluída — **8/8 fases do roadmap**; pronto para Google Play Store Closed Testing e monetização ética).
- **Status:** **50/50 jogos jogáveis 100% offline** em PWA + projeto **Capacitor 7 Android** (`com.milkfeddevs.offlinearcade`), visual Pocket Arcade Legível (`DESIGN.md` v2.1), compliance LGPD/UMP, CI Android (`.aab`/`.apk`) e sandbox de monetização ética.

## Concluído na Última Sessão (`v5.0.0` — Fase 8: Play Store & Monetização Ética)
1. **Capacitor 7 Android & CI (`.github/workflows/android-build.yml`):**
   - `@capacitor/core@7.6.11`, `app`, `haptics`, `status-bar`, `splash-screen`, `@capacitor-community/admob@7.2.0`; permissões mínimas (`INTERNET`, `ACCESS_NETWORK_STATE`, `VIBRATE`); ícones adaptativos + 11 splash screens via FFmpeg.
   - `build.gradle` com `versionCode 50000`, `versionName "5.0.0"`, `admobAppId` fallback Test ID e `signingConfigs.release` condicional via env vars. `bump_version.mjs` sincroniza `build.gradle` automaticamente.
2. **Monetização Ética em 3 Pilares (`rewardProvider.ts` + `nativeBridge.ts`):**
   - Rewarded Ads opt-in (cooldown `120s`, limites `6` energia / `5` dicas por dia, `Dobrar estrelas` em vitória), Passe VIP (`vip_monthly` R$ 9,90, `vip_annual` R$ 59,90, `vip_lifetime` R$ 39,90) e Kits não-P2W (`pack_founder_kit` R$ 14,90, `pack_stars_100` R$ 4,90, `pack_stars_300` R$ 11,90).
   - `WebSandboxRewardProvider` funcional no web/debug; `NativeRewardProvider` preparado para AdMob real (billing nativo retorna `unavailable` até plugar Google Play Billing).
3. **LGPD/UMP, Políticas & UI:**
   - `privacy.html` e `terms.html` estáticos (zero CDNs, light/dark, Art. 18 LGPD) excluídos do SPA fallback (`navigateFallbackDenylist` no Workbox).
   - `ConsentModal.tsx` (anti-dark-patterns), `TermsModal.tsx` (Seções 5 e 6), `.env.example`, `documentation/PLAY_STORE_CHECKLIST.md`, `EnergyModal`, `HouseShopModal` (`Apoio & Kits`), `GameResultModal`, `SettingsModal`, `ProfileScreen`, `App.tsx` (back button + StatusBar + Splash).
   - `resetProgress()` preserva compras/VIP/consentimento.
4. **QA & Auditoria:** `run_full_qa.mjs` **exit 0** (`30/30` arquivos, `231/231` testes Vitest, PWA `221 entries`, `4423.70 KiB`) + `wdk-auditor-seguranca` (hardening CI aplicado: `permissions: contents: read`, fallbacks `sandbox`/`suporte@milkfeddevs.com`, limpeza de keystore `if: always()`).

## Próximos Passos (Play Console)
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v5.0.0`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`/privacy.html` e `/terms.html` públicos).
- Seguir `documentation/PLAY_STORE_CHECKLIST.md`: gerar Keystore de release, configurar GitHub Secrets, disparar `.github/workflows/android-build.yml`, plugar plugin de Google Play Billing/RevenueCat ao ativar `VITE_MONETIZATION_MODE=native` e subir o `.aab` em Closed Testing (12 testadores / 14 dias).
