import { turnTo, damp } from '../../core/math.ts';
import { DT, setMove, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// Looks like a storage jar until it opens. Lobs wet clay that slows; fire bakes the puddles away.
const FLIGHT = 0.8, R = 1.25, dir = { x: 0, z: 0 };
const spitting = (w: World) => w.actors.filter(a => a.def === 'slipjar' && a.move.name === 'spit').length;

export const slipjar: EnemyDef = {
  hp: 40, radius: 0.5, height: 1.3, mass: 70, poise: 12,
  init(w, a) { a.ai.cd = w.rng.range(0.4, 1.6); a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.sleep = w.rng.range(0.6, 2.2); a.spawnT = 0.5; setMove(a, 'dormant', 9); },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz); a.ai.cd! -= DT;
    const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; };
    if (m.name === 'dormant') { slow(20); if ((a.ai.sleep! -= DT) <= 0 || d < 3.6) { setMove(a, 'wake', 0.45); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'wake', x: a.x, z: a.z, dur: 0.45 }); } return; }
    if (m.name === 'wake' || m.name === 'stagger' || m.name === 'hurt') { slow(8); a.facing = turnTo(a.facing, to, 5 * DT); if (m.t >= m.dur) setMove(a, 'idle', 1); return; }
    if (m.name === 'spit') {
      slow(12); a.facing = turnTo(a.facing, to, (m.t < m.hitAt[0]! * m.dur ? 6 : 0) * DT); const hit = m.hitAt[0]! * m.dur;
      if (m.t >= hit && m.t - DT < hit && !h.dead) for (let k = 0; k < (a.elite ? 3 : 2); k++) {
        // One lands where the hero stands, one where they are heading, so standing still and running straight are both wrong.
        const lead = k ? FLIGHT * w.rng.range(0.75, 1.05) : 0, sp = k ? (k > 1 ? 2.2 : 0.5) : 0; let tx = h.x + h.vx * lead + w.rng.range(-sp, sp), tz = h.z + h.vz * lead + w.rng.range(-sp, sp); const l = Math.hypot(tx - a.x, tz - a.z); if (l > 11) { tx = a.x + ((tx - a.x) / l) * 11; tz = a.z + ((tz - a.z) / l) * 11; }
        const y = 1.35, x = a.x + Math.sin(a.facing) * 0.3, z = a.z + Math.cos(a.facing) * 0.3, q = w.shoot({ def: 'slip', owner: a.id, hostile: true, x, y, z, vx: (tx - x) / FLIGHT, vz: (tz - z) / FLIGHT, vy: (0.05 - y + 7 * FLIGHT * FLIGHT) / FLIGHT, radius: 0.32, life: 3 });
        w.telegraph({ owner: q.id, shape: 'circle', x: tx, z: tz, r: R, dur: FLIGHT }); a.kx -= Math.sin(a.facing) * 3; a.kz -= Math.cos(a.facing) * 3;
      }
      if (m.t >= m.dur) { a.ai.cd = w.rng.range(1.3, 2.2) * (a.elite ? 0.7 : 1); setMove(a, 'idle', 1); } return;
    }
    if (h.dead) { slow(6); return; }
    if (a.ai.cd! <= 0 && d < 11 && w.onScreen(a.x, a.z) && spitting(w) < 2 + Math.floor(w.room.index / 3) && !w.crowded(a, 4)) { const dur = 0.95, hit = 0.55; setMove(a, 'spit', dur, [hit / dur]); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'spit', x: a.x, z: a.z, dur: hit }); return; }
    // Keep a middle distance and scuttle sideways; run when crowded.
    w.seek(a, dir); const near = d < 4.8, far = d > 8.5 || !w.onScreen(a.x, a.z), s = a.ai.side!; let vx = -dir.z * s * 0.5, vz = dir.x * s * 0.5; if (near) { vx = -dx / d + vx * 0.8; vz = -dz / d + vz * 0.8; } else if (far) { vx = dir.x; vz = dir.z; }
    if ((a.ai.wall ?? 0) > 0.5) a.ai.side = -s;
    const v = near ? 3.5 : 2, k = damp(6, DT); a.wx += (vx * v - a.wx) * k; a.wz += (vz * v - a.wz) * k; a.facing = turnTo(a.facing, to, 6 * DT);
    const mv = Math.hypot(a.wx, a.wz) > 0.4 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  stagger(_w, a) { if (a.move.name === 'dormant' || a.move.name !== 'stagger') setMove(a, 'stagger', 0.5); a.ai.cd = Math.max(a.ai.cd ?? 0, 0.6); },
  onDeath(w, a) { w.zone('slip', a.x, a.z, 1.2, 5); },
};
