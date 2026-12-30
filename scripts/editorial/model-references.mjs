import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { readGitImage } from './git-image.mjs';

// Never register these sheets in archivedPaths: Astro publishes that entire list.
export function modelReference(models, id) {
  const matches = models.filter(model => model.id === id);
  if (typeof id !== 'string' || !/^K-\d{2}-[A-Z]+$/.test(id) || matches.length !== 1) {
    throw new Error('Unknown or duplicate model ID: ' + id);
  }
  const { referenceImage: file, referenceCommit, referenceSha256 } = matches[0];
  if (file !== 'docs/editorial/models/references/' + id.toLowerCase() + '.png') {
    throw new Error('Invalid reference path for ' + id);
  }
  if (lstatSync(file, { throwIfNoEntry: false })) {
    throw new Error('Local file shadows model reference: ' + file);
  }
  return readGitImage(referenceCommit, file, referenceSha256);
}

export function assertNoPublishedReferences(dir) {
  const { models } = JSON.parse(readFileSync('docs/editorial/models/roster.json', 'utf8'));
  const sheets = new Set(models.map(model => model.referenceSha256));
  for (const file of readdirSync(dir, { recursive: true })) {
    if (!/\.png$/i.test(file)) continue;
    if (basename(file).startsWith('kotatsu-reference-') ||
        sheets.has(createHash('sha256').update(readFileSync(join(dir, file))).digest('hex'))) {
      throw new Error('Editorial reference found in build: ' + file);
    }
  }
}
