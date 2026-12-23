// Step the game with a stopped clock and photograph moments. Works without a GPU, so it is for looks and logic, never speed.
// node tools/film.mjs <url> <outPrefix> <script.mjs> [--w 1280 --h 720]   script exports default async ({ go, shot, page }) => {}
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const a = process.argv.slice(2), o = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, exe = existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : null, mac = process.platform === 'darwin';
const b = await chromium.launch({ ...(exe ? { executablePath: exe } : { channel: 'chromium' }), args: mac ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await b.newPage({ viewport: { width: +o('w', 1280), height: +o('h', 720) } });
page.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|user gesture/.test(m.text()))) console.log(m.type() + ':', m.text().slice(0, 800)); }); page.on('pageerror', e => console.log('pageerror:', e.stack));
await page.goto(a[0]); await page.waitForFunction(() => window.game?.film, null, { timeout: 90000 }); await page.evaluate(() => game.film(0.02));
let n = 0; const go = (s, dt) => page.evaluate(([s, dt]) => game.film(s, dt), [s, dt]), shot = async name => { const p = `${a[1]}${name ?? n++}.jpg`; await page.screenshot({ path: p, type: 'jpeg', quality: 88, timeout: 60000 }); console.log('saved', p); };
await (await import(pathToFileURL(resolve(a[2])).href)).default({ go, shot, page }); await b.close();
