import assert from 'node:assert/strict';
import { test } from 'node:test';
import { archivedImage, archivedPaths, hasImage, verifyImage } from '../../scripts/editorial/archived-images.mjs';

test('old issues retain the 24 article images and four covers at the original URLs', () => {
  assert.ok(archivedPaths.filter(p => p.startsWith('/images/articles/')).length >= 24);
  for (const n of ['001', '002', '003', '004']) {
    assert.ok(archivedPaths.includes('/images/volumes/' + n + '/cover.png'));
  }
  assert.equal(new Set(archivedPaths).size, archivedPaths.length);
});

test('read an archived PNG without materializing it in public and reject changed bytes', () => {
  const url = archivedPaths[0];
  const image = archivedImage(url);
  assert.equal(image.subarray(1, 4).toString(), 'PNG');
  image[100] ^= 1;
  assert.throws(() => verifyImage(url, image), /checksum mismatch/);
  assert.equal(hasImage(url), true);
});

test('unknown paths cannot read arbitrary Git objects, and current images are still checked', () => {
  assert.throws(() => archivedImage('/images/../../package.json'), /Unknown archive path/);
  assert.equal(hasImage('/images/volumes/005/cover.png'), true);
  assert.equal(hasImage('/images/articles/missing-hero.png'), false);
});
