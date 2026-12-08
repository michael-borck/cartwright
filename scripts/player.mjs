// Builds the player that goes inside a shared game page: the emulator's
// worker first, then the page script with that worker inside it as text.
// Writes src/generated/player.js, one self-contained script. Runs before
// `npm run dev` and `npm run build`.
import { build } from 'vite';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

async function bundle(entry, plugins = []) {
  const result = await build({
    root,
    configFile: false,
    logLevel: 'warn',
    plugins,
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false,
      minify: true,
      lib: { entry: join(root, entry), formats: ['iife'], name: 'cartwrightPlayer' },
    },
  });
  const output = (Array.isArray(result) ? result[0] : result).output;
  for (const chunk of output.filter((o) => o.type === 'chunk')) {
    for (const id of chunk.moduleIds ?? Object.keys(chunk.modules ?? {})) {
      const m = id.match(/node_modules\/((?:@[^/]+\/)?[^/]+)\//);
      if (m) packages.add(m[1]);
    }
  }
  return output.filter((o) => o.type === 'chunk').map((o) => o.code).join('\n');
}

/** Every package whose code ends up in the player, for its licence notice. */
const packages = new Set();
function notices() {
  const parts = [];
  for (const name of [...packages].sort()) {
    const dir = join(root, 'node_modules', name);
    const file = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license', 'LICENCE'].map((f) => join(dir, f)).find(existsSync);
    const version = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version;
    parts.push(`${name} ${version}\n\n${file ? readFileSync(file, 'utf8').trim() : '(no licence file found)'}`);
  }
  return `/*! The game player below contains these packages, under their licences:\n\n${parts.join('\n\n----\n\n').replace(/\*\//g, '* /')}\n*/\n`;
}

const worker = await bundle('src/lib/emulator.worker.ts');
const player = await bundle('src/player/main.ts', [
  {
    name: 'emulator-worker-source',
    resolveId: (id) => (id === 'virtual:emulator-worker' ? '\0emulator-worker' : null),
    load: (id) => (id === '\0emulator-worker' ? `export default ${JSON.stringify(worker)};` : null),
  },
]);
mkdirSync(join(root, 'src/generated'), { recursive: true });
writeFileSync(join(root, 'src/generated/player.js'), notices() + player);
console.log(`packages: ${[...packages].sort().join(', ')}`);
console.log(`player.js: ${Math.round(player.length / 1024)} KB (worker ${Math.round(worker.length / 1024)} KB)`);
