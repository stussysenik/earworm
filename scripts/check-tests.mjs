import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = process.cwd();
const problems = [];
const rel = (path) => relative(root, path).split(sep).join('/');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', '.next', '.turbo', 'dist'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

const forbidden = [
  [/\bfetch\s*\(/, 'live fetch'],
  [/\bDate\.now\s*\(/, 'wall clock'],
  [/\bnew Date\(\)/, 'wall clock'],
  [/\bMath\.random\s*\(/, 'unseeded randomness'],
  [/\bsetTimeout\s*\(/, 'real timer'],
];

const tests = walk(root).filter((path) => /\.test\.(ts|tsx)$/.test(path));
for (const test of tests) {
  const source = readFileSync(test, 'utf8');
  for (const [pattern, label] of forbidden) {
    if (pattern.test(source)) problems.push(`${rel(test)}: ${label}`);
  }
}

const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
if (!manifest.scripts?.verify?.includes('test:policy')) {
  problems.push('root verify script does not include test:policy');
}

if (problems.length) {
  console.error(`test-policy FAIL — ${problems.length} issue(s)`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(`test-policy PASS — ${tests.length} deterministic test files, no live I/O`);
