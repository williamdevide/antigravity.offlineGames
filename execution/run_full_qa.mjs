/**
 * Camada 3 (/execution) — Orquestrador Determinístico de QA Completo.
 * Executa typecheck (backend + frontend), testes Vitest, verificação de 150 níveis e build PWA.
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const frontendDir = path.join(rootDir, 'frontend');
const backendDir = path.join(rootDir, 'backend');

function runStep(label, command, cwd) {
  console.log(`\n▶ ${label}...`);
  execSync(command, { cwd, stdio: 'inherit' });
}

try {
  runStep('Backend TypeScript Check', 'npm run typecheck', backendDir);
  runStep('Frontend TypeScript Check', 'npm run typecheck', frontendDir);
  runStep('Testes Unitários (Vitest)', 'npm run test', frontendDir);
  runStep('Solvabilidade Remova as Setas (100 níveis 10x10-25x25)', 'node execution/verify_arrows_solvability.mjs', rootDir);
  runStep('Build de Produção PWA (Vite)', 'npm run build', frontendDir);

  const distDir = path.join(frontendDir, 'dist');
  const requiredArtifacts = ['index.html', 'manifest.webmanifest', 'sw.js'];
  for (const file of requiredArtifacts) {
    const full = path.join(distDir, file);
    if (!fs.existsSync(full)) {
      throw new Error(`Artefato PWA obrigatório ausente após build: ${full}`);
    }
  }

  console.log('\n✅ QA COMPLETO APROVADO! Todos os checks e artefatos PWA foram validados.');
} catch (err) {
  console.error('\n❌ QA FALHOU:', err instanceof Error ? err.message : err);
  process.exit(1);
}
