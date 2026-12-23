// Play the game with real multi-touch on an emulated phone and photograph every screen. Looks and logic only, never speed.
// node tools/phone.mjs <url> <outPrefix> [--device "iPhone 15"] [--landscape]
import { chromium, devices } from 'playwright';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
const a = process.argv.slice(2), o = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, land = a.includes('--landscape'), exe = existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : null, mac = process.platform === 'darwin';
const b = await chromium.launch({ ...(exe ? { executablePath: exe } : { channel: 'chromium' }), args: mac ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const { defaultBrowserType: _, ...d } = devices[o('device', 'iPhone 15') + (land ? ' landscape' : '')], page = await b.newPage({ ...d, deviceScaleFactor: 1 }), cdp = await page.context().newCDPSession(page); let bad = 0;
page.on('pageerror', e => { bad++; console.log('pageerror:', e.stack); }); page.on('console', m => { if (m.type() === 'error') { bad++; console.log('error:', m.text().slice(0, 400)); } });
await page.goto(a[0]); await page.waitForFunction(() => window.game, null, { timeout: 90000 }); await page.evaluate(() => game.film(0.02));
const go = s => page.evaluate(s => game.film(s), s), shot = async n => { await page.screenshot({ path: `${a[1]}${n}.jpg`, type: 'jpeg', quality: 86, timeout: 60000 }); };
const pts = new Map(), send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...pts.values()] });
const down = async (id, x, y) => { pts.set(id, { id, x, y }); await send('touchStart'); }, move = async (id, x, y) => { pts.set(id, { id, x, y }); await send('touchMove'); }, up = async id => { pts.delete(id); await send(pts.size ? 'touchMove' : 'touchEnd'); /* a finger missing from the list is lifted */ };
const at = s => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; }, s), state = () => page.evaluate(() => ({ mode: game.mode, device: game.controls.device, x: game.world.hero.x, z: game.world.hero.z, move: game.world.hero.move.name, dashes: game.world.hero.dashes, out: game.world.hero.emberOut, q: game.engine.quality }));
const tap = async s => { const [x, y] = await at(s); await down(9, x, y); await up(9); };
const W = page.viewportSize().width, H = page.viewportSize().height;

await page.waitForTimeout(1200); await shot('title'); await tap('.kh-corner button'); await page.waitForTimeout(500); await shot('settings');
const over = await page.evaluate(() => [...document.querySelectorAll('.kh-pause *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).map(e => e.tagName + '.' + (e.className.baseVal ?? e.className) + ' ' + Math.round(e.getBoundingClientRect().right))); assert.deepEqual(over, [], 'settings run off the side');
await page.evaluate(() => game.controls.navs.push('back')); await go(0.05);
await down(1, W / 2, H * 0.55); await up(1); await page.waitForTimeout(100); await go(0.05); let s = await state(); assert.equal(s.mode, 'play', 'a tap starts the game'); assert.equal(s.device, 'touch');
await go(2.2); await shot('play');
const a0 = await state(), sx = W * 0.22, sy = H * 0.72; await down(1, sx, sy); await move(1, sx + 45, sy); await go(0.3); s = await state(); assert.ok(s.x > a0.x + 0.8 && s.z < a0.z - 0.8, 'stick right runs right'); assert.equal(s.move, 'run');
const [dx, dy] = await at('.kt-dash'); await down(2, dx, dy); await go(0.05); assert.equal((await state()).move, 'dash', 'dash while the stick is held'); await up(2); await go(0.3); assert.equal((await state()).move, 'run', 'the stick survives the other thumb'); await up(1); await go(0.2); assert.equal((await state()).move, 'idle');
await page.evaluate(() => { const h = game.world.hero; h.hp = h.maxHp = 1e5; }); for (let i = 0; i < 40 && !(await page.evaluate(() => game.world.actors.some(q => q.spawnT <= 0 && q.def === 'waster' && Math.hypot(q.x - game.world.hero.x, q.z - game.world.hero.z) < 3))); i++) await go(0.25);
await page.evaluate(() => { const h = game.world.hero; h.hp = h.maxHp = 100; h.hp = 71; });
const k0 = await page.evaluate(() => game.world.actors.reduce((n, q) => n + q.hp, 0)), [ax, ay] = await at('.kt-attack'); await down(1, sx, sy); await move(1, sx + 20, sy - 20); await down(3, ax, ay); await go(0.5); await shot('fight'); await go(0.8); await up(3); await up(1);
assert.ok(await page.evaluate(k => game.world.actors.reduce((n, q) => n + q.hp, 0) < k, k0), 'holding attack hurts what is near');
const [ex, ey] = await at('.kt-ember'); await go(0.6); await page.evaluate(() => { const h = game.world.hero; h.hp = 71; }); await down(4, ex, ey); await up(4); await go(0.12); assert.equal((await state()).out, 1, 'a quick tap throws the ember');
const [px, py] = await at('.kt-special'); await go(0.5); await down(5, px, py); await go(0.45); assert.equal((await state()).move, 'charge'); await shot('charge'); await up(5); await go(0.05); assert.equal((await state()).move, 'crescent');
await page.evaluate(async () => { const m = await import('/src/sim/boons.ts').catch(() => null), w = game.world; if (!m) return; for (const id of ['slowburn', 'livewire']) w.addBoon(id); const l = Object.keys(m.BOONS).sort((x, y) => m.BOONS[y].text(1).length - m.BOONS[x].text(1).length).slice(0, 3); w.offers = l.map((id, i) => ({ id, name: m.BOONS[id].name, glaze: m.BOONS[id].glaze, slot: m.BOONS[id].slot, rarity: ['raw', 'glazed', 'gilded'][i], text: m.BOONS[id].text(1), ...(i === 1 ? { replaces: 'slowburn' } : {}) })); game.setMode('offer'); });
await page.waitForTimeout(1300); await go(0.02); await shot('offer');
const cut = await page.evaluate(() => [...document.querySelectorAll('.kh-tile')].map(e => { const r = e.getBoundingClientRect(), k = e.querySelector('.ink'), q = [...k.children].at(-1).getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || q.bottom > r.bottom || [...k.querySelectorAll('*')].some(c => c.scrollWidth > c.clientWidth + 1 && c.clientWidth || c.getBoundingClientRect().right > r.right); })); assert.deepEqual(cut, [false, false, false], 'a glaze card or its words are cut off');
await page.evaluate(() => { game.world.phase = 'offer'; }); await tap('.kh-tile'); await page.waitForTimeout(100); assert.equal((await state()).mode, 'play', 'a tap takes a glaze'); await page.waitForTimeout(700); await go(0.1); await tap('.kt-pause'); await page.waitForTimeout(80); await go(0.05); assert.equal((await state()).mode, 'pause'); await page.waitForTimeout(500); await shot('pause'); await page.evaluate(() => { document.querySelector('.kh-pause').scrollTop = 1e4; }); await shot('pause-end');
await page.evaluate(() => game.setMode('dead')); await page.waitForTimeout(4200); await shot('dead');
console.log(a[1], 'ok', JSON.stringify(await state()), bad ? bad + ' console problems' : 'console clean'); await b.close();
