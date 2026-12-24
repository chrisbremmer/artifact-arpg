import { test } from 'node:test'; import assert from 'node:assert/strict';
import { World, DT, type Body } from '../src/sim/world.ts'; import { Bot } from '../src/sim/bot.ts'; import { generateRoom } from '../src/sim/room.ts';
const idle = { mx: 0, mz: 0, ax: 5, az: 5, attack: false, attackHeld: false, special: false, specialHeld: false, ember: false, dash: false, interact: false };
const fight = (seed: number, room = 5) => { const w = new World(seed, { from: { seed, room, hp: 100, grog: 0, kills: 0, runTime: 0, boons: [] } }); for (let i = 0; i < 700 && !w.actors.some(a => a.spawnT <= 0 && a.move.name === 'idle'); i++) { w.step(idle); w.events.length = 0; } return { w, k: w.actors[0]! as Body }; };
test('every sixth room is a boss room, and only those', () => { for (let s = 1; s < 40; s++) for (let i = 0; i < 18; i++) { const r = generateRoom(s, i); assert.equal(!!r.boss, i % 6 === 5); if (r.boss) assert.deepEqual(r.waves, [[{ def: r.boss, elite: false }]]); } });
test('boss arenas are open, connected and lit', () => {
  for (let s = 1; s < 200; s++) { const r = generateRoom(s, 5), at = (x: number, z: number) => r.grid[Math.floor(z - r.oz) * r.w + Math.floor(x - r.ox)]; assert.ok(r.props.filter(p => p.def === 'brazier' && p.lit).length >= 3, 'braziers ' + s); const d = r.doors[0]!; assert.ok(at(r.entry.x, r.entry.z) && at(r.moon.x, r.moon.z) && at(d.x + Math.sin(d.facing) * 0.6, d.z + Math.cos(d.facing) * 0.6), 'seed ' + s); assert.ok(!at(d.x - Math.sin(d.facing) * 0.4, d.z - Math.cos(d.facing) * 0.4), 'door in the wall, seed ' + s); }
});
for (const [room, id] of [[5, 'kneader'], [11, 'mother'], [17, 'unbroken']] as const) test(`${id} hurts the hero only inside a warning that was up for at least 0.45 s`, () => {
  let n = 0; for (let s = 1; s < 14; s++) {
    const { w } = fight(s, room), b = new Bot(s, 0), up = new Map<number, number>(); let t = 0;
    for (; t < 60 && w.phase === 'fight'; t += DT) {
      w.hero.hp = 100; const lit = w.telegraphs.filter(q => q.hostile && w.inShape(q)).map(q => q.t + DT * 2), foes = w.actors.filter(a => a.def !== id).length; for (const q of w.telegraphs) up.set(q.id, q.t); w.step(b.step(w));
      if (!foes) for (const e of w.events) if (e.e === 'hit' && e.hero) { n++; assert.ok(lit.some(q => q >= 0.45), `seed ${s} at ${t.toFixed(2)}: ${e.kind}, warned ${lit}`); } w.events.length = 0;
    }
  } assert.ok(n > 40, 'blows: ' + n);
});
test('it cannot be shoved, and breaks its helpers when it falls', () => {
  const { w, k } = fight(3); k.ai.cd = 99; const x = k.x, z = k.z; w.hero.invuln = 1e9; w.hero.x = x + 1; w.hero.z = z; for (let i = 0; i < 60; i++) w.step({ ...idle, mx: -1 }); assert.ok(Math.hypot(k.x - x, k.z - z) < 0.9);
  w.spawn('waster', false, x + 5, z); k.ai.guard = 0; k.hp = 1; w.events.length = 0; w.damage(k, { base: 50, kind: 'light', nx: 1, nz: 0, knock: 1, poise: 1, slot: 'attack' }); w.step(idle); assert.equal(w.actors.length, 0); assert.ok(w.events.some(e => e.e === 'boss' && e.stage === 'down'));
  for (let i = 0; i < 300; i++) w.step(idle); assert.equal(w.phase, 'offer');
});
test('phases come in order even when one blow crosses both, and fire bakes it', () => {
  const { w, k } = fight(4); w.hero.invuln = 1e9; k.hp = k.maxHp * 0.2; const n: number[] = []; for (let i = 0; i < 1200; i++) { w.step(idle); for (const e of w.events) if (e.e === 'boss') n.push(e.n); w.events.length = 0; } assert.deepEqual(n, [1, 2]);
  for (let i = 0; i < 600 && k.ai.guard; i++) w.step(idle); w.status(k, 'scorch', 9); w.step(idle); w.step(idle); assert.ok(k.ai.baked! > 0);
});
test('Mother Lustre loses three coats, ends as a small bare pot, and heat crazes her', () => {
  const { w, k } = fight(4, 11); assert.equal(k.def, 'mother'); w.hero.invuln = 1e9; for (let i = 0; i < 600 && k.ai.guard; i++) w.step(idle); w.status(k, 'scorch', 9); w.step(idle); w.step(idle); assert.ok(k.ai.crazed! > 0 && k.brittle > 0);
  k.hp = k.maxHp * 0.05; const n: number[] = []; for (let i = 0; i < 1400; i++) { w.step(idle); for (const e of w.events) if (e.e === 'boss') n.push(e.n); w.events.length = 0; } assert.deepEqual(n, [1, 2, 3]); assert.ok(k.radius < 0.7 && k.brittle === 0 && !k.dead);
});
