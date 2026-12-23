// What the weapons share: a timed swing, the sweep that lands it, the finisher boons hook into, and small movement helpers.
import { angDiff, clamp, turnTo } from '../../core/math.ts';
import { aimAngle, locomote } from '../hero.ts';
import { DT, setMove, type Body, type Strike, type World } from '../world.ts';
import type { Input } from '../types.ts';

/** t: seconds. The blow is live from `on` to `off`; a new attack may start at `chain`. walk: share of running speed kept while swinging. */
export interface Swing { dur: number; on: number; off: number; chain: number; reach: number; arc: number; dmg: number; knock: number; poise: number; lunge: number; dir: 1 | -1 | 0; heavy?: boolean; walk?: number; /** Share of the usual freeze the hero feels when it lands. */ stop?: number }
const struck = new WeakMap<World, Set<number>>();
/** Everything the current blow has already hit. Props are stored as negative ids. */
export const hitSet = (w: World) => { let s = struck.get(w); if (!s) struck.set(w, s = new Set()); return s; };
export const moving = (inp: Input) => Math.hypot(inp.mx, inp.mz) > 0.1;
export const brake = (w: World, k: number) => { const f = Math.exp(-k * DT); w.hero.wx *= f; w.hero.wz *= f; };
export const specialGlaze = (w: World) => w.hooks.find(b => b.h.specialGlaze)?.h.specialGlaze ?? null;
/** Did this move pass `at` seconds in this very step? */
export const passed = (t: number, at: number) => t >= at && t - DT < at;

/** Turn to the aim, step into range but never through the target, and announce the blow. */
export function beginSwing(w: World, name: string, s: Swing, gap = 0.9, full = false) {
  const h = w.hero, aim = aimAngle(w, s.reach + 1.3); hitSet(w).clear(); h.facing = aim.f; setMove(h, name, s.dur, [s.on / s.dur, s.off / s.dur]);
  const go = full ? 1 : clamp((aim.d < 90 ? aim.d - gap : 1.2) / 1.2, 0, 1); h.wx = Math.sin(aim.f) * s.lunge * go; h.wz = Math.cos(aim.f) * s.lunge * go;
  w.emit({ e: 'swing', id: 1, move: name, x: h.x, z: h.z, facing: h.facing, reach: s.reach, arc: s.arc, dir: s.dir, heavy: !!s.heavy, glaze: w.glazeOf('swingGlaze') });
}
/** The usual life of a blow: hit while live, slow down, chain or give the body back. `again` starts the next one. Returns true while it owns the hero. */
export function stepSwing(w: World, inp: Input, s: Swing, again: () => void): boolean {
  const h = w.hero, m = h.move, c = w.ctl;
  if (m.t >= s.on && m.t - DT < s.off) sweep(w, s);
  if (s.walk && moving(inp)) locomote(w, inp, s.walk, false); else brake(w, m.t < s.off ? 5 : 14);
  return recover(w, inp, s.chain, again);
}
/** The end of any attack: a waiting press chains, moving or another button cuts it short. */
export function recover(w: World, inp: Input, chain: number, again: () => void): boolean {
  const h = w.hero, m = h.move, c = w.ctl;
  if (m.t >= chain) { if (c.attack > 0 && !(c.special > 0) && !(c.ember > 0)) { c.attack = 0; again(); return true; } if (moving(inp) || c.special > 0 || c.ember > 0) { setMove(h, 'idle', 1); return false; } }
  if (m.t < m.dur) return true; setMove(h, 'idle', 1); return false;
}

/** Land a blow in front of the hero, once per body: enemies, props, and wet clay out of the air. */
export function sweep(w: World, s: Swing, kind: Strike['kind'] = s.heavy ? 'heavy' : 'light', slot: Strike['slot'] = 'attack', onHit?: (a: Body) => void) {
  const h = w.hero, hit = hitSet(w), fx = Math.sin(h.facing), fz = Math.cos(h.facing);
  for (const a of w.actors) {
    if (a.dead || a.spawnT > 0 || hit.has(a.id)) continue; const dx = a.x - h.x, dz = a.z - h.z, d = Math.hypot(dx, dz); if (d - a.radius > s.reach) continue;
    if (Math.abs(angDiff(h.facing, Math.atan2(dx, dz))) > s.arc / 2 + a.radius / Math.max(d, 0.5)) continue; hit.add(a.id);
    // The blow travels along the swing: mostly away from the hero, partly with the blade.
    let nx = (dx / (d || 1)) * 0.8 + fx * 0.35 + fz * s.dir * -0.3, nz = (dz / (d || 1)) * 0.8 + fz * 0.35 - fx * s.dir * -0.3; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const was = h.hitstop; w.damage(a, { base: s.dmg, kind, nx, nz, knock: s.knock, poise: s.poise, slot, heavy: s.heavy ?? false });
    if (s.stop !== undefined) h.hitstop = Math.max(was, h.hitstop * s.stop); onHit?.(a);
  }
  for (const p of w.room.props) { if (p.broken || hit.has(-p.id)) continue; const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz); if (d - p.r > s.reach || Math.abs(angDiff(h.facing, Math.atan2(dx, dz))) > s.arc / 2 + 0.2) continue; hit.add(-p.id); w.hurtProp(p, s.dmg, (dx / (d || 1)) * 0.7 + fz * s.dir * -0.5, (dz / (d || 1)) * 0.7 - fx * s.dir * -0.5, s.knock * 1.2); }
  batClay(w, h.x, h.z, s.reach + 0.3, fx, fz);
}
/** Knock wet clay out of the air. */
export function batClay(w: World, x: number, z: number, r: number, nx: number, nz: number) {
  for (const q of w.projectiles) if (q.hostile && !q.dead && q.y < 2.2 && Math.hypot(q.x - x, q.z - z) < r) { q.dead = true; w.emit({ e: 'impact', def: 'slip', x: q.x, y: q.y, z: q.z, nx, nz, r: 0.4 }); w.telegraphs = w.telegraphs.filter(t => t.owner !== q.id); }
}

/** The blow every weapon builds up to. It lands on the ground, wide, and is the one that boons about finishers change. Skips what this blow already hit. */
export function finisher(w: World, x: number, z: number, radius: number, s: { dmg: number; knock: number; poise: number; kind?: Strike['kind'] }, remote = false, hit = hitSet(w)) {
  const r = radius * w.mods.slamR, h = w.hero, was = h.hitstop; w.emit({ e: 'slam', x, z, r, hostile: false, glaze: w.hooks.find(b => b.h.slamGlaze)?.h.slamGlaze ?? null });
  for (const b of w.hooks) b.h.onSlam?.(w, x, z, r, b.level);
  w.around(x, z, r, (a, nx, nz) => { if (hit.has(a.id)) return; hit.add(a.id); w.damage(a, { base: s.dmg, kind: s.kind ?? 'slam', nx, nz, knock: s.knock, poise: s.poise, slot: 'attack', heavy: true }); });
  for (const p of w.room.props) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; if (!p.broken && d < r + p.r && !hit.has(-p.id)) { hit.add(-p.id); w.hurtProp(p, s.dmg, dx / d, dz / d, s.knock); } }
  if (remote) h.hitstop = was;
}
/** Hurt something the hero is not touching: it freezes for the blow, the hero does not. */
export function remote(w: World, a: Body, s: Strike) { const h = w.hero, was = h.hitstop; w.damage(a, s); h.hitstop = was; }
/** Face where the player points while something is held or aimed. */
export const track = (w: World, reach: number, rate: number) => { const h = w.hero; h.facing = turnTo(h.facing, aimAngle(w, reach).f, rate * DT); };
