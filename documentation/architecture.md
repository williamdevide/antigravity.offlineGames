# Arquitetura da Suíte Offline Arcade

## 1. Visão de 3 Camadas
- **Camada 1 (`/directives`)**: SOPs de arquitetura, regras dos jogos e protocolo de QA.
- **Camada 2 (Orquestração)**: Coordenação do desenvolvimento e autorrecuperação.
- **Camada 3 (`/execution`)**: Scripts Node.js determinísticos (`verify_arrows_solvability.mjs`, `run_full_qa.mjs`).

## 2. Frontend (`/frontend`)
- **Framework**: React 19 + Vite + TypeScript estrito.
- **Estilo**: Tailwind CSS v4 (`@custom-variant dark` para alternância claro/escuro) + Framer Motion.
- **Estado & Persistência**: Zustand com `persist` em `localStorage` (`offline-arcade-storage-v1`).
- **PWA**: `vite-plugin-pwa` com Workbox para funcionamento 100% offline.
- **Motores Desacoplados (`/frontend/src/games/*`)**:
  - `arrows/engine.ts`: Geração construtiva reversa + raycast em grid + solver exato.
  - `battleship/engine.ts` e `ai.ts`: Frota dinâmica, tiro extra e IA em 3 níveis (Aleatório, Caça Adjacente, Mapa de Calor).
  - `spider/engine.ts`: Spider Mobile Rápido (8 colunas, 52 cartas, Tap-to-Move + Drag-and-Drop + Undo).
  - `soccer/physics.ts`, `ai.ts` e `teams.ts`: Física 2D sub-stepped (`1/120s`), controle Slingshot, Campanha 1P e 2P Local.

## 3. Backend Extensível (`/backend`)
- Servidor Express + TypeScript com contrato `ISyncService` preparado para futura integração com Firebase Auth e Cloud Firestore sem impactar a operação offline-first.
