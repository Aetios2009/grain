import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'assets', 'memes');

const targets = [
  path.join(rootDir, 'apps', 'extension', 'public', 'memes'),
  path.join(rootDir, 'apps', 'mobile', 'assets', 'memes'),
  path.join(
    rootDir,
    'apps',
    'mobile',
    'modules',
    'grain-shield',
    'android',
    'src',
    'main',
    'assets',
    'memes'
  ),
];

if (!fs.existsSync(srcDir)) {
  console.error(`Source memes directory not found: ${srcDir}`);
  process.exit(1);
}

const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.webp')).sort();
if (files.length === 0) {
  console.error('No .webp files found in assets/memes/');
  process.exit(1);
}

for (const target of targets) {
  fs.mkdirSync(target, { recursive: true });
  for (const file of files) {
    fs.copyFileSync(path.join(srcDir, file), path.join(target, file));
  }
  console.log(`Synced ${files.length} meme assets -> ${path.relative(rootDir, target)}`);
}
