// When the Mountain Calls — hand-in program (Node 22, standard library only).
//
// It hands the entry in: it copies this repository's game/ (plain static
// files: game/index.html opens in desktop Chrome and plays with no network
// request) and screenshots/ (four real renders of the game's own code) into
// the output directory, then writes output/dossier.json with the make.fun
// game library vendored under vendor/. The output directory comes from
// MAKEFUN_OUTPUT_DIR and defaults to /output; the program only ever
// creates directories and copies files into it, never deletes anything.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps (best-game-01's gate.json): the text cap shapes the
// dossier's bytes; the rest refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  cpSync(src, dst, { recursive: true });
}

function countEntries(dir: string): number {
  let n = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    n += 1;
    if (lstatSync(p).isDirectory()) n += countEntries(p);
  }
  return n;
}

function totalBytes(dir: string): number {
  let n = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (lstatSync(p).isDirectory()) n += totalBytes(p);
    else n += statSync(p).size;
  }
  return n;
}

// A short local diagnosis when buildDossier refuses the entry: each line
// names the cap a file or folder is over, so the fix is visible at once.
function diagnose(root: string, caps: DossierCaps): string[] {
  const lines: string[] = [];
  const gameDir = join(root, 'game');
  const shotDir = join(root, 'screenshots');
  if (existsSync(gameDir)) {
    const files = countEntries(gameDir);
    if (caps.game_max_files !== undefined && files > caps.game_max_files) {
      lines.push(`dossier cap: game/ has ${files} entries, over ${caps.game_max_files}`);
    }
    const bytes = totalBytes(gameDir);
    if (caps.game_max_bytes !== undefined && bytes > caps.game_max_bytes) {
      lines.push(`dossier cap: game/ is ${bytes} bytes, over ${caps.game_max_bytes}`);
    }
    const index = join(gameDir, 'index.html');
    if (existsSync(index) && statSync(index).size > 1048576) {
      lines.push(`dossier cap: game/index.html is over 1 MiB`);
    }
  }
  if (existsSync(shotDir)) {
    for (const name of readdirSync(shotDir)) {
      if (name.startsWith('.')) continue;
      const size = statSync(join(shotDir, name)).size;
      if (caps.screenshots !== undefined && size > caps.screenshots.max_bytes) {
        lines.push(`dossier cap: screenshots/${name} is ${size} bytes, over ${caps.screenshots.max_bytes}`);
      }
    }
  }
  return lines;
}

mkdirSync(outDir, { recursive: true });
copyTree(join(repoRoot, 'game'), join(outDir, 'game'));
if (existsSync(join(repoRoot, 'screenshots'))) {
  copyTree(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier: ${err.message} (limit: ${err.limit ?? 'unknown'})`);
  for (const line of diagnose(outDir, caps)) console.error(line);
  process.exitCode = 1;
}
