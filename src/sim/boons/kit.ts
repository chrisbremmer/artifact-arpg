// What a boon can do, and helpers they share.
import type { Body, Strike, World } from '../world.ts';
import type { BoonOffer, GlazeId } from '../types.ts';

/** Every boon is a small set of hooks. They stack freely: stacking is where the synergies come from. */
export interface Hooks {
  swingGlaze?: GlazeId; slamGlaze?: GlazeId; dashGlaze?: GlazeId; specialGlaze?: GlazeId;
  onGain?(w: World, level: number): void;
  onStep?(w: World, level: number): void;
  onHit?(w: World, a: Body, s: Strike, dmg: number, level: number): void;
  onKill?(w: World, a: Body, s: Strike, level: number): void;
  onStagger?(w: World, a: Body, level: number): void;
  onSlam?(w: World, x: number, z: number, r: number, level: number): void;
  onDash?(w: World, level: number): void;
  onDashStep?(w: World, level: number): void;
}
export interface BoonDef { id: string; name: string; glaze: GlazeId; slot: BoonOffer['slot']; text(level: number): string; hooks: Hooks }

/** Lightning to the nearest bodies. Chains never re-trigger chains of the same kind, so nothing loops forever. */
export function arc(w: World, from: Body, count: number, dmg: number, range = 5) {
  const near = w.actors.filter(a => a !== from && !a.dead && a.spawnT <= 0).map(a => ({ a, d: Math.hypot(a.x - from.x, a.z - from.z) })).filter(q => q.d < range).sort((p, q) => p.d - q.d).slice(0, count);
  for (const { a, d } of near) { w.emit({ e: 'arc', x0: from.x, y0: from.height * 0.6, z0: from.z, x1: a.x, y1: a.height * 0.6, z1: a.z, glaze: 'cobalt' }); w.damage(a, { base: dmg, kind: 'arc', nx: (a.x - from.x) / (d || 1), nz: (a.z - from.z) / (d || 1), knock: 1.5, poise: 7, slot: 'passive', glaze: 'cobalt' }); }
  return near.length;
}
export const pct = (n: number) => Math.round(n * 100) + '%';
