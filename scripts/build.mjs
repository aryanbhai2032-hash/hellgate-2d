import { execFileSync } from 'node:child_process';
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

// Topological order for zero-dependency classic script bundling (file:// safe for Android & Electron)
const moduleOrder = [
  'src/levels.js',
  'src/raycaster.js',
  'src/textures.js',
  'src/audio.js',
  'src/engine.js',
  'src/renderer.js',
  'src/main.js'
];

function stripModuleSyntax(code) {
  return code
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^export\s+(?=(?:async\s+)?(?:function|class|const|let|var)\b)/gm, '');
}

const bundleParts = [];
for (const rel of moduleOrder) {
  const source = await readFile(join(root, rel), 'utf8');
  bundleParts.push(`// --- ${rel} ---\n${stripModuleSyntax(source)}`);
}

const bundleJs = `(() => {\n'use strict';\n${bundleParts.join('\n')}\n})();\n`;
const bundlePath = join(distDir, 'bundle.js');
await writeFile(bundlePath, bundleJs, 'utf8');

// Verify generated bundle parses cleanly
execFileSync(process.execPath, ['--check', bundlePath], { stdio: 'pipe' });

// Emit single-file standalone.html for offline Android WebView & Electron desktop builds
const html = await readFile(join(root, 'index.html'), 'utf8');
const css = await readFile(join(root, 'styles.css'), 'utf8');
const safeInlineJs = bundleJs.replace(/<\/script>/gi, '<\\/script>');
const standaloneHtml = html
  .replace('<link rel="stylesheet" href="styles.css">', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="src/main.js"></script>', `<script>\n${safeInlineJs}\n</script>`);

await writeFile(join(distDir, 'standalone.html'), standaloneHtml, 'utf8');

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

console.log(`Built ${pkg.name} v${pkg.version} -> dist/ + dist/standalone.html (commit ${buildInfo.commit})`);
