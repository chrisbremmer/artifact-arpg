import { angDiff, clamp, turnTo } from '../../core/math.ts';
import { aimAngle, locomote } from '../hero.ts';
import { DT, setMove, type World } from '../world.ts';
import type { Weapon } from './index.ts';

/** t: seconds. The blade is live from `on` to `off`; a new attack may start at `chain`. */
interface Swing { dur: number; on: number; off: number; chain: number; reach: number; arc: number; dmg: number; knock: number; poise: number; lunge: number; dir: 1 | -1 | 0; heavy?: boolean }
const S: Record<string, Swing> = {
  slash1: { dur: 0.36, on: 0.09, off: 0.17, chain: 0.22, reach: 2.35, arc: 2.7, dmg: 17, knock: 4.5, poise: 11, lunge: 5.5, dir: -1 },
  slash2: { dur: 0.38, on: 0.08, off: 0.16, chain: 0.23, reach: 2.4, arc: 2.8, dmg: 19, knock: 5, poise: 12, lunge: 6, dir: 1 },
  slam: { dur: 0.58, on: 0.21, off: 0.25, chain: 0.42, reach: 2.7, arc: 1.5, dmg: 36, knock: 12, poise: 30, lunge: 8, dir: 0, heavy: true },
  dashslash: { dur: 0.4, on: 0.05, off: 0.15, chain: 0.25, reach: 2.7, arc: 3.4, dmg: 24, knock: 8, poise: 20, lunge: 11, dir: 1 },
};
const CHARGE = 0.62, NEXT = ['slash1', 'slash2', 'slam'] as const;
const struck = new WeakMap<World, Set<number>>();

export const sherdblade: Weapon = {
  start(w, what) {
    const h = w.hero;
    if (what === 'special') { setMove(h, 'charge', CHARGE); h.charge = 0; w.emit({ e: 'charge', stage: 'start' }); return; }
    const name = what === 'dashslash' ? 'dashslash' : NEXT[h.combo % 3]!, s = S[name]!, aim = aimAngle(w);
    h.combo = what === 'dashslash' ? 1 : h.combo + 1; w.ctl.comboT = s.dur + 0.45; struck.set(w, new Set());
    h.facing = aim.f; setMove(h, name, s.dur, [s.on / s.dur, s.off / s.dur]);
    // Step into range, never through the target.
    const go = clamp((aim.d < 90 ? aim.d - 0.9 : 1.2) / 1.2, 0, 1), v = s.lunge * (what === 'dashslash' ? 1 : go); h.wx = Math.sin(aim.f) * v; h.wz = Math.cos(aim.f) * v;
    w.emit({ e: 'swing', id: 1, move: name, x: h.x, z: h.z, facing: h.facing, reach: s.reach, arc: s.arc, dir: s.dir, heavy: !!s.heavy, glaze: w.hooks.find(b => b.h.swingGlaze)?.h.swingGlaze ?? null });
  },
  step(w, inp) {
    const h = w.hero, m = h.move, c = w.ctl;
    if (m.name === 'charge') {
      const was = h.charge; h.charge = clamp(m.t / CHARGE); if (was < 1 && h.charge >= 1) w.emit({ e: 'charge', stage: 'full' });
      locomote(w, inp, 0.32, false); h.facing = turnTo(h.facing, aimAngle(w, 9).f, 14 * DT);
      if (!inp.specialHeld && m.t > 0.12) {
        const f = aimAngle(w, 9).f, k = h.charge; h.facing = f; setMove(h, 'crescent', 0.42, [0.24]); h.charge = k; c.fired = -1; const v = 5 + 6 * k; h.wx = Math.sin(f) * v; h.wz = Math.cos(f) * v;
        w.emit({ e: 'swing', id: 1, move: 'crescent', x: h.x, z: h.z, facing: f, reach: 2.6, arc: 3, dir: -1, heavy: true, glaze: null });
      } return true;
    }
    if (m.name === 'crescent') {
      if (m.t >= 0.1 && c.fired !== m.n) {
        c.fired = m.n; const k = h.charge, f = h.facing; h.charge = 0;
        w.shoot({ def: 'crescent', x: h.x + Math.sin(f) * 0.9, z: h.z + Math.cos(f) * 0.9, y: 0.9, vx: Math.sin(f) * (15 + 7 * k), vz: Math.cos(f) * (15 + 7 * k), radius: 1 + 0.8 * k, life: 0.35 + 0.3 * k, glaze: w.hooks.find(b => b.h.specialGlaze)?.h.specialGlaze ?? null });
        h.kx -= Math.sin(f) * 4; h.kz -= Math.cos(f) * 4;
      } brake(w, 10); if (m.t < m.dur) { if (m.t > 0.26 && c.attack > 0 && !(c.ember > 0)) { c.attack = 0; this.start(w, 'attack'); } return true; } setMove(h, 'idle', 1); return false;
    }
    const s = S[m.name]; if (!s) return false;
    if (m.t >= s.on && m.t - DT < s.off) sweep(w, s, m.name === 'slam');
    if (m.t >= s.on && m.t - DT < s.on && m.name === 'slam') {
      const r = 1.55 * w.mods.slamR, x = h.x + Math.sin(h.facing) * 1.6, z = h.z + Math.cos(h.facing) * 1.6; w.emit({ e: 'slam', x, z, r, hostile: false, glaze: w.hooks.find(b => b.h.slamGlaze)?.h.slamGlaze ?? null });
      for (const b of w.hooks) b.h.onSlam?.(w, x, z, r, b.level);
      w.around(x, z, r, (a, nx, nz) => { const hit = struck.get(w)!; if (hit.has(a.id)) return; hit.add(a.id); w.damage(a, { base: s.dmg, kind: 'slam', nx, nz, knock: s.knock, poise: s.poise, slot: 'attack', heavy: true }); });
      for (const p of w.room.props) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; if (!p.broken && d < r + p.r && !struck.get(w)!.has(-p.id)) { struck.get(w)!.add(-p.id); w.hurtProp(p, s.dmg, dx / d, dz / d, s.knock); } }
    }
    brake(w, m.t < s.off ? 5 : 14);
    if (m.t >= s.chain) { if (c.attack > 0 && !(c.special > 0) && !(c.ember > 0)) { c.attack = 0; this.start(w, 'attack'); return true; } if (Math.hypot(inp.mx, inp.mz) > 0.1 || c.special > 0 || c.ember > 0) { setMove(h, 'idle', 1); return false; } }
    if (m.t < m.dur) return true; setMove(h, 'idle', 1); return false;
  },
};
const brake = (w: World, k: number) => { const f = Math.exp(-k * DT); w.hero.wx *= f; w.hero.wz *= f; };

function sweep(w: World, s: Swing, slam: boolean) {
  const h = w.hero, hit = struck.get(w)!, fx = Math.sin(h.facing), fz = Math.cos(h.facing);
  for (const a of w.actors) {
    if (a.dead || a.spawnT > 0 || hit.has(a.id)) continue; const dx = a.x - h.x, dz = a.z - h.z, d = Math.hypot(dx, dz); if (d - a.radius > s.reach) continue;
    if (Math.abs(angDiff(h.facing, Math.atan2(dx, dz))) > s.arc / 2 + a.radius / Math.max(d, 0.5)) continue; hit.add(a.id);
    // The blow travels along the swing: mostly away from the hero, partly with the blade.
    let nx = (dx / (d || 1)) * 0.8 + fx * 0.35 + fz * s.dir * -0.3, nz = (dz / (d || 1)) * 0.8 + fz * 0.35 - fx * s.dir * -0.3; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    w.damage(a, { base: s.dmg, kind: slam ? 'slam' : s.heavy ? 'heavy' : 'light', nx, nz, knock: s.knock, poise: s.poise, slot: 'attack', heavy: s.heavy ?? false });
  }
  for (const p of w.room.props) { if (p.broken || hit.has(-p.id)) continue; const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz); if (d - p.r > s.reach || Math.abs(angDiff(h.facing, Math.atan2(dx, dz))) > s.arc / 2 + 0.2) continue; hit.add(-p.id); w.hurtProp(p, s.dmg, (dx / (d || 1)) * 0.7 + fz * s.dir * -0.5, (dz / (d || 1)) * 0.7 - fx * s.dir * -0.5, s.knock * 1.2); }
  // Bat wet clay out of the air.
  for (const q of w.projectiles) if (q.hostile && !q.dead && q.y < 2.2 && Math.hypot(q.x - h.x, q.z - h.z) < s.reach + 0.3) { q.dead = true; w.emit({ e: 'impact', def: 'slip', x: q.x, y: q.y, z: q.z, nx: fx, nz: fz, r: 0.4 }); w.telegraphs = w.telegraphs.filter(t => t.owner !== q.id); }
}
