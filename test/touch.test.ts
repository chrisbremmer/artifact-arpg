import { test } from 'node:test'; import assert from 'node:assert/strict';
import { World, DT } from '../src/sim/world.ts'; import { Touch, pickTarget } from '../src/core/touch.ts'; import type { Input } from '../src/sim/types.ts';
const blank = (): Input => ({ mx: 0, mz: 0, ax: 0, az: 0, attack: false, attackHeld: false, special: false, specialHeld: false, ember: false, dash: false, interact: false });
const clear = (i: Input) => { i.attack = i.special = i.ember = i.dash = false; };
/** A world with the wake over and one awake waster at the given offset from the hero. */
function arena(dx = 0, dz = 0) { const w = new World(5), i = blank(); for (let t = 0; t < 30 && !w.actors.some(a => a.def === 'waster' && a.spawnT <= 0); t += DT) w.step(i); const a = w.actors.find(q => q.def === 'waster' && q.spawnT <= 0)!; w.actors.splice(0, w.actors.length, a); a.x = w.hero.x + dx; a.z = w.hero.z + dz; w.events.length = 0; return { w, a, i }; }

test('stick up runs away from the camera, and letting go stops', () => {
  const { w, i } = arena(50, 50), t = new Touch(); t.down(1, 'stick', 100, 300); t.move(1, 100, 240); t.fill(i, w); assert.ok(i.mx < -0.7 && i.mz < -0.7); assert.ok(Math.abs(Math.hypot(i.mx, i.mz) - 1) < 1e-6);
  t.up(1); t.fill(i, w); assert.equal(Math.hypot(i.mx, i.mz), 0);
});
test('stick and buttons work together, and a second finger cannot steal the stick', () => {
  const { w, i } = arena(50, 50), t = new Touch(); t.down(1, 'stick', 100, 300); t.move(1, 160, 300); t.down(2, 'dash', 600, 300); t.down(3, 'stick', 120, 100); t.move(3, 0, 100); t.fill(i, w);
  assert.ok(i.dash && i.mx > 0.7 && i.mz < -0.7); clear(i); t.fill(i, w); assert.ok(!i.dash, 'a press is one edge');
});
test('a quick tap between two frames is not lost', () => { const { w, i } = arena(50, 50), t = new Touch(); t.down(1, 'ember', 0, 0); t.up(1); t.fill(i, w); assert.ok(i.ember); });
test('attack aims at the near enemy, and sliding off the button aims by hand', () => {
  const { w, a, i } = arena(2, 0), t = new Touch(); t.down(1, 'attack', 600, 300); t.fill(i, w); assert.deepEqual([i.ax, i.az], [a.x, a.z]);
  t.move(1, 600, 240); t.fill(i, w); assert.ok(i.ax < w.hero.x && i.az < w.hero.z);
});
test('aim ignores sleeping jars, arrivals and enemies being run from', () => {
  const { w, a } = arena(4, 0); assert.equal(pickTarget(w, 0, 0, 9, -1), a.id); assert.equal(pickTarget(w, -1, 0, 9, -1), -1);
  a.move = { ...a.move, name: 'dormant' }; assert.equal(pickTarget(w, 0, 0, 9, -1), -1); a.move = { ...a.move, name: 'idle' }; a.spawnT = 0.3; assert.equal(pickTarget(w, 0, 0, 9, -1), -1);
});
test('holding attack keeps the whole combo going', () => {
  const { w, a, i } = arena(1.6, 0), t = new Touch(), swings: string[] = []; a.hp = a.maxHp = 1e6; t.down(1, 'attack', 600, 300);
  for (let n = 0; n < 4 / DT; n++) { w.hero.hp = w.hero.maxHp; t.fill(i, w); w.step(i); clear(i); for (const e of w.events) if (e.e === 'swing') swings.push(e.move); w.events.length = 0; }
  assert.ok(swings.filter(s => s === 'slam').length >= 2, swings.join());
});
test('special charges while held and fires on release', () => {
  const { w, i } = arena(5, 0), t = new Touch(); t.down(1, 'special', 600, 300); let fired = 0; const go = (s: number) => { for (let n = 0; n < s / DT; n++) { w.hero.hp = w.hero.maxHp; t.fill(i, w); w.step(i); clear(i); for (const e of w.events) if (e.e === 'swing' && e.move === 'crescent') fired++; w.events.length = 0; } };
  go(0.35); assert.equal(fired, 0); t.up(1); go(0.3); assert.equal(fired, 1);
});
