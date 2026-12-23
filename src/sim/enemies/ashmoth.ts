import { damp, turnTo } from '../../core/math.ts';
import { tileAt } from '../room.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// Always just out of comfortable reach, often over a gap. In the air blows mostly blow it away. It comes down once in every dive,
// where it said it would, and lies there long enough for anyone who kept their eyes open.
const V = 13, FAR = 8.5, dir = { x: 0, z: 0 }, up = (a: Body) => a.move.name !== 'land';
const busy = (w: World, what: string) => w.actors.filter(a => a.def === 'ashmoth' && a.move.name === what).length;
/** How far a dive can go and still come down on floor. */
function run(w: World, a: Body, f: number, want: number) { const s = Math.sin(f), c = Math.cos(f); let ok = 0; for (let d = 0.5; d <= want; d += 0.25) { const x = a.x + s * d, z = a.z + c * d; if (tileAt(w.room, x, z) && tileAt(w.room, x + s * 0.4, z + c * 0.4)) ok = d; } return ok; }
export const ashmoth: EnemyDef = {
  hp: 35, radius: 0.5, height: 1.7, mass: 35, poise: 26, flies: true,
  init(w, a) { a.ai.cd = w.rng.range(1.2, 3); a.ai.shed = w.rng.range(1.5, 4); a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.turn = w.rng.range(1.5, 4); },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz), slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; }, mark = w.telegraphs.find(t => t.owner === a.id); a.ai.cd! -= DT; a.ai.shed! -= DT; a.armor = 0;
    if (m.name === 'land') { slow(8); if (m.t >= m.dur) { a.ai.cd = w.rng.range(2.6, 4.4); setMove(a, 'hover', 1); } return; }
    if (m.name === 'climb') {
      slow(7); if (m.t < m.dur * 0.6 && !h.dead) { a.facing = turnTo(a.facing, to, 5 * DT); a.ai.len = run(w, a, a.facing, Math.min(FAR, d + 2.2)); } if (mark) { mark.x = a.x; mark.z = a.z; mark.facing = a.facing; mark.len = Math.max(0.5, a.ai.len!); }
      if (m.t >= m.dur) { if (a.ai.len! < 1) { a.ai.cd = 0.8; setMove(a, 'hover', 1); return; } setMove(a, 'dive', a.ai.len! / V); a.ai.hit = 0; } return;
    }
    if (m.name === 'dive') {
      const s = Math.sin(a.facing), c = Math.cos(a.facing); a.wx = s * V; a.wz = c * V; if (!a.ai.hit && d < a.radius + h.radius + 0.25 && !h.dead) { a.ai.hit = 1; w.damage(h, { base: a.elite ? 18 : 14, kind: 'heavy', nx: s, nz: c, knock: 6, poise: 0, slot: 'passive' }); }
      if (m.t >= m.dur) { a.wx *= 0.25; a.wz *= 0.25; setMove(a, 'land', a.elite ? 1.4 : 1.7); w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); w.emit({ e: 'fx', name: 'ashmoth.land', id: a.id, x: a.x, y: 0, z: a.z, nx: s, nz: c, r: 0.9 }); } return;
    }
    if (m.name === 'shed') { slow(5); a.facing = turnTo(a.facing, to, 3 * DT); const hit = m.hitAt[0]! * m.dur; if (m.t >= hit && m.t - DT < hit) { w.zone('ashmoth.ash', a.ai.sx!, a.ai.sz!, a.elite ? 2.4 : 2, 4.5); w.emit({ e: 'fx', name: 'ashmoth.shed', id: a.id, x: a.ai.sx!, y: 1.6, z: a.ai.sz!, nx: 0, nz: 0, r: 2 }); } if (m.t >= m.dur) { a.ai.shed = w.rng.range(5, 8); a.ai.cd = Math.max(a.ai.cd!, 0.5); setMove(a, 'hover', 1); } return; }
    if (h.dead) { slow(3); return; }
    if (w.onScreen(a.x, a.z) && !w.crowded(a)) {
      if (a.ai.cd! <= 0 && d > 2 && d < 7.5 && busy(w, 'climb') + busy(w, 'dive') < 2) { const dur = 0.8; a.ai.len = run(w, a, to, Math.min(FAR, d + 2.2)); setMove(a, 'climb', dur); w.telegraph({ owner: a.id, shape: 'line', x: a.x, z: a.z, facing: a.facing, len: a.ai.len, width: 1.2, dur, hold: FAR / V }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'climb', x: a.x, z: a.z, dur }); return; }
      if (a.ai.shed! <= 0 && d < 7 && busy(w, 'shed') < 1 && w.zones.filter(z => z.def === 'ashmoth.ash').length < 3) { const hit = 0.8, dur = 1.2; a.ai.sx = h.x + h.vx * 0.35; a.ai.sz = h.z + h.vz * 0.35; if (tileAt(w.room, a.ai.sx, a.ai.sz)) { setMove(a, 'shed', dur, [hit / dur]); w.telegraph({ owner: a.id, shape: 'circle', x: a.ai.sx, z: a.ai.sz, r: a.elite ? 2.4 : 2, dur: hit }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'shed', x: a.x, z: a.z, dur: hit }); return; } }
    }
    // Flits: circles at a distance in short glides, changing its mind.
    if ((a.ai.turn! -= DT) <= 0) { a.ai.turn = w.rng.range(1.2, 3.2); a.ai.side = -a.ai.side!; } const s = a.ai.side!, away = d < 3.6 ? -1 : d > 5.6 || !w.onScreen(a.x, a.z) ? 1 : 0, gust = 0.75 + 0.45 * Math.sin((w.time + a.seed) * 2.3); let vx = dx / d * away - dz / d * s * 0.8, vz = dz / d * away + dx / d * s * 0.8; if (away > 0 && d > 9) { w.seek(a, dir); vx = dir.x; vz = dir.z; }
    const k = damp(2.6, DT); a.wx += (vx * 3.4 * gust - a.wx) * k; a.wz += (vz * 3.4 * gust - a.wz) * k; a.facing = turnTo(a.facing, to, 4 * DT); if (m.name !== 'hover') setMove(a, 'hover', 1);
  },
  guard(_w, a, s) { return up(a) && s.kind !== 'collide' && s.kind !== 'arc' ? 0.55 : 1; },
  /** Hit hard enough in the air it drops where it is, unless there is nothing there to drop on. */
  stagger(w, a) { a.wx = a.wz = 0; w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); if (!tileAt(w.room, a.x, a.z)) { a.ai.cd = 1; setMove(a, 'hover', 1); return; } if (a.move.name !== 'land') { setMove(a, 'land', 1.5); w.status(a, 'staggered', 1, 1.5); w.emit({ e: 'fx', name: 'ashmoth.land', id: a.id, x: a.x, y: 0, z: a.z, nx: 0, nz: 0, r: 0.7 }); } },
  zones: { 'ashmoth.ash': { step(w, z, tick) { const h = w.hero; if (tick && z.t > 0.3 && !h.dead && h.move.name !== 'dash' && Math.hypot(h.x - z.x, h.z - z.z) < z.r) w.singe(2); } } },
};
