import { damp, turnTo } from '../../core/math.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// Stays at the back and tolls. Each toll sends out one slow ring: dash through it. Every ally it washes over is hurried, so a fight with
// a bellwarden in it gets faster until somebody silences the bell. Crowd it and it drops the bell on you, then hobbles off.
const SPEED = 5.2, REACH = 9.5, BAND = 0.42, dir = { x: 0, z: 0 };
const R0 = 0.9, drop = (w: World, a: Body) => { w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); };

export const bellwarden: EnemyDef = {
  hp: 50, radius: 0.46, height: 2.2, mass: 85, poise: 24,
  init(w, a) { a.ai.cd = w.rng.range(1, 2); a.ai.near = 0; a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.again = 0; },
  projectiles: {
    /** The note itself. radius is how far it has travelled; vy turns 1 once it has struck the hero. It dies with its bell. */
    'bellwarden.ring': {
      bat: false,
      step(w, p) {
        const was = p.radius, h = w.hero; p.radius = R0 + p.t * SPEED; if (p.radius > REACH || !w.alive(p.owner)) { p.dead = true; return; }
        const t = w.telegraphs.find(t => t.owner === p.id); if (t) { t.r = p.radius + BAND; t.r2 = Math.max(0.05, p.radius - BAND); }
        const d = Math.hypot(h.x - p.x, h.z - p.z); if (!p.vy && !h.dead && Math.abs(d - p.radius) < BAND * 0.6 + 0.1 && w.damage(h, { base: 11, kind: 'wave', nx: (h.x - p.x) / (d || 1), nz: (h.z - p.z) / (d || 1), knock: 7, poise: 0, slot: 'passive' })) p.vy = 1;
        for (const a of w.actors) { if (a.def === 'bellwarden' || a.dead || a.spawnT > 0) continue; const e = Math.hypot(a.x - p.x, a.z - p.z); if (e >= was && e < p.radius) { w.status(a, 'hurried', 1, 4.5); w.emit({ e: 'fx', name: 'bellwarden.heard', id: a.id, x: a.x, y: a.height, z: a.z, nx: 0, nz: 0, r: a.radius }); } }
      },
    },
  },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz); a.ai.cd! -= DT; a.ai.near! -= DT;
    const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; }, hit = m.hitAt.length ? m.hitAt[0]! * m.dur : 0, now = m.t >= hit && m.t - DT < hit;
    if (m.name === 'stagger') { slow(8); if (m.t >= m.dur) setMove(a, 'idle', 1); return; }
    if (m.name === 'toll') {
      slow(12); a.facing = turnTo(a.facing, to, 3 * DT);
      if (now) { const q = w.shoot({ def: 'bellwarden.ring', owner: a.id, hostile: true, x: a.x, z: a.z, y: 0.2, radius: R0, life: 9 }); w.telegraph({ owner: q.id, shape: 'ring', x: a.x, z: a.z, r: R0 + BAND, r2: R0 - BAND, dur: DT, hold: 9 }); w.emit({ e: 'fx', name: 'bellwarden.toll', id: a.id, x: a.x, y: 1.3, z: a.z, nx: 0, nz: 0, r: R0 }); }
      if (m.t >= m.dur) { if (a.elite && !a.ai.again) { a.ai.again = 1; toll(w, a, 0.6); return; } a.ai.again = 0; a.ai.cd = w.rng.range(2.6, 3.8); setMove(a, 'idle', 1); } return;
    }
    if (m.name === 'clang') {
      slow(12); const r = a.elite ? 2.2 : 1.85;
      if (now) { w.emit({ e: 'slam', x: a.x, z: a.z, r, hostile: true, glaze: null }); w.emit({ e: 'fx', name: 'bellwarden.clang', id: a.id, x: a.x, y: 1, z: a.z, nx: 0, nz: 0, r }); if (!h.dead && d < r + h.radius * 0.5) w.damage(h, { base: a.elite ? 17 : 13, kind: 'slam', nx: dx / d, nz: dz / d, knock: 13, poise: 0, slot: 'passive' }); }
      if (m.t >= m.dur) { a.ai.near = 3.2; a.ai.cd = Math.max(a.ai.cd!, 0.8); setMove(a, 'idle', 1); } return;
    }
    if (h.dead) { slow(6); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    if (d < 1.9 && a.ai.near! <= 0 && !w.crowded(a)) { const t = 0.62, dur = t + 0.75; setMove(a, 'clang', dur, [t / dur]); w.telegraph({ owner: a.id, shape: 'circle', x: a.x, z: a.z, r: a.elite ? 2.2 : 1.85, dur: t }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'clang', x: a.x, z: a.z, dur: t }); return; }
    if (a.ai.cd! <= 0 && d > 2.4 && d < 9 && w.onScreen(a.x, a.z) && !w.crowded(a)) { toll(w, a, 0.85); return; }
    // The back row: as far off as it can be and still be heard. It is slow, so it can always be caught.
    w.seek(a, dir); const s = a.ai.side!, near = d < 5.5, far = d > 7.5 || !w.onScreen(a.x, a.z); let vx = -dir.z * s * 0.45, vz = dir.x * s * 0.45; if (near) { vx = -dx / d + vx; vz = -dz / d + vz; } else if (far) { vx = dir.x; vz = dir.z; }
    if ((a.ai.wall ?? 0) > 0.4 && (a.ai.turn ?? 0) < w.time) { a.ai.side = -s; a.ai.turn = w.time + 0.8; }
    const v = near ? 2.5 : 1.9, k = damp(5, DT); a.wx += (vx * v - a.wx) * k; a.wz += (vz * v - a.wz) * k; a.facing = turnTo(a.facing, to, 5 * DT);
    const mv = Math.hypot(a.wx, a.wz) > 0.4 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  stagger(w, a) { setMove(a, 'stagger', 1.15); w.status(a, 'staggered', 1, 1.15); a.ai.again = 0; a.ai.cd = Math.max(a.ai.cd ?? 0, 0.9); drop(w, a); },
};
function toll(w: World, a: Body, t: number) {
  const dur = t + 0.9; setMove(a, 'toll', dur, [t / dur]); w.telegraph({ owner: a.id, shape: 'circle', x: a.x, z: a.z, r: R0 + BAND, dur: t }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'toll', x: a.x, z: a.z, dur: t });
}
