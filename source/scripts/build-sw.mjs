// Erzeugt ../sw.js mit einer Liste aller Dateien des Spiels (Precache für den Offline-Betrieb).
// Der Cache-Name enthält einen Hash über alle Inhalte: Jede Änderung ergibt automatisch ein Update.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const INCLUDE_DIRS = ['app', 'assets', 'css', 'js', 'vendor'];
const INCLUDE_FILES = ['index.html', 'manifest.webmanifest'];
const SKIP = [/\.md$/i, /(^|\/)\./, /renderer3d\.js$/];

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = [
  ...INCLUDE_FILES.map((f) => join(root, f)),
  ...INCLUDE_DIRS.flatMap((d) => { try { return walk(join(root, d)); } catch { return []; } }),
]
  .map((p) => relative(root, p).split(sep).join('/'))
  .filter((f) => !SKIP.some((r) => r.test(f)))
  .sort();

const hash = createHash('sha256');
for (const f of files) { hash.update(f); hash.update(readFileSync(join(root, f))); }
const version = hash.digest('hex').slice(0, 12);
const tpl = readFileSync(new URL('./sw.template.js', import.meta.url), 'utf8');
const out = tpl.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(['./', ...files], null, 0));
writeFileSync(join(root, 'sw.js'), out);
const size = files.reduce((s, f) => s + statSync(join(root, f)).size, 0);
console.log(`sw.js geschrieben: ${files.length} Dateien, ${(size / 1048576).toFixed(1)} MB, Version ${version}`);
