// Entry bundler for Pebble Memory Curling (make.fun best-curling-game-20261228-2125).
// Copies game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output) and builds dossier.json.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const projectDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function stageDirectory(name: 'game' | 'screenshots'): void {
  const src = join(projectDir, name);
  const dst = join(outputDir, name);
  mkdirSync(dst, { recursive: true });
  if (existsSync(src)) {
    cpSync(src, dst, { recursive: true, force: true });
  }
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  stageDirectory('game');
  stageDirectory('screenshots');

  try {
    const dossierBytes = buildDossier(outputDir, DOSSIER_CAPS);
    const dossierPath = join(outputDir, 'dossier.json');
    writeFileSync(dossierPath, dossierBytes);
    console.log(`main.ts: wrote ${dossierPath} (${dossierBytes.byteLength.toLocaleString('en-US')} bytes)`);
  } catch (error) {
    if (error instanceof DossierError) {
      const limitTag = error.limit ? ` [limit: ${error.limit}]` : '';
      console.error(`main.ts: buildDossier refused entry${limitTag}: ${error.message}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

main();
