import assert from 'node:assert/strict';
import { existsSync, linkSync, lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { archivedImage } from '../../scripts/editorial/archived-images.mjs';
import { inspectionCopy } from '../../scripts/editorial/inspect-archived-image.mjs';
import { assertNoPublishedReferences, modelReference } from '../../scripts/editorial/model-references.mjs';

const { models } = JSON.parse(readFileSync('docs/editorial/models/roster.json', 'utf8'));
const first = models[0];

test('original sheets resolve from history only, outside the public archive', () => {
  assert.ok(models.length >= 6);
  for (const model of models) {
    const bytes = modelReference(models, model.id);
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    assert.equal(existsSync(model.referenceImage), false);
    assert.throws(() => archivedImage('/' + model.referenceImage), /Unknown archive path/);
  }
});

test('reject invalid IDs, paths, pins and mismatched sheets', () => {
  const changed = patch => modelReference([{ ...first, ...patch }], first.id);
  assert.throws(() => modelReference(models, '../K-01-NAO'), /model ID/);
  assert.throws(() => modelReference([first, first], first.id), /duplicate/);
  assert.throws(() => changed({ referenceImage: models[1].referenceImage }), /path/);
  assert.throws(() => changed({ referenceCommit: 'HEAD' }), /revision/);
  assert.throws(() => changed({ referenceSha256: models[1].referenceSha256 }), /checksum mismatch/);
});

function makeRoot(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kotatsu-sheet-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('inspection copies are isolated, verified on reuse and never overwritten', t => {
  const left = makeRoot(t);
  const right = makeRoot(t);
  const bytes = Buffer.from('inspection fixture');
  const a = inspectionCopy(bytes, left);
  const b = inspectionCopy(bytes, right);
  assert.equal(lstatSync(a).nlink, 1);
  assert.equal(lstatSync(b).nlink, 1);
  assert.equal(inspectionCopy(bytes, left), a);
  assert.equal(existsSync(join(left, '.astro')), false);
  assert.equal(readdirSync(join(left, '.kotatsu-references')).length, 1);
  writeFileSync(a, 'changed');
  assert.throws(() => inspectionCopy(bytes, left), /checksum mismatch/);
  assert.equal(readFileSync(a, 'utf8'), 'changed');
  assert.ok(readFileSync(b).equals(bytes));
});

test('refuse to reuse an inspection file linked elsewhere', t => {
  const dir = makeRoot(t);
  const bytes = Buffer.from('test fixture');
  const file = inspectionCopy(bytes, dir);
  try {
    linkSync(file, join(dir, 'other-name.png'));
  } catch (error) {
    if (process.platform === 'win32' && error.code === 'EPERM') return t.skip('Sandbox denies hard link creation');
    throw error;
  }
  assert.throws(() => inspectionCopy(bytes, dir), /shared reference/);
});

test('build rejects stray inspection copies and renamed roster PNGs', t => {
  const inspection = makeRoot(t);
  inspectionCopy(Buffer.from('unpublished'), inspection);
  assert.throws(() => assertNoPublishedReferences(inspection), /reference found in build/);
  const site = makeRoot(t);
  writeFileSync(join(site, 'cover.png'), Buffer.from('not a reference'));
  assertNoPublishedReferences(site);
  writeFileSync(join(site, 'cover.png'), modelReference(models, first.id));
  assert.throws(() => assertNoPublishedReferences(site), /reference found in build/);
});
