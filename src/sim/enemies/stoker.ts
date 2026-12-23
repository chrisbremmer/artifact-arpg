import { angDiff, turnTo, damp } from '../../core/math.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import { VENT } from '../things.ts';
import type { Zone } from '../types.ts';
import type { EnemyDef } from './index.ts';

// A bellows on legs. It breathes in, then sweeps a jet of fire across the whole warned wedge. It turns slowly, so its side is safe
// and its back is safer. The jet lights whatever it passes: cinderlings run faster for it, everyone else burns.
export const JET = 5.6, WEDGE = 1.35;
const IN = 1.0, SWEEP = 0.95, THIN = 0.42, STAMP = 1.75, dir = { x: 0, z: 0 };
const busy = (w: World) => w.actors.filter(a => a.def === 'stoker' && (a.move.name === 'breathe' || a.move.name === 'blow')).length;
/** Where the jet points at time t of the sweep. The view uses the same function. */
export const jetAt = (facing: number, side: number, t: number) => facing + side * (WEDGE / 2 - THIN / 2) * (1 - 2 * Math.min(1, t / SWEEP));

/** Fire blown into a vent makes it breathe at once, still with its whole warning. */
const feed = (z: Zone) => { const t = (z.t + (z.seed % 7) * 0.61) % VENT.every, at = VENT.every - VENT.warn; if (t > 0.8 && t < at - 0.1) z.t += at - t - DT * 0.5; };

export const stoker: EnemyDef = {
  hp: 80, radius: 0.7, height: 1.5, mass: 170, poise: 36,
  init(w, a) { a.ai.cd = w.rng.range(0.4, 1.4); a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.near = 0; a.ai.hop = 0; },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz), mark = w.telegraphs.find(t => t.owner === a.id); a.ai.cd! -= DT; a.ai.hop! -= DT; a.armor = 0; a.ai.near = d < 2 ? a.ai.near! + DT : Math.max(0, a.ai.near! - DT);
    const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; };
    if (m.name === 'stagger' || m.name === 'sag') { slow(12); if (m.t >= m.dur) setMove(a, 'idle', 1); return; }
    if (m.name === 'breathe') {
      slow(9); a.armor = 0.2; if (m.t < m.dur * 0.62) { a.facing = turnTo(a.facing, to, 2.2 * DT); if (mark) { mark.facing = a.facing; mark.x = a.x; mark.z = a.z; } }
      if (m.t >= m.dur) { setMove(a, 'blow', SWEEP + 0.35); a.ai.lit = 0; } return;
    }
    if (m.name === 'blow') {
      slow(12); a.armor = 0.4; if (m.t < SWEEP) {
        const f = jetAt(a.facing, a.ai.side!, m.t), in_ = (o: Body) => { const x = o.x - a.x, z = o.z - a.z, q = Math.hypot(x, z); return q < JET + o.radius * 0.5 && Math.abs(angDiff(f, Math.atan2(x, z))) < THIN / 2 + Math.asin(Math.min(1, o.radius * 0.6 / Math.max(q, 0.1))); };
        if (!h.dead && in_(h) && w.sight(a.x, a.z, h.x, h.z, 0.05)) w.damage(h, { base: a.elite ? 16 : 12, kind: 'heavy', nx: Math.sin(f), nz: Math.cos(f), knock: 6, poise: 0, slot: 'passive' });
        if ((a.ai.lit! -= DT) <= 0) { a.ai.lit = 0.1; for (const o of w.actors) if (o !== a && !o.dead && o.spawnT <= 0 && in_(o)) { if (o.def === 'cinderling') o.ai.fed = 5; else if (o.def !== 'stoker') w.status(o, 'scorch', 1, 2.5); } for (const p of w.room.props) { const x = p.x - a.x, z = p.z - a.z, q = Math.hypot(x, z); if (!p.broken && q < JET && Math.abs(angDiff(f, Math.atan2(x, z))) < THIN / 2 + 0.1) w.hurtProp(p, 4, x / q, z / q, 4, true); } for (const z of w.zones) if (z.def === 'vent') { const x = z.x - a.x, y = z.z - a.z; if (Math.hypot(x, y) < JET && Math.abs(angDiff(f, Math.atan2(x, y))) < THIN / 2 + 0.15) feed(z); } w.bake(a.x + Math.sin(f) * JET * 0.55, a.z + Math.cos(f) * JET * 0.55, 1); }
        if (Math.floor(m.t * 30) !== Math.floor((m.t - DT) * 30)) w.emit({ e: 'fx', name: 'stoker.jet', id: a.id, x: a.x + Math.sin(f) * 1.05, y: 0.78, z: a.z + Math.cos(f) * 1.05, nx: Math.sin(f), nz: Math.cos(f), r: JET - 1 });
      } else if (mark) w.telegraphs = w.telegraphs.filter(t => t !== mark);
      if (m.t >= m.dur) { a.ai.cd = w.rng.range(1.7, 2.7) * (a.elite ? 0.75 : 1); a.ai.side = -a.ai.side!; setMove(a, 'idle', 1); } return;
    }
    if (m.name === 'stamp') {
      slow(10); const hit = m.hitAt[0]! * m.dur; if (mark) { mark.x = a.x; mark.z = a.z; }
      if (m.t >= hit && m.t - DT < hit) { w.emit({ e: 'slam', x: a.x, z: a.z, r: STAMP, hostile: true, glaze: null }); if (d < STAMP + h.radius * 0.5 && !h.dead) w.damage(h, { base: 10, kind: 'slam', nx: dx / d, nz: dz / d, knock: 14, poise: 0, slot: 'passive' }); }
      if (m.t >= m.dur) { a.ai.near = 0; a.ai.hop = 4; setMove(a, 'idle', 1); } return;
    }
    if (h.dead) { slow(6); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    const off = Math.abs(angDiff(a.facing, to));
    if (a.ai.near! > 1.7 && a.ai.hop! <= 0 && !w.crowded(a)) { const dur = 1.05, hit = 0.6; setMove(a, 'stamp', dur, [hit / dur]); w.telegraph({ owner: a.id, shape: 'circle', x: a.x, z: a.z, r: STAMP, dur: hit }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'stamp', x: a.x, z: a.z, dur: hit }); return; }
    if (a.ai.cd! <= 0 && d < JET - 0.4 && off < 0.5 && busy(w) < 1 && !w.crowded(a) && w.onScreen(a.x, a.z) && w.sight(a.x, a.z, h.x, h.z, 0.2)) {
      setMove(a, 'breathe', IN); w.telegraph({ owner: a.id, shape: 'cone', x: a.x, z: a.z, facing: a.facing, r: JET, angle: WEDGE, dur: IN, hold: SWEEP }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'breathe', x: a.x, z: a.z, dur: IN }); return;
    }
    // Waddle to a comfortable distance and keep the nozzle on the hero, but never turn fast enough to follow someone running round it.
    w.seek(a, dir); const s = a.ai.side!, far = d > 4.2 || !w.onScreen(a.x, a.z), near = d < 2.6; let vx = -dir.z * s * 0.35, vz = dir.x * s * 0.35; if (far) { vx = dir.x; vz = dir.z; } else if (near) { vx = -dx / d * 0.7; vz = -dz / d * 0.7; }
    const v = 2.1, k = damp(4, DT); a.wx += (vx * v - a.wx) * k; a.wz += (vz * v - a.wz) * k; a.facing = turnTo(a.facing, d < 6 ? to : Math.atan2(a.wx, a.wz), 1.9 * DT); const mv = Math.hypot(a.wx, a.wz) > 0.35 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  // Struck with its lungs full, it loses all of it and takes longer to recover.
  stagger(w, a) { const full = a.move.name === 'breathe' && a.move.t > a.move.dur * 0.4, dur = full ? 1.6 : 0.9; setMove(a, full ? 'sag' : 'stagger', dur); w.status(a, 'staggered', 1, dur); a.ai.cd = Math.max(a.ai.cd!, 0.8); w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); },
};
