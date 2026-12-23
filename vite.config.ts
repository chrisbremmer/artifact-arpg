import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
const build = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'dev'; } })();
// Relative base: the artifact serves its files by relative path.
export default defineConfig({ base: './', define: { __BUILD__: JSON.stringify(build) }, cacheDir: process.env.VITE_CACHE ?? 'node_modules/.vite', build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: false, chunkSizeWarningLimit: 20000 }, server: { port: 5180 } });
