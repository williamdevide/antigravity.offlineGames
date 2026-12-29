# HANDOFF.md — Offline Arcade Games

## Estado Atual e Versão
- **Versão:** `v5.1.0` (**50/50 jogos offline**, **12 avatares / 12 pets / 8 roupas / 30 móveis HD**, **Clube VIP Anual vs Vitalício** e **Proteção em 3 Camadas na Troca de Celular**).
- **Status:** PWA + **Capacitor 7 Android** (`com.milkfeddevs.offlinearcade`, `versionCode 50100`), Pocket Arcade Legível v2.1, compliance LGPD/UMP, CI Android e Cofre na Nuvem persistente em disco.

## Concluído na Última Sessão (`v5.1.0`)
1. **Cosméticos & Móveis Vetoriais HD (`CosmeticArt.tsx` + `HouseDecorLayer.tsx`):**
   - `12` avatares (+6), `12` pets (+6), `8` roupas (higienizado `"cassino"` em `out-tuxedo`) e `30` móveis (`6`/slot, +14 SVGs explícitos).
   - `AvatarVectorArt` e `PetVectorArt` (Chibi Toy-3D HD, olhos piscando, `^ ^` feliz, postura sentada e caminhada) aplicados na Minha Casa e nos cards de palco radial da Loja.
2. **Diferenciação `vip_annual` vs `vip_lifetime`:**
   - `vip_monthly`: `R$ 9,90/mês` (+3 dicas/dia, 1 Escudo/sem).
   - `vip_annual` (**Clube VIP Anual**): `R$ 49,90/ano` (+5 dicas/dia, 2 Escudos/sem, +200⭐/ano 1×/ano, 3 exclusivos).
   - `vip_lifetime` (**VIP Fundador Vitalício**): `R$ 99,90` único (+3 dicas/dia eternas, Selo Coroa Dourada, 3 exclusivos).
   - Combo `vip_annual` + `vip_lifetime` mantém 6 exclusivos + +5 dicas/dia + 2 Escudos/sem. Bug cosmético da barra de energia da Loja corrigido (`Energia Ilimitada (VIP ativo)`).
3. **Proteção em 3 Camadas na Troca de Celular:**
   - **Android Auto Backup:** `backup_rules.xml`, `data_extraction_rules.xml` e `AndroidManifest.xml` (permissões mínimas preservadas).
   - **Portátil Offline:** `backupService.ts` (arquivo `.arcade-backup.json` e código `ARC1...` com verificação SHA-256 estrita).
   - **Cofre na Nuvem Opcional:** `backend/server.mjs` (`FileBackedSyncService` atômico em `SYNC_DATA_DIR`, `scryptSync` + salt + `timingSafeEqual`, rate limit `429`, `256kb`), `cloudVaultService.ts` (validação SHA-256/schema no restore) e `BackupVaultModal.tsx` (Perfil + Configurações + Back Android).
4. **QA & Segurança:** `run_full_qa.mjs` **exit 0** (`31/31` arquivos, `247/247` testes Vitest, PWA `219 entries`, `4576.41 KiB`) e auditoria `wdk-auditor-seguranca` sem bloqueios (ressalva média mitigada em `cloudVaultService.ts`).

## Próximos Passos (Play Console / Produção)
- Repositório: `https://github.com/williamdevide/antigravity.offlineGames` (`main`, tag `v5.1.0`).
- Produção online: `https://arcade.147.15.2.73.sslip.io` (`/privacy.html` e `/terms.html` públicos).
- Ao ativar o Cofre na Nuvem em produção: rodar `node server.mjs` (não `start:prod`), configurar `VITE_CLOUD_SYNC_URL`, `SYNC_DATA_DIR`, restringir `cors({ origin })` e manter rate limit por IP no proxy reverso.
- Seguir `documentation/PLAY_STORE_CHECKLIST.md` para Keystore, Secrets do GitHub Actions, `.aab` assinado, Google Play Billing real e Closed Testing (12 testadores / 14 dias).
