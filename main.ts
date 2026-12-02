// LUMEN BLOOM hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ to the output directory and
// writes dossier.json with the vendored make.fun library. The grader runs this
// twice with /output as the target; locally MAKEFUN_OUTPUT_DIR stands in for it:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DossierError, buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's caps: 160 KiB of dossier text, at most 4 screenshots of 256 KiB,
// at most 993 game entries and 48 MiB of game files, paths up to 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(describeRefusal(outputDir, err));
  process.exitCode = 1;
}

// A short local diagnosis for the common refusals, so a failed run says what to fix.
function describeRefusal(dir: string, err: Error): string {
  const notes: string[] = [`main.ts: no dossier.json written: ${err.message}`];
  const gameDir = join(dir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    notes.push('  game/index.html is missing');
  }
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    notes.push('  screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    notes.push(`  screenshots/ holds ${shots.length} file(s): ${shots.join(', ') || '(none)'}`);
    for (const name of shots) {
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > caps.screenshots!.max_bytes!) {
        notes.push(`  screenshots/${name} is ${bytes} bytes, over the ${caps.screenshots!.max_bytes} cap`);
      }
    }
  }
  return notes.join('\n');
}
