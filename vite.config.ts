import { defineConfig } from 'vite';
// Relative base: the artifact serves its files by relative path.
export default defineConfig({ base: './', cacheDir: process.env.VITE_CACHE ?? 'node_modules/.vite', build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: false, chunkSizeWarningLimit: 20000 }, server: { port: 5180 } });
