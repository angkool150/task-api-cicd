const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const pkg = require('../package.json');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const distDir = path.join(rootDir, 'dist');

function collectJsFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return collectJsFiles(fullPath);
    return entry.name.endsWith('.js') ? [fullPath] : [];
  });
}

// Fail fast if any source file has a syntax error before packaging.
for (const file of collectJsFiles(srcDir)) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}

// Fail fast if openapi.json is not valid JSON.
JSON.parse(fs.readFileSync(path.join(rootDir, 'openapi.json'), 'utf8'));

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

fs.cpSync(srcDir, path.join(distDir, 'src'), { recursive: true });
for (const fileName of ['openapi.json', 'package.json', 'package-lock.json']) {
  const source = path.join(rootDir, fileName);
  if (fs.existsSync(source)) {
    fs.copyFileSync(source, path.join(distDir, fileName));
  }
}

const buildInfo = {
  name: pkg.name,
  version: pkg.version,
  commit: process.env.GITHUB_SHA || process.env.RENDER_GIT_COMMIT || null,
  builtAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(distDir, 'build-info.json'), JSON.stringify(buildInfo, null, 2), 'utf8');

console.log(`Build complete: dist/ ready (${pkg.name} v${pkg.version})`);
