import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const env = globalThis.process?.env || {};

// Render Free tier has a 512MB RAM cap where Vite + Rollup minification hits OOM (status 134).
// Vercel builds and hosts both Lalani ERP (/) and Inventory System (/inventory-ui/), while Render
// runs both backend APIs (/api and /inv-api) on the same server & MongoDB Atlas database.
if (env.RENDER || env.SKIP_FRONTEND_BUILD === '1') {
  const distDir = path.join(rootDir, 'dist');
  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(
    path.join(distDir, 'index.html'),
    `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lalani ERP API</title>
<style>body{font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}main{max-width:480px;padding:2rem;background:#1e293b;border-radius:12px;border:1px solid #334155}a{color:#38bdf8}</style>
</head>
<body><main><h1>Lalani ERP + Inventory API Online</h1><p>Both ERP (/api) and Inventory (/inv-api) APIs are running cleanly.</p><p><a href="/healthcheck">/healthcheck</a> · <a href="/inv-api/health">/inv-api/health</a></p></main></body>
</html>`,
    'utf-8'
  );
  console.log('[build] Render backend mode: skipped heavy Vite bundle (API ready for Vercel).');
  globalThis.process.exit(0);
}

const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
const mainRes = spawnSync(globalThis.process.execPath, [viteBin, 'build'], {
  cwd: rootDir,
  stdio: 'inherit',
  env,
});
if ((mainRes.status ?? 1) !== 0) globalThis.process.exit(mainRes.status ?? 1);

// Also build embedded Inventory System UI into dist/inventory-ui/
const invFrontDir = path.join(rootDir, 'inventory-system', 'frontend');
if (fs.existsSync(path.join(invFrontDir, 'package.json'))) {
  const npmCmd = globalThis.process?.platform === 'win32' ? 'npm.cmd' : 'npm';
  const needInstall = !fs.existsSync(path.join(invFrontDir, 'node_modules'));
  if (needInstall) {
    console.log('[build] Installing Inventory UI dependencies...');
    const inst = spawnSync(npmCmd, ['install', '--no-audit', '--no-fund'], {
      cwd: invFrontDir,
      stdio: 'inherit',
      shell: globalThis.process?.platform === 'win32',
      env,
    });
    if ((inst.status ?? 1) !== 0) globalThis.process.exit(inst.status ?? 1);
  }
  console.log('[build] Building Inventory System UI -> dist/inventory-ui/...');
  const invBuild = spawnSync(npmCmd, ['run', 'build'], {
    cwd: invFrontDir,
    stdio: 'inherit',
    shell: globalThis.process?.platform === 'win32',
    env,
  });
  if ((invBuild.status ?? 1) !== 0) globalThis.process.exit(invBuild.status ?? 1);

  const srcDist = path.join(invFrontDir, 'dist');
  const dstDist = path.join(rootDir, 'dist', 'inventory-ui');
  fs.rmSync(dstDist, { recursive: true, force: true });
  fs.cpSync(srcDist, dstDist, { recursive: true });
  console.log('[build] Inventory System UI ready at /inventory-ui/');
}
