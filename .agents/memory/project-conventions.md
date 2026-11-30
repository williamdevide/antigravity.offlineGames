---
type: project
created: 2026-05-25
updated: 2026-07-12
---

# Project Conventions

## Git Workflow
- Always create a new dedicated branch for major code changes.
- Branch name format should follow: `feature/[task-slug]` or `fix/[bug-slug]`.

## Supported AI platforms (AG Kit)
- AG Kit **only supports Gemini CLI and Google Antigravity**.
- Do not claim compatibility with Claude Code, Cursor, Copilot, Windsurf, or other assistants unless the user explicitly expands scope.
- Copy on the website, docs, FAQ, README, and marketing should describe AG Kit as a toolkit for Gemini CLI / Antigravity-style agent setups.

## Release & Publish Workflow (Permanent)
- Trigger: Whenever the user asks to **publish** the project, follow `.agents/rules/publish-protocol.md` and `directives/04-publicacao-versionamento.md`.
- Versioning (`X.Y.Z` via `node execution/bump_version.mjs <major|minor|patch>`):
  - `1` (`major`): new UI / major architectural changes (resets minor & patch to `0`).
  - `2` (`minor`): new games added (resets patch to `0`).
  - `3` (`patch`): fixes and changes inside games.
- Targets: Sync version across `frontend/package.json`, `backend/package.json`, and `frontend/src/version.ts`, pass `node execution/run_full_qa.mjs`, push commit + tag to GitHub (`origin`), then connect to SSH alias `vmoracle` to verify parity with GitHub and update/rebuild/reload everything until identical.
