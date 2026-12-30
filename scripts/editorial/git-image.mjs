import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

export function verifyImageBytes(label, bytes, digest) {
  if (createHash('sha256').update(bytes).digest('hex') !== digest) {
    throw new Error('Archive image checksum mismatch: ' + label);
  }
  return bytes;
}

// Callers allowlist the path separately for published images and editorial references.
export function readGitImage(commit, file, digest) {
  if (typeof commit !== 'string' || !/^[a-f0-9]{40}$/.test(commit)) {
    throw new Error('Invalid image archive revision: ' + file);
  }
  let bytes;
  try {
    bytes = execFileSync('git', ['--no-replace-objects', 'cat-file', 'blob', commit + ':' + file], {
      maxBuffer: 32 * 1024 * 1024, windowsHide: true,
      env: { ...process.env, GIT_NO_LAZY_FETCH: '1' }
    });
  } catch (cause) {
    throw new Error('Missing Git archive for ' + file + '. Use a full clone including ' + commit, { cause });
  }
  return verifyImageBytes(file, bytes, digest);
}
