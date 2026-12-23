import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readKept, readRun } from '../src/core/save.ts';
import { World } from '../src/sim/world.ts';

test('a stored run comes back as it was, and a damaged one does not', () => {
  const w = new World(7); w.addBoon('slowburn'); w.addBoon('slowburn'); w.addBoon('livewire'); w.nextRoom(); w.hero.hp = 41; w.hero.grog = 1;
  const kept = JSON.parse(JSON.stringify(w.save())); assert.deepEqual(readRun(kept), w.save());
  const back = new World(kept.seed, { from: readRun(kept)! }); assert.deepEqual(back.save(), w.save()); assert.deepEqual(back.room, w.room);
  for (const bad of [null, {}, 'x', { ...kept, hp: 0 }, { ...kept, room: 1.5 }, { ...kept, seed: 'a' }, { ...kept, boons: null }]) assert.equal(readRun(bad), null);
  assert.deepEqual(readRun({ ...kept, boons: [...kept.boons, { id: 'gone', level: 1 }, { id: 'toString', level: 1 }, null] })!.boons, kept.boons, 'glazes that no longer exist are left out');
  assert.deepEqual(readKept({ at: 5, run: kept }), { at: 5, run: kept }); assert.deepEqual(readKept({ at: 5, run: null }), { at: 5, run: null }); for (const bad of [null, {}, { at: 'x', run: kept }]) assert.deepEqual(readKept(bad), { at: 0, run: null });
});
