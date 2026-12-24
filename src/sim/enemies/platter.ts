import { angDiff, clamp, turnTo, damp } from '../../core/math.ts';
import { tileAt } from '../room.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { Room } from '../types.ts';
import type { EnemyDef } from './index.ts';

// A great dish that rolls on its rim. Each run is warned as a strip up to the wall it will meet; there it hops, shows the next strip
// and goes again. The last wall knocks it flat, so the place to stand is where the last run ends. While it spins it throws back shots.
const WIND = 0.85, TURN = 0.62, V = 10.5, FAR = 12, dir = { x: 0, z: 0 };
const spinning = (a: Body) => a.move.name === 'spin' || a.move.name === 'roll' || a.move.name === 'bounce';
const busy = (w: World) => w.actors.filter(a => a.def === 'platter' && spinning(a)).length;
const solid = (r: Room, x: number, z: number, pad: number) => !tileAt(r, x + pad, z) || !tileAt(r, x - pad, z) || !tileAt(r, x, z + pad) || !tileAt(r, x, z - pad) || r.pillars.some(p => Math.hypot(p.x - x, p.z - z) < p.r + pad) || r.props.some(p => p.def === 'brazier' && !p.broken && Math.hypot(p.x - x, p.z - z) < p.r + pad);
/** How far it can roll this way before it meets something. */
function run(w: World, a: Body, f: number) { const s = Math.sin(f), c = Math.cos(f); let d = 0; while (d < FAR && !solid(w.room, a.x + s * (d + 0.2), a.z + c * (d + 0.2), a.radius * 0.9)) d += 0.2; return d; }
function aim(w: World, a: Body, f: number, dur: number, name: string) {
  const len = run(w, a, f); a.ai.dir = f; a.ai.len = len; setMove(a, name, dur); w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id);
  w.telegraph({ owner: a.id, shape: 'line', x: a.x, z: a.z, facing: f, len: len + a.radius, width: a.radius * 2 + 0.25, dur, hold: len / V + 0.4 }); w.emit({ e: 'windup', id: a.id, def: a.def, move: name, x: a.x, z: a.z, dur });
}
/** Off the wall like a ball, bent a little towards the hero, and never back into the wall. */
function away(w: World, a: Body) {
  const f = a.ai.dir!, s = Math.sin(f), c = Math.cos(f), to = Math.atan2(w.hero.x - a.x, w.hero.z - a.z), hitX = solid(w.room, a.x + Math.sign(s) * 0.45, a.z, a.radius * 0.9), hitZ = solid(w.room, a.x, a.z + Math.sign(c) * 0.45, a.radius * 0.9);
  const g = Math.atan2(hitX || !hitZ ? -s : s, hitZ || !hitX ? -c : c); let best = g, score = -1e9;
  for (let k = -4; k <= 4; k++) { const q = g + k * 0.16, v = Math.min(5, run(w, a, q)) * 0.6 - Math.abs(angDiff(q, to)) * 1.4 - Math.abs(k) * 0.1; if (v > score) { score = v; best = q; } } return best;
}

export const platter: EnemyDef = {
  hp: 50, radius: 0.6, height: 1.65, mass: 120, poise: 30,
  init(w, a) { a.ai.cd = w.rng.range(0.6, 1.8); a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.left = 0; },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz); a.ai.cd! -= DT; a.armor = 0; a.ai.clang = Math.max(0, (a.ai.clang ?? 0) - DT);
    const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; }, mark = w.telegraphs.find(t => t.owner === a.id);
    if (m.name === 'flat' || m.name === 'stagger') { slow(9); if (m.t >= m.dur) { a.ai.cd = w.rng.range(1.4, 2.6); setMove(a, 'idle', 1); } return; }
    if (spinning(a)) {
      a.armor = m.name === 'roll' ? 0.5 : 0.25; a.facing = turnTo(a.facing, a.ai.dir!, 14 * DT);
      for (const p of w.projectiles) if (!p.hostile && !p.dead && (p.def === 'ember' || p.def === 'crescent') && Math.hypot(p.x + p.vx * DT * 6 - a.x, p.z + p.vz * DT * 6 - a.z) < a.radius + p.radius * 0.5 + 0.25) {
        // Straight back where it came from. The hero's own fire still finds its way home.
        const l = Math.hypot(p.vx, p.vz) || 1, nx = -p.vx / l, nz = -p.vz / l; p.dead = true; if (p.def === 'ember') w.drop('ember', a.x + nx, a.z + nz, 1);
        w.shoot({ def: 'platter.back', owner: a.id, hostile: true, x: a.x + nx * 0.9, y: 1, z: a.z + nz * 0.9, vx: nx * 9.5, vz: nz * 9.5, vy: 0, radius: 0.32, life: 1.4 }); w.emit({ e: 'fx', name: 'platter.clang', id: a.id, x: a.x + nx * 0.7, y: 1, z: a.z + nz * 0.7, nx, nz, r: 0.8 });
      }
    }
    if (m.name === 'spin' || m.name === 'bounce') { slow(m.name === 'spin' ? 9 : 16); if (mark) { mark.x = a.x; mark.z = a.z; } if (m.t >= m.dur) { setMove(a, 'roll', a.ai.len! / V + 0.35); a.ai.hit = 0; } return; }
    if (m.name === 'roll') {
      const s = Math.sin(a.ai.dir!), c = Math.cos(a.ai.dir!), v = V * clamp(0.45 + m.t * 6), mark2 = mark; a.wx = s * v; a.wz = c * v; if (mark2) { const go = (a.x - mark2.x) * s + (a.z - mark2.z) * c; mark2.len = Math.max(0.05, mark2.len - Math.max(0, go)); mark2.x = a.x; mark2.z = a.z; }
      if (!a.ai.hit && d < a.radius + h.radius + 0.2 && !h.dead) { a.ai.hit = 1; const side = Math.sign(dx * c - dz * s) || 1; w.damage(h, { base: a.elite ? 17 : 12, kind: 'heavy', nx: s * 0.6 + c * side * 0.8, nz: c * 0.6 - s * side * 0.8, knock: 10, poise: 0, slot: 'passive' }); }
      // It aimed at a wall unless the run is longer than it can roll, so a run that ends is a run that met something.
      const wall = m.t > 0.08 && ((a.ai.wall ?? 0) > 4 || m.t >= m.dur && a.ai.len! < FAR - 0.1);
      if (wall || m.t >= m.dur) {
        w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); a.wx = a.wz = 0; const last = a.ai.left! <= 0;
        if (wall) { w.emit({ e: 'slam', x: a.x + s * 0.6, z: a.z + c * 0.6, r: 1.1, hostile: false, glaze: null }); a.kx = -s * 3; a.kz = -c * 3; }
        if (last || !wall) { if (wall) { setMove(a, 'flat', 2.1); w.status(a, 'staggered', 1, 2.1); } else { a.ai.cd = 1.4; setMove(a, 'idle', 1); } } else { a.ai.left!--; aim(w, a, away(w, a), TURN * (a.elite ? 0.9 : 1), 'bounce'); }
      } return;
    }
    if (h.dead) { slow(6); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    if (a.ai.cd! <= 0 && d < 9 && d > 1.6 && busy(w) < 2 && !w.crowded(a) && w.onScreen(a.x, a.z) && w.sight(a.x, a.z, h.x, h.z, 0.4)) { a.ai.left = a.elite ? 2 : 1; aim(w, a, to, WIND, 'spin'); return; }
    // Carries itself about like a shield that would rather be a table; gives ground when crowded.
    w.seek(a, dir); const s = a.ai.side!, near = d < 3.4, far = d > 7 || !w.onScreen(a.x, a.z); let vx = -dir.z * s * 0.6, vz = dir.x * s * 0.6; if (near) { vx = vx * 0.6 - dx / d; vz = vz * 0.6 - dz / d; } else if (far) { vx = dir.x; vz = dir.z; } if ((a.ai.wall ?? 0) > 0.5) a.ai.side = -s;
    const k = damp(5, DT); a.wx += (vx * 2.1 - a.wx) * k; a.wz += (vz * 2.1 - a.wz) * k; a.facing = turnTo(a.facing, to, 5 * DT); const mv = Math.hypot(a.wx, a.wz) > 0.4 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  // A spinning dish turns blades: little gets through, but a heavy blow still tips it over.
  guard(w, a, s) { if (!spinning(a) || s.kind === 'collide') return 1; if (!a.ai.clang) { a.ai.clang = 0.12; w.emit({ e: 'fx', name: 'platter.clang', id: a.id, x: a.x - s.nx * 0.6, y: 1, z: a.z - s.nz * 0.6, nx: -s.nx, nz: -s.nz, r: 0.6 }); } return a.move.name === 'roll' ? 0.25 : 0.5; },
  stagger(w, a) { const flat = spinning(a); setMove(a, flat ? 'flat' : 'stagger', flat ? 1.9 : 0.85); a.wx = a.wz = 0; w.status(a, 'staggered', 1, flat ? 1.9 : 0.85); a.ai.cd = Math.max(a.ai.cd!, 0.6); w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); },
  projectiles: { 'platter.back': { step(w, p, wall) {
    const h = w.hero, d = Math.hypot(h.x - p.x, h.z - p.z), l = Math.hypot(p.vx, p.vz) || 1; if (d < p.radius + h.radius && !h.dead && h.move.name !== 'dash') { p.dead = true; w.damage(h, { base: 11, kind: 'heavy', nx: p.vx / l, nz: p.vz / l, knock: 5, poise: 0, slot: 'passive' }); } else if (wall || p.t > p.life) p.dead = true;
    if (p.dead) w.emit({ e: 'impact', def: p.def, x: p.x, y: p.y, z: p.z, nx: -p.vx / l, nz: -p.vz / l, r: 0.5 });
  } } },
};
