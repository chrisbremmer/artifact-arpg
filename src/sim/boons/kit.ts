// What a boon can do, and helpers they share.
import type { Body, Strike, World } from '../world.ts';
import type { BoonOffer, GlazeId, Projectile, Prop, StatusId } from '../types.ts';
import type { Things } from '../things.ts';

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
  onDashEnd?(w: World, level: number): void;
  /** Multiplies the damage of every strike the hero causes. Look at s.slot and s.kind to choose. */
  scale?(w: World, a: Body, s: Strike, level: number): number;
  /** A direct blow or ember that landed as a critical hit. Runs after onHit. */
  onCrit?(w: World, a: Body, s: Strike, dmg: number, level: number): void;
  /** Multiplies damage the hero is about to take. */
  taken?(w: World, s: Strike, level: number): number;
  /** The hero was hurt and lives. */
  onHurt?(w: World, s: Strike, dmg: number, level: number): void;
  /** This blow would kill the hero. Return true to prevent it, and set the hero's health yourself. */
  onFatal?(w: World, s: Strike, level: number): boolean;
  /** The special has begun. */
  onSpecial?(w: World, level: number): void;
  onEmber?(w: World, p: Projectile, level: number): void;
  onEmberHit?(w: World, a: Body, level: number): void;
  onEmberHome?(w: World, level: number): void;
  /** An enemy gained a status it did not have. */
  onStatus?(w: World, a: Body, id: StatusId, level: number): void;
  onProp?(w: World, p: Prop, level: number): void;
  onRoom?(w: World, level: number): void;
  onClear?(w: World, level: number): void;
}
export interface BoonDef extends Things {
  id: string; name: string; glaze: GlazeId; slot: BoonOffer['slot']; text(level: number): string; hooks: Hooks;
  /** Offered only when this is true: for boons that need something to work with. */
  needs?(w: World): boolean;
  /** A fired pair: offered only to a hero who holds both glazes. */
  pair?: readonly [GlazeId, GlazeId];
  /** Highest level, 3 unless given. */
  max?: number;
}

/** Lightning to the nearest bodies. Chains never re-trigger chains of the same kind, so nothing loops forever. */
export function arc(w: World, from: Body, count: number, dmg: number, range = 5) {
  const near = w.actors.filter(a => a !== from && !a.dead && a.spawnT <= 0).map(a => ({ a, d: Math.hypot(a.x - from.x, a.z - from.z) })).filter(q => q.d < range).sort((p, q) => p.d - q.d).slice(0, count);
  for (const { a, d } of near) { w.emit({ e: 'arc', x0: from.x, y0: from.height * 0.6, z0: from.z, x1: a.x, y1: a.height * 0.6, z1: a.z, glaze: 'cobalt' }); w.damage(a, { base: dmg, kind: 'arc', nx: (a.x - from.x) / (d || 1), nz: (a.z - from.z) / (d || 1), knock: 1.5, poise: 7, slot: 'passive', glaze: 'cobalt' }); }
  return near.length;
}
/** Damage a glaze does by itself: no freeze, no camera kick, a small coloured number, and it never sets off another boon's onHit. */
export const sting = (w: World, a: Body, glaze: GlazeId, base: number, nx = 0, nz = 0, knock = 0, poise = 0, heavy = false) => w.damage(a, { base, kind: 'glaze', nx, nz, knock, poise, slot: 'passive', glaze, heavy });
/** The same to everyone in a circle, props included. */
export const burst = (w: World, glaze: GlazeId, x: number, z: number, r: number, base: number, knock = 5, poise = 15, skip = 0) => w.blast(x, z, r, { base, kind: 'glaze', knock, poise, slot: 'passive', glaze }, skip);
/** Tell the effects and sounds. name: '<glaze>.<what>'. */
export const show = (w: World, name: string, x: number, z: number, r = 1, o: { id?: number; y?: number; nx?: number; nz?: number } = {}) => w.emit({ e: 'fx', name, id: o.id ?? 0, x, y: o.y ?? 0, z, nx: o.nx ?? 0, nz: o.nz ?? 0, r });
/** May this happen again? At most once every `secs`, counted for one enemy or, with no enemy, for the room. */
export function ready(w: World, key: string, secs: number, a?: Body): boolean { const m = a ? a.ai : w.mem; if ((m[key] ?? -99) > w.time - secs) return false; m[key] = w.time; return true; }
/** The nearest enemies to a point, closest first. */
export function nearest(w: World, x: number, z: number, r: number, n: number, skip = 0): Body[] {
  return w.actors.filter(a => a.id !== skip && !a.dead && a.spawnT <= 0 && Math.hypot(a.x - x, a.z - z) - a.radius < r).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, n);
}

interface Due { at: number; room: object; f(): void }
const queues = new WeakMap<World, Due[]>();
/** Do something in a moment. A chain of these reads as a ripple instead of one flash, and can never loop within a step. Forgotten when the room changes. */
export function soon(w: World, secs: number, f: () => void) { let q = queues.get(w); if (!q) queues.set(w, q = []); q.push({ at: w.time + secs, room: w.room, f }); }
function runDue(w: World) {
  const q = queues.get(w); if (!q?.length) return;
  for (let i = 0, n = q.length; i < n; i++) if (q[i]!.at <= w.time || q[i]!.room !== w.room) { const d = q[i]!; q.splice(i--, 1); n--; if (d.room === w.room && !w.hero.dead) d.f(); }
}
/** Gives a glaze's boons what they share: `soon`, and a step that runs once however many of them are held. */
export const family = (glaze: string, list: BoonDef[], step?: (w: World) => void): BoonDef[] => list.map(d => ({ ...d, hooks: { ...d.hooks, onStep(w, l) { runDue(w); if (step && w.mem[glaze + '.at'] !== w.time) { w.mem[glaze + '.at'] = w.time; step(w); } d.hooks.onStep?.(w, l); } } }));
/** Does the hero hold a boon of this glaze, or one of these boons? */
export const holds = (w: World, g: GlazeId) => w.hero.boons.some(b => w.boon(b.id).glaze === g);
export const owns = (w: World, ...ids: string[]) => w.hero.boons.some(b => ids.includes(b.id));
export const pct = (n: number) => Math.round(n * 100) + '%';
