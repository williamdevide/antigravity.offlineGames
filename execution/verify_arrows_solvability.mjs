/**
 * Camada 3 (/execution) — Validação Determinística de Solvabilidade do Jogo 1 (Remova as Setas v2).
 * Testa 100 níveis (25 Fácil 10x10, 25 Médio 15x15, 25 Difícil 20x20, 25 Extra-Difícil 25x25)
 * garantindo 100% de cobertura da grade, linhas pretas e 100% de solvabilidade.
 */

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import os from 'node:os';
import fs from 'node:fs';

const rootDir = path.resolve(import.meta.dirname, '..');
const frontendDir = path.join(rootDir, 'frontend');
const require = createRequire(path.join(frontendDir, 'package.json'));
const esbuild = require('esbuild');

const tmpOut = path.join(os.tmpdir(), 'arrows-engine-v2-verify.mjs');
const engineEntry = path.join(frontendDir, 'src', 'games', 'arrows', 'engine.ts');

await esbuild.build({
  entryPoints: [engineEntry],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: tmpOut,
  logLevel: 'silent',
});

const { ARROW_INK_COLOR, generateArrowsLevel, solveArrows, pointKey, getGridSizeForDifficulty } = await import(
  pathToFileURL(tmpOut).href
);
fs.rmSync(tmpOut, { force: true });

const difficulties = ['easy', 'normal', 'hard', 'extraHard'];
const levelsPerDiff = 25;

let totalChecked = 0;
let totalPassed = 0;
const startTime = performance.now();

console.log('=== Verificação de Solvabilidade & Cobertura 100%: Remova as Setas v2 (100 Níveis) ===');

for (const diff of difficulties) {
  const expectedSize = getGridSizeForDifficulty(diff);
  let diffPassed = 0;
  let totalArrows = 0;
  let totalFree = 0;
  const diffStart = performance.now();

  for (let level = 1; level <= levelsPerDiff; level += 1) {
    totalChecked += 1;
    const data = generateArrowsLevel(diff, level);
    totalArrows += data.arrows.length;
    totalFree += data.initialFreeCount;

    const seen = new Set();
    let hasOverlap = false;
    let allBlack = true;

    for (const arrow of data.arrows) {
      if (arrow.color !== ARROW_INK_COLOR) allBlack = false;
      for (const cell of arrow.cells) {
        const k = pointKey(cell);
        if (seen.has(k)) {
          hasOverlap = true;
          break;
        }
        seen.add(k);
      }
      if (hasOverlap) break;
    }

    const fullCoverage = seen.size === expectedSize * expectedSize;
    const solved = solveArrows(data.arrows, data.cols, data.rows);

    if (
      !hasOverlap &&
      allBlack &&
      fullCoverage &&
      solved.solvable &&
      solved.order.length === data.arrows.length
    ) {
      diffPassed += 1;
      totalPassed += 1;
    } else {
      console.error(
        `[FALHA] diff=${diff} level=${level} cells=${seen.size}/${expectedSize * expectedSize} overlap=${hasOverlap} black=${allBlack} solvable=${solved.solvable}`,
      );
    }
  }

  const avgArrows = (totalArrows / levelsPerDiff).toFixed(1);
  const avgFree = (totalFree / levelsPerDiff).toFixed(1);
  const diffMs = (performance.now() - diffStart).toFixed(0);
  console.log(
    `- ${diff.padEnd(10)} (${expectedSize}x${expectedSize}) | ${diffPassed}/${levelsPerDiff} OK | média ${avgArrows} setas | média ${avgFree} livres iniciais | ${diffMs}ms`,
  );
}

const elapsedMs = (performance.now() - startTime).toFixed(1);
console.log(`Total: ${totalPassed}/${totalChecked} níveis aprovados em ${elapsedMs}ms.`);

if (totalPassed !== totalChecked) {
  process.exit(1);
}
