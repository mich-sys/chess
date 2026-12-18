// Static production build: copies only browser-facing assets into dist/ for Netlify.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, 'dist');

const CLIENT_PATHS = [
  'index.html',
  'styles',
  'src/main.js',
  'src/suite.js',
  'src/engine',
  'src/ai',
  'src/modes',
  'src/ui',
  'src/monopoly',
];

await fs.rm(dist, { recursive: true, force: true });
await fs.mkdir(dist, { recursive: true });

for (const rel of CLIENT_PATHS) {
  const srcPath = path.join(root, rel);
  const dstPath = path.join(dist, rel);
  await fs.mkdir(path.dirname(dstPath), { recursive: true });
  await fs.cp(srcPath, dstPath, { recursive: true });
}

console.log(`Built ${CLIENT_PATHS.length} client asset targets -> dist/`);
