import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as S from '../src/story/index.ts';
import { World } from '../src/sim/world.ts';
const NOW = 1.8e12, result = (o: Partial<S.RunResult> = {}): S.RunResult => ({ at: NOW, seed: 5, won: false, room: 4, biome: 'breakage', weapon: 'sherdblade', time: 300, kills: 30, killer: 'waster', glaze: null, boons: 3, grog: 40, leaf: 0, cones: 0, daily: null, broke: [], ...o });
const played = (n: number) => { const s = S.newStory(); for (let i = 0; i < n; i++) S.finishRun(s, result({ at: NOW + i, room: 1 + (i * 5) % 17, won: i % 9 === 8, broke: i % 3 ? [] : ['kneader'], seed: i + 1 })); return s; };

test('a damaged story becomes a sound one and a sound one survives untouched', () => {
  const s = played(12); s.heard.push('m.hello'); s.prints.push('tea'); assert.deepEqual(S.readStory(JSON.parse(JSON.stringify(s))), s);
  for (const bad of [null, 5, 'x', [], {}, { runs: 'x', mends: [1], heard: 'no', pick: 7, last: {}, daily: { x: 1 } }]) assert.deepEqual(S.readStory(bad), S.newStory());
  const odd = S.readStory(JSON.parse('{"runs":-4,"kills":1e99,"mends":{"__proto__":9,"walls":2.7},"heard":["ok","ok",3],"pick":{"weapon":"spoon"}}')); assert.equal(odd.runs, 0); assert.deepEqual(odd.mends, { walls: 2 }); assert.deepEqual(odd.heard, ['ok']); assert.equal(odd.pick.weapon, 'sherdblade');
});
test('merging is the same both ways round, and twice over', () => {
  const a = played(5), b = played(9); a.prints.push('urn'); b.prints.push('tea'); a.leafSpent = 4; a.mends.walls = 1; b.pick.weapon = 'tongs'; b.pick.at = 9; a.daily['2026-12-01'] = { room: 3, won: false, time: 9 }; b.daily['2026-12-01'] = { room: 18, won: true, time: 900 };
  const m = S.mergeStory(a, b), n = S.mergeStory(b, a); assert.deepEqual(m, n); assert.deepEqual(S.mergeStory(m, a), m); assert.deepEqual(S.mergeStory(m, m), m); assert.deepEqual(m.prints, ['tea', 'urn']); assert.equal(m.pick.weapon, 'tongs'); assert.equal(m.daily['2026-12-01']!.won, true); assert.equal(m.mends.walls, 1);
});
test('a copy by hand carries everything bought and found, and a broken one is refused', () => {
  const s = played(20); s.prints.push('tea', 'urn'); const c = S.toCode(s), back = S.fromCode('  ' + c.slice(0, 40) + '\n' + c.slice(40))!; assert.equal(S.leaf(back), S.leaf(s)); assert.deepEqual(back.prints, s.prints); assert.deepEqual(back.broke, s.broke);
  for (const bad of ['', 'hello', c.slice(0, -9), c.replace('KILN1.e', 'KILN1.f')]) assert.equal(S.fromCode(bad), null);
});
test('money never goes below nothing and prices rise', () => {
  const s = S.newStory(); assert.equal(S.buyMend(s, 'walls'), false); s.leafGot = 1000; for (const m of S.MENDS) { for (const c of m.cost) { const was = S.leaf(s); assert.ok(S.buyMend(s, m.id)); assert.equal(S.leaf(s), was - c); } assert.equal(S.buyMend(s, m.id), false); assert.deepEqual([...m.cost].sort((a, b) => a - b), m.cost); }
  s.grogGot = 200; assert.ok(S.buyPinch(s, 'tile', 1)); assert.equal(S.grog(s), 20); assert.equal(S.buyPinch(s, 'nobody', 1), false); assert.ok(S.buyPinch(s, 'bank', 2)); assert.equal(S.grog(s), 140); assert.ok(S.buyPinch(s, 'bank', 3)); assert.equal(S.grog(s), 200); assert.equal(s.pick.pinch, null);
});
test('spare grog buys gold leaf, one flake at a time', () => { const s = S.newStory(); s.grogGot = S.FLAKE * 2 + 1; assert.ok(S.buyFlake(s)); assert.ok(S.buyFlake(s)); assert.equal(S.buyFlake(s), false); assert.equal(S.leaf(s), 2); assert.equal(S.grog(s), 1); });
test('a run starts on the terms chosen, and they survive being stored', () => {
  const s = played(9); assert.ok(S.conesOpen(s)); s.leafGot = 500; S.buyMend(s, 'walls'); S.buyMend(s, 'drying'); s.grogGot = 100; S.buyPinch(s, 'crock', 1); S.setCone(s, 'dry', 1, 1); S.setCone(s, 'hard', 9, 1);
  const u = S.setupRun(s, 77); assert.equal(u.rules.hp, 33); assert.equal(u.rules.mend, -12, 'Bone Dry beats Quick Drying'); assert.ok(Math.abs(u.rules.enemyHp - 1.45) < 1e-9); assert.equal(S.coneCount(u.cones), 4);
  assert.deepEqual(S.readSetup(JSON.parse(JSON.stringify(u)), 77), u); assert.deepEqual(S.readSetup('junk', 3), S.plainSetup(3)); S.startRun(s, u, 5); assert.equal(s.pick.pinch, null);
  const fresh = S.newStory(); fresh.pick.weapon = 'blowpipe'; fresh.pick.cones = { hard: 3 }; assert.equal(S.setupRun(fresh, 1).weapon, 'sherdblade'); assert.deepEqual(S.setupRun(fresh, 1).cones, {});
});
test('the daily run is the same for everyone and changes every day', () => {
  const day = S.dayOf(NOW); assert.match(day, /^\d{4}-\d\d-\d\d$/); assert.deepEqual(S.dailySetup(day), S.dailySetup(day)); const seeds = new Set<number>(), weapons = new Set<string>(); for (let i = 0; i < 120; i++) { const u = S.dailySetup(S.dayOf(NOW + i * 864e5)); seeds.add(u.seed); weapons.add(u.weapon); assert.equal(Object.keys(u.cones).length, 2); } assert.equal(seeds.size, 120); assert.equal(weapons.size, 4);
});
test('every weapon opens within seven broken runs, however short', () => { const s = S.newStory(); for (let i = 0; i < 7; i++) S.finishRun(s, result({ room: 1 })); for (const w of S.WEAPON_CARDS) assert.ok(w.open(s), w.id); });
test('the log knows who did it and hands out the prints it saw earned', () => {
  const s = S.newStory(), w = new World(3), l = new S.RunLog(S.plainSetup(3)); l.onEvent({ e: 'spawn', id: 9, def: 'waster', x: 0, z: 0, dur: 1 }); l.onEvent({ e: 'windup', id: 9, def: 'waster', move: 'slam', x: 0, z: 0, dur: 1 }); l.onEvent({ e: 'hit', id: 1, by: 0, x: 0, y: 0, z: 0, nx: 0, nz: 0, dmg: 9, kind: 'heavy', crit: false, kill: true, glaze: null, hero: true });
  const f = l.finish(s, w, false, NOW); assert.equal(f.result.killer, 'waster'); assert.deepEqual(f.prints.map(p => p.id), ['short']); assert.equal(s.deaths, 1); assert.equal(s.brokenBy.waster, 1); assert.equal(s.met.waster, 1); assert.deepEqual(f.opened, ['Twin Tongs']);
  const c = new S.RunLog(S.plainSetup(3), 0); c.onEvent({ e: 'boss', id: 5, def: 'kneader', stage: 'enter', n: 0 }); c.onEvent({ e: 'boss', id: 5, def: 'kneader', stage: 'down', n: 0 }); w.room.index = 7; const k = c.finish(s, w, false, NOW + 1); assert.deepEqual(k.result.broke, ['kneader']); assert.deepEqual(k.prints.map(p => p.id), ['clean']);
});
test('everyone always has something to say, nothing twice in a row, and every line can be reached', () => {
  const ids = new Set<string>(); for (const l of S.LINES) { assert.ok(!ids.has(l.id), l.id); ids.add(l.id); for (const [, t] of l.beats) { assert.ok(t.length < 260, l.id + ' is long'); assert.ok(!/[—–]|undefined/.test(t), l.id); } }
  const s = S.newStory(), talk = S.createTalk(), who = ['mender', 'pip', 'grog', 'urn'] as const, killers = ['waster', 'slipjar', 'crockling', 'platter', 'kneader', 'mother', 'unbroken'];
  for (let i = 0; i < 90; i++) {
    for (const q of who) { let last = ''; for (let k = 0; k < 4; k++) { const l = talk.say(q, s), t = S.fill(l.beats[0]![1], s); assert.ok(t && !t.includes('{'), t); assert.notEqual(t, last); last = t; } }
    if (i === 30) s.prints.push('stock'); if (i === 35) s.prints.push('tea', 'urn'); if (i === 45) s.prints.push('still', 'lamps'); if (i === 60) s.prints.push('short', 'clean'); if (i === 4) S.buyPinch(s, 'bank', 1);
    const k = killers[i % 7]!; for (const b of ['kneader', 'mother', 'unbroken']) if (i > 6) s.met[b] = 1; const won = i > 20 && i % 6 === 0, r = result({ at: NOW + i, seed: i, killer: won ? null : k, room: won ? 18 : i % 5 === 1 ? 1 : 3 + (i % 14), won, cones: won ? 4 : 0, kills: 40, broke: won ? ['kneader', 'mother', 'unbroken'] : [] }), f = S.finishRun(s, r), e = S.endLine(s, r, f.best); assert.ok(e.text && !e.text.includes('{'));
  }
  assert.deepEqual([...ids].filter(i => !s.heard.includes(i)), [], 'lines nobody ever hears');
});
test('the whole story stays small', () => { const s = played(300); s.heard = S.LINES.map(l => l.id); s.prints = S.PRINTS.map(p => p.id); s.glazes = Array.from({ length: 70 }, (_, i) => 'somelongglaze' + i); assert.ok(JSON.stringify(s).length < 6000, '' + JSON.stringify(s).length); });
