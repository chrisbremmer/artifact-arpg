// A potter's stone wheel, thrown spinning. It bounces from body to body and comes home; meeting it with a well-timed press
// sends it straight out again, harder. Without it the hero kicks. Special plants it where it is, to grind and to pull.
import { angDiff, clamp } from '../../core/math.ts';
import { aimAngle } from '../hero.ts';
import { tileAt } from '../room.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { Projectile } from '../types.ts';
import type { Weapon } from './index.ts';
import { batClay, beginSwing, brake, finisher, passed, recover, remote, specialGlaze, stepSwing, type Swing } from './kit.ts';

const S: Record<string, Swing> = {
  kick: { dur: 0.36, on: 0.09, off: 0.15, chain: 0.24, reach: 1.75, arc: 1.7, dmg: 14, knock: 9.5, poise: 16, lunge: 6, dir: 0, walk: 0.2, stop: 0.7 },
  ram: { dur: 0.42, on: 0.04, off: 0.2, chain: 0.27, reach: 1.9, arc: 2.6, dmg: 25, knock: 9, poise: 22, lunge: 15, dir: 1 },
  flykick: { dur: 0.4, on: 0.05, off: 0.17, chain: 0.27, reach: 2, arc: 1.7, dmg: 22, knock: 13, poise: 24, lunge: 13, dir: 0, heavy: true },
};
const HURL = 0.36, RELEASE = 0.09, SPEED = 18, R = 0.5, SEEK = 6.2, PLANT = 2.4, PULL = 3.6;
/** A press this long before the wheel arrives, or this long after, is a clean catch. */
const EARLY = 0.2, LATE = 0.12, SPAM = 0.26;

export interface WheelState {
  /** home: in the hand. out: bouncing. back: on its way home. plant: grinding on the floor. */
  mode: 'home' | 'out' | 'back' | 'plant'; p: Projectile | null;
  /** Clean catches in a row, 0..3. Each makes the next throw stronger. */
  power: number; hops: number; t: number; tick: number;
  /** Seconds since it last came home, seconds since attack was really pressed (holding does not count), and whether it was met cleanly. */
  since: number; press: number; /** Time between the last two presses: hammering the button is not timing. */ gap: number; clean: boolean; target: number; hit: Set<number>; onWay: Set<number>;
}
const states = new WeakMap<World, WheelState>();
export function wheelOf(w: World): WheelState { let s = states.get(w); if (!s) states.set(w, s = { mode: 'home', p: null, power: 0, hops: 0, t: 0, tick: 0, since: 9, press: 9, gap: 9, clean: false, target: 0, hit: new Set(), onWay: new Set() }); return s; }

/** Seconds until it reaches the hand, if it is coming. */
const eta = (w: World, s: WheelState) => s.mode === 'back' && s.p ? Math.max(0, Math.hypot(s.p.x - w.hero.x, s.p.z - w.hero.z) - 0.7) / Math.max(1, Math.hypot(s.p.vx, s.p.vz)) : 9;
function hurl(w: World, s: WheelState) {
  const h = w.hero, f = aimAngle(w, 9).f; h.facing = f; if (!s.clean) s.power = 0; s.clean = false; const v = SPEED * (1 + 0.12 * s.power);
  s.p = w.shoot({ def: 'wheel', x: h.x + Math.sin(f) * 0.6, z: h.z + Math.cos(f) * 0.6, y: 0.75, vx: Math.sin(f) * v, vz: Math.cos(f) * v, radius: R, life: 1e9, glaze: w.glazeOf('swingGlaze') });
  s.mode = 'out'; s.t = 0; s.hops = 2 + s.power; s.target = 0; s.hit.clear(); s.onWay.clear();
}
function release(s: WheelState) { s.mode = 'back'; s.t = 0; s.onWay.clear(); }
function plant(w: World, s: WheelState) { const p = s.p!; s.mode = 'plant'; s.t = 0; s.tick = 0; p.vx = p.vz = p.vy = 0; p.y = 0.18; w.emit({ e: 'impact', def: 'wheel', x: p.x, y: 0.1, z: p.z, nx: 0, nz: 0, r: 1 }); }

export const wheel: Weapon = {
  range: { attack: 5.5, special: 5 },
  projectiles: { wheel: { step() {} } }, // moved by tick
  reset(w) { const s = wheelOf(w); Object.assign(s, { mode: 'home', p: null, power: 0, clean: false }); },
  start(w, what) {
    const h = w.hero, s = wheelOf(w), home = s.mode === 'home';
    if (what === 'special') {
      if (s.mode === 'plant') { release(s); setMove(h, 'catch', 0.2); return; }                                        // call it back early
      if (home) { h.facing = aimAngle(w, 5).f; setMove(h, 'plant', 0.4, [0.4]); h.wx *= 0.3; h.wz *= 0.3; return; }
      plant(w, s); setMove(h, 'catch', 0.2); return;                                                                   // a raised hand stops it where it is
    }
    if (what === 'dashslash') { beginSwing(w, home ? 'ram' : 'flykick', home ? S.ram! : S.flykick!, 0, true); return; }
    if (home) { h.facing = aimAngle(w, 9).f; setMove(h, 'hurl', HURL, [RELEASE / HURL]); h.wx *= 0.4; h.wz *= 0.4; w.emit({ e: 'swing', id: 1, move: 'hurl', x: h.x, z: h.z, facing: h.facing, reach: 1.6, arc: 2, dir: -1, heavy: s.clean && s.power > 1, glaze: w.glazeOf('swingGlaze') }); return; }
    if (eta(w, s) < EARLY) { setMove(h, 'catch', EARLY + 0.08); return; }
    beginSwing(w, 'kick', S.kick!, 0.8);
  },
  step(w, inp) {
    const h = w.hero, m = h.move, s = wheelOf(w), again = () => this.start(w, 'attack');
    if (m.name === 'hurl') { if (passed(m.t, RELEASE)) { hurl(w, s); h.kx -= Math.sin(h.facing) * 2; h.kz -= Math.cos(h.facing) * 2; } brake(w, 8); return m.t < RELEASE ? true : recover(w, inp, 0.24, again); }
    if (m.name === 'plant') { if (passed(m.t, 0.16) && s.mode === 'home') { hurl(w, s); s.p!.x = s.p!.px = h.x + Math.sin(h.facing) * 1.3; s.p!.z = s.p!.pz = h.z + Math.cos(h.facing) * 1.3; if (!tileAt(w.room, s.p!.x, s.p!.z)) { s.p!.x = h.x; s.p!.z = h.z; } plant(w, s); } brake(w, 12); return recover(w, inp, 0.28, again); }
    if (m.name === 'catch') { brake(w, 9); if (s.since < 0.05 && s.mode === 'home') { this.start(w, 'attack'); return true; } if (m.t < m.dur) return true; setMove(h, 'idle', 1); return false; }
    const k = S[m.name]; return k ? stepSwing(w, inp, k, again) : false;
  },
  tick(w, inp) {
    const s = wheelOf(w), h = w.hero, p = s.p; s.since += DT; if (inp.attack) { s.gap = s.press; s.press = 0; } else s.press += DT; const timed = s.gap > SPAM;
    if (s.mode === 'home') { if (!s.clean && timed && s.press === 0 && s.since < LATE) { s.clean = true; s.power = Math.min(3, s.power + 1); } return; }
    if (!p || p.dead || !w.projectiles.includes(p)) { s.mode = 'home'; s.p = null; s.power = 0; s.clean = false; return; } // a new room, a new wheel in the hand
    s.t += DT; if (h.dead) { p.dead = true; return; }
    const v = Math.hypot(p.vx, p.vz) || 1, nx = p.vx / v, nz = p.vz / v, dmg = 15 * (1 + 0.35 * s.power);
    if (s.mode === 'plant') {
      const mean = 1 + 0.25 * s.power; w.around(p.x, p.z, PULL, (a, ax, az, d) => { if (d < a.radius * 0.6 + 0.3 || a.armor > 0.5) return; const f = 26 * Math.min(1, 110 / a.mass) * mean * DT; a.kx -= ax * f; a.kz -= az * f; });
      if ((s.tick -= DT) <= 0) { s.tick = 0.24; w.around(p.x, p.z, 0.95, (a, ax, az) => remote(w, a, { base: 8 * mean, kind: 'light', nx: -ax * 0.2 + az, nz: -az * 0.2 - ax, knock: 0.8, poise: 7, slot: 'special', glaze: specialGlaze(w) })); for (const q of w.room.props) if (!q.broken && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.8) w.hurtProp(q, 8, 0, 0, 4); batClay(w, p.x, p.z, 1.1, 0, 0); }
      if (s.t > PLANT || w.phase !== 'fight') release(s); return;
    }
    batClay(w, p.x, p.z, 1, nx, nz);
    for (const q of w.room.props) if (!q.broken && Math.hypot(q.x - p.x, q.z - p.z) < q.r + R && !s.onWay.has(-q.id)) { s.onWay.add(-q.id); w.hurtProp(q, dmg, nx, nz, 7); }
    if (s.mode === 'back') {
      const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1, sp = Math.min(24, 9 + s.t * 26); p.vx = (dx / d) * sp; p.vz = (dz / d) * sp; p.y += (0.9 - p.y) * Math.min(1, DT * 9);
      for (const a of w.actors) if (!a.dead && a.spawnT <= 0 && !s.onWay.has(a.id) && Math.hypot(a.x - p.x, a.z - p.z) < a.radius + R) { s.onWay.add(a.id); remote(w, a, { base: dmg * 0.5, kind: 'light', nx: dx / d, nz: dz / d, knock: 3, poise: 8, slot: 'attack' }); }
      if (d < 0.75) { p.dead = true; s.p = null; s.mode = 'home'; s.since = 0; s.clean = timed && s.press < EARLY + 0.03; if (s.clean) s.power = Math.min(3, s.power + 1); w.emit({ e: 'impact', def: 'wheel.catch', x: h.x, y: 1.1, z: h.z, nx: -dx / d, nz: -dz / d, r: s.clean ? 1 : 0.4 }); }
      return;
    }
    // Out: strike, then leap to the nearest body it has not met on this throw. Walls turn it.
    p.y += (0.6 - p.y) * Math.min(1, DT * 9); let met: Body | null = null;
    for (const a of w.actors) if (!a.dead && a.spawnT <= 0 && !s.hit.has(a.id) && Math.hypot(a.x - p.x, a.z - p.z) < a.radius + R) { met = a; break; }
    if (met) {
      s.hit.add(met.id); const big = s.power >= 2 && s.hit.size === 1; if (big) finisher(w, met.x, met.z, 1.7, { dmg, knock: 9, poise: 24 }, true, s.hit); // the third throw in a row lands like a slam
      else if (s.hops === 1 && s.hit.size > 1) finisher(w, met.x, met.z, 1.3, { dmg: dmg * 0.6, knock: 6, poise: 14 }, true, s.hit); // and every throw ends on a smaller one, so glazes on the finisher work without perfect catches
      remote(w, met, { base: big ? dmg * 1.5 : dmg, kind: big ? 'slam' : 'light', nx, nz, knock: big ? 10 : 5, poise: big ? 30 : 13, slot: 'attack', heavy: big }); s.hops--; s.target = 0;
      let best: Body | null = null, bd = SEEK; for (const a of w.actors) { if (a.dead || a.spawnT > 0 || s.hit.has(a.id)) continue; const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd && w.sight(p.x, p.z, a.x, a.z, 0.2)) { bd = d; best = a; } }
      if (!best || s.hops <= 0) { release(s); return; } s.target = best.id; const g = Math.atan2(best.x - p.x, best.z - p.z); p.vx = Math.sin(g) * v; p.vz = Math.cos(g) * v; return;
    }
    const t = s.target ? w.actors.find(a => a.id === s.target && !a.dead) : null;
    if (t) { const g = Math.atan2(p.vx, p.vz), to = Math.atan2(t.x - p.x, t.z - p.z), f = g + clamp(angDiff(g, to), -14 * DT, 14 * DT); p.vx = Math.sin(f) * v; p.vz = Math.cos(f) * v; }
    const solid = (x: number, z: number) => !tileAt(w.room, x, z) || w.room.pillars.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 0.2);
    if (solid(p.x, p.z)) {
      const bx = solid(p.x, p.pz), bz = solid(p.px, p.z); if (bx || !bz) p.vx *= -1; if (bz || !bx) p.vz *= -1; p.x = p.px; p.z = p.pz;
      s.hops--; s.target = 0; w.emit({ e: 'impact', def: 'wheel', x: p.x, y: p.y, z: p.z, nx: p.vx / v, nz: p.vz / v, r: 0.6 }); if (s.hops <= 0) release(s);
    }
    if (s.t > 0.62 + 0.1 * s.power && !s.target && !s.hit.size) release(s); else if (s.t > 2.6) release(s);
  },
};
