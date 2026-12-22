// Sunset Sprocket GP — make.fun entrypoint.
//
// Copies the static game (game/) and the screenshot renders (screenshots/)
// that sit beside this file into the output directory, then writes
// dossier.json describing exactly what was handed in, using the kit's
// vendored dossier builder so the bytes match the scorer's own build.
//
// The output directory itself is never removed, recreated or chmodded:
// in the grader it is a mounted volume owned by another user, so touching
// the directory entry fails. We only create it if missing (recursive
// mkdir is a no-op when it already exists) and write files inside it.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps handed to the dossier builder: exactly the limits the scorer uses,
// so this program refuses precisely what the scorer would refuse.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const src = join(here, name);
  if (!existsSync(src)) {
    throw new DossierError(`missing ${name}/ beside main.ts`);
  }
  cpSync(src, join(outDir, name), { recursive: true, force: true });
}

function main(): void {
  // Fail loudly before copying anything if the entry is incomplete:
  // the game must open from game/index.html and carry its screenshots.
  if (!existsSync(join(here, 'game', 'index.html'))) {
    throw new DossierError('game/index.html is missing — nothing playable to hand in');
  }
  mkdirSync(outDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  const dossier = buildDossier(outDir, CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier, { mode: 0o644 });
  console.log(`Sunset Sprocket GP: game + screenshots copied to ${outDir}`);
  console.log(`dossier.json written (${dossier.length} bytes)`);
  console.log('Open game/index.html in Chrome, or run: node serve.ts');
}

try {
  main();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
  } else {
    console.error(err instanceof Error ? err.message : String(err));
  }
  process.exitCode = 1;
}
