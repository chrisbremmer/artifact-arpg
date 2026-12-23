// Pictures of enemies from dev/enemies.html, many per page load. node tools/enemies.mjs <port> <jobs.json | '{"name":{...}}'> <outDir> [--w 1400 --h 700]
// jobs: { name: { def, view: 'rest' | 'move', move, ... } }, see dev/enemies.ts. Software rendering is fine for looks, never for speed.
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [port, jobs, dir, ...a] = process.argv.slice(2), o = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, exe = '/opt/pw-browsers/chromium'; mkdirSync(dir, { recursive: true });
// CDP=9333 reuses a browser that is already running (chromium --headless --remote-debugging-port=9333 ...), which keeps its compiled shaders.
const cdp = process.env.CDP, b = cdp ? await chromium.connectOverCDP(`http://localhost:${cdp}`) : await chromium.launch({ ...(existsSync(exe) ? { executablePath: exe } : { channel: 'chromium' }), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] }), p = await b.newPage({ viewport: { width: +o('w', 1400), height: +o('h', 700) } });
p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('error:', m.text().slice(0, 900)); }); p.on('pageerror', e => console.log('pageerror:', e.stack));
await p.goto(`http://localhost:${port}/dev/enemies.html?mode=enemy${o('bright') ? '&bright' : ''}&q=${o('q', 'medium')}`); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
for (const [name, j] of Object.entries(JSON.parse(existsSync(jobs) ? readFileSync(jobs, 'utf8') : jobs))) { const t = Date.now(), r = await p.evaluate(async j => { const note = await bench(j); return [note, document.getElementById('out').toDataURL('image/jpeg', 0.88)]; }, j); writeFileSync(`${dir}/${name}.jpg`, Buffer.from(r[1].split(',')[1], 'base64')); console.log(name, ((Date.now() - t) / 1000).toFixed(1) + 's', r[0]); }
await p.close(); await b.close();
