// Two short tongs: five fast blows on the move, and a grip that turns an enemy into something to throw.
// The rhythm is to stay close. A dash does not break the five, so slipping round a slam and finishing the chain is the reward.
import { angDiff, clamp } from '../../core/math.ts';
import { aimAngle, locomote } from '../hero.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import { ENEMIES } from '../enemies/index.ts';
import type { Weapon } from './index.ts';
import { beginSwing, brake, finisher, hitSet, passed, recover, specialGlaze, stepSwing, sweep, type Swing } from './kit.ts';

const JAB = { dur: 0.3, on: 0.05, off: 0.1, chain: 0.135, reach: 1.75, arc: 1.7, knock: 1.6, poise: 9, lunge: 4.6, walk: 0.5, stop: 0.45 };
const S: Record<string, Swing> = {
  jab1: { ...JAB, dmg: 21, dir: -1 }, jab2: { ...JAB, dmg: 21, dir: 1 }, jab3: { ...JAB, dmg: 22, dir: -1 }, jab4: { ...JAB, dmg: 26, dir: 1, arc: 2.4 },
  snap: { dur: 0.46, on: 0.12, off: 0.16, chain: 0.3, reach: 2.1, arc: 1.3, dmg: 54, knock: 9, poise: 32, lunge: 8, dir: 0, heavy: true },
  lunge: { dur: 0.34, on: 0.04, off: 0.15, chain: 0.2, reach: 2.1, arc: 1.5, dmg: 27, knock: 3, poise: 16, lunge: 14, dir: 0, stop: 0.6 },
};
const NEXT = ['jab1', 'jab2', 'jab3', 'jab4', 'snap'] as const;
const GRAB: Swing = { dur: 0.42, on: 0.1, off: 0.18, chain: 0.32, reach: 1.9, arc: 1.5, dmg: 8, knock: 0, poise: 10, lunge: 9, dir: 0 };
/** Seconds a body stays in the grip. Heavier than HUGE cannot be lifted at all. */
const HOLD = 1.7, HOLD_BIG = 0.6, BIG = 110, HUGE = 330, THROW = 24;

interface Grip { id: number; t: number; max: number }
const grips = new WeakMap<World, Grip>();
/** Who is in the tongs, and how much of the hold is used up. id 0 = nobody. */
export function gripOf(w: World): Grip { let g = grips.get(w); if (!g) grips.set(w, g = { id: 0, t: 0, max: 1 }); return g; }
const held = (w: World): Body | null => { const g = gripOf(w); if (!g.id) return null; const a = w.actors.find(q => q.id === g.id && !q.dead); if (!a) g.id = 0; return a ?? null; };

/** Whatever it was doing, it stops. */
function seize(w: World, a: Body) {
  const g = gripOf(w); ENEMIES[a.def]!.stagger(w, a, { base: 0, kind: 'light', nx: 0, nz: 0, knock: 0, poise: 0, slot: 'special' }); w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id);
  g.id = a.id; g.t = 0; g.max = a.mass > BIG ? HOLD_BIG : HOLD; a.kx = a.kz = a.wx = a.wz = 0; a.thrown = 0; w.hero.invuln = Math.max(w.hero.invuln, 0.45); // a body in the way is a shield, briefly
}
function hurl(w: World) {
  const h = w.hero, a = held(w), f = h.facing, nx = Math.sin(f), nz = Math.cos(f); gripOf(w).id = 0; if (!a) return;
  a.hitstop = 0; const was = h.hitstop; w.damage(a, { base: 22, kind: 'heavy', nx, nz, knock: 0, poise: 60, slot: 'special', heavy: true, glaze: specialGlaze(w) }); h.hitstop = Math.min(h.hitstop, Math.max(was, 0.03));
  if (a.dead) return; a.hitstop = 0; const v = THROW * clamp(130 / a.mass, 0.72, 1); a.kx += nx * v; a.kz += nz * v; a.vy = 3.2; a.thrown = 0.75; a.slamCd = 0; h.kx -= nx * 3; h.kz -= nz * 3;
}

export const tongs: Weapon = {
  range: { attack: 1.9, special: 2.2 },
  reset(w) { gripOf(w).id = 0; },
  ripe: w => !gripOf(w).id && w.hero.combo % 5 === 0 && w.actors.some(a => a.spawnT <= 0 && a.mass <= HUGE && Math.hypot(a.x - w.hero.x, a.z - w.hero.z) - a.radius < 2),
  start(w, what) {
    const h = w.hero, c = w.ctl;
    if (what === 'special') { beginSwing(w, 'grab', GRAB, 0.8); return; }
    if (what === 'dashslash') { beginSwing(w, 'lunge', S.lunge!, 0, true); c.comboT = 0.9; return; } // the chain goes on where it was
    const name = NEXT[h.combo % 5]!; h.combo++; c.comboT = S[name]!.dur + 0.5; beginSwing(w, name, S[name]!, 0.7);
  },
  step(w, inp) {
    const h = w.hero, m = h.move, c = w.ctl;
    if (m.name === 'grab') {
      if (m.t >= GRAB.on && m.t - DT < GRAB.off && !gripOf(w).id) {
        // The nearest body in front. One that is too big to lift gets a hard pinch instead.
        let best: Body | null = null, bd = 1e9; for (const a of w.actors) { if (a.dead || a.spawnT > 0) continue; const dx = a.x - h.x, dz = a.z - h.z, d = Math.hypot(dx, dz) - a.radius; if (d < GRAB.reach && d < bd && Math.abs(angDiff(h.facing, Math.atan2(dx, dz))) < GRAB.arc / 2 + a.radius / Math.max(d + a.radius, 0.5)) { best = a; bd = d; } }
        if (best && (best.mass > HUGE || ENEMIES[best.def]!.boss)) { if (!hitSet(w).has(best.id)) { hitSet(w).add(best.id); w.damage(best, { base: 34, kind: 'heavy', nx: Math.sin(h.facing), nz: Math.cos(h.facing), knock: 3, poise: 45, slot: 'special', heavy: true, glaze: specialGlaze(w) }); } }
        else if (best) { w.damage(best, { base: GRAB.dmg, kind: 'light', nx: Math.sin(h.facing), nz: Math.cos(h.facing), knock: 0, poise: 0, slot: 'special', glaze: specialGlaze(w) }); if (!best.dead) { seize(w, best); setMove(h, 'hold', gripOf(w).max); return true; } }
      }
      brake(w, m.t < GRAB.off ? 5 : 14); return recover(w, inp, GRAB.chain, () => this.start(w, 'attack'));
    }
    if (m.name === 'hold') {
      if (!held(w)) { setMove(h, 'idle', 1); return false; }
      locomote(w, inp, 0.62, false); h.facing += clamp(angDiff(h.facing, aimAngle(w, 1).f), -11 * DT, 11 * DT);
      const g = gripOf(w); if (m.t > 0.14 && (c.attack > 0 || (c.special > 0 && inp.special))) { c.attack = c.special = 0; h.facing = throwAim(w, g.id); setMove(h, 'throw', 0.36, [0.25]); }
      else if (g.t >= g.max) { h.facing = throwAim(w, g.id); setMove(h, 'throw', 0.36, [0.25]); } // it wriggles loose just as it is flung
      return true;
    }
    if (m.name === 'throw') { if (passed(m.t, 0.09)) hurl(w); brake(w, 10); return recover(w, inp, 0.22, () => this.start(w, 'attack')); }
    const s = S[m.name]; if (!s) return false;
    if (m.name === 'snap' && m.t >= s.on && m.t - DT < s.on) { sweep(w, s); finisher(w, h.x + Math.sin(h.facing) * 1.3, h.z + Math.cos(h.facing) * 1.3, 1.1, { dmg: 30, knock: 8, poise: 24 }); }
    return stepSwing(w, inp, s, () => this.start(w, 'attack'));
  },
  /** Carry the captive: in front of the hero, off its feet, unable to act. Any interruption drops it. */
  tick(w) {
    const h = w.hero, g = gripOf(w), a = held(w); if (!a) return; const n = h.move.name;
    if (h.dead || !(n === 'hold' || (n === 'throw' && h.move.t < 0.1))) { g.id = 0; a.y = Math.max(a.y, 0.01); return; }
    g.t += DT; const d = h.radius + a.radius + 0.32, x = h.x + Math.sin(h.facing) * d, z = h.z + Math.cos(h.facing) * d, k = Math.min(1, DT * 26);
    a.x += (x - a.x) * k; a.z += (z - a.z) * k; a.y += ((a.mass > BIG ? 0.12 : 0.4) - a.y) * Math.min(1, DT * 16); a.facing = h.facing + Math.PI; a.vx = h.vx; a.vz = h.vz; a.vy = 0; a.hitstop = DT * 2.5;
  },
};
/** Throw towards another enemy when the player points anywhere near one. */
function throwAim(w: World, id: number): number {
  const h = w.hero, base = Math.atan2(h.aimX - h.x, h.aimZ - h.z); let best = 1e9, f = base;
  for (const a of w.actors) { if (a.id === id || a.dead || a.spawnT > 0) continue; const dx = a.x - h.x, dz = a.z - h.z, d = Math.hypot(dx, dz), t = Math.atan2(dx, dz), off = Math.abs(angDiff(base, t)); if (d > 9 || off > 0.6) continue; const s = off * 6 + d * 0.3; if (s < best) { best = s; f = t; } }
  return f;
}
