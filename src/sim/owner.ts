import type { SimEvent } from './types.ts';
const cache = new Map<string, string>();
/** Whose content files an event belongs to: the part before the dot in its name or def, or ''. */
export function ownerOf(e: SimEvent): string {
  const n = e.e === 'fx' ? e.name : 'def' in e ? e.def : ''; let o = cache.get(n); if (o === undefined) { const i = n.indexOf('.'); cache.set(n, (o = i < 0 ? n : n.slice(0, i))); } return o;
}
/** The same for a projectile or zone def. */
export const ownerOfDef = (def: string): string => { let o = cache.get(def); if (o === undefined) { const i = def.indexOf('.'); cache.set(def, (o = i < 0 ? def : def.slice(0, i))); } return o; };
