import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { archivedImage } from './archived-images.mjs';
import { modelReference } from './model-references.mjs';
import { verifyImageBytes } from './git-image.mjs';

// Sandbox temp directories can disappear, and Astro can stage external builds in .astro.
export function inspectionCopy(bytes, worktree = '.') {
  const digest = createHash('sha256').update(bytes).digest('hex');
  const dir = join(realpathSync(worktree), '.kotatsu-references');
  mkdirSync(dir, { recursive: true });
  if (realpathSync(dir) !== dir || !lstatSync(dir).isDirectory()) throw new Error('Unexpected reference directory');
  const dest = join(dir, 'kotatsu-reference-' + digest + '.png');
  try {
    writeFileSync(dest, bytes, { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const info = lstatSync(dest);
  if (!info.isFile() || info.nlink !== 1) throw new Error('Unexpected or shared reference path');
  verifyImageBytes(dest, readFileSync(dest), digest);
  return dest;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [source, id] = process.argv.slice(2);
  const bytes = source === '--model'
    ? modelReference(JSON.parse(readFileSync('docs/editorial/models/roster.json', 'utf8')).models, id)
    : archivedImage(source);
  console.log(inspectionCopy(bytes));
}
