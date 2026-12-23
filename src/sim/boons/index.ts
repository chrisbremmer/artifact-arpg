// Every boon, one file per glaze, and the choice offered after a room.
import type { World } from '../world.ts';
import type { BoonOffer } from '../types.ts';
import type { BoonDef } from './kit.ts';
import { holds } from './kit.ts';
import { ash } from './ash.ts';
import { celadon } from './celadon.ts';
import { cobalt } from './cobalt.ts';
import { lustre } from './lustre.ts';
import { oxblood } from './oxblood.ts';
import { pairs } from './pairs.ts';
import { raku } from './raku.ts';
import { tenmoku } from './tenmoku.ts';
export type { BoonDef, Hooks } from './kit.ts';
export { arc } from './kit.ts';

const LIST: BoonDef[] = [
  ...oxblood,
  ...cobalt,
  ...tenmoku,
  ...celadon,
  ...ash,
  ...lustre,
  ...raku,
  ...pairs,
];
export const BOONS: Record<string, BoonDef> = Object.fromEntries(LIST.map(b => [b.id, b]));

/** How likely a boon is to turn up, 1 being usual. What the hero already wears comes back more often, so that a build comes together. */
const weight = (w: World, b: BoonDef, level: number) => (b.pair ? 7 : level ? 3.5 : holds(w, b.glaze) ? 1.6 : 1);
/** The choice after a room, from different glazes when possible. */
export function offersFor(w: World): BoonOffer[] {
  const n = w.setup.rules.offers, level = (b: BoonDef) => w.hero.boons.find(q => q.id === b.id)?.level ?? 0;
  const open = LIST.filter(b => level(b) < (b.max ?? 3) && (b.needs?.(w) ?? true) && (!b.pair || (holds(w, b.pair[0]) && holds(w, b.pair[1])))),
    pool = open.map(b => ({ b, k: w.rng.next() ** (1 / weight(w, b, level(b))) })).sort((p, q) => q.k - p.k).map(q => q.b), out: BoonDef[] = [];
  for (const b of pool) if (out.length < n && !out.some(o => o.glaze === b.glaze)) out.push(b);
  for (const b of pool) if (out.length < n && !out.includes(b)) out.push(b);
  return out.map(b => { const l = level(b) + 1; return { id: b.id, name: b.name + (l > 1 ? ' ' + 'I'.repeat(l) : ''), glaze: b.glaze, slot: b.slot, rarity: b.pair || l > 2 ? 'gilded' : l === 1 ? 'raw' : 'glazed', text: b.text(l) }; });
}
