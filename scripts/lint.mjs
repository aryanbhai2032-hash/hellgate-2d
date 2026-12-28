import { execFileSync } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const errors = [];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
      files.push(...await walk(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

const allFiles = await walk(root);
const jsFiles = allFiles.filter((f) => f.endsWith('.js') || f.endsWith('.mjs'));

for (const file of jsFiles) {
  const rel = relative(root, file);
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    errors.push(`Syntax error in ${rel}: ${err.stderr?.toString().trim() || err.message}`);
  }

  const content = await readFile(file, 'utf8');
  if (rel.startsWith('src/')) {
    if (/\beval\s*\(/.test(content) || /\bnew\s+Function\s*\(/.test(content)) {
      errors.push(`Unsafe dynamic code execution found in ${rel}`);
    }
    if (/\bconsole\.log\s*\(/.test(content)) {
      errors.push(`Unexpected console.log in production source ${rel}`);
    }
  }
  if (content.length > 0 && !content.endsWith('\n')) {
    errors.push(`Missing trailing newline in ${rel}`);
  }
}

// Validate JSON files
for (const file of allFiles.filter((f) => f.endsWith('.json'))) {
  const rel = relative(root, file);
  try {
    JSON.parse(await readFile(file, 'utf8'));
  } catch (err) {
    errors.push(`Invalid JSON in ${rel}: ${err.message}`);
  }
}

// Verify index.html local asset references exist
const htmlPath = join(root, 'index.html');
const html = await readFile(htmlPath, 'utf8');
const refRegex = /(?:src|href)="([^"#?:]+)"/g;
for (const match of html.matchAll(refRegex)) {
  const ref = match[1];
  if (ref.startsWith('http://') || ref.startsWith('https://') || ref.startsWith('data:')) continue;
  const target = resolve(root, ref);
  if (!existsSync(target)) {
    errors.push(`Missing local asset referenced in index.html: ${ref}`);
  }
}

if (errors.length > 0) {
  console.error('Lint failed:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`Lint passed (${jsFiles.length} JS/MJS files checked, index.html references verified).`);
