import { turnTo, damp } from '../../core/math.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// A live coal in a clay hand. It runs at the hero, plants itself, swells and bursts. A blow does not break it: it flies off with its
// fuse lit and bursts where it stops, so the best thing to do with one is to hit it into its friends.
const SWELL = 0.7, FUSE = 0.5, dir = { x: 0, z: 0 };
const reach = (a: Body) => a.elite ? 2.3 : 1.75;
const lit = (a: Body) => a.move.name === 'swell' || a.move.name === 'fuse';
const swelling = (w: World) => w.actors.filter(a => a.def === 'cinderling' && a.move.name === 'swell').length;

function burst(w: World, a: Body, thrown: boolean) {
  const r = reach(a), h = w.hero, x = a.x, z = a.z; w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id);
  w.emit({ e: 'slam', x, z, r, hostile: true, glaze: 'oxblood' }); a.ai.done = 1;
  const dx = h.x - x, dz = h.z - z, d = Math.hypot(dx, dz) || 1; if (d < r + h.radius * 0.5 && !h.dead) w.damage(h, { base: thrown ? 9 : a.elite ? 20 : 15, kind: 'slam', nx: dx / d, nz: dz / d, knock: 8, poise: 0, slot: 'passive' });
  w.kill(a, { base: 0, kind: 'slam', nx: 0, nz: 0, knock: 9, poise: 0, slot: 'passive' });
  // Everything else in reach takes far more than the hero does. Fire lights fire: other cinderlings go up in turn.
  w.blast(x, z, r, { base: a.elite ? 60 : 38, kind: 'slam', knock: 9, poise: 34, slot: 'passive', glaze: 'oxblood' }, a.id); w.bake(x, z, r);
}
function light(w: World, a: Body) {
  if (a.move.name === 'fuse') return; w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); setMove(a, 'fuse', FUSE);
  w.telegraph({ owner: a.id, shape: 'circle', x: a.x, z: a.z, r: reach(a), dur: FUSE }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'fuse', x: a.x, z: a.z, dur: FUSE });
}

export const cinderling: EnemyDef = {
  hp: 14, radius: 0.32, height: 0.75, mass: 16, poise: 1,
  init(w, a) { a.ai.cd = w.rng.range(0.1, 0.9); a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.wob = w.rng.range(0, 6.28); },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move; a.ai.cd! -= DT; a.ai.fed = Math.max(0, (a.ai.fed ?? 0) - DT);
    const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; }, mark = w.telegraphs.find(t => t.owner === a.id);
    if (lit(a) && mark) { mark.x = a.x; mark.z = a.z; }
    if (m.name === 'fuse') {
      slow(14); a.facing += 9 * DT;
      // Meeting anyone, or a wall, on the way sets it off at once.
      const hit = m.t > 0.05 && Math.hypot(a.kx, a.kz) > 2.5 && ((a.ai.wall ?? 0) > 3 || w.actors.some(o => o !== a && !o.dead && o.spawnT <= 0 && Math.hypot(o.x - a.x, o.z - a.z) < o.radius + a.radius + 0.12));
      if (hit || m.t >= m.dur) burst(w, a, true); return;
    }
    if (m.name === 'swell') { slow(m.t < 0.2 ? 5 : 14); a.facing = turnTo(a.facing, Math.atan2(dx, dz), 5 * DT); if (m.t >= m.dur) burst(w, a, false); return; }
    if (h.dead) { slow(6); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    if (d < 1.7 && a.ai.cd! <= 0 && w.onScreen(a.x, a.z) && swelling(w) < 3) { setMove(a, 'swell', SWELL); w.telegraph({ owner: a.id, shape: 'circle', x: a.x, z: a.z, r: reach(a), dur: SWELL }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'swell', x: a.x, z: a.z, dur: SWELL }); return; }
    // A headlong, weaving run. The ones that must wait their turn circle just out of reach.
    w.seek(a, dir); let vx = dir.x, vz = dir.z; const wait = a.ai.cd! > 0 || swelling(w) >= 3, weave = Math.sin(w.time * 5 + a.ai.wob!) * (d > 2.5 ? 0.45 : 0.1); vx += -dir.z * weave; vz += dir.x * weave;
    if (wait && d < 3.4) { const s = a.ai.side!; vx = -dir.z * s + dir.x * (d - 3) * 0.8; vz = dir.x * s + dir.z * (d - 3) * 0.8; if ((a.ai.wall ?? 0) > 0.5) a.ai.side = -s; }
    const v = (a.ai.fed ? 6 : 4.7) / Math.max(1, Math.hypot(vx, vz)), k = damp(5, DT); a.wx += (vx * v - a.wx) * k; a.wz += (vz * v - a.wz) * k; if (Math.hypot(a.wx, a.wz) > 0.3) a.facing = turnTo(a.facing, Math.atan2(a.wx, a.wz), 9 * DT);
    const mv = Math.hypot(a.wx, a.wz) > 0.4 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  spare(w, a) { if (a.ai.done) return false; light(w, a); return true; },
  stagger(w, a) { a.poise = 1; light(w, a); },
};
