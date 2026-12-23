import { angDiff, damp, turnTo } from '../../core/math.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// A cup on crab legs. Harmless alone, so it never is: the pack spreads into a ring and jumps in one after another. Each jump leaves it
// flat on the floor for a moment, and any solid blow turns it on its back.
const WIND = 0.42, FLY = 0.36, REST = 0.62, R = 0.72, dir = { x: 0, z: 0 };
const packed = (w: World) => { let n = 0; for (const a of w.actors) if (a.def === 'crockling') n++; return n; };
/** Jumps under way, and how long ago the last one began. */
const queue = { n: 0, since: 9 };
function turns(w: World) { queue.n = 0; queue.since = 9; for (const a of w.actors) if (a.def === 'crockling') { if (a.move.name === 'leap' && a.move.t < WIND + FLY) queue.n++; queue.since = Math.min(queue.since, w.time - (a.ai.at ?? -9)); } return queue; }

export const crockling: EnemyDef = {
  hp: 13, radius: 0.32, height: 0.6, mass: 26, poise: 1,
  init(w, a) { a.ai.cd = w.rng.range(0.4, 2); a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.ring = w.rng.range(2.7, 3.9); a.ai.dart = 0; },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz); a.ai.cd! -= DT;
    const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; };
    if (m.name === 'stagger') { slow(7); if (m.t >= m.dur) { setMove(a, 'idle', 1); a.ai.cd = w.rng.range(0.3, 0.9); } return; }
    if (m.name === 'leap') {
      if (m.t < WIND) { slow(14); a.facing = turnTo(a.facing, Math.atan2(a.ai.tx! - a.x, a.ai.tz! - a.z), 9 * DT); }
      else if (m.t - DT < WIND) { const vx = (a.ai.tx! - a.x) / FLY, vz = (a.ai.tz! - a.z) / FLY; a.wx = vx; a.wz = vz; a.kx = a.kz = 0; a.vy = 13 * FLY; }
      else if (m.t >= WIND + FLY) {
        if (m.t - DT < WIND + FLY) {
          a.wx = a.wz = 0; const ex = h.x - a.ai.tx!, ez = h.z - a.ai.tz!, e = Math.hypot(ex, ez) || 1; w.emit({ e: 'impact', def: 'crockling', x: a.x, y: 0.1, z: a.z, nx: Math.sin(a.facing), nz: Math.cos(a.facing), r: 0.5 });
          // A nip, not a blow: it hurts without breaking the hero's stride, so a pack can never hold them still.
          if (!h.dead && e < R + h.radius * 0.5) w.damage(h, { base: a.elite ? 10 : 7, kind: 'light', nx: Math.sin(a.facing), nz: Math.cos(a.facing), knock: 3, poise: 0, slot: 'passive' });
        }
        slow(10); if (m.t >= m.dur) { setMove(a, 'idle', 1); a.ai.cd = w.rng.range(1.2, 2.6); a.ai.dart = 0.7; }
      }
      return;
    }
    if (h.dead) { slow(5); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    const pack = packed(w), q = turns(w);
    if (a.ai.cd! <= 0 && d < 4.6 && d > 1 && q.n < 1 + Math.floor(pack / 4) && q.since > (pack > 2 ? 0.34 : 0.7) && !w.crowded(a) && w.onScreen(a.x, a.z) && w.sight(a.x, a.z, h.x, h.z, 0.3)) {
      // Aims a little ahead of a runner, and never further than it can jump.
      const lead = (WIND + FLY) * 0.6; let tx = h.x + h.vx * lead - a.x, tz = h.z + h.vz * lead - a.z; const l = Math.hypot(tx, tz) || 1, L = Math.min(l, 4.4); tx = a.x + tx / l * L; tz = a.z + tz / l * L; if (!w.open(tx, tz, a.radius)) { tx = h.x; tz = h.z; }
      const dur = WIND + FLY + REST; a.ai.tx = tx; a.ai.tz = tz; a.ai.at = w.time; setMove(a, 'leap', dur, [WIND / dur, (WIND + FLY) / dur]);
      w.telegraph({ owner: a.id, shape: 'circle', x: tx, z: tz, r: R, dur: WIND + FLY }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'leap', x: a.x, z: a.z, dur: WIND + FLY }); return;
    }
    // Run the ring in one direction, keeping clear of the cup in front; scatter after a jump.
    w.seek(a, dir); const s = a.ai.side!, ring = a.ai.ring! + (a.ai.dart! > 0 ? 1.4 : 0), far = d > ring + 1.6, pull = Math.max(-1, Math.min(1, (d - ring) * 0.9)); a.ai.dart! -= DT;
    let vx = far ? dir.x : dx / d * pull - dz / d * s * 0.8, vz = far ? dir.z : dz / d * pull + dx / d * s * 0.8;
    for (const o of w.actors) if (o !== a && o.def === 'crockling') { const ox = a.x - o.x, oz = a.z - o.z, e = Math.hypot(ox, oz) || 1; if (e < 1.5) { vx += ox / e * (1.5 - e); vz += oz / e * (1.5 - e); } }
    if ((a.ai.wall ?? 0) > 0.5 && (a.ai.turn ?? 0) < w.time) { a.ai.side = -s; a.ai.turn = w.time + 0.5; }
    const l = Math.hypot(vx, vz) || 1, v = (far ? 5 : 3.4) * Math.min(1, l), k = damp(9, DT); a.wx += (vx / l * v - a.wx) * k; a.wz += (vz / l * v - a.wz) * k;
    a.facing = turnTo(a.facing, to + angDiff(to, Math.atan2(a.wx, a.wz)) * (far ? 0.9 : 0.25), 9 * DT); const mv = Math.hypot(a.wx, a.wz) > 0.4 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  stagger(w, a: Body) { setMove(a, 'stagger', 0.95); a.ai.cd = Math.max(a.ai.cd ?? 0, 0.5); w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); },
};
