// Bot fights against chosen enemies, to find soft locks and odd balance. node --experimental-strip-types tools/enemy-fights.ts <ids, comma separated> [runs] [skill] [room]
// Every wave of the room is refilled with those enemies (and a waster now and then); a run lasts until the hero breaks or clears four rooms.
import { World, DT } from '../src/sim/world.ts'; import { Bot } from '../src/sim/bot.ts'; import { Rng } from '../src/sim/../core/rng.ts';
const ids = (process.argv[2] ?? 'waster').split(','), runs = +(process.argv[3] ?? 40), skill = +(process.argv[4] ?? 0.6), start = +(process.argv[5] ?? 4), moves: Record<string, number> = {}, hurt: Record<string, number> = {}, end: Record<string, number> = {}, rooms: number[] = []; let stuck = 0, secs = 0, kills = 0, long = 0;
for (let s = 1; s <= runs; s++) {
  const w = new World(s * 131, { from: { seed: s * 131, room: start, hp: 100, grog: 0, kills: 0, runTime: 0, boons: [] } }), b = new Bot(s, skill), g = new Rng(s); let room = -1, t = 0, quiet = 0, alive = 0, hp = -1;
  for (; t < 400 && w.phase !== 'dead' && w.room.index < start + 4; t += DT) {
    if (w.room.index !== room) { room = w.room.index; w.room.waves = w.room.waves.slice(0, 3).map((v, k) => Array.from({ length: Math.min(8, 3 + k + Math.floor(room / 3)) }, () => ({ def: g.chance(0.15) ? 'waster' : ids[g.int(0, ids.length - 1)]!, elite: k === 2 && g.chance(0.12) }))); }
    w.step(b.step(w)); const near = w.actors.slice().sort((p, q) => Math.hypot(p.x - w.hero.x, p.z - w.hero.z) - Math.hypot(q.x - w.hero.x, q.z - w.hero.z));
    for (const e of w.events) { if (e.e === 'windup') moves[e.def + '.' + e.move] = (moves[e.def + '.' + e.move] ?? 0) + 1; if (e.e === 'hit' && e.hero) { const o = near.find(a => /slam|charge|blow|stamp|swell|fuse|spit|roll|bite|lob|chop|dive|cast|cut/.test(a.move.name)) ?? near[0], k = (o?.def ?? '?') + '.' + (o?.move.name ?? '?'); hurt[k] = Math.round((hurt[k] ?? 0) + e.dmg); } if (e.e === 'death') kills++; } w.events.length = 0;
    for (const a of w.actors) if (!Number.isFinite(a.x + a.z + a.y + a.facing + a.hp)) throw new Error(`${a.def} ${a.move.name} went NaN, seed ${s}`);
    // Nothing gained or lost by either side for a long time means somebody is stuck.
    const sum = w.actors.reduce((q, a) => q + a.hp, 0) + w.hero.hp + w.room.wave * 1e4 + w.room.index * 1e6; if (Math.abs(sum - hp) > 0.01) { hp = sum; quiet = 0; } else if ((quiet += DT) > 40) { stuck++; console.log('stuck: seed', s, 'room', w.room.index, w.phase, w.actors.map(a => `${a.def}.${a.move.name} hp${Math.round(a.hp)} @${a.x.toFixed(1)},${a.z.toFixed(1)}`).join(' '), 'hero', w.hero.x.toFixed(1), w.hero.z.toFixed(1)); break; } alive = w.actors.length; long = Math.max(long, quiet);
  }
  void alive; secs += t; rooms.push(w.room.index - start); const k = w.phase === 'dead' ? 'died' : w.room.index >= start + 4 ? 'cleared' : 'time'; end[k] = (end[k] ?? 0) + 1;
}
console.log(JSON.stringify({ ids, runs, skill, end, stuck, roomsCleared: (rooms.reduce((a, b) => a + b, 0) / runs).toFixed(1), secsPerKill: (secs / kills).toFixed(1), longestQuiet: long.toFixed(0), windups: moves, hurt }));
