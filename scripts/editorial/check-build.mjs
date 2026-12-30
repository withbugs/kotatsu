import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { build } from 'astro';

// The release artifact is built by CI. Never clean an existing worktree's dist.
const parent = realpathSync('.');
const scratch = mkdtempSync(join(parent, '.kotatsu-check-'));
console.log('Local build verification:', scratch);
await build({ outDir: scratch });
if (dirname(scratch) !== parent || realpathSync(scratch) !== scratch) {
  throw new Error('Unexpected verification directory; leaving output in place');
}
rmSync(scratch, { recursive: true });
