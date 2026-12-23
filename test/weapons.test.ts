import { test } from 'node:test'; import assert from 'node:assert/strict';
import { World, DT } from '../src/sim/world.ts'; import { gripOf } from '../src/sim/weapons/tongs.ts'; import { wheelOf } from '../src/sim/weapons/wheel.ts'; import { bubblesOf } from '../src/sim/weapons/blowpipe.ts';
import { ENEMIES } from '../src/sim/enemies/index.ts';
import { plainSetup } from '../src/sim/rules.ts';
import type { Input, WeaponId } from '../src/sim/types.ts';
const none: Input = { mx: 0, mz: 0, ax: 0, az: 0, attack: false, attackHeld: false, special: false, specialHeld: false, ember: false, dash: false, interact: false };
ENEMIES.dummy = { hp: 1, radius: 0.5, height: 1.3, mass: 70, poise: 1, think() {}, stagger() {} };
/** An empty room with sleeping dummies at the given distances straight ahead. */
function ring(weapon: WeaponId, at: number[], mass = 70) {
  const w = new World(3, { setup: plainSetup(3, weapon) }); for (let i = 0; i < 400; i++) { w.step(none); w.events.length = 0; } w.room.props = []; w.room.pillars = []; w.room.wave = w.room.waves.length - 1; const h = w.hero; h.invuln = 1e9;
  h.x = h.px = w.room.ox + w.room.w / 2; h.z = h.pz = w.room.oz + w.room.d / 2; w.room.grid.fill(1); w.actors = at.map(d => { const a = w.body('enemy', 'dummy', h.x + d, h.z); a.hp = a.maxHp = 1e5; a.mass = mass; a.poise = a.maxPoise = 1e6; a.radius = 0.5; return a; });
  const seen: string[] = [], go = (secs: number, o: Partial<Input> = {}) => { for (let t = 0; t < secs - 1e-6; t += DT) { w.clearT = 0; w.step({ ...none, ax: h.x + 5, az: h.z, ...o }); w.events.length = 0; const m = h.move.name; if (seen.at(-1) !== m) seen.push(m); } }; return { w, h, seen, go };
}
test('tongs: five blows in order, and a dash in between does not break the chain', () => {
  const { seen, go, h } = ring('tongs', [1.4]); go(DT, { attack: true, attackHeld: true }); go(1.6, { attackHeld: true }); assert.deepEqual(seen.slice(0, 5), ['jab1', 'jab2', 'jab3', 'jab4', 'snap']);
  go(1.5); seen.length = 0; go(DT, { attack: true }); go(0.14); go(DT, { attack: true }); go(0.15); go(DT, { dash: true, mx: 0, mz: 1 }); go(0.3); go(DT, { attack: true }); go(0.1); assert.ok(seen.includes('jab3'), seen.join()); assert.ok(h.combo === 3);
});
test('tongs: a grabbed body is carried, thrown, and hurts what it hits', () => {
  const { w, go, h } = ring('tongs', [1.3, 5]); const [a, b] = w.actors as [typeof w.actors[0], typeof w.actors[0]]; go(DT, { special: true }); go(0.4); assert.equal(gripOf(w).id, a.id); assert.equal(h.move.name, 'hold'); assert.ok(a.y > 0.2, 'lifted');
  const hp = b.hp; go(DT, { attack: true }); go(0.9); assert.equal(gripOf(w).id, 0); assert.ok(b.hp < hp - 10, 'second body hurt'); assert.equal(a.y, 0);
  const big = ring('tongs', [1.4], 190); big.go(DT, { special: true }); big.go(0.35); assert.ok(gripOf(big.w).id); big.go(0.9); assert.equal(gripOf(big.w).id, 0, 'a big one gets away by itself');
});
test('wheel: bounces between bodies, comes home, and a timed press makes it stronger while holding does not', () => {
  const { w, go } = ring('wheel', [3, 5.5]), s = wheelOf(w), hp = w.actors.map(a => a.hp); go(DT, { attack: true }); go(0.5); assert.ok(w.actors.every((a, i) => a.hp < hp[i]!)); for (let i = 0; i < 400 && s.mode !== 'home'; i++) go(DT); assert.equal(s.mode as string, 'home'); assert.equal(s.power, 0); go(0.3);
  go(DT, { attack: true }); go(0.2); let pressed = false; for (let i = 0; i < 400 && !pressed; i++) { go(DT); if ((s.mode as string) === 'back' && s.p && Math.hypot(s.p.x - w.hero.x, s.p.z - w.hero.z) < 2) { go(DT, { attack: true }); pressed = true; } } go(0.35); assert.equal(s.power, 1); assert.notEqual(s.mode, 'home');
  const q = ring('wheel', [3]); q.go(DT, { attack: true, attackHeld: true }); q.go(6, { attackHeld: true }); assert.ok(wheelOf(q.w).power === 0, 'holding the button never counts as a catch');
  const m = ring('wheel', [3]); for (let i = 0; i < 60; i++) { m.go(DT, { attack: true }); m.go(0.09); } assert.equal(wheelOf(m.w).power, 0, 'nor does hammering it'); assert.ok(q.seen.filter(m => m === 'hurl').length > 1 && q.seen.includes('kick'));
});
test('wheel: planted it pulls, grinds and comes back; a new room returns it to the hand', () => {
  const { w, go, h } = ring('wheel', [3.6]), s = wheelOf(w), a = w.actors[0]!, x = a.x, hp = a.hp; go(DT, { special: true }); go(1.6); assert.equal(s.mode, 'plant'); assert.ok(a.x < x - 0.5 && a.hp < hp); go(3); assert.equal(s.mode, 'home');
  a.x = h.x + 7; go(DT, { attack: true }); go(0.2); assert.notEqual(s.mode, 'home'); w.nextRoom(); w.step(none); assert.equal(s.mode, 'home'); assert.ok(!h.dead);
});
test('blowpipe: bubbles stick and grow, more on one body burst harder, and they outlive their host', () => {
  const burst = (n: number) => { const { w, go } = ring('blowpipe', [3]), a = w.actors[0]!; for (let i = 0; i < n; i++) { go(DT, { attack: true }); go(0.75); } go(2.5); assert.equal(bubblesOf(w).filter(b => b.host === a.id).length, n); const hp = a.hp; go(DT, { special: true }); go(0.3); assert.equal(bubblesOf(w).length, 0); return hp - a.hp; };
  const one = burst(1), four = burst(4); assert.ok(four > one * 6, `${one} then ${four}`);
  const { w, go } = ring('blowpipe', [3, 5]); go(DT, { attack: true }); go(0.8); const b = bubblesOf(w)[0]!; assert.equal(b.host, w.actors[0]!.id); w.actors[0]!.dead = true; go(2.5); assert.equal(b.host, w.actors[0]!.id, 'found a new host');
});
test('no weapon loses its things in long fights', async () => {
  const { Bot } = await import('../src/sim/bot.ts'); for (const weapon of ['tongs', 'wheel', 'blowpipe'] as const) for (let s = 1; s < 5; s++) { const w = new World(s, { setup: plainSetup(s, weapon) }), b = new Bot(s, 0.8); for (let t = 0; t < 60 && w.phase !== 'dead'; t += DT) { const room = w.room; w.step(b.step(w)); w.events.length = 0; const n = w.projectiles.filter(p => p.def === 'wheel').length, m = w.projectiles.filter(p => p.def === 'blowpipe.bubble').length; assert.ok(n <= 1 && m <= 24, `${weapon} ${n} ${m}`); if (weapon === 'blowpipe' && w.room === room) assert.ok(bubblesOf(w).every(q => w.projectiles.includes(q.p)), 'lost a bubble at ' + t); for (const a of w.actors) assert.ok(isFinite(a.x + a.y + a.z)); } }
});
