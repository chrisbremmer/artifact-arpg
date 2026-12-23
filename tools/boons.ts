// What each glaze is worth in bots' hands. node --experimental-strip-types tools/boons.ts <mode> [runs] [skill] [weapon] [filter]
//   each    one room per seed with one boon at level 2: time to clear and integrity lost, against the same rooms without it
//   build   whole runs that take one glaze whenever it is offered: rooms reached, wins, and share of damage by glaze
//   pairs   as `each`, for the fired pairs with a few boons of both glazes on
import { World, DT } from '../src/sim/world.ts'; import { Bot } from '../src/sim/bot.ts'; import { BOONS } from '../src/sim/boons/index.ts'; import { plainSetup } from '../src/sim/rules.ts'; import type { GlazeId, WeaponId } from '../src/sim/types.ts';
const [mode = 'each', n0, s0, weapon = 'sherdblade', filter = ''] = process.argv.slice(2), n = +(n0 ?? 12), skill = +(s0 ?? 0.6), GLAZES: GlazeId[] = ['oxblood', 'cobalt', 'tenmoku', 'celadon', 'ash', 'lustre', 'raku'];
/** What a passive needs beside it to do anything. */
const BASE: Record<GlazeId, string[]> = { oxblood: ['slowburn', 'hotfoot'], cobalt: ['livewire', 'staticcling'], tenmoku: ['deadweight', 'backwall'], celadon: ['crackleglaze', 'hairline'], ash: ['afterthought', 'leftbehind'], lustre: ['giltedge', 'sureofit'], raku: ['shortfuse', 'headfirst'] };
const setup = (s: number) => plainSetup(s, weapon as WeaponId), known = (l: string[]) => l.filter(b => BOONS[b]);
function room(boons: string[], at = 4) {
  let time = 0, lost = 0, dead = 0; for (let s = 1; s <= n; s++) {
    const w = new World(s * 31, { setup: setup(s * 31), from: { seed: s * 31, setup: setup(s * 31), room: at, hp: 100, grog: 40, kills: 0, runTime: 0, boons: [] } }), b = new Bot(s, skill); for (const id of boons) w.addBoon(id); let t = 0, hp = w.hero.hp;
    for (; t < 150 && w.phase === 'fight'; t += DT) { w.step(b.step(w)); w.events.length = 0; if (w.hero.hp < hp) lost += hp - w.hero.hp; hp = w.hero.hp; if (hp < 50) w.hero.hp = hp = 100; } time += t; if (t >= 150) dead++;
  } return { time: time / n, lost: lost / n, stuck: dead };
}
if (mode === 'each' || mode === 'pairs') {
  const bare = new Map<string, ReturnType<typeof room>>(), of = (l: string[]) => { const k = l.join(); let r = bare.get(k); if (!r) bare.set(k, r = room(l)); return r; };
  console.log('no boons', of([]).time.toFixed(1) + ' s, lost ' + of([]).lost.toFixed(0)); const rows: [string, number, number, string][] = [];
  for (const b of Object.values(BOONS)) {
    if (!!b.pair !== (mode === 'pairs') || (filter && !(b.glaze + b.id).includes(filter))) continue; const base = b.pair ? known([...BASE[b.pair[0]], ...BASE[b.pair[1]]]) : b.needs ? known(BASE[b.glaze]) : [], was = of(base), now = room([...base, b.id, ...((b.max ?? 3) > 1 ? [b.id] : [])]);
    rows.push([b.glaze, now.time / was.time, now.lost - was.lost, `${b.glaze.padEnd(8)} ${b.id.padEnd(16)} time x${(now.time / was.time).toFixed(2)}  lost ${(now.lost - was.lost).toFixed(0).padStart(4)}${base.length ? '  beside ' + base.join('+') : ''}${now.stuck ? '  STUCK ' + now.stuck : ''}`]);
  }
  for (const r of rows.sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1])) console.log(r[3]);
} else for (const g of ['any', ...GLAZES].filter(g => !filter || g === filter)) {
  const rooms: number[] = [], by: Record<string, number> = {}; let wins = 0, stuck = 0, secs = 0;
  for (let s = 1; s <= n; s++) {
    const w = new World(s * 77, { setup: setup(s * 77) }), b = new Bot(s, skill); let t = 0; for (; t < 2400 && w.phase !== 'dead' && w.phase !== 'won'; t += DT) {
      if (w.phase === 'offer' && g !== 'any') { const i = w.offers.findIndex(o => o.glaze === g || BOONS[o.id]!.pair?.includes(g as GlazeId)); if (i >= 0) w.pickBoon(i); }
      w.step(b.step(w)); for (const e of w.events) if (e.e === 'hit' && !e.hero) { const k = e.kind === 'glaze' || e.kind === 'burn' || e.kind === 'arc' ? e.glaze ?? '?' : e.kind === 'collide' ? 'thrown' : 'weapon'; by[k] = (by[k] ?? 0) + e.dmg; } w.events.length = 0;
    } rooms.push(w.room.index + 1); if (w.phase === 'won') wins++; if (t >= 2400) stuck++; secs += w.runTime;
  }
  rooms.sort((a, b) => a - b); const all = Object.values(by).reduce((a, b) => a + b, 0); console.log(g.padEnd(8), `median room ${rooms[n >> 1]}, best tenth ${rooms[Math.floor(n * 0.9)]}, wins ${wins}/${n}, stuck ${stuck}, ${(secs / n / 60).toFixed(1)} min `, Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((v / all) * 100)}%`).join(' '));
}
