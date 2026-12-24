// Boss fights by scripted players: npx node --experimental-strip-types tools/boss.ts [room index] [runs] [skill] [boons per run]
import { World, DT } from '../src/sim/world.ts'; import { Bot } from '../src/sim/bot.ts'; import { BOONS } from '../src/sim/boons/index.ts'; import { Rng } from '../src/sim/../core/rng.ts';
const room = +(process.argv[2] ?? 5), n = +(process.argv[3] ?? 60), skill = +(process.argv[4] ?? 0.6), picks = +(process.argv[5] ?? 5), ids = Object.keys(BOONS);
const wins: number[] = [], left: number[] = [], hurt: Record<string, [number, number]> = {}, used: Record<string, number> = {}, by: Record<string, [number, number, number]> = {}, at = [0, 0, 0, 0, 0]; let staggers = 0, bakes = 0, stuck = 0, lost = 0;
for (let s = 1; s <= n; s++) {
  const w = new World(s * 131), g = new Rng(s * 17), b = new Bot(s, skill); while (w.room.index < room) w.nextRoom(); const mine: string[] = []; for (let i = 0; i < picks; i++) { const id = g.pick(ids); if (mine.filter(q => q === id).length < 3) { mine.push(id); w.addBoon(id); } } w.hero.hp = w.hero.maxHp; w.events.length = 0;
  let t = 0, last = '', move = ''; for (; t < 400 && w.phase === 'fight'; t += DT) {
    w.step(b.step(w)); const k = w.actors.find(a => a.def === w.room.boss); if (k && k.move.name !== last) { last = k.move.name; used[last] = (used[last] ?? 0) + 1; if (last === 'stagger') staggers++; if (!['idle', 'walk'].includes(last)) move = last; }
    for (const e of w.events) { if (e.e === 'hit' && e.hero) { const q = hurt[e.kind + ' ' + move] ??= [0, 0]; q[0]++; q[1] += e.dmg; } if (e.e === 'zone' && e.def === 'baked' && k && Math.hypot(e.x - k.x, e.z - k.z) < 0.5 && e.r === 1.6) bakes++; if (e.e === 'fx' && (e.name === 'mother.craze' || e.name === 'unbroken.shock')) bakes++; if (e.e === 'boss' && e.stage === 'phase') at[e.n]!++; } w.events.length = 0;
  }
  const won = !w.hero.dead && w.phase !== 'fight'; if (won) { wins.push(t); left.push(w.hero.hp); } else if (w.hero.dead) lost++; else { stuck++; console.log('stuck', s, w.actors.map(a => a.def + ' ' + a.move.name + ' ' + Math.round(a.hp))); }
  for (const id of new Set(mine)) { const q = by[id] ??= [0, 0, 0]; q[0]++; if (won) { q[1]++; q[2] += t; } }
}
const mid = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
console.log({ room, runs: n, skill, won: wins.length, lost, stuck, medianSecs: mid(wins)?.toFixed(0), range: wins.length && [Math.min(...wins).toFixed(0), Math.max(...wins).toFixed(0)], medianHpLeft: mid(left), reachedPhase: at.slice(1, 4), staggersPerFight: (staggers / n).toFixed(1), bakesPerFight: (bakes / n).toFixed(1) });
console.log('attacks', used, '\nhurt by', Object.fromEntries(Object.entries(hurt).sort((a, b) => b[1][1] - a[1][1]).map(([k, [c, d]]) => [k, `${(c / n).toFixed(1)} a fight, ${(d / n).toFixed(0)} health`])));
console.log('won with', Object.fromEntries(Object.entries(by).map(([k, [c, v, t]]) => [k, `${Math.round((v / c) * 100)}% of ${c}, ${(t / (v || 1)).toFixed(0)} s`])));
