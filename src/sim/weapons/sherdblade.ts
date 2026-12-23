import { clamp, turnTo } from '../../core/math.ts';
import { aimAngle, locomote } from '../hero.ts';
import { DT, setMove } from '../world.ts';
import type { Weapon } from './index.ts';
import { brake, finisher, hitSet, passed, recover, specialGlaze, sweep, type Swing } from './kit.ts';

const S: Record<string, Swing> = {
  slash1: { dur: 0.36, on: 0.09, off: 0.17, chain: 0.22, reach: 2.35, arc: 2.7, dmg: 17, knock: 4.5, poise: 11, lunge: 5.5, dir: -1 },
  slash2: { dur: 0.38, on: 0.08, off: 0.16, chain: 0.23, reach: 2.4, arc: 2.8, dmg: 19, knock: 5, poise: 12, lunge: 6, dir: 1 },
  slam: { dur: 0.58, on: 0.21, off: 0.25, chain: 0.42, reach: 2.7, arc: 1.5, dmg: 36, knock: 12, poise: 30, lunge: 8, dir: 0, heavy: true },
  dashslash: { dur: 0.4, on: 0.05, off: 0.15, chain: 0.25, reach: 2.7, arc: 3.4, dmg: 24, knock: 8, poise: 20, lunge: 11, dir: 1 },
};
const CHARGE = 0.62, NEXT = ['slash1', 'slash2', 'slam'] as const;

export const sherdblade: Weapon = {
  range: { attack: 4.6, special: 9 },
  start(w, what) {
    const h = w.hero;
    if (what === 'special') { setMove(h, 'charge', CHARGE); h.charge = 0; w.emit({ e: 'charge', stage: 'start' }); return; }
    const name = what === 'dashslash' ? 'dashslash' : NEXT[h.combo % 3]!, s = S[name]!, aim = aimAngle(w);
    h.combo = what === 'dashslash' ? 1 : h.combo + 1; w.ctl.comboT = s.dur + 0.45; hitSet(w).clear();
    h.facing = aim.f; setMove(h, name, s.dur, [s.on / s.dur, s.off / s.dur]);
    // Step into range, never through the target.
    const go = clamp((aim.d < 90 ? aim.d - 0.9 : 1.2) / 1.2, 0, 1), v = s.lunge * (what === 'dashslash' ? 1 : go); h.wx = Math.sin(aim.f) * v; h.wz = Math.cos(aim.f) * v;
    w.emit({ e: 'swing', id: 1, move: name, x: h.x, z: h.z, facing: h.facing, reach: s.reach, arc: s.arc, dir: s.dir, heavy: !!s.heavy, glaze: w.glazeOf('swingGlaze') });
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
        w.shoot({ def: 'crescent', x: h.x + Math.sin(f) * 0.9, z: h.z + Math.cos(f) * 0.9, y: 0.9, vx: Math.sin(f) * (15 + 7 * k), vz: Math.cos(f) * (15 + 7 * k), radius: 1 + 0.8 * k, life: 0.35 + 0.3 * k, glaze: specialGlaze(w) });
        h.kx -= Math.sin(f) * 4; h.kz -= Math.cos(f) * 4;
      } brake(w, 10); if (m.t < m.dur) { if (m.t > 0.26 && c.attack > 0 && !(c.ember > 0)) { c.attack = 0; this.start(w, 'attack'); } return true; } setMove(h, 'idle', 1); return false;
    }
    const s = S[m.name]; if (!s) return false;
    if (m.t >= s.on && m.t - DT < s.off) sweep(w, s, m.name === 'slam' ? 'slam' : undefined);
    if (m.name === 'slam' && passed(m.t, s.on)) finisher(w, h.x + Math.sin(h.facing) * 1.6, h.z + Math.cos(h.facing) * 1.6, 1.55, s);
    brake(w, m.t < s.off ? 5 : 14);
    return recover(w, inp, s.chain, () => this.start(w, 'attack'));
  },
};
