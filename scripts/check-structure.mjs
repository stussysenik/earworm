import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = process.cwd();
const problems = [];
const rel = (p) => relative(root, p).split(sep).join('/');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

const files = walk(root);

// Route folders hold routes only.
for (const app of ['apps/web/app', 'apps/web/src/app', 'apps/mobile/app', 'apps/mobile/src/app']) {
  for (const file of walk(join(root, app))) {
    const name = file.split(sep).pop();
    const path = rel(file);
    if (/\.test\./.test(name) || name === 'index.ts' || /(^|\/)(components|lib|hooks)\//.test(path)) {
      problems.push(`route folder holds non-route: ${path}`);
    }
  }
}

// New workspaces use kebab-case source files; apps/mobile is a recorded exception.
const kebabRoots = ['packages', 'apps/web'];
for (const base of kebabRoots) {
  for (const file of walk(join(root, base))) {
    const path = rel(file);
    const name = path.split('/').pop();
    if (!/\.(ts|tsx|mjs|js)$/.test(name)) continue;
    if (/^__[a-z-]+__$/.test(name)) continue;
    if (/[A-Z_]/.test(name)) problems.push(`filename not kebab-case: ${path}`);
  }
}

// Barrels contain export statements only.
for (const file of files.filter((f) => /(^|\/)index\.ts$/.test(f))) {
  if (file.includes('node_modules')) continue;
  const lines = readFileSync(file, 'utf8').split('\n');
  let depth = 0;
  for (const [index, line] of lines.entries()) {
    const text = line.trim();
    if (!text || text.startsWith('//') || text.startsWith('/*') || text.startsWith('*')) continue;
    if (depth === 0 && !text.startsWith('export ')) {
      problems.push(`barrel holds non-export: ${rel(file)}:${index + 1}`);
      break;
    }
    depth += (line.match(/\{/g) ?? []).length - (line.match(/\}/g) ?? []).length;
  }
}

// One home per fact.
const canonical = {
  'tokens.ts': ['packages/ui/src/tokens.ts'],
  'tamagui.config.ts': ['packages/ui/tamagui.config.ts'],
  'uno-theme.ts': ['packages/ui/src/uno-theme.ts'],
  'uno.config.ts': ['apps/web/uno.config.ts'],
  'schema.ts': ['apps/mobile/src/lib/schema.ts', 'packages/db/src/schema.ts'],
  'interaction-foundation.md': ['docs/interaction-foundation.md'],
  'file-structure.md': ['docs/file-structure.md'],
};
for (const [name, homes] of Object.entries(canonical)) {
  for (const file of files.filter((f) => f.endsWith(`/${name}`))) {
    if (!homes.includes(rel(file))) problems.push(`duplicate fact file: ${rel(file)}`);
  }
}

// Prototype stacks stay outside this workspace.
for (const file of files.filter((f) => f.endsWith('/package.json'))) {
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  const deps = { ...manifest.dependencies, ...manifest.devDependencies, ...manifest.peerDependencies };
  for (const dep of Object.keys(deps)) {
    if (dep === 'tailwindcss' || dep === 'zustand' || dep.startsWith('@sveltejs/') || dep.startsWith('pusher')) {
      problems.push(`forbidden dependency in ${rel(file)}: ${dep}`);
    }
  }
}

if (problems.length) {
  console.error(`structure FAIL — ${problems.length} issue(s)`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log('structure PASS — routes, names, barrels, fact homes, dependencies');
