import { damp, turnTo } from '../../core/math.ts';
import { tileAt } from '../room.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// It draws where the fire will come up, in one of three patterns, and there is always a way through. Every drawing costs it: the cones
// lean further each time, and after the third they fold and it can do nothing at all until they have cooled.
const FUSE = 0.95, R = 1.15, BENT = 3, dir = { x: 0, z: 0 };
const spot = (w: World, a: Body, x: number, z: number, wait: number) => { if (tileAt(w.room, x, z)) w.shoot({ def: 'conewarden.spot', owner: a.id, hostile: true, x, y: 0.05, z, radius: R, t: -wait - DT / 2, life: FUSE }); };
function draw(w: World, a: Body) {
  const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, f = Math.atan2(dx, dz), s = dx / d, c = dz / d, p = a.ai.pat!; a.ai.pat = (p + 1 + w.rng.int(0, 1)) % 3;
  if (p === 0) for (let i = 0; i < (a.elite ? 7 : 6); i++) { const k = 1.7 + i * 1.75; spot(w, a, a.x + s * k, a.z + c * k, i * 0.13); if (a.elite) spot(w, a, a.x + s * k + c * 2.1, a.z + c * k - s * 2.1, 0.5 + i * 0.13); } // a row that walks through you
  else if (p === 1) { const gap = w.rng.int(0, 6); for (let i = 0; i < 7; i++) if (i !== gap) { const q = f + i / 7 * 6.2832; spot(w, a, h.x + Math.sin(q) * 2.45, h.z + Math.cos(q) * 2.45, 0); } spot(w, a, h.x, h.z, 0.5); } // a ring with one gap, then its middle
  else for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const x = h.x + (c * i + s * j) * 2.2, z = h.z + (-s * i + c * j) * 2.2; spot(w, a, x, z, (i + j) % 2 ? 0.75 : 0); } // a chequerboard: one colour, then the other
}
export const conewarden: EnemyDef = {
  hp: 75, radius: 0.55, height: 2.1, mass: 150, poise: 40,
  init(w, a) { a.ai.cd = w.rng.range(0.8, 2); a.ai.push = 0; a.ai.tire = 0; a.ai.pat = w.rng.int(0, 2); a.ai.side = w.rng.chance(0.5) ? 1 : -1; },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz), slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; }; a.ai.cd! -= DT; a.ai.push! -= DT; a.armor = 0;
    if (m.name === 'stagger') { slow(9); if (m.t >= m.dur) setMove(a, 'idle', 1); return; }
    if (m.name === 'bend') { slow(8); if (m.t >= m.dur) { a.ai.tire = 0; a.ai.cd = 0.7; setMove(a, 'idle', 1); } return; }
    if (m.name === 'mark') { slow(7); a.facing = turnTo(a.facing, to, 4 * DT); const hit = m.hitAt[0]! * m.dur; if (m.t >= hit && m.t - DT < hit && !h.dead) { a.ai.tire!++; draw(w, a); } if (m.t >= m.dur) { if (a.ai.tire! >= BENT) setMove(a, 'bend', 3); else { a.ai.cd = w.rng.range(1.1, 1.8); setMove(a, 'idle', 1); } } return; }
    if (m.name === 'push') {
      slow(9); const hit = m.hitAt[0]! * m.dur; a.armor = 0.4; if (m.t >= hit && m.t - DT < hit) { w.emit({ e: 'fx', name: 'conewarden.push', id: a.id, x: a.x, y: 0, z: a.z, nx: 0, nz: 0, r: 2.1 }); if (d < 2.1 + h.radius * 0.5 && !h.dead) w.damage(h, { base: 9, kind: 'heavy', nx: dx / d, nz: dz / d, knock: 12, poise: 0, slot: 'passive' }); }
      if (m.t >= m.dur) { a.ai.push = 5; setMove(a, 'idle', 1); } return;
    }
    if (h.dead) { slow(6); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    if (d < 2.3 && a.ai.push! <= 0 && !w.crowded(a)) { const hit = 0.65, dur = 1.15; setMove(a, 'push', dur, [hit / dur]); w.telegraph({ owner: a.id, shape: 'circle', x: a.x, z: a.z, r: 2.1, dur: hit }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'push', x: a.x, z: a.z, dur: hit }); return; }
    if (a.ai.cd! <= 0 && d < 10 && w.onScreen(a.x, a.z) && !w.projectiles.some(p => p.def === 'conewarden.spot') && !w.crowded(a)) { const hit = 0.6, dur = 1.35; setMove(a, 'mark', dur, [hit / dur]); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'mark', x: a.x, z: a.z, dur: hit }); return; }
    w.seek(a, dir); const s = a.ai.side!, off = !w.onScreen(a.x, a.z), far = d > 7.5 || off, near = d < 5; if ((a.ai.wall ?? 0) > 0.5) a.ai.side = -s; let vx = -dz / d * s * 0.5, vz = dx / d * s * 0.5; if (far) { vx = dir.x; vz = dir.z; } else if (near) { vx = vx * 0.8 - dx / d; vz = vz * 0.8 - dz / d; }
    const v = 1.9 - 0.35 * a.ai.tire!, k = damp(3, DT); a.wx += (vx * v - a.wx) * k; a.wz += (vz * v - a.wz) * k; a.facing = turnTo(a.facing, to, 4 * DT); const mv = Math.hypot(a.wx, a.wz) > 0.35 ? 'glide' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  guard(_w, a, s) { return a.move.name === 'bend' || a.move.name === 'stagger' || s.kind === 'collide' ? 1 : 0.7; },
  stagger(w, a) { setMove(a, 'stagger', 1); a.wx = a.wz = 0; w.status(a, 'staggered', 1, 1); a.ai.cd = 0.5; w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); },
  projectiles: { 'conewarden.spot': { bat: false, step(w, p) {
    if (!w.actors.some(a => a.id === p.owner && !a.dead)) { p.dead = true; w.telegraphs = w.telegraphs.filter(t => t.owner !== p.id); return; } // what it drew goes out with it
    if (p.t >= 0 && p.t - DT < 0) w.telegraph({ owner: p.id, shape: 'circle', x: p.x, z: p.z, r: R, dur: FUSE }); if (p.t < p.life) return;
    p.dead = true; w.emit({ e: 'impact', def: p.def, x: p.x, y: 0.05, z: p.z, nx: 0, nz: 0, r: R }); const h = w.hero, dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < R + h.radius * 0.4 && !h.dead) w.damage(h, { base: 14, kind: 'slam', nx: dx / d, nz: dz / d, knock: 5, poise: 0, slot: 'passive' });
    for (const q of w.room.props) if (!q.broken && Math.hypot(q.x - p.x, q.z - p.z) < R + q.r * 0.5) w.hurtProp(q, 12, 0, 1, 5);
  } } },
};
