import { angDiff, damp, turnTo } from '../../core/math.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// Folds itself up, unfolds beside you, cuts twice, and then has to stand still until it stops ringing. While it rings every blow is a
// critical one. The place it will unfold is marked first, and the cuts have their own full warning, so patience always beats it.
const FOLD = 0.5, WIND = 0.55, GAP = 0.32, RING = 1.5, R = 2.15, ARC = 1.9, dir = { x: 0, z: 0 };
const drop = (w: World, a: Body) => { w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); };

export const glasswight: EnemyDef = {
  hp: 45, radius: 0.36, height: 2.2, mass: 48, poise: 30,
  init(w, a) { a.ai.cd = w.rng.range(0.8, 2.2); a.ai.side = w.rng.chance(0.5) ? 1 : -1; },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz); a.ai.cd! -= DT;
    a.armor = m.name === 'blink' || m.name === 'cuts' ? 0.65 : 0; // once it has begun it takes a heavy blow to stop it
    const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; }, at = (t: number) => m.t >= t && m.t - DT < t;
    if (m.name === 'stagger') { slow(6); if (m.t >= m.dur) setMove(a, 'idle', 1); return; }
    if (m.name === 'ring') { slow(14); if (m.t >= m.dur) { a.ai.cd = w.rng.range(1.6, 3); a.ai.side = -a.ai.side!; setMove(a, 'idle', 1); } return; }
    if (m.name === 'blink') {
      slow(14);
      if (at(FOLD * 0.6)) { // gone: for a moment it is a thread of glass, and then it is over there
        const tx = a.ai.tx!, tz = a.ai.tz!; if (w.open(tx, tz, a.radius)) { w.emit({ e: 'fx', name: 'glasswight.gone', id: a.id, x: a.x, y: 1, z: a.z, nx: tx - a.x, nz: tz - a.z, r: a.radius }); a.x = a.px = tx; a.z = a.pz = tz; a.kx = a.kz = a.wx = a.wz = 0; a.facing = a.pfacing = Math.atan2(h.x - tx, h.z - tz); w.emit({ e: 'fx', name: 'glasswight.here', id: a.id, x: tx, y: 1, z: tz, nx: 0, nz: 0, r: a.radius }); }
      }
      if (m.t >= m.dur) { if (d < 3.6 && !h.dead) cuts(w, a, to); else { a.ai.cd = 0.5; setMove(a, 'idle', 1); } } return;
    }
    if (m.name === 'cuts') {
      slow(10); const n = m.hitAt.length, t = w.telegraphs.find(t => t.owner === a.id);
      // Leans after you a little before the first cut, then only turns between cuts.
      if (m.t < WIND * 0.5 || m.t > WIND) a.facing = turnTo(a.facing, to, 2.6 * DT); if (t) { t.facing = a.facing; t.x = a.x; t.z = a.z; }
      for (let i = 0; i < n; i++) if (at(m.hitAt[i]! * m.dur)) {
        const fx = Math.sin(a.facing), fz = Math.cos(a.facing), r = R * (a.elite ? 1.12 : 1); const v = i ? 6.5 : 3.4; a.wx = fx * v; a.wz = fz * v; // the later cuts step in
        w.emit({ e: 'fx', name: 'glasswight.cut', id: a.id, x: a.x, y: 1.1, z: a.z, nx: fx, nz: fz, r: i % 2 ? -r : r });
        if (!h.dead && d < r + h.radius * 0.5 && (d < 0.7 || Math.abs(angDiff(a.facing, to)) < ARC / 2)) w.damage(h, { base: 10, kind: 'heavy', nx: dx / d, nz: dz / d, knock: 6, poise: 0, slot: 'passive' });
        if (i === n - 1) drop(w, a);
      }
      if (m.t >= m.dur) { setMove(a, 'ring', RING * (a.elite ? 0.85 : 1)); w.status(a, 'staggered', 1, m.dur ? RING * (a.elite ? 0.85 : 1) : 0); w.emit({ e: 'fx', name: 'glasswight.ring', id: a.id, x: a.x, y: 1.2, z: a.z, nx: 0, nz: 0, r: a.radius }); } return;
    }
    if (h.dead) { slow(6); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    if (a.ai.cd! <= 0 && d < 9 && w.onScreen(a.x, a.z) && !w.crowded(a)) {
      if (d < 1.9) { cuts(w, a, to); return; }
      // Beside the hero, never in front of the way it is walking, on whichever flank is free.
      const base = Math.atan2(a.x - h.x, a.z - h.z); for (let k = 0; k < 6; k++) { const q = base + a.ai.side! * (1.5 + 0.5 * (k >> 1)) * (k % 2 ? -1 : 1), x = h.x + Math.sin(q) * 1.65, z = h.z + Math.cos(q) * 1.65; if (!w.open(x, z, a.radius + 0.05) || !w.sight(x, z, h.x, h.z, 0.1)) continue; a.ai.tx = x; a.ai.tz = z; setMove(a, 'blink', FOLD); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'blink', x: a.x, z: a.z, dur: FOLD * 0.6 }); w.emit({ e: 'fx', name: 'glasswight.mark', id: a.id, x, y: 0, z, nx: 0, nz: 0, r: 0.6 }); return; }
      a.ai.cd = 0.4;
    }
    // It circles wide and waits its turn.
    w.seek(a, dir); const s = a.ai.side!, near = d < 4.2, far = d > 6.4 || !w.onScreen(a.x, a.z); let vx = -dir.z * s * 0.8, vz = dir.x * s * 0.8; if (near) { vx = -dx / d + vx * 0.5; vz = -dz / d + vz * 0.5; } else if (far) { vx = dir.x; vz = dir.z; }
    if ((a.ai.wall ?? 0) > 0.4 && (a.ai.turn ?? 0) < w.time) { a.ai.side = -s; a.ai.turn = w.time + 0.7; }
    const v = 2.7, k = damp(4, DT); a.wx += (vx * v - a.wx) * k; a.wz += (vz * v - a.wz) * k; a.facing = turnTo(a.facing, to, 6 * DT);
    const mv = Math.hypot(a.wx, a.wz) > 0.4 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  stagger(w, a) { setMove(a, 'stagger', 1.1); w.status(a, 'staggered', 1, 1.1); a.ai.cd = Math.max(a.ai.cd ?? 0, 0.9); drop(w, a); },
};
function cuts(w: World, a: Body, to: number) {
  const n = a.elite ? 3 : 2, last = WIND + GAP * (n - 1), dur = last + 0.18; a.facing = to; setMove(a, 'cuts', dur, Array.from({ length: n }, (_, i) => (WIND + GAP * i) / dur));
  w.telegraph({ owner: a.id, shape: 'cone', x: a.x, z: a.z, facing: a.facing, r: R * (a.elite ? 1.12 : 1), angle: ARC, dur: WIND, hold: last - WIND }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'cuts', x: a.x, z: a.z, dur: WIND });
}
