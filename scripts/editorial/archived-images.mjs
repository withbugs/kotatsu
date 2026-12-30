import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

// Published paths are immutable. The pinned revision is an ancestor of main,
// not a branch tip or a remote download performed by an editorial worker.
const batches = JSON.parse(readFileSync('scripts/editorial/archived-images.json', 'utf8'));
const images = new Map();
for (const { commit, files } of batches) {
  if (!/^[a-f0-9]{40}$/.test(commit)) throw new Error('Invalid image archive revision');
  for (const [url, digest] of Object.entries(files)) {
    if (!/^\/images\/(?:articles\/[a-z0-9-]+-hero|volumes\/\d{3}\/cover)\.png$/.test(url)
        || !/^[a-f0-9]{64}$/.test(digest) || images.has(url)) throw new Error('Invalid archive entry: ' + url);
    images.set(url, { commit, digest });
  }
}
export const archivedPaths = [...images.keys()];

export function verifyImage(url, bytes) {
  if (createHash('sha256').update(bytes).digest('hex') !== images.get(url)?.digest) {
    throw new Error('Archive image checksum mismatch: ' + url);
  }
  return bytes;
}

export function archivedImage(url) {
  if (!images.has(url)) throw new Error('Unknown archive path: ' + url);
  const { commit } = images.get(url);
  let bytes;
  try {
    bytes = execFileSync('git', ['--no-replace-objects', 'cat-file', 'blob', commit + ':public' + url], {
      maxBuffer: 32 * 1024 * 1024, windowsHide: true,
      env: { ...process.env, GIT_NO_LAZY_FETCH: '1' }
    });
  } catch (cause) {
    throw new Error('Missing Git archive for ' + url + '. Use a full clone including ' + commit, { cause });
  }
  return verifyImage(url, bytes);
}

export function hasImage(url) {
  const present = existsSync(path.join('public', url));
  if (!images.has(url)) return present;
  if (present) throw new Error('Local file shadows archived image: ' + url);
  archivedImage(url);
  return true;
}
