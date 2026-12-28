import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const distDir = join(root, 'dist');
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));

if (existsSync(distDir)) {
  await rm(distDir, { recursive: true, force: true });
}

await mkdir(distDir, { recursive: true });
await cp(join(root, 'index.html'), join(distDir, 'index.html'));
await cp(join(root, 'styles.css'), join(distDir, 'styles.css'));
await cp(join(root, 'src'), join(distDir, 'src'), { recursive: true });

// Stamp build metadata for GitHub Pages and releases
const buildInfo = {
  name: pkg.name,
  version: pkg.version,
  builtAt: new Date().toISOString(),
  commit: process.env.GITHUB_SHA ? process.env.GITHUB_SHA.slice(0, 7) : 'local'
};

await writeFile(join(distDir, 'build-info.json'), `${JSON.stringify(buildInfo, null, 2)}\n`, 'utf8');

// Add .nojekyll so GitHub Pages serves everything cleanly as static assets
await writeFile(join(distDir, '.nojekyll'), '', 'utf8');

console.log(`Built ${pkg.name} v${pkg.version} -> dist/ (commit ${buildInfo.commit})`);
