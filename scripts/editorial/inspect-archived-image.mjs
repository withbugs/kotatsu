import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { archivedImage, verifyImage } from './archived-images.mjs';

// Sandbox temp directories can disappear before the separate inspection step.
const url = process.argv[2];
const bytes = archivedImage(url);
const digest = createHash('sha256').update(bytes).digest('hex');
const dir = join(realpathSync('.'), '.astro');
mkdirSync(dir, { recursive: true });
if (realpathSync(dir) !== dir) throw new Error('Unexpected reference directory');
const dest = join(dir, 'kotatsu-reference-' + digest + '.png');
try {
  writeFileSync(dest, bytes, { flag: 'wx', mode: 0o600 });
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
}
if (!lstatSync(dest).isFile()) throw new Error('Unexpected archive reference path');
verifyImage(url, readFileSync(dest));
console.log(dest);
