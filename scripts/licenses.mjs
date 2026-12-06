// Collects the licence of every package that ends up inside the built app
// into public/third-party-licenses.txt, so the app carries the notices its
// licences ask for. Runs before `npm run dev` and `npm run build`.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const modules = join(root, 'node_modules');
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));

// Everything reachable from the app's runtime dependencies, plus Svelte,
// whose runtime is compiled into the app.
const top = [...Object.keys(read(join(root, 'package.json')).dependencies ?? {}), 'svelte'];
const seen = new Map();

function visit(name, from) {
  // npm may nest a dependency under the package that needs it.
  let dir = join(from, 'node_modules', name);
  if (!existsSync(join(dir, 'package.json'))) dir = join(modules, name);
  if (!existsSync(join(dir, 'package.json')) || seen.has(dir)) return;
  const pkg = read(join(dir, 'package.json'));
  seen.set(dir, pkg);
  for (const dep of Object.keys(pkg.dependencies ?? {})) visit(dep, dir);
}
for (const name of top) visit(name, root);

const sections = [...seen.entries()]
  .sort((a, b) => a[1].name.localeCompare(b[1].name))
  .map(([dir, pkg]) => {
    const file = readdirSync(dir).find((f) => /^(licen[sc]e|copying)(\.|$)/i.test(f));
    const text = file ? readFileSync(join(dir, file), 'utf8').trim() : '(This package ships no licence file; see its repository.)';
    const repo = typeof pkg.repository === 'string' ? pkg.repository : (pkg.repository?.url ?? '');
    return [
      '='.repeat(78),
      `${pkg.name} ${pkg.version}`,
      `Licence: ${typeof pkg.license === 'string' ? pkg.license : 'see below'}`,
      repo ? `Source: ${repo.replace(/^git\+/, '').replace(/\.git$/, '')}` : '',
      '='.repeat(78),
      '',
      text,
      '',
    ]
      .filter((line, i) => line !== '' || i > 4)
      .join('\n');
  });

const header = `Cartwright - licences of the software inside

Cartwright itself is free software under the GNU General Public License,
version 3. Source code: https://github.com/retroverse-studios/cartwright

The batari-basic package contains batari Basic (compiler under the GPL v2,
its 2600 assembly routines under CC0) and the DASM assembler (GPL v2),
both compiled to JavaScript.

The packages below are included in the app. Each is listed with its licence.

`;

mkdirSync(join(root, 'public'), { recursive: true });
writeFileSync(join(root, 'public', 'third-party-licenses.txt'), header + sections.join('\n'));
console.log(`Wrote licences for ${sections.length} packages.`);
