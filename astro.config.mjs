import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { archivedImage, archivedPaths, verifyImage } from './scripts/editorial/archived-images.mjs';
import { assertNoPublishedReferences } from './scripts/editorial/model-references.mjs';

const base = '/kotatsu';
const imageArchive = {
  name: 'kotatsu-image-archive',
  hooks: {
    'astro:server:setup': ({ server }) => {
      server.middlewares.use((req, res, next) => {
        const pathname = req.url.split('?')[0];
        const url = pathname.startsWith(base + '/') ? pathname.slice(base.length) : pathname;
        if (!archivedPaths.includes(url)) return next();
        const image = archivedImage(url);
        res.setHeader('Content-Type', 'image/png');
        res.end(image);
      });
    },
    'astro:build:done': ({ dir }) => {
      for (const url of archivedPaths) {
        const dest = join(fileURLToPath(dir), url);
        mkdirSync(dirname(dest), { recursive: true });
        writeFileSync(dest, archivedImage(url), { flag: 'wx' });
        verifyImage(url, readFileSync(dest));
      }
      assertNoPublishedReferences(fileURLToPath(dir));
    }
  }
};

export default defineConfig({
  site: 'https://withbugs.github.io',
  base,
  output: 'static',
  trailingSlash: 'always',
  integrations: [mdx(), imageArchive]
});


