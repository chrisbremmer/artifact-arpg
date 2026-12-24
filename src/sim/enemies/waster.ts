import { turnTo, damp } from '../../core/math.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// A fused lump of misfired pots. Slow, heavy, honest: a big overhead slam up close, a shoulder rush from range.
// The rush smashes props and stuns the waster if it meets a wall, so good footwork is rewarded.
const RUSH_T = 0.5, RUSH_V = 17;
const dir = { x: 0, z: 0 };
const busy = (w: World) => w.actors.filter(a => a.def === 'waster' && (a.move.name === 'slam' || a.move.name === 'charge_wind' || a.move.name === 'charge')).length;

export const waster: EnemyDef = {
  hp: 74, radius: 0.72, height: 2.1, mass: 190, poise: 38,
  init(w, a) { a.ai.cd = w.rng.range(0.3, 1); a.ai.rush = w.rng.range(1.5, 4); a.ai.side = w.rng.chance(0.5) ? 1 : -1; },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz), haste = a.elite ? 0.85 : 1;
    a.ai.cd! -= DT; a.ai.rush! -= DT; a.armor = 0;
    const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; };
    if (m.name === 'stagger') { slow(12); if (m.t >= m.dur) setMove(a, 'idle', 1); return; }
    if (m.name === 'slam') {
      const hit = m.hitAt[0]! * m.dur; slow(10); a.armor = m.t < hit ? 0.35 : 0;
      if (m.t < hit * 0.5) { a.facing = turnTo(a.facing, to, 5 * DT); const t = w.telegraphs.find(t => t.owner === a.id); if (t) { t.facing = a.facing; t.x = a.x + Math.sin(a.facing) * 1.55; t.z = a.z + Math.cos(a.facing) * 1.55; } }
      if (m.t >= hit && m.t - DT < hit) {
        const x = a.x + Math.sin(a.facing) * 1.55, z = a.z + Math.cos(a.facing) * 1.55, r = a.elite ? 2.4 : 1.95; w.emit({ e: 'slam', x, z, r, hostile: true, glaze: null });
        const ex = h.x - x, ez = h.z - z, e = Math.hypot(ex, ez) || 1; if (e < r + h.radius * 0.5 && !h.dead) w.damage(h, { base: a.elite ? 26 : 20, kind: 'slam', nx: ex / e, nz: ez / e, knock: 9, poise: 0, slot: 'passive' });
        for (const p of w.room.props) { const px = p.x - x, pz = p.z - z, q = Math.hypot(px, pz) || 1; if (!p.broken && q < r + p.r) w.hurtProp(p, 30, px / q, pz / q, 8); }
      }
      if (m.t >= m.dur) { a.ai.cd = w.rng.range(0.7, 1.5) * haste; setMove(a, 'idle', 1); } return;
    }
    if (m.name === 'charge_wind') {
      slow(10); a.armor = 0.3; if (m.t < m.dur * 0.6) { a.facing = turnTo(a.facing, to, 6 * DT); const t = w.telegraphs.find(t => t.owner === a.id); if (t) { t.facing = a.facing; t.x = a.x; t.z = a.z; } }
      if (m.t >= m.dur) { setMove(a, 'charge', RUSH_T); a.ai.hit = 0; } return;
    }
    if (m.name === 'charge') {
      a.armor = 0.6; const v = RUSH_V * (1 - (m.t / m.dur) * 0.3), t = w.telegraphs.find(t => t.owner === a.id);
      if (t) { t.len = Math.max(0.05, t.len - Math.hypot(a.x - t.x, a.z - t.z)); t.x = a.x; t.z = a.z; } // the strip burns up behind it, and stays lit ahead
      a.wx = Math.sin(a.facing) * v; a.wz = Math.cos(a.facing) * v;
      if (!a.ai.hit && d < a.radius + h.radius + 0.25 && !h.dead) { a.ai.hit = 1; w.damage(h, { base: 18, kind: 'heavy', nx: Math.sin(a.facing), nz: Math.cos(a.facing), knock: 13, poise: 0, slot: 'passive' }); }
      if ((a.ai.wall ?? 0) > 6 && m.t > 0.06) { a.wx = a.wz = 0; w.emit({ e: 'slam', x: a.x + Math.sin(a.facing) * 0.6, z: a.z + Math.cos(a.facing) * 0.6, r: 1.1, hostile: false, glaze: null }); a.kx = -Math.sin(a.facing) * 5; a.kz = -Math.cos(a.facing) * 5; w.status(a, 'staggered', 1, 1.5); setMove(a, 'stagger', 1.5); w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); a.ai.rush = 5; return; }
      if (m.t >= m.dur) { a.ai.cd = 0.8; a.ai.rush = w.rng.range(4, 7); setMove(a, 'idle', 1); w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); } return;
    }
    if (h.dead) { slow(6); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    const free = busy(w) < 2 + Math.floor(w.room.index / 4) && !w.crowded(a, 4);
    if (d < 2.35 && a.ai.cd! <= 0 && free) {
      const dur = 1.3 * haste, hit = 0.72 * haste; setMove(a, 'slam', dur, [hit / dur]); a.facing = turnTo(a.facing, to, 1);
      w.telegraph({ owner: a.id, shape: 'circle', x: a.x + Math.sin(a.facing) * 1.55, z: a.z + Math.cos(a.facing) * 1.55, r: a.elite ? 2.4 : 1.95, dur: hit, facing: a.facing }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'slam', x: a.x, z: a.z, dur: hit }); return;
    }
    if (d > 4 && d < 8.5 && a.ai.rush! <= 0 && free && w.onScreen(a.x, a.z) && w.sight(a.x, a.z, h.x, h.z, 0.5)) {
      const dur = 0.72 * haste; setMove(a, 'charge_wind', dur); a.facing = to; w.telegraph({ owner: a.id, shape: 'line', x: a.x, z: a.z, facing: to, len: 7.2, width: 1.7, dur, hold: RUSH_T }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'charge', x: a.x, z: a.z, dur }); return;
    }
    // Close in; hang back and circle when others are already swinging.
    w.seek(a, dir); let vx = dir.x, vz = dir.z; const wait = !free || a.ai.cd! > 0, near = wait ? 3 : 1.7;
    if (d < near + 0.5) { const s = a.ai.side!; vx = -dir.z * s * 0.55 + dir.x * (d - near) * 0.6; vz = dir.x * s * 0.55 + dir.z * (d - near) * 0.6; if ((a.ai.wall ?? 0) > 0.5) a.ai.side = -s; }
    const v = (a.elite ? 2.9 : 2.6) * (d > 7 ? 1.35 : 1), k = damp(5, DT); a.wx += (vx * v - a.wx) * k; a.wz += (vz * v - a.wz) * k;
    a.facing = turnTo(a.facing, d < 5 ? to : Math.atan2(a.wx, a.wz), 4.5 * DT); const mv = Math.hypot(a.wx, a.wz) > 0.4 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  stagger(w, a) { setMove(a, 'stagger', 0.95); w.status(a, 'staggered', 1, 0.95); a.ai.cd = 0.5; w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); },
};
