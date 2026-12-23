// The whole run: biomes, hazards, terms of a run, and the hooks that content hangs on.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { World, DT, has } from '../src/sim/world.ts'; import { Bot } from '../src/sim/bot.ts'; import { generateRoom } from '../src/sim/room.ts';
import { ENEMIES } from '../src/sim/enemies/index.ts'; import { BOONS, offersFor } from '../src/sim/boons/index.ts'; import { ROOMS, RESIDENTS, biomeAt } from '../src/sim/biomes.ts'; import { VENT } from '../src/sim/things.ts';
import { plainSetup } from '../src/sim/rules.ts'; import { readRun } from '../src/core/save.ts';
const idle = { mx: 0, mz: 0, ax: 5, az: 5, attack: false, attackHeld: false, special: false, specialHeld: false, ember: false, dash: false, interact: false };
const quiet = (seed = 3) => { const w = new World(seed); for (let i = 0; i < 400; i++) w.step(idle); w.actors.length = 0; w.zones.length = 0; w.room.wave = w.room.waves.length - 1; w.events.length = 0; return w; };
const step = (w: World, n = 1, inp = idle) => { for (let i = 0; i < n; i++) { w.clearT = 0; w.step(inp); } };
const foe = (w: World, def: string, dx: number) => { const a = w.body('enemy', def, w.hero.x + dx, w.hero.z); a.hp = a.maxHp = 100; a.poise = a.maxPoise = 1e6; a.ai = { cd: 99, rush: 99, sleep: 99 }; w.actors.push(a); return a; };
const blow = { base: 20, kind: 'light', nx: 1, nz: 0, knock: 5, poise: 5, slot: 'attack' } as const;

test('a run crosses three biomes with their own hazards, and nobody appears before their room', () => {
  for (let s = 1; s < 40; s++) for (let i = 0; i < ROOMS; i++) {
    const r = generateRoom(s, i); assert.equal(r.biome, biomeAt(i)); if (r.boss) continue;
    assert.ok(r.hazards.every(h => h.def === (r.biome === 'glazeworks' ? 'slick' : 'vent')) && (r.biome !== 'breakage' || !r.hazards.length));
    for (const wave of r.waves) { assert.ok(wave.length && wave.length <= 14, `wave of ${wave.length}`); for (const q of wave) { const home = RESIDENTS[r.biome].find(d => d.def === q.def); assert.ok(home && home.from <= i, q.def + ' in room ' + i); } }
  }
});
test('the last boss wins the run, and nothing is offered after it', () => {
  const w = new World(5, { from: { seed: 5, room: ROOMS - 1, hp: 100, grog: 0, kills: 0, runTime: 0, boons: [] } }); w.room.wave = w.room.waves.length - 1; for (let i = 0; i < 400 && w.phase === 'fight'; i++) { w.actors.length = 0; w.step(idle); }
  assert.equal(w.phase, 'won'); assert.ok(w.events.some(e => e.e === 'won') && !w.events.some(e => e.e === 'offer'));
});
test('guards stop damage but not poise, and no boon fires on a blocked blow', () => {
  const w = quiet(), a = foe(w, 'waster', 2), was = ENEMIES.waster!.guard; w.addBoon('slowburn'); ENEMIES.waster!.guard = () => 0.1;
  try { a.poise = a.maxPoise = 50; w.damage(a, blow); assert.ok(a.hp > 96 && a.poise === 45 && !has(a, 'scorch')); assert.ok(w.events.some(e => e.e === 'hit' && e.blocked)); } finally { if (was) ENEMIES.waster!.guard = was; else delete ENEMIES.waster!.guard; }
  w.damage(a, blow); assert.ok(a.hp < 85 && has(a, 'scorch'));
});
test('an enemy may refuse to die at once', () => { const w = quiet(), a = foe(w, 'waster', 2); ENEMIES.waster!.spare = () => true; try { w.damage(a, { ...blow, base: 500 }); assert.ok(!a.dead && a.hp === 1); } finally { delete ENEMIES.waster!.spare; } w.damage(a, blow); assert.ok(a.dead); });
test('a hurried enemy strikes sooner, still exactly when its warning is full', () => {
  const time = (hurry: boolean) => { const w = quiet(), a = foe(w, 'waster', 1.6); a.ai = { cd: 0, rush: 99 }; w.hero.invuln = 1e9; if (hurry) w.status(a, 'hurried', 1, 99); let from = 0, left = 1;
    for (let i = 0; i < 600; i++) { step(w); const t = w.telegraphs[0]; if (t && !from) from = i; if (w.events.some(e => e.e === 'slam')) { assert.ok(left < 0.03, 'left ' + left); return i - from; } if (t) left = t.dur - t.t; w.events.length = 0; } return 0; };
  const slow = time(false), fast = time(true); assert.ok(slow > 60 && fast < slow * 0.85, `${slow} ${fast}`);
});
test('slick floor carries the hero on, a vent warns before it burns, molten glaze bites but never shields', () => {
  const glide = (slick: boolean) => { const w = quiet(), h = w.hero; if (slick) w.zones.push({ id: 1, def: 'slick', x: h.x, z: h.z, r: 9, t: 1, life: 99, seed: 1 }); step(w, 60, { ...idle, mx: -1 }); const x = h.x; step(w, 60); return x - h.x; };
  assert.ok(glide(true) > glide(false) + 0.5, `${glide(true)} ${glide(false)}`);
  let w = quiet(); w.zones.push({ id: 1, def: 'vent', x: w.hero.x, z: w.hero.z, r: 1.15, t: 0, life: Infinity, seed: 0 }); let lit = 0, hurt = 0; w.hero.invuln = 0;
  for (let i = 0; i < 3 * VENT.every / DT && !hurt; i++) { step(w); if (w.telegraphs.length) lit++; if (w.events.some(e => e.e === 'hit' && e.hero && e.src === 'vent')) hurt = i; w.events.length = 0; } assert.ok(hurt && lit * DT > VENT.warn - 0.05, `${hurt} ${lit}`);
  w = quiet(); w.zones.push({ id: 1, def: 'molten', x: w.hero.x, z: w.hero.z, r: 2, t: 0, life: 99, seed: 0 }); w.hero.invuln = 0; step(w, 200); const hp = w.hero.hp; assert.ok(hp < 95 && hp > 60, 'hp ' + hp); assert.ok(w.hurtHero({ ...blow }), 'a blow still lands');
});
test('the terms of a run are kept and applied', () => {
  const s = plainSetup(9); Object.assign(s.rules, { hp: 40, dashes: 1, revives: 1, rerolls: 1, gifts: ['slowburn'], surprises: 1, crowd: 2, offers: 2 }); const w = new World(9, { setup: s });
  assert.equal(w.hero.maxHp, 140); assert.equal(w.hero.maxDashes, 3); assert.ok(w.hero.boons.length >= 1 && w.hero.boons[0]!.id === 'slowburn'); assert.equal(offersFor(w).length, 2);
  w.hero.invuln = 0; w.hero.hp = 5; w.hurtHero({ ...blow, base: 50 }); assert.ok(!w.hero.dead && w.used.revives === 1);
  const back = new World(9, { from: readRun(JSON.parse(JSON.stringify(w.save())))! }); assert.deepEqual(back.save(), w.save()); back.hero.invuln = 0; back.hurtHero({ ...blow, base: 500 }); assert.ok(back.hero.dead, 'only once');
});
test('bots cross every biome without a soft lock', () => {
  for (let s = 1; s < 7; s++) { const w = new World(s * 13), b = new Bot(s, 0.9); let here = 0, at = 0; for (let t = 0; t < 1500 && w.phase !== 'won'; t += DT) { w.hero.hp = w.hero.maxHp; w.step(b.step(w)); w.events.length = 0; if (w.room.index !== at) { at = w.room.index; here = 0; } here += DT; assert.ok(here < 200, `stuck in room ${at}, ${w.phase}: ${w.actors.map(a => a.def + ' ' + a.move.name).join()}`); } assert.equal(w.phase, 'won'); }
});
test('every boon describes itself at each level', () => { for (const b of Object.values(BOONS)) for (let l = 1; l <= (b.max ?? 3); l++) assert.ok(b.text(l).length > 10 && !/undefined|NaN/.test(b.text(l)), b.id); });
