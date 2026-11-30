# Diretiva 04 — Publicação, Versionamento Semântico, GitHub e `vmoracle`

SOP permanente (Camada 1 — `/directives`) acionada sempre que o usuário solicitar **publicar o projeto**.

---

## 1. Regra de Versão (`X.Y.Z`)

| Dígito | Comando | Quando incrementar | Exemplo |
| :--- | :--- | :--- | :--- |
| **1º (`major`)** | `node execution/bump_version.mjs major` | Nova interface e grandes alterações na plataforma (zera `minor` e `patch`) | `1.2.3 → 2.0.0` |
| **2º (`minor`)** | `node execution/bump_version.mjs minor` | Inclusão de novos jogos na suíte (zera `patch`) | `1.2.3 → 1.3.0` |
| **3º (`patch`)** | `node execution/bump_version.mjs patch` | Correções e mudanças dentro dos jogos existentes | `1.2.3 → 1.2.4` |

### Arquivos Sincronizados Automaticamente
- `frontend/package.json` (`version`)
- `backend/package.json` (`version`)
- `frontend/src/version.ts` (`APP_VERSION`)

> Para simular sem alterar arquivos, execute `node execution/bump_version.mjs <major|minor|patch> --dry-run`.

---

## 2. Checklist Obrigatório de Publicação

1. **Incrementar versão:** Rodar `node execution/bump_version.mjs <major|minor|patch>`.
2. **Validar QA:** Rodar `node execution/run_full_qa.mjs` e confirmar código de saída `0` (Typecheck, Vitest, solvabilidade e build PWA).
3. **Subir para o GitHub (`origin`):**
   - Garantir repositório Git inicializado e remote `origin` apontando para o repositório oficial no GitHub (confirmar com o usuário caso ainda não exista).
   - Realizar `git add`, `git commit -m "chore(release): vX.Y.Z"`, `git tag vX.Y.Z` e `git push origin <branch> --tags`.
4. **Verificar paridade e atualizar na `vmoracle`:**
   - Conectar via `ssh vmoracle` (usando `~/.ssh/config`).
   - Comparar o commit remoto na `vmoracle` (`git rev-parse HEAD`) e a versão em produção com o commit enviado ao GitHub.
   - Se estiver divergente ou desatualizado: executar `git pull`, reinstalar dependências quando necessário (`npm ci` / `npm install`), refazer o build de produção (`npm run build`) e reiniciar/recarregar o serviço correspondente.
   - Confirmar ao final que o servidor `vmoracle` está executando exatamente o mesmo commit e versão `vX.Y.Z` publicados no GitHub.

---

## 3. Destinos Conhecidos (Sem Segredos)

| Alvo | Identificador | Observação |
| :--- | :--- | :--- |
| **GitHub** | Remote `origin` (`antigravity.offlineGames`) | Branch `main`, repositório público criado via `github-local` |
| **VM Remota** | Alias SSH `vmoracle` (`~/.ssh/config` → `ubuntu@147.15.2.73`) | Pasta `/var/www/projects/arcade`, Caddy `/etc/caddy/sites.d/arcade.caddy`, URL `https://arcade.147.15.2.73.sslip.io`, reload `sudo systemctl reload caddy` |
