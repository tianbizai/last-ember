// Last Ember — 15 Days in the Wildwood: the hand-in program (Node 22, standard library only).
//
// What it does, in order:
//   1. Preflight: walks game/ and screenshots/ as they sit beside this file and refuses early,
//      with named reasons, anything the scorer would refuse later — a reference in index.html
//      (or in a module it loads) that names no file under game/, a screenshot that is not a
//      PNG/JPEG, is over 256 KiB, or has the wrong shape, a tree too big for the caps.
//   2. Copies game/ and screenshots/ to the output directory ($MAKEFUN_OUTPUT_DIR, or /output
//      in the grader's container).
//   3. Writes dossier.json there with the vendored make.fun library, so the dossier the judge
//      reads is built from exactly the bytes that were handed in.
//
// Run it locally the same way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

// The caps the scorer grades against; kept in one place so preflight and the dossier agree.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const SHOT_MIN_COUNT = 3;
const SHOT_LONG_SIDE_MAX = 1280;
const SHOT_SHORT_SIDE_MIN = 480;

// ---------------------------------------------------------------- preflight

interface TreeCensus {
  files: { rel: string; bytes: number }[];
  totalBytes: number;
  problems: string[];
}

/** Every file under `root`, by path relative to it, with the tree's own rule breaks collected. */
function censusTree(root: string, label: string): TreeCensus {
  const files: { rel: string; bytes: number }[] = [];
  const problems: string[] = [];
  let totalBytes = 0;
  const walk = (rel: string): void => {
    const abs = rel === '' ? root : join(root, rel);
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(childRel) > (caps.game_path_max_bytes ?? 1000)) {
        problems.push(`${label}/${childRel}: path is ${Buffer.byteLength(childRel)} bytes, over the ${caps.game_path_max_bytes}-byte cap`);
      }
      const childAbs = join(root, childRel);
      if (entry.isDirectory()) walk(childRel);
      else if (entry.isFile()) {
        const bytes = lstatSync(childAbs).size;
        files.push({ rel: childRel, bytes });
        totalBytes += bytes;
      } else {
        problems.push(`${label}/${childRel}: not a plain file or directory (links and special files are refused)`);
      }
    }
  };
  walk('');
  return { files, totalBytes, problems };
}

/** The local references a page or module makes: src/href attributes and static import specifiers. */
function referencesIn(text: string): string[] {
  const refs: string[] = [];
  const attr = /(?:src|href)\s*=\s*"([^"]+)"|(?:src|href)\s*=\s*'([^']+)'/g;
  const imp = /(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s*['"]([^'"]+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = attr.exec(text)) !== null) refs.push((m[1] ?? m[2]) as string);
  while ((m = imp.exec(text)) !== null) refs.push((m[1] ?? m[2] ?? m[3]) as string);
  return refs;
}

/** True when `ref`, read from the file at `fromRel` inside game/, names a real file under game/. */
function referenceResolves(ref: string, fromRel: string, known: Set<string>): boolean {
  if (ref.startsWith('data:') || ref.startsWith('#')) return true;
  if (/^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith('//')) return false; // a scheme or host: a network load
  const parts = ref.startsWith('/') ? [] : fromRel.split('/').slice(0, -1);
  for (const seg of ref.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      if (parts.length === 0) return false; // climbs out of game/
      parts.pop();
    } else parts.push(seg);
  }
  return known.has(parts.join('/'));
}

/** Pixel dimensions of a PNG or JPEG, read from its headers; null when it is neither. */
function imageSize(path: string): { width: number; height: number; kind: string } | null {
  const buf = readFileSync(path);
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), kind: 'PNG' };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let off = 2;
    while (off + 9 < buf.length) {
      if (buf[off] !== 0xff) return null;
      const marker = buf[off + 1] as number;
      const len = buf.readUInt16BE(off + 2);
      if (marker >= 0xc0 && marker <= 0xc3) {
        return { width: buf.readUInt16BE(off + 7), height: buf.readUInt16BE(off + 5), kind: 'JPEG' };
      }
      off += 2 + len;
    }
  }
  return null;
}

/** Every reason this entry should not be handed in, gathered before anything is copied. */
function preflight(): string[] {
  const problems: string[] = [];
  if (!existsSync(gameDir)) return ['game/ is missing: the playable game lives there, index.html at its root'];
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing: it is the page the browser opens');

  const census = censusTree(gameDir, 'game');
  problems.push(...census.problems);
  if (census.files.length + 1 > (caps.game_max_files ?? 993)) {
    problems.push(`game/ holds ${census.files.length} files, over the ${caps.game_max_files}-file cap`);
  }
  if (census.totalBytes > (caps.game_max_bytes ?? 50331648)) {
    problems.push(`game/ comes to ${census.totalBytes} bytes, over the ${caps.game_max_bytes}-byte cap`);
  }
  const indexEntry = census.files.find((f) => f.rel === 'index.html');
  if (indexEntry && indexEntry.bytes > 1048576) problems.push(`game/index.html is ${indexEntry.bytes} bytes, over the 1 MiB cap`);

  // References: the page first, then every script/module under game/, each checked against the tree.
  const known = new Set(census.files.map((f) => f.rel));
  for (const file of census.files) {
    if (!/\.(html|js|mjs)$/.test(file.rel)) continue;
    const text = readFileSync(join(gameDir, file.rel), 'utf8');
    for (const ref of referencesIn(text)) {
      if (!referenceResolves(ref, file.rel, known)) {
        problems.push(`game/${file.rel} references "${ref}", which is not a file inside game/`);
      }
    }
  }

  // Screenshots: count, size, format and shape, in the name order the cover is picked by.
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing: it holds the 3 or 4 screenshots of the game');
    return problems;
  }
  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length < SHOT_MIN_COUNT || shots.length > (caps.screenshots?.max ?? 4)) {
    problems.push(`screenshots/ holds ${shots.length} images; the entry takes ${SHOT_MIN_COUNT} to ${caps.screenshots?.max ?? 4}`);
  }
  for (const name of shots) {
    const path = join(shotsDir, name);
    const bytes = lstatSync(path).size;
    if (bytes > (caps.screenshots?.max_bytes ?? 262144)) {
      problems.push(`screenshots/${name} is ${bytes} bytes, over the ${caps.screenshots?.max_bytes}-byte cap`);
      continue;
    }
    const size = imageSize(path);
    if (size === null) {
      problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      continue;
    }
    const longSide = Math.max(size.width, size.height);
    const shortSide = Math.min(size.width, size.height);
    if (longSide > SHOT_LONG_SIDE_MAX || shortSide < SHOT_SHORT_SIDE_MIN) {
      problems.push(`screenshots/${name} is ${size.width}x${size.height}; the long side must be at most ${SHOT_LONG_SIDE_MAX} and the short side at least ${SHOT_SHORT_SIDE_MIN}`);
    }
  }
  return problems;
}

// ---------------------------------------------------------------- hand-in

const problems = preflight();
if (problems.length > 0) {
  console.error(`main.ts: refusing to hand in Last Ember (${problems.length} problem${problems.length === 1 ? '' : 's'}):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
cpSync(gameDir, join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(shotsDir)) cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: handed in game/ and screenshots/; dossier.json is ${Buffer.byteLength(dossier)} bytes`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: buildDossier refused this entry: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
