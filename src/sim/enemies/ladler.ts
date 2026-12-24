import { damp, turnTo } from '../../core/math.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// Tips out a line of molten glaze that runs across the floor and stays hot. The line is aimed early and does not follow, so the
// question is only when to cross it. Crowd it and the whole ladle swings round on its pivot. An elite pours a fork of two.
const LEN = 6.4, HALF = 0.55, RUN = 15, FROM = 0.9, WARN = 0.45, FORK = 0.32, dir = { x: 0, z: 0 };
const drop = (w: World, a: Body) => { w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); };

export const ladler: EnemyDef = {
  hp: 60, radius: 0.52, height: 1.75, mass: 110, poise: 34,
  init(w, a) { a.ai.cd = w.rng.range(0.6, 1.8); a.ai.near = 0; a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.aim = 0; },
  projectiles: {
    /** The front of the pour. It lays hot glaze behind it as it runs. vy counts what it has laid, plus 100 once it has bitten. */
    'ladler.pour': {
      bat: false,
      step(w, p, wall) {
        const l = Math.hypot(p.vx, p.vz) || 1, nx = p.vx / l, nz = p.vz / l, h = w.hero, laid = p.vy % 100, d = p.t * RUN; p.y = 0.12;
        if (wall || d > LEN - 0.3) { p.dead = true; return; }
        if (d >= laid * 0.95) { p.vy++; w.zone('molten', p.x, p.z, HALF + 0.06, 2.5); }
        if (p.vy < 100 && !h.dead) { const dx = h.x - p.x, dz = h.z - p.z, f = dx * nx + dz * nz, s = dz * nx - dx * nz, k = s < 0 ? -1 : 1; if (f > -0.9 && f < 0.45 && Math.abs(s) < HALF + h.radius * 0.5 && w.damage(h, { base: 11, kind: 'clay', nx: -nz * k, nz: nx * k, knock: 6, poise: 0, slot: 'passive' })) p.vy += 100; }
      },
    },
  },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz); a.ai.cd! -= DT; a.ai.near! -= DT;
    const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; }, hit = m.hitAt.length ? m.hitAt[0]! * m.dur : 0, now = m.t >= hit && m.t - DT < hit;
    if (m.name === 'stagger') { slow(8); if (m.t >= m.dur) setMove(a, 'idle', 1); return; }
    if (m.name === 'pour') {
      slow(12); const forks = a.elite ? [-FORK, FORK] : [0];
      // It takes aim for the first half of the warning, then commits.
      if (m.t < hit * 0.45) { a.facing = turnTo(a.facing, to, 4 * DT); let i = 0; for (const t of w.telegraphs) if (t.owner === a.id) { t.facing = a.facing + forks[i++]!; t.x = a.x + Math.sin(t.facing) * WARN; t.z = a.z + Math.cos(t.facing) * WARN; } }
      if (now) for (const f of forks) { const s = Math.sin(a.facing + f), c = Math.cos(a.facing + f); w.shoot({ def: 'ladler.pour', owner: a.id, hostile: true, x: a.x + s * FROM, z: a.z + c * FROM, y: 0.12, vx: s * RUN, vz: c * RUN, radius: 0.2, life: 2 }); w.emit({ e: 'fx', name: 'ladler.pour', id: a.id, x: a.x + s * 0.8, y: 1.05, z: a.z + c * 0.8, nx: s, nz: c, r: HALF }); }
      if (m.t >= m.dur) { a.ai.cd = w.rng.range(2.2, 3.4); setMove(a, 'idle', 1); } return;
    }
    if (m.name === 'swing') {
      slow(10); const r = a.elite ? 2.45 : 2.1;
      if (now) { w.emit({ e: 'fx', name: 'ladler.swing', id: a.id, x: a.x, y: 1.1, z: a.z, nx: 0, nz: 0, r }); if (!h.dead && d < r + h.radius * 0.4) w.damage(h, { base: 14, kind: 'heavy', nx: dx / d, nz: dz / d, knock: 13, poise: 0, slot: 'passive' }); }
      if (m.t >= m.dur) { a.ai.near = 2.2; a.ai.cd = Math.max(a.ai.cd!, 0.6); setMove(a, 'idle', 1); } return;
    }
    if (h.dead) { slow(6); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    if (d < 1.9 && a.ai.near! <= 0 && !w.crowded(a)) { const t = 0.58, dur = t + 0.8; setMove(a, 'swing', dur, [t / dur]); w.telegraph({ owner: a.id, shape: 'circle', x: a.x, z: a.z, r: a.elite ? 2.45 : 2.1, dur: t }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'swing', x: a.x, z: a.z, dur: t }); return; }
    if (a.ai.cd! <= 0 && d > 1.9 && d < 6 && w.onScreen(a.x, a.z) && w.sight(a.x, a.z, h.x, h.z, 0.3) && !w.crowded(a)) {
      const t = 0.85, dur = t + 1.35; setMove(a, 'pour', dur, [t / dur, (t + 0.45) / dur]); a.facing = turnTo(a.facing, to, 0.7);
      for (const f of a.elite ? [-FORK, FORK] : [0]) { const q = a.facing + f; w.telegraph({ owner: a.id, shape: 'line', x: a.x + Math.sin(q) * WARN, z: a.z + Math.cos(q) * WARN, facing: q, len: LEN + 0.5, width: HALF * 2, dur: t, hold: 0.3 }); }
      w.emit({ e: 'windup', id: a.id, def: a.def, move: 'pour', x: a.x, z: a.z, dur: t }); return;
    }
    w.seek(a, dir); const s = a.ai.side!, near = d < 3.4, far = d > 5 || !w.onScreen(a.x, a.z); let vx = -dir.z * s * 0.6, vz = dir.x * s * 0.6; if (near) { vx = -dx / d * 0.8 + vx; vz = -dz / d * 0.8 + vz; } else if (far) { vx = dir.x; vz = dir.z; }
    if ((a.ai.wall ?? 0) > 0.4 && (a.ai.turn ?? 0) < w.time) { a.ai.side = -s; a.ai.turn = w.time + 0.8; }
    const v = far ? 2.9 : 2.1, k = damp(6, DT); a.wx += (vx * v - a.wx) * k; a.wz += (vz * v - a.wz) * k; a.facing = turnTo(a.facing, to, 5 * DT);
    const mv = Math.hypot(a.wx, a.wz) > 0.4 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  stagger(w, a) { setMove(a, 'stagger', 1.05); w.status(a, 'staggered', 1, 1.05); a.ai.cd = Math.max(a.ai.cd ?? 0, 0.7); drop(w, a); },
  /** What it was carrying has to go somewhere. */
  onDeath(w, a) { w.zone('molten', a.x, a.z, 0.95, 2.6); },
};
