// Every boon, one file per glaze, and the choice offered after a room.
import type { World } from '../world.ts';
import type { BoonOffer } from '../types.ts';
import type { BoonDef } from './kit.ts';
import { ash } from './ash.ts';
import { celadon } from './celadon.ts';
import { cobalt } from './cobalt.ts';
import { lustre } from './lustre.ts';
import { oxblood } from './oxblood.ts';
import { raku } from './raku.ts';
import { tenmoku } from './tenmoku.ts';
export type { BoonDef, Hooks } from './kit.ts';
export { arc } from './kit.ts';

const LIST: BoonDef[] = [...oxblood, ...cobalt, ...tenmoku, ...celadon, ...ash, ...lustre, ...raku];
export const BOONS: Record<string, BoonDef> = Object.fromEntries(LIST.map(b => [b.id, b]));

/** Three choices from three different glazes when possible. */
export function offersFor(w: World): BoonOffer[] {
  const burns = w.hero.boons.some(q => q.id === 'slowburn' || q.id === 'hotfoot'), pool = w.rng.shuffle(LIST.filter(b => b.id !== 'flashover' || burns)), // useless without a source of Scorch
    out: BoonDef[] = [];
  for (const b of pool) if (out.length < 3 && !out.some(o => o.glaze === b.glaze) && !(w.hero.boons.find(q => q.id === b.id && q.level >= 3))) out.push(b);
  for (const b of pool) if (out.length < 3 && !out.includes(b)) out.push(b);
  return out.map(b => { const l = (w.hero.boons.find(q => q.id === b.id)?.level ?? 0) + 1; return { id: b.id, name: b.name + (l > 1 ? ' ' + 'I'.repeat(l) : ''), glaze: b.glaze, slot: b.slot, rarity: l === 1 ? 'raw' : l === 2 ? 'glazed' : 'gilded', text: b.text(l) }; });
}
