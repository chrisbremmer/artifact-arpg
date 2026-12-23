// Builds the audio bench and drives it in headless Chromium: the real engine, rendered offline.
import { build } from 'vite';
import { createServer } from 'node:http';
import { readFileSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { chromium } from 'playwright';
import type { Shot } from '../dev/audio.ts';
interface Raw { ch: string[]; stats: object; cues: [number, string, number][] }
type Page = { renderShot(s: Shot): Promise<Raw>; SHOT_EVENTS: string[] };
let made = 0;
export async function openBench() {
  const out = `shots/audio/bench-${process.pid}-${made++}`; await build({ configFile: false, base: './', logLevel: 'warn', build: { outDir: '../' + out, emptyOutDir: true, target: 'es2022', rollupOptions: { input: 'dev/audio.html' } }, root: 'dev' });
  const srv = createServer((q, a) => { try { const f = q.url!.split('?')[0]!, d = readFileSync(out + f); a.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); a.end(d); } catch { a.writeHead(204); a.end(); } }); await new Promise<void>(r => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: 'chromium' }), headless: true, args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage();
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text()); }); p.on('pageerror', e => console.log('pageerror', e.message)); await p.goto(`http://127.0.0.1:${(srv.address() as AddressInfo).port}/audio.html`);
  return {
    async shot(s: Shot) { const r = await p.evaluate(s => (window as unknown as Page).renderShot(s), s); return { ...r, ch: r.ch.map(x => { const q = Buffer.from(x, 'base64'); return new Float32Array(q.buffer.slice(q.byteOffset, q.byteOffset + q.length)); }) }; },
    events: () => p.evaluate(() => (window as unknown as Page).SHOT_EVENTS),
    async close() { await b.close(); srv.close(); rmSync(out, { recursive: true }); },
  };
}
