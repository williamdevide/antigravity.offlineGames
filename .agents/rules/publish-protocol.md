---
name: publish-protocol
version: 1.0.0
priority: P0
trigger: always_on
---

# Protocolo Permanente de Publicação, Versionamento, GitHub e `vmoracle`

> Regra permanente (P0). Executar obrigatoriamente **sempre que o usuário pedir para publicar o projeto**.

## 1. Regra de Versionamento Semântico (`MAJOR.MINOR.PATCH`)

O número de versão (`X.Y.Z`) segue estritamente esta semântica:

- **`1º dígito` (`major`, ex. `1.2.3 → 2.0.0`):** Nova interface e grandes alterações estruturais/visuais na plataforma (zera `minor` e `patch`).
- **`2º dígito` (`minor`, ex. `1.2.3 → 1.3.0`):** Novos jogos adicionados à suíte (zera `patch`).
- **`3º dígito` (`patch`, ex. `1.2.3 → 1.2.4`):** Correções de bugs, melhorias de jogabilidade e mudanças dentro dos jogos existentes.

### Sincronização Obrigatória
Sempre atualizar a versão usando o script determinístico antes do commit de publicação:

```bash
node execution/bump_version.mjs <major|minor|patch>
```

Esse script mantém sincronizados:
- `frontend/package.json`
- `backend/package.json`
- `frontend/src/version.ts` (`APP_VERSION`)

## 2. QA Pré-Publicação

Antes de qualquer commit ou push de release, executar e aprovar com código `0`:

```bash
node execution/run_full_qa.mjs
```

## 3. Subida para o GitHub (`origin`)

1. Conferir `git status` e branch atual. Se o repositório Git ou o remote `origin` ainda não estiver configurado, confirmar a URL do repositório com o usuário antes do primeiro push.
2. Commitar todas as alterações incluindo a nova versão (`release: vX.Y.Z`) e criar tag anotada ou leve `vX.Y.Z`.
3. Enviar commits e tags para o GitHub (`git push origin <branch> --tags`).

## 4. Verificação de Paridade e Atualização na `vmoracle`

Após o push para o GitHub, conectar via alias SSH `vmoracle` (definido em `~/.ssh/config`):

1. Na primeira publicação, confirmar com o usuário a pasta de deploy e o serviço na `vmoracle` (registrando o caminho não-sensível em `directives/04-publicacao-versionamento.md`).
2. Verificar se a `vmoracle` está idêntica ao GitHub/local (comparar `git rev-parse HEAD`, `git status -sb` e versão/build publicado).
3. Se houver diferença, atualizar tudo na VM (`git fetch && git pull`, instalar dependências se houve mudança em lockfile, rodar build de produção e reiniciar/recarregar o serviço web/processo).
4. Validar pós-deploy que a versão e os arquivos em execução na `vmoracle` correspondem exatamente a `vX.Y.Z`.

## 5. Segurança

- Nunca salvar senhas, tokens, chaves privadas ou segredos em arquivos do repositório ou diretivas; utilizar exclusivamente credenciais configuradas do Git e `~/.ssh/config`.
