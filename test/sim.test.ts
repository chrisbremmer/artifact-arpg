import { test } from 'node:test'; import assert from 'node:assert/strict';
import { World, DT } from '../src/sim/world.ts'; import { Bot } from '../src/sim/bot.ts'; import { generateRoom } from '../src/sim/room.ts'; import { offersFor, BOONS } from '../src/sim/boons/index.ts';
const run = (seed: number, skill: number, secs: number) => { const w = new World(seed), b = new Bot(seed, skill); let h = 0; for (let t = 0; t < secs && w.phase !== 'dead'; t += DT) { w.step(b.step(w)); for (const e of w.events) h = (h * 31 + e.e.length + (e.e === 'hit' ? Math.round(e.dmg * 10) : 0)) | 0; w.events.length = 0; } return { w, h }; };
test('same seed and inputs give the same fight', () => { const a = run(7, 0.8, 60), b = run(7, 0.8, 60); assert.equal(a.h, b.h); assert.equal(a.w.hero.x, b.w.hero.x); });
test('500 rooms are valid and differ', () => { const s = new Set<string>(); for (let i = 0; i < 500; i++) { const r = generateRoom(i + 1, i % 12); s.add(r.grid.join('')); assert.ok(r.doors.length && (r.boss || r.waves.length >= 3) && r.props.some(p => p.def === 'brazier'), 'room ' + i); } assert.ok(s.size > 490); });
test('no actor leaves the floor or goes NaN', () => { for (let s = 1; s < 9; s++) { const w = new World(s), b = new Bot(s, 0.9); for (let t = 0; t < 45 && w.phase !== 'dead'; t += DT) { w.step(b.step(w)); w.events.length = 0; for (const a of [w.hero, ...w.actors]) { const r = w.room, ok = r.grid[Math.floor(a.z - r.oz) * r.w + Math.floor(a.x - r.ox)]; assert.ok(ok, `${a.def} off floor at ${a.x},${a.z} seed ${s} t ${t}`); } } } });
test('offers are three different boons', () => { for (let s = 1; s < 60; s++) { const o = offersFor(new World(s)); assert.equal(new Set(o.map(q => q.id)).size, 3); for (const q of o) assert.ok(BOONS[q.id] && !q.text.includes('undefined')); } });

const idle = { mx: 0, mz: 0, ax: 5, az: 5, attack: false, attackHeld: false, special: false, specialHeld: false, ember: false, dash: false, interact: false };
/** An empty, endless fight: one sleeping enemy far away keeps the room from clearing. */
const quiet = () => { const w = new World(3); for (let i = 0; i < 400; i++) { w.step(idle); w.events.length = 0; } w.actors.length = 0; w.room.wave = w.room.waves.length - 1; w.hero.invuln = 1e9; return w; };
test('a held attack keeps swinging, and a held special charges as soon as the hero is free', () => {
  const w = quiet(), seen: string[] = []; const go = (n: number, o: Partial<typeof idle>) => { for (let i = 0; i < n; i++) { w.clearT = 0; w.step({ ...idle, ...o }); w.events.length = 0; const m = w.hero.move.name; if (seen.at(-1) !== m) seen.push(m); } };
  go(1, { attack: true, attackHeld: true }); go(360, { attackHeld: true }); assert.ok(seen.filter(m => m === 'slam').length >= 2, seen.join());
  seen.length = 0; go(20, { attackHeld: true }); go(1, { special: true, specialHeld: true }); go(60, { specialHeld: true }); assert.equal(w.hero.move.name, 'charge');
  go(1, { dash: true, specialHeld: true, mx: 1 }); go(40, { specialHeld: true }); assert.equal(w.hero.move.name, 'charge'); go(1, {}); go(30, {}); assert.notEqual(w.hero.move.name, 'charge');
});
test('a rush hits only where its strip is still lit', () => {
  let hits = 0; for (let s = 1; s < 25; s++) { const w = new World(s * 5); for (let t = 0; t < 40; t += DT) { w.hero.hp = 100; const lit = w.telegraphs.some(t => t.shape === 'line' && w.inShape(t)); w.step(idle); for (const e of w.events) if (e.e === 'hit' && e.hero && e.kind === 'heavy') { hits++; assert.ok(lit, 'seed ' + s); } w.events.length = 0; } }
  assert.ok(hits > 10, 'rushes: ' + hits);
});
test('Flashover is offered only once something can burn', () => { for (let s = 1; s < 200; s++) assert.ok(!offersFor(new World(s)).some(o => o.id === 'flashover')); });
test('a warning fills exactly when the slam lands, even if its owner was hit during the wind-up', () => {
  let n = 0; for (let s = 1; s < 30; s++) { const w = quiet(); const a = w.body('enemy', 'waster', w.hero.x + 1.6, w.hero.z); a.ai = { cd: 0, rush: 99 }; w.actors.push(a); a.hp = a.maxHp = 1e6; a.poise = a.maxPoise = 1e6; let was = 0, dur = 0, gone = 0;
    for (let i = 0; i < 900; i++) { w.clearT = 0; if (i % (17 + s) === 0) a.hitstop = 0.06; w.step(idle); const t = w.telegraphs.find(t => t.shape === 'circle'); if (w.events.some(e => e.e === 'slam')) { n++; assert.ok(dur && Math.abs(dur - was) < 0.03 && gone < 4, `${was} of ${dur}, gone ${gone} steps`); } if (t) { was = t.t; dur = t.dur; gone = 0; } else gone++; w.events.length = 0; } }
  assert.ok(n > 20, 'slams: ' + n);
});
test('clay keeps its warning circle in flight, loses it when batted away, and two glazes take turns', () => {
  const w = quiet(), q = w.shoot({ def: 'slip', owner: 9, hostile: true, x: w.hero.x, y: 1.3, z: w.hero.z + 1, vx: 0, vy: 0, vz: 0, radius: 0.3, life: 3 }); w.telegraph({ owner: q.id, shape: 'circle', x: q.x, z: q.z, r: 1, dur: 1 });
  w.clearT = 0; w.step(idle); assert.equal(w.telegraphs.length, 1); q.dead = true; w.clearT = 0; w.step(idle); assert.equal(w.telegraphs.length, 0);
  w.addBoon('slowburn'); w.addBoon('livewire'); const seen = new Set<unknown>(); w.step({ ...idle, attack: true, attackHeld: true }); for (let i = 0; i < 300; i++) { w.clearT = 0; w.step({ ...idle, attackHeld: true }); for (const e of w.events) if (e.e === 'swing') seen.add(e.glaze); w.events.length = 0; } assert.deepEqual([...seen].sort(), ['cobalt', 'oxblood']);
});
test('one tap still counts when a blow lands just before or after it', () => {
  for (const what of ['ember', 'attack', 'special'] as const) for (let gap = -24; gap <= 6; gap++) { // steps from the tap to the blow
    const w = quiet(), h = w.hero; w.clearT = 0; let did = false;
    for (let i = 0; i < 120; i++) { w.clearT = 0; if (i === 30 + gap) { h.invuln = 0; assert.ok(w.hurtHero({ base: 10, nx: 1, nz: 0, knock: 3, kind: 'slam' } as never), 'the blow lands'); } w.step(i === 30 ? { ...idle, [what]: true } : idle); did ||= what === 'ember' ? !!h.emberOut : what === 'attack' ? /slash/.test(h.move.name) : /charge|crescent/.test(h.move.name); }
    assert.ok(did, `${what} lost, blow ${gap} steps after the tap`);
  }
});
