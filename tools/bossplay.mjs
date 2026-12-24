// Fight a boss with real input events and photograph the parts that matter. The player only gets what a person has: a stick or keys, the buttons, and the marks on the floor.
// node tools/bossplay.mjs <url with ?room=5> <outPrefix> keys|touch [--device "iPhone 15"] [--landscape] [--hp 0.4 share of the boss's health, for a quick fight]
import { chromium, devices } from 'playwright';
import { existsSync } from 'node:fs';
const a = process.argv.slice(2), o = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, touch = a[2] === 'touch', exe = existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : null, mac = process.platform === 'darwin';
const b = await chromium.launch({ ...(exe ? { executablePath: exe } : { channel: 'chromium' }), args: mac ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const { defaultBrowserType: _, ...d } = devices[o('device', 'iPhone 15') + (a.includes('--landscape') ? ' landscape' : '')], page = await b.newPage(touch ? { ...d, deviceScaleFactor: 1 } : { viewport: { width: 1280, height: 720 } }), cdp = await page.context().newCDPSession(page); let bad = 0;
page.on('pageerror', e => { bad++; console.log('pageerror:', e.stack); }); page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|404/.test(m.text())) { bad++; console.log('error:', m.text().slice(0, 300)); } });
await page.goto(a[0], { waitUntil: 'commit' }); await page.waitForFunction(() => window.game?.film, null, { timeout: 90000 }); await page.evaluate(() => { game.film(0.02); const e = game.engine, draw = e.render; e.render = (...q) => { if (window.__draw) draw.apply(e, q); }; }); // only photographs are drawn: without a GPU that is most of the time
const W = page.viewportSize().width, H = page.viewportSize().height, go = s => page.evaluate(s => game.film(s, 1 / 30), s), shot = async n => { await page.evaluate(() => { window.__draw = 1; game.film(0.001); window.__draw = 0; }); await page.screenshot({ path: `${a[1]}${n}.jpg`, type: 'jpeg', quality: 86, timeout: 60000 }); };
const pts = new Map(), send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...pts.values()] }), down = async (id, x, y) => { const had = pts.has(id); pts.set(id, { id, x, y }); await send(had ? 'touchMove' : 'touchStart'); }, up = async id => { if (pts.delete(id)) await send(pts.size ? 'touchMove' : 'touchEnd'); };
const at = s => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, s);
await page.waitForTimeout(800); if (touch) { await down(1, W / 2, H * 0.55); await up(1); } else await page.mouse.click(W / 2, H / 2); await go(0.1);
const B = touch ? { attack: await at('.kt-attack'), dash: await at('.kt-dash'), special: await at('.kt-special'), ember: await at('.kt-ember') } : null, sx = W * 0.22, sy = H * 0.74, held = new Set();
const steer = async (x, z) => { const l = Math.hypot(x, z), X = l ? (x - z) / l * 0.707 : 0, Y = l ? (x + z) / l * 0.707 : 0; if (touch) { if (!l) return up(1); if (!pts.has(1)) await down(1, sx, sy); return down(1, sx + X * 45, sy + Y * 45); }
  for (const [k, on] of [['d', X > 0.38], ['a', X < -0.38], ['s', Y > 0.38], ['w', Y < -0.38]]) if (on !== held.has(k)) { on ? (held.add(k), await page.keyboard.down(k)) : (held.delete(k), await page.keyboard.up(k)); } };
const press = async (n, on) => { if (touch) { const id = { attack: 3, dash: 2, special: 5, ember: 4 }[n]; return on ? down(id, ...B[n]) : up(id); } if (n === 'attack') return on ? page.mouse.down() : page.mouse.up(); const k = { dash: ' ', special: 'k', ember: 'q' }[n]; return on ? page.keyboard.down(k) : page.keyboard.up(k); };
const see = () => page.evaluate(() => { const w = game.world, h = w.hero, k = w.actors.find(q => q.def === w.room.boss), marks = w.telegraphs.filter(t => t.hostile && t.dur - t.t < 0.34 + (t.hold || 0) && w.inShape(t)), foe = k ?? w.actors[0], p = foe ? { x: 0, y: 0 } : null; if (p) game.engine.project(foe.x, 1, foe.z, p);
  return { phase: w.phase, mode: game.mode, x: h.x, z: h.z, hp: h.hp, boss: k && { x: k.x, z: k.z, hp: k.hp / k.maxHp, move: k.move.name, t: k.move.t, r: k.radius }, foe: foe && { x: foe.x, z: foe.z, r: foe.radius }, mark: marks[0] && { x: marks[0].x, z: marks[0].z, r: marks[0].r, shape: marks[0].shape, r2: marks[0].r2 }, scr: p, more: w.actors.length, drop: w.pickups.find(q => q.def === 'mend') }; });
await page.evaluate(hp => { const id = setInterval(() => { const k = game.world.actors.find(q => q.def === game.world.room.boss); if (k) { k.maxHp *= hp; k.hp = k.maxHp; clearInterval(id); } }, 20); }, +o('hp', 0.4));
const got = new Set(), log = []; let t = 0, dash = 0, lastHp = 100, swing = false, ember = 0; const first = async (n, ok) => { if (ok && !got.has(n)) { got.add(n); await shot(n); } };
for (let s = await see(); t < 110; s = await see()) {
  if (s.hp < lastHp) log.push(`${t.toFixed(1)}s -${Math.round(lastHp - s.hp)} ${s.boss?.move ?? '-'}`); lastHp = s.hp;
  if (s.phase !== 'fight' && s.phase !== 'intro' && (s.phase === 'dead' || !s.foe)) break;
  await first('enter', s.boss && s.boss.move === 'roar' && s.boss.t > 0.5); if (s.boss && !['idle', 'walk', 'roar'].includes(s.boss.move)) await first(s.boss.move, s.boss.t > (s.boss.move === 'shift' ? 1.2 : 0.6));
  const f = s.foe; if (f) {
    const dx = f.x - s.x, dz = f.z - s.z, dist = Math.hypot(dx, dz) || 1, near = dist - f.r < 1.1; if (s.scr && !touch) await page.mouse.move(Math.max(5, Math.min(W - 5, s.scr.x)), Math.max(5, Math.min(H - 5, s.scr.y)));
    if (s.mark && t > dash) { let ex = s.x - s.mark.x, ez = s.z - s.mark.z; if (s.mark.shape === 'ring') { const k = Math.hypot(ex, ez) < (s.mark.r + s.mark.r2) / 2 ? -1 : 1; ex *= k; ez *= k; } else if (s.mark.shape === 'line') { ex = dz; ez = -dx; } await press('attack', false); swing = false; await steer(ex || 1, ez || 0.3); await go(0.034); await press('dash', true); await go(0.034); await press('dash', false); dash = t + 0.6; t += 0.07; await go(0.1); t += 0.1; continue; }
    await steer(near ? 0 : dx, near ? 0 : dz); if (near !== swing) { await press('attack', near); swing = near; } if (!near && dist < 8 && t > ember) { ember = t + 7; await press('ember', true); await go(0.05); await press('ember', false); }
  }
  await go(0.1); t += 0.1;
}
const e = await see(); await shot(e.phase === 'dead' ? 'lost' : 'won'); if (touch) for (const k of [...pts.keys()]) await up(k); else for (const k of held) await page.keyboard.up(k); await go(0.5); await shot('fall0'); await go(0.7); await shot('after');
console.log(a[1], JSON.stringify({ end: e.phase, secs: +t.toFixed(1), hp: Math.round(e.hp), seen: [...got], hurt: log, bad })); await b.close();
