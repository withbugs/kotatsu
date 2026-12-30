import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readGitImage, verifyImageBytes } from './git-image.mjs';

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
  return verifyImageBytes(url, bytes, images.get(url)?.digest);
}

export function archivedImage(url) {
  if (!images.has(url)) throw new Error('Unknown archive path: ' + url);
  const { commit, digest } = images.get(url);
  return readGitImage(commit, 'public' + url, digest);
}

export function hasImage(url) {
  const present = existsSync(path.join('public', url));
  if (!images.has(url)) return present;
  if (present) throw new Error('Local file shadows archived image: ' + url);
  archivedImage(url);
  return true;
}
