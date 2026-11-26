// Static production build: copies only the browser app into dist/ for Netlify.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, 'dist');
const ENTRIES = ['index.html', 'src', 'styles'];

await fs.rm(dist, { recursive: true, force: true });
await fs.mkdir(dist, { recursive: true });

for (const entry of ENTRIES) {
  await fs.cp(path.join(root, entry), path.join(dist, entry), { recursive: true });
}

console.log(`Built ${ENTRIES.join(', ')} -> dist/`);
