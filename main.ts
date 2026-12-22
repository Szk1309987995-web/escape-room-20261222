// The Clockmaker's Study — the program that hands the game in (Node 22, standard library only).
//
// It copies this repository's game/ (the playable escape room, plain static files) and
// screenshots/ (real renders of the game in a browser) to /output, then writes
// /output/dossier.json with the vendored make.fun library, the summary the judge reads.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cp, mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes; the rest refuse
// an entry the scorer would refuse (too many or too large screenshots, too much game).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

async function countTree(dir: string): Promise<{ files: number; bytes: number }> {
  let files = 0;
  let bytes = 0;
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = await countTree(path);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      files += 1;
      bytes += (await stat(path)).size;
    }
  }
  return { files, bytes };
}

async function handIn(): Promise<void> {
  await mkdir(outDir, { recursive: true });
  await cp(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  await mkdir(join(outDir, 'screenshots'), { recursive: true });
  await cp(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

  const gameTree = await countTree(join(outDir, 'game'));
  const shots = (await readdir(join(outDir, 'screenshots')))
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (shots.length < 3 || shots.length > 4) {
    console.error(`main.ts: screenshots/ holds ${shots.length} images; the gate needs 3 or 4.`);
    process.exitCode = 1;
    return;
  }
  console.log(
    `The Clockmaker's Study: ${gameTree.files} game files (${gameTree.bytes} bytes), ` +
      `${shots.length} screenshots: ${shots.join(', ')}`,
  );

  try {
    // The grader runs this program twice and both runs must write the same bytes,
    // so build the dossier twice here and refuse to write a build that is not stable.
    // buildDossier returns a Uint8Array, so compare the bytes, not the objects.
    const first = Buffer.from(buildDossier(outDir, caps));
    const second = Buffer.from(buildDossier(outDir, caps));
    if (!first.equals(second)) {
      console.error('main.ts: buildDossier is not deterministic between two builds; refusing to write.');
      process.exitCode = 1;
      return;
    }
    await writeFile(join(outDir, 'dossier.json'), first);
    console.log(`dossier.json written: ${first.length} bytes (cap ${DOSSIER_MAX_BYTES}).`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error(
      `game/index.html cap is ${INDEX_HTML_MAX_BYTES} bytes; paths cap ${GAME_PATH_MAX_BYTES} bytes; ` +
        `at most ${DOSSIER_MAX_IMAGES} screenshots of ${DOSSIER_MAX_BYTES} bytes each.`,
    );
    process.exitCode = 1;
  }
}

await handIn();
