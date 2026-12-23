import { angDiff, damp, turnTo } from '../../core/math.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// A firing-box that walks. From the front nothing gets through the door, but it turns slowly, its back is broken out, and after a shove
// the door drops open for a while. Heavy blows wear the guard down until it bursts.
const ARC = 1.15, LEN = 3.1, WIDE = 1.75, WIND = 0.66, SHUT = ['idle', 'walk', 'shove'];
const dir = { x: 0, z: 0 };
const guarding = (a: Body) => SHUT.includes(a.move.name) && !(a.move.name === 'shove' && a.move.t > a.move.hitAt[0]! * a.move.dur + 0.12);
const busy = (w: World) => { let n = 0; for (const a of w.actors) if (a.def === 'saggar' && a.move.name === 'shove') n++; return n; };
const drop = (w: World, a: Body) => { w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); };

export const saggar: EnemyDef = {
  hp: 80, radius: 0.72, height: 1.9, mass: 210, poise: 62,
  init(w, a) { a.ai.cd = w.rng.range(0.6, 1.6); a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.again = 0; },
  /** Blows that land on the door do almost nothing. nx,nz is where the blow is going, so a frontal one runs against the facing. */
  guard(_w, a, s) { if (!guarding(a) || (!s.nx && !s.nz)) return 1; return Math.abs(angDiff(a.facing, Math.atan2(-s.nx, -s.nz))) < ARC ? 0.12 : 1; },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz), off = Math.abs(angDiff(a.facing, to));
    a.ai.cd! -= DT; a.armor = 0; const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; };
    if (m.name === 'stagger' || m.name === 'open') { slow(9); if (m.t >= m.dur) { setMove(a, 'idle', 1); a.ai.cd = w.rng.range(0.5, 1.1); } return; }
    if (m.name === 'shove') {
      const hit = m.hitAt[0]! * m.dur, fx = Math.sin(a.facing), fz = Math.cos(a.facing), t = w.telegraphs.find(t => t.owner === a.id);
      if (m.t < hit * 0.55) { a.facing = turnTo(a.facing, to, 3 * DT); if (t) { t.facing = a.facing; t.x = a.x; t.z = a.z; } }
      // Sinks back, then throws its whole weight forward; the box arrives as the strip fills.
      if (m.t > hit - 0.09 && m.t < hit + 0.05) { a.wx = fx * 11; a.wz = fz * 11; } else slow(m.t < hit ? 8 : 14);
      if (m.t >= hit && m.t - DT < hit) {
        w.emit({ e: 'slam', x: a.x + fx * 1.3, z: a.z + fz * 1.3, r: 1.2, hostile: true, glaze: null });
        const strip = t ?? { x: a.x, z: a.z }, front = (x: number, z: number, r: number) => { const ex = x - strip.x, ez = z - strip.z, f = ex * fx + ez * fz, s = Math.abs(-ex * fz + ez * fx); return f > -r * 0.5 && f < LEN + r * 0.5 && s < WIDE / 2 + r * 0.5; };
        if (!h.dead && front(h.x, h.z, h.radius)) w.damage(h, { base: a.elite ? 21 : 16, kind: 'heavy', nx: fx, nz: fz, knock: 17, poise: 0, slot: 'passive' });
        for (const p of w.room.props) if (!p.broken && front(p.x, p.z, p.r)) w.hurtProp(p, 30, fx, fz, 10);
        for (const o of w.actors) if (o !== a && !o.dead && o.spawnT <= 0 && front(o.x, o.z, o.radius)) { const k = 9 * Math.min(1, 100 / o.mass); o.kx += fx * k; o.kz += fz * k; }   // friends in the way get moved, not hurt
      }
      if (m.t >= m.dur) { if (a.elite && !a.ai.again && d < 4) { a.ai.again = 1; shove(w, a, to, 0.8); return; } a.ai.again = 0; setMove(a, 'open', a.elite ? 1.35 : 1.6); a.poise = a.maxPoise; } return;
    }
    if (h.dead) { slow(6); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    const free = busy(w) < 1 + Math.floor(w.room.index / 4) && !w.crowded(a);
    if (d < 2.7 && a.ai.cd! <= 0 && off < 0.5 && free) { shove(w, a, to, a.elite ? 0.88 : 1); return; }
    // Always the door towards the hero. It walks at them, and gives ground sideways while it waits its turn.
    w.seek(a, dir); const wait = a.ai.cd! > 0 || !free, near = wait ? 2.3 : 1.5; let vx = dir.x, vz = dir.z; if (d < near + 0.4) { const s = a.ai.side!; vx = -dir.z * s * 0.4 + dir.x * (d - near); vz = dir.x * s * 0.4 + dir.z * (d - near); if ((a.ai.wall ?? 0) > 0.5) a.ai.side = -s; }
    const v = (d > 7 ? 2.7 : 2.05) * (off > 0.9 ? 0.45 : 1), k = damp(5, DT); a.wx += (vx * v - a.wx) * k; a.wz += (vz * v - a.wz) * k;
    a.facing = turnTo(a.facing, d < 6 ? to : Math.atan2(dir.x, dir.z), (a.elite ? 2.3 : 1.9) * DT); const mv = Math.hypot(a.wx, a.wz) > 0.35 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  stagger(w, a) { setMove(a, 'stagger', 1.9); w.status(a, 'staggered', 1, 1.9); a.ai.again = 0; drop(w, a); },
};
function shove(w: World, a: Body, to: number, haste: number) {
  const hit = WIND * haste, dur = hit + 0.3; setMove(a, 'shove', dur, [hit / dur]); if (haste < 0.85) a.facing = to;
  w.telegraph({ owner: a.id, shape: 'line', x: a.x, z: a.z, facing: a.facing, len: LEN, width: WIDE, dur: hit }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'shove', x: a.x, z: a.z, dur: hit });
}
