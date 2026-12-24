// A boss (the last one unless told) as a whole run meets it: a scripted player earns its boons room by room, kept alive on the way, then fights with 85% health.
// npx node --experimental-strip-types tools/run-boss.ts [runs] [skill] [weapon] [first seed] [room index of the boss]
import { World, DT } from '../src/sim/world.ts'; import { Bot } from '../src/sim/bot.ts'; import { plainSetup } from '../src/sim/rules.ts'; import type { WeaponId } from '../src/sim/types.ts';
const n = +(process.argv[2] ?? 12), skill = +(process.argv[3] ?? 0.75), weapon = (process.argv[4] ?? 'sherdblade') as WeaponId, from = +(process.argv[5] ?? 1), room = +(process.argv[6] ?? 17), cost: number[] = [], secs: number[] = [], max: number[] = []; let died = 0, never = 0;
for (let s = from; s < from + n; s++) {
  const w = new World(s * 77, { setup: plainSetup(s * 77, weapon) }), b = new Bot(s, skill), h = w.hero; let t = 0, boss = -1, hurt = 0;
  for (; t < 2400 && w.phase !== 'dead' && w.phase !== 'won'; t += DT) {
    if (w.room.index < room) h.hp = h.maxHp; else if (boss < 0) { boss = t; h.hp = h.maxHp * 0.85; }
    w.step(b.step(w)); if (boss >= 0) { for (const e of w.events) if (e.e === 'hit' && e.hero) hurt += e.dmg; if (w.phase !== 'fight') break; } w.events.length = 0;
  }
  if (boss < 0) { never++; continue; } if (h.dead) died++; cost.push(hurt); secs.push(t - boss); max.push(h.maxHp);
}
const mid = (a: number[]) => Math.round([...a].sort((x, y) => x - y)[a.length >> 1] ?? 0);
console.log(JSON.stringify({ room, weapon, skill, fights: cost.length, died, never, medianDamageTaken: mid(cost), maxHealth: mid(max), medianSecs: mid(secs) }));
