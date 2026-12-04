// Starlight Cartographer — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library, exactly as the
// gate expects. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program runs twice and both runs must write the same bytes: it writes
// nothing but the copies and the dossier, so they do.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readFileSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's own caps: only text_max_bytes shapes the dossier's bytes; the
// rest refuse an entry the scorer would refuse (too many or too large
// screenshots, too many game files, game/ too large, a path too long).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Local preflight: the same caps the gate checks, every violation at once.
// buildDossier stops at its first refusal and never checks screenshot
// dimensions, so these run first and refuse before any dossier is written.
const violations = localViolations(out, caps);
if (violations.length > 0) {
  console.error([
    `main.ts: no dossier.json written: local checks refuse this entry (${violations.length} reason${violations.length === 1 ? '' : 's'}):`,
    ...violations.map((line) => `  ${line}`),
  ].join('\n'));
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}

// ---- local preflight -------------------------------------------------------
// This walk checks the same caps the gate checks and lists every violation,
// so a local run names all of them at once — including the screenshot
// dimensions, which buildDossier itself never checks.

function listTree(root: string): { path: string; bytes: number; dir: boolean }[] {
  const found: { path: string; bytes: number; dir: boolean }[] = [];
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const dirPath = rel === '' ? root : join(root, rel);
    let entries;
    try {
      entries = readdirSync(dirPath, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      const st = lstatSync(join(root, path));
      if (st.isDirectory()) {
        found.push({ path, bytes: 0, dir: true });
        stack.push(path);
      } else {
        found.push({ path, bytes: st.size, dir: false });
      }
    }
  }
  return found;
}

function localViolations(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const gameRoot = join(dir, 'game');
  const tree = listTree(gameRoot);
  const files = tree.filter((f) => !f.dir);
  if (tree.length > caps.game_max_files) {
    found.push(`dossier cap: game/ has ${n(tree.length)} files and directories (max ${n(caps.game_max_files)})`);
  }
  const total = files.reduce((sum, f) => sum + f.bytes, 0);
  if (total > caps.game_max_bytes) {
    found.push(`dossier cap: game/'s files come to ${n(total)} bytes (max ${n(caps.game_max_bytes)})`);
  }
  for (const f of tree) {
    if (Buffer.byteLength(f.path) > GAME_PATH_MAX_BYTES) {
      found.push(`dossier cap: game/${f.path} is a path of ${n(Buffer.byteLength(f.path))} bytes (max ${n(GAME_PATH_MAX_BYTES)})`);
    }
    if (!f.dir) {
      const st = lstatSync(join(gameRoot, f.path));
      if (!st.isFile()) found.push(`dossier: game/${f.path} is a symbolic link or special file`);
    }
  }
  const index = files.find((f) => f.path === 'index.html');
  if (!index) found.push('dossier: game/index.html is missing');
  else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: game/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory');
  }
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
  if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)})`);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      continue;
    }
    // The gate also caps image dimensions (long side at most 1280, short
    // side at least 480): read them from the PNG header or the JPEG frame.
    const size = shotDimensions(path, head.equals(png));
    if (size) {
      const longSide = Math.max(size.width, size.height);
      const shortSide = Math.min(size.width, size.height);
      if (longSide > 1280) found.push(`dossier cap: screenshots/${name} is ${size.width}x${size.height} (long side max 1280)`);
      if (shortSide < 480) found.push(`dossier cap: screenshots/${name} is ${size.width}x${size.height} (short side min 480)`);
    } else {
      found.push(`dossier: screenshots/${name}: its dimensions could not be read`);
    }
  }
  return found;
}

// Pixel dimensions of a PNG (from its IHDR chunk) or a JPEG (from its first
// start-of-frame marker), or null when the header does not parse.
function shotDimensions(path: string, isPng: boolean): { width: number; height: number } | null {
  let buf: Buffer;
  try {
    buf = readFileSync(path);
  } catch {
    return null;
  }
  if (isPng) {
    if (buf.length < 24) return null;
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}
