# Diretiva 01 — Arquitetura da Suíte Offline Arcade

## 1. Visão Geral
A suíte **Offline Arcade** é uma Progressive Web App (PWA) 100% offline-first, mobile-first, projetada para rodar a 60fps em dispositivos móveis (`360x800`, `390x844` e superiores) sem rolagem vertical ou horizontal indesejada (`100dvh`, `overscroll-behavior: none`).

## 2. Arquitetura de 3 Camadas (Agente Orquestrador)
- **Camada 1 (`/directives`)**: Procedimentos Operacionais Padrão (SOPs) definindo arquitetura, regras dos motores e protocolo de QA.
- **Camada 2 (Orquestração IA)**: Interpreta as diretivas, coordena o desenvolvimento modular dos jogos e executa autorrecuperação em caso de falhas.
- **Camada 3 (`/execution`)**: Scripts determinísticos em Node.js para verificação de solvabilidade e QA completo.

## 3. Estrutura do Repositório
- `/frontend`: Aplicação React + Vite + TypeScript + Tailwind CSS + Framer Motion + Zustand + `vite-plugin-pwa`.
- `/backend`: Camada Node.js/Express extensível com contrato `ISyncService` pronto para plugar Firebase Auth/Firestore sem bloquear o modo offline.
- `/documentation`: `promptHistory.md` e `architecture.md`.
- `/directives` e `/execution`: SOPs e ferramentas determinísticas.

## 4. Princípios de UX & Persistência
- Tema padrão **Arcade Clean Moderno** (claro tátil vibrante) com toggle persistente para modo escuro (`.dark`).
- Persistência em `localStorage` via Zustand (`offline-arcade-storage-v1`) salvando progresso por jogo e dificuldade (`easy`, `normal`, `hard`), estrelas, recordes e preferências de som/vibração/regras.
- Áudio procedural via Web Audio API (sem assets pesados externos) e feedback tátil via `navigator.vibrate`.
