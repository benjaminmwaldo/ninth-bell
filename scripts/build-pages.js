// Static site: copies the page, client and shared rules into dist/. Every path is relative, so it works under any base.
import { cp, rm, mkdir, writeFile } from 'node:fs/promises';
await rm('dist', { recursive: true, force: true }); await mkdir('dist'); for (const d of ['client', 'shared', 'index.html']) await cp(d, 'dist/' + d, { recursive: true });
await writeFile('dist/.nojekyll', ''); console.log('built dist');
