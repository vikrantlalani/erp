import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const env = globalThis.process?.env || {};

// Render Free tier has a 512MB RAM cap where Vite + Rollup minification of 2200+ modules
// hits V8 OOM (exit status 134). Since Vercel builds and hosts the frontend UI, Render
// only needs the Express backend (server.js) plus a lightweight status page in dist/.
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
<body><main><h1>Lalani ERP Backend Online</h1><p>API endpoints are running cleanly.</p><p><a href="/health">/health</a> · <a href="/api/version">/api/version</a></p></main></body>
</html>`,
    'utf-8'
  );
  console.log('[build] Render backend mode: skipped heavy Vite bundle (API ready for Vercel).');
  globalThis.process.exit(0);
}

const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
const result = spawnSync(globalThis.process.execPath, [viteBin, 'build'], {
  cwd: rootDir,
  stdio: 'inherit',
  env,
});
globalThis.process.exit(result.status ?? 1);

