#!/usr/bin/env node
/**
 * Camada 3 (/execution) — Bump determinístico de versão (MAJOR.MINOR.PATCH).
 * Regra:
 * - major (1º dígito): nova interface e grandes alterações -> zera minor e patch
 * - minor (2º dígito): novos jogos -> zera patch
 * - patch (3º dígito): correções e mudanças dentro dos jogos
 *
 * Sincroniza frontend/package.json, backend/package.json e frontend/src/version.ts.
 * Uso: node execution/bump_version.mjs <major|minor|patch> [--dry-run]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const FRONTEND_PKG = path.join(ROOT_DIR, 'frontend', 'package.json');
const BACKEND_PKG = path.join(ROOT_DIR, 'backend', 'package.json');
const FRONTEND_VERSION_TS = path.join(ROOT_DIR, 'frontend', 'src', 'version.ts');
const ANDROID_BUILD_GRADLE = path.join(ROOT_DIR, 'frontend', 'android', 'app', 'build.gradle');

const VALID_KINDS = new Set(['major', 'minor', 'patch']);

function parseVersion(raw) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(raw).trim());
  if (!match) {
    throw new Error(`Versão inválida "${raw}". Esperado formato X.Y.Z (ex: 1.0.0).`);
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

function computeNextVersion(current, kind) {
  if (kind === 'major') return `${current.major + 1}.0.0`;
  if (kind === 'minor') return `${current.major}.${current.minor + 1}.0`;
  return `${current.major}.${current.minor}.${current.patch + 1}`;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function computeVersionCode(versionStr) {
  const { major, minor, patch } = parseVersion(versionStr);
  return major * 10000 + minor * 100 + patch;
}

function updateAndroidGradleVersion(versionStr) {
  if (!fs.existsSync(ANDROID_BUILD_GRADLE)) return false;
  const content = fs.readFileSync(ANDROID_BUILD_GRADLE, 'utf8');
  const versionCode = computeVersionCode(versionStr);
  const updated = content
    .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
    .replace(/versionName\s+"[^"]+"/, `versionName "${versionStr}"`);
  if (updated !== content) {
    fs.writeFileSync(ANDROID_BUILD_GRADLE, updated, 'utf8');
  }
  return true;
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const positional = args.filter((a) => !a.startsWith('--'));
  const kind = positional[0];

  if (!kind || !VALID_KINDS.has(kind)) {
    console.error('Uso: node execution/bump_version.mjs <major|minor|patch> [--dry-run]');
    process.exit(1);
  }

  const frontPkg = readJson(FRONTEND_PKG);
  const backPkg = readJson(BACKEND_PKG);
  const parsed = parseVersion(frontPkg.version);
  const nextVersion = computeNextVersion(parsed, kind);

  if (dryRun) {
    console.log(`[dry-run] (${kind}) ${frontPkg.version} -> ${nextVersion}`);
    return;
  }

  frontPkg.version = nextVersion;
  backPkg.version = nextVersion;

  writeJson(FRONTEND_PKG, frontPkg);
  writeJson(BACKEND_PKG, backPkg);

  const versionTsContent = [
    '// Versão da plataforma sincronizada automaticamente por execution/bump_version.mjs (MAJOR.MINOR.PATCH)',
    `export const APP_VERSION = '${nextVersion}';`,
    '',
  ].join('\n');
  fs.writeFileSync(FRONTEND_VERSION_TS, versionTsContent, 'utf8');

  const updatedGradle = updateAndroidGradleVersion(nextVersion);

  console.log(`Versão atualizada (${kind}): ${parsed.major}.${parsed.minor}.${parsed.patch} -> ${nextVersion}`);
  const synced = [
    'frontend/package.json',
    'backend/package.json',
    'frontend/src/version.ts',
    ...(updatedGradle ? ['frontend/android/app/build.gradle'] : []),
  ];
  console.log(`Arquivos sincronizados: ${synced.join(', ')}`);
}

try {
  main();
} catch (err) {
  console.error('Erro ao atualizar versão:', err instanceof Error ? err.message : err);
  process.exit(1);
}
