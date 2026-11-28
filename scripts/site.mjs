// Assembles what GitHub Pages publishes into _site/:
//   _site/       the landing page (from site/)
//   _site/app/   the app itself (from dist/, built by `npm run build`)
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '_site');
if (!existsSync(join(root, 'dist', 'index.html'))) {
  console.error('dist/ is missing. Run `npm run build` first.');
  process.exit(1);
}

// Skip the "._name" metadata files macOS writes on some external drives.
const filter = (source) => !/(^|[\\/])\._[^\\/]*$/.test(source);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'site'), out, { recursive: true, filter });
cpSync(join(root, 'dist'), join(out, 'app'), { recursive: true, filter });
cpSync(join(root, 'public', 'favicon.svg'), join(out, 'favicon.svg'));
// Tell GitHub Pages to serve the files as they are.
writeFileSync(join(out, '.nojekyll'), '');
console.log('Site assembled in _site/');
