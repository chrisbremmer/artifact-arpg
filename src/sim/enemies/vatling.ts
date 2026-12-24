import { damp, turnTo } from '../../core/math.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// Hops onto you and splashes: the floor is slippery with glaze wherever it lands. Broken, it comes out of its pot as two small ones that
// hop sooner and hit softer, once. So choose where and when to break it. ai.small: 1 for one of those.
const WIND = 0.58, FLY = 0.46, REST = 0.95, dir = { x: 0, z: 0 };

export const vatling: EnemyDef = {
  hp: 60, radius: 0.52, height: 1.05, mass: 95, poise: 26,
  init(w, a) { a.ai.cd = w.rng.range(0.5, 1.8); a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.small = 0; },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz), small = !!a.ai.small, wind = small ? 0.47 : WIND, rest = small ? 0.7 : REST, r = small ? 0.85 : a.elite ? 1.65 : 1.4; a.ai.cd! -= DT;
    const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; };
    if (m.name === 'stagger') { slow(7); if (m.t >= m.dur) setMove(a, 'idle', 1); return; }
    if (m.name === 'hop') {
      const land = wind + FLY;
      if (m.t < wind) { slow(14); a.facing = turnTo(a.facing, Math.atan2(a.ai.tx! - a.x, a.ai.tz! - a.z), 8 * DT); }
      else if (m.t - DT < wind) { a.wx = (a.ai.tx! - a.x) / FLY; a.wz = (a.ai.tz! - a.z) / FLY; a.kx = a.kz = 0; a.vy = 13 * FLY; }
      else if (m.t >= land) {
        if (m.t - DT < land) {
          a.wx = a.wz = 0; const ex = h.x - a.x, ez = h.z - a.z, e = Math.hypot(ex, ez) || 1; w.emit({ e: 'fx', name: 'vatling.splash', id: a.id, x: a.x, y: 0.1, z: a.z, nx: 0, nz: 0, r });
          w.zone('slick', a.x, a.z, r * 0.95, small ? 3 : 5);
          if (!h.dead && e < r + h.radius * 0.5) w.damage(h, { base: small ? 7 : a.elite ? 16 : 13, kind: small ? 'light' : 'slam', nx: ex / e, nz: ez / e, knock: small ? 4 : 10, poise: 0, slot: 'passive' });
        }
        slow(12); if (m.t >= m.dur) { setMove(a, 'idle', 1); a.ai.cd = small ? w.rng.range(0.9, 2) : w.rng.range(1.2, 2.4); }
      }
      return;
    }
    if (h.dead) { slow(5); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    if (a.ai.cd! <= 0 && d < 5 && !w.crowded(a) && w.onScreen(a.x, a.z) && w.sight(a.x, a.z, h.x, h.z, 0.35)) {
      const lead = (wind + FLY) * 0.45; let tx = h.x + h.vx * lead - a.x, tz = h.z + h.vz * lead - a.z; const l = Math.hypot(tx, tz) || 1, L = Math.min(l, 4.6); tx = a.x + tx / l * L; tz = a.z + tz / l * L; if (!w.open(tx, tz, a.radius)) { tx = h.x; tz = h.z; }
      const dur = wind + FLY + rest; a.ai.tx = tx; a.ai.tz = tz; setMove(a, 'hop', dur, [wind / dur, (wind + FLY) / dur]); w.telegraph({ owner: a.id, shape: 'circle', x: tx, z: tz, r, dur: wind + FLY }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'hop', x: a.x, z: a.z, dur: wind + FLY }); return;
    }
    // Bounces towards you in short steps, giving its own kind some room.
    w.seek(a, dir); const s = a.ai.side!, near = d < 2.6; let vx = near ? -dz / d * s * 0.7 - dx / d * 0.4 : dir.x - dir.z * s * 0.25, vz = near ? dx / d * s * 0.7 - dz / d * 0.4 : dir.z + dir.x * s * 0.25;
    for (const o of w.actors) if (o !== a && o.def === 'vatling') { const ox = a.x - o.x, oz = a.z - o.z, e = Math.hypot(ox, oz) || 1; if (e < 1.8) { vx += ox / e * (1.8 - e); vz += oz / e * (1.8 - e); } }
    if ((a.ai.wall ?? 0) > 0.5 && (a.ai.turn ?? 0) < w.time) { a.ai.side = -s; a.ai.turn = w.time + 0.6; }
    const l = Math.hypot(vx, vz) || 1, v = (small ? 3.4 : 2.5) * Math.min(1, l), k = damp(6, DT); a.wx += (vx / l * v - a.wx) * k; a.wz += (vz / l * v - a.wz) * k; a.facing = turnTo(a.facing, to, 6 * DT);
    const mv = Math.hypot(a.wx, a.wz) > 0.4 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  stagger(w, a) { setMove(a, 'stagger', 0.95); w.status(a, 'staggered', 1, 0.95); a.ai.cd = Math.max(a.ai.cd ?? 0, 0.5); w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); },
  onDeath(w, a) {
    if (a.ai.small || w.phase !== 'fight') return; w.emit({ e: 'fx', name: 'vatling.split', id: a.id, x: a.x, y: 0.5, z: a.z, nx: 0, nz: 0, r: 0.8 });
    const q = Math.atan2(w.hero.x - a.x, w.hero.z - a.z) + Math.PI / 2;
    for (const s of [1, -1]) {
      let x = a.x + Math.sin(q) * 0.75 * s, z = a.z + Math.cos(q) * 0.75 * s; if (!w.open(x, z, 0.36)) { x = a.x + Math.sin(q) * 0.1 * s; z = a.z + Math.cos(q) * 0.1 * s; }
      // Still forming for a moment, so the blow that broke the pot cannot also take what was in it.
      const b = w.spawn('vatling', false, x, z); b.ai.small = 1; b.ai.cd = 0.9 + 0.5 * w.rng.next(); b.radius = 0.35; b.height = 0.7; b.mass = 38; b.hp = b.maxHp = b.maxHp * 0.3; b.poise = b.maxPoise = 8; b.spawnT = 0.45;
    }
  },
};
