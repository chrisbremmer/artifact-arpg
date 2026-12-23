// A glassblower's pipe. Breaths leave drifting bubbles of molten glass that stick to a body and swell there.
// The rhythm is patience: load one enemy, let the glass grow, then break all of it with one sharp breath.
import { angDiff, clamp } from '../../core/math.ts';
import { aimAngle, locomote } from '../hero.ts';
import { tileAt } from '../room.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { Projectile } from '../types.ts';
import type { Weapon } from './index.ts';
import { beginSwing, brake, finisher, hitSet, moving, passed, recover, remote, specialGlaze, sweep, type Swing } from './kit.ts';

const SWEEP: Swing = { dur: 0.44, on: 0.06, off: 0.19, chain: 0.28, reach: 2.5, arc: 3.8, dmg: 18, knock: 6, poise: 16, lunge: 10, dir: 1 };
interface Puff { dur: number; at: number; chain: number; r: number; v: number }
const P: Record<string, Puff> = { puff1: { dur: 0.32, at: 0.07, chain: 0.19, r: 0.2, v: 12 }, puff2: { dur: 0.32, at: 0.07, chain: 0.19, r: 0.2, v: 12 }, puff3: { dur: 0.46, at: 0.14, chain: 0.32, r: 0.34, v: 10 } };
const NEXT = ['puff1', 'puff2', 'puff3'] as const, POP = 0.4, POP_AT = 0.11;
/** Seconds to swell fully, seconds a loose bubble lasts, bubbles alive at once, and bubbles one body can carry. */
const GROW = 2.2, LOOSE = 4.5, MAX = 24, LOAD = 6;

export interface Bubble { p: Projectile; big: boolean; host: number; /** Where it sits on the host: turn, height as a share of the body. */ a: number; h: number; /** 0 fresh .. 1 fully swollen. */ grown: number; t: number }
const blown = new WeakMap<World, Bubble[]>();
export function bubblesOf(w: World): Bubble[] { let b = blown.get(w); if (!b) blown.set(w, b = []); return b; }
const size = (b: Bubble) => (b.big ? 1.8 : 1) * (0.65 + 0.85 * b.grown);

/** Break every bubble. On one body they add up, and then some. */
function pop(w: World) {
  const all = bubblesOf(w), g = specialGlaze(w), loads = new Map<number, Bubble[]>();
  for (const b of all) { b.p.dead = true; if (b.host) { const l = loads.get(b.host); if (l) l.push(b); else loads.set(b.host, [b]); } else burst(w, b, g); }
  all.length = 0;
  for (const [id, l] of loads) {
    const a = w.actors.find(q => q.id === id && !q.dead); if (!a) continue; let sum = 0; for (const b of l) sum += size(b); const n = l.length, dmg = sum * 9.5 * (1 + 0.28 * (n - 1)), dx = a.x - w.hero.x, dz = a.z - w.hero.z, d = Math.hypot(dx, dz) || 1, r = 1.1 + 0.2 * n;
    w.emit({ e: 'impact', def: 'blowpipe.bubble', x: a.x, y: a.height * 0.55, z: a.z, nx: 0, nz: 0, r });
    if (n >= 3) w.emit({ e: 'slam', x: a.x, z: a.z, r, hostile: false, glaze: g });
    remote(w, a, { base: dmg, kind: n >= 3 ? 'slam' : 'heavy', nx: dx / d, nz: dz / d, knock: 3 + n * 2, poise: 8 + n * 9, slot: 'special', heavy: n >= 3, glaze: g });
    if (n >= 2) w.around(a.x, a.z, r + 0.6, (o, nx, nz) => remote(w, o, { base: dmg * 0.4, kind: 'heavy', nx, nz, knock: 5, poise: 12, slot: 'special', glaze: g }), a.id);
  }
}
/** A loose bubble breaks where it hangs. */
function burst(w: World, b: Bubble, g = specialGlaze(w)) {
  const p = b.p, k = size(b); w.emit({ e: 'impact', def: 'blowpipe.bubble', x: p.x, y: p.y, z: p.z, nx: 0, nz: 0, r: 0.5 + 0.4 * k });
  w.around(p.x, p.z, 0.8 + 0.35 * k, (a, nx, nz) => remote(w, a, { base: 9 * k, kind: 'light', nx, nz, knock: 3, poise: 6, slot: 'special', glaze: g }));
  for (const q of w.room.props) if (!q.broken && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.8) w.hurtProp(q, 12 * k, 0, 0, 5);
}

export const blowpipe: Weapon = {
  range: { attack: 4.4, special: 6 },
  projectiles: { 'blowpipe.bubble': { step() {} } }, // moved by tick
  reset(w) { bubblesOf(w).length = 0; },
  ripe: w => { let n = 0; for (const b of bubblesOf(w)) if (b.host) n += b.grown; return n > 2.6; },
  start(w, what) {
    const h = w.hero, c = w.ctl;
    if (what === 'special') { h.facing = aimAngle(w, 7).f; setMove(h, 'pop', POP, [POP_AT / POP]); return; }
    if (what === 'dashslash') { beginSwing(w, 'pipesweep', SWEEP, 0, true); return; }
    const name = NEXT[h.combo % 3]!, s = P[name]!; h.combo++; c.comboT = s.dur + 0.5; h.facing = aimAngle(w, 7).f; setMove(h, name, s.dur, [s.at / s.dur]);
  },
  step(w, inp) {
    const h = w.hero, m = h.move, again = () => this.start(w, 'attack');
    if (m.name === 'pop') { if (passed(m.t, POP_AT)) pop(w); if (moving(inp)) locomote(w, inp, 0.35, false); else brake(w, 12); return recover(w, inp, 0.24, again); }
    if (m.name === 'pipesweep') { if (m.t >= SWEEP.on && m.t - DT < SWEEP.off) sweep(w, SWEEP, 'light', 'attack', a => { for (const b of bubblesOf(w)) if (b.host === a.id) b.grown = 1; }); brake(w, m.t < SWEEP.off ? 5 : 14); return recover(w, inp, SWEEP.chain, again); } // the hot pipe swells what is already stuck
    const s = P[m.name]; if (!s) return false;
    if (m.t < s.at) h.facing += clamp(angDiff(h.facing, aimAngle(w, 7).f), -12 * DT, 12 * DT);
    if (passed(m.t, s.at)) {
      const all = bubblesOf(w), big = m.name === 'puff3', f = h.facing + (big ? 0 : w.rng.range(-0.07, 0.07)); if (all.length >= MAX) { const i = all.findIndex(b => !b.host), b = all.splice(Math.max(0, i), 1)[0]!; b.p.dead = true; }
      const p = w.shoot({ def: 'blowpipe.bubble', x: h.x + Math.sin(f) * 1.05, z: h.z + Math.cos(f) * 1.05, y: 1.2, vx: Math.sin(f) * s.v, vz: Math.cos(f) * s.v, radius: s.r, life: 1e9, glaze: w.glazeOf('swingGlaze') }); all.push({ p, big, host: 0, a: 0, h: 0.6, grown: 0, t: 0 });
      for (const q of w.room.props) { const dx = q.x - h.x, dz = q.z - h.z, d = Math.hypot(dx, dz) || 1; if (!q.broken && d < q.r + 0.75) w.hurtProp(q, 9, dx / d, dz / d, 4); } // pots in the way of the pipe get knocked over
      h.kx -= Math.sin(f) * (big ? 2.5 : 1); h.kz -= Math.cos(f) * (big ? 2.5 : 1);
    }
    if (moving(inp)) locomote(w, inp, 0.55, false); else brake(w, 12); return recover(w, inp, s.chain, again);
  },
  tick(w) {
    const all = bubblesOf(w); if (!all.length) return; let gone = false;
    for (const b of all) {
      const p = b.p; if (p.dead || (p.t > 0.02 && !w.projectiles.includes(p))) { p.dead = gone = true; continue; } b.t += DT; b.grown = Math.min(1, b.grown + DT / (b.host ? GROW : GROW * 1.6)); p.radius = (b.big ? 0.32 : 0.2) * (0.8 + 0.75 * b.grown);
      if (b.host) {
        const a = w.actors.find(q => q.id === b.host && !q.dead); if (!a) { b.host = 0; b.t = 0; p.vy = 0; const g = b.a + p.id; p.vx = Math.sin(g) * 3; p.vz = Math.cos(g) * 3; continue; } // the glass outlives its host and drifts on
        const g = a.facing + b.a, r = a.radius * 0.85; p.x = a.x + Math.sin(g) * r; p.z = a.z + Math.cos(g) * r; p.y = a.y + a.height * b.h; p.vx = p.vz = 0; continue;
      }
      // Loose: a quick breath that soon hangs in the air and leans towards whoever is near.
      const f = Math.exp(-3.1 * DT); p.vx *= f; p.vz *= f; let near: Body | null = null, nd = 3.2; for (const a of w.actors) { if (a.dead || a.spawnT > 0) continue; const d = Math.hypot(a.x - p.x, a.z - p.z) - a.radius; if (d < nd) { nd = d; near = a; } }
      if (near) { const dx = near.x - p.x, dz = near.z - p.z, d = Math.hypot(dx, dz) || 1; p.vx += (dx / d) * 11 * DT; p.vz += (dz / d) * 11 * DT; }
      if (!tileAt(w.room, p.x, p.z) || w.room.pillars.some(q => Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.1)) { p.x = p.px; p.z = p.pz; p.vx *= -0.4; p.vz *= -0.4; }
      p.y += ((b.t < 0.4 ? 1.15 : 1 + 0.12 * Math.sin(b.t * 2.4 + p.id)) - p.y) * Math.min(1, DT * 5);
      if (near && nd < p.radius) {
        const load = all.reduce((n, o) => n + (o.host === near!.id && !o.p.dead ? 1 : 0), 0), l = Math.hypot(p.vx, p.vz) || 1;
        if (load < LOAD) { b.host = near.id; b.t = 0; b.a = angDiff(near.facing, Math.atan2(p.x - near.x, p.z - near.z)); b.h = 0.34 + ((load * 0.37) % 0.5);
          if (b.big) finisher(w, near.x, near.z, 1.3, { dmg: 16, knock: 4, poise: 16 }, true, NONE(w)); else remote(w, near, { base: 7, kind: 'light', nx: p.vx / l, nz: p.vz / l, knock: 1, poise: 4, slot: 'attack' });
          continue; }
      }
      const q = w.room.props.find(o => !o.broken && Math.hypot(o.x - p.x, o.z - p.z) < o.r + p.radius); if (q) { w.hurtProp(q, 16 * size(b), p.vx * 0.2, p.vz * 0.2, 5); burst(w, b); p.dead = gone = true; continue; } // clay stops glass
      if (b.t > LOOSE) { burst(w, b); p.dead = gone = true; }
    }
    if (gone || all.some(b => b.p.dead)) for (let i = all.length; i--;) if (all[i]!.p.dead) all.splice(i, 1);
  },
};
/** The big bubble lands on its own, so it has met nobody yet. */
const NONE = (w: World) => { const s = hitSet(w); s.clear(); return s; };
