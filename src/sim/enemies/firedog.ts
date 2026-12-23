import { angDiff, damp, turnTo } from '../../core/math.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// A swordsman who never hurries twice the same way. Standing ready it turns a blow from the front and answers with a thrust, so
// striking first is a mistake unless you mean to dodge the answer: after the thrust, and after its third blow, it is wide open.
const REACH = 2.7, THRUST = 4.3, dir = { x: 0, z: 0 };
const CHAIN: Record<string, { hit: number[]; after: number; dmg: number; elite: number }> = { cutA: { hit: [0.66], after: 0.2, dmg: 13, elite: 17 }, cutB: { hit: [0.5, 0.98], after: 0.24, dmg: 13, elite: 17 }, cutC: { hit: [0.62, 1.12], after: 0.95, dmg: 20, elite: 26 } };
const attacks = (a: Body) => a.move.name.startsWith('cut') || a.move.name === 'answer', busy = (w: World) => w.actors.filter(a => a.def === 'firedog' && attacks(a)).length;
function cut(w: World, a: Body, name: 'cutA' | 'cutB' | 'cutC') {
  const c = CHAIN[name]!, hit = c.hit[w.rng.int(0, c.hit.length - 1)]!, dur = hit + c.after; setMove(a, name, dur, [hit / dur]); w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id);
  if (name === 'cutC') w.telegraph({ owner: a.id, shape: 'line', x: a.x, z: a.z, facing: a.facing, len: 3.5, width: 1.5, dur: hit }); else w.telegraph({ owner: a.id, shape: 'cone', x: a.x, z: a.z, facing: a.facing, r: REACH, angle: 2.2, dur: hit });
  w.emit({ e: 'windup', id: a.id, def: a.def, move: name, x: a.x, z: a.z, dur: hit });
}
export const firedog: EnemyDef = {
  hp: 130, radius: 0.55, height: 2, mass: 170, poise: 60,
  init(w, a) { a.ai.cd = w.rng.range(0.8, 2); a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.parry = 0; a.ai.wait = 0; },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz), slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; }, mark = w.telegraphs.find(t => t.owner === a.id); a.ai.cd! -= DT; a.ai.wait! -= DT; a.armor = 0;
    if (m.name === 'stagger') { slow(9); if (m.t >= m.dur) setMove(a, 'idle', 1); return; }
    if (attacks(a)) {
      const hit = m.hitAt[0]! * m.dur, thrust = m.name === 'answer', c = CHAIN[m.name], s = () => Math.sin(a.facing), q = () => Math.cos(a.facing);
      if (m.t < hit * 0.6 && !h.dead) a.facing = turnTo(a.facing, to, (thrust ? 5 : 3.4) * DT); if (mark) { mark.x = a.x; mark.z = a.z; mark.facing = a.facing; }
      const step = m.t > hit - 0.13 && m.t < hit; if (step) { const v = thrust ? 11 : d > 1.7 ? 6 : 1.5; a.wx = s() * v; a.wz = q() * v; } else slow(13); a.armor = m.t < hit ? 0.35 : 0;
      if (m.t >= hit && m.t - DT < hit) {
        const off = Math.abs(angDiff(a.facing, to)), f = dx * s() + dz * q(), side = Math.abs(dx * q() - dz * s()), into = m.name === 'cutC' ? f > -0.3 && f < 3.3 && side < 0.75 + h.radius * 0.5 : thrust ? f > -0.3 && f < THRUST - 1.0 && side < 0.45 + h.radius * 0.5 : d < REACH + h.radius * 0.5 - 0.2 && off < 1.15;
        if (into && !h.dead) w.damage(h, { base: thrust ? a.elite ? 22 : 17 : a.elite ? c!.elite : c!.dmg, kind: m.name === 'cutC' ? 'slam' : 'heavy', nx: dx / d, nz: dz / d, knock: m.name === 'cutC' ? 9 : 5, poise: 0, slot: 'passive' });
        if (m.name === 'cutC') w.emit({ e: 'slam', x: a.x + s() * 2.3, z: a.z + q() * 2.3, r: 1, hostile: true, glaze: null }); else w.emit({ e: 'fx', name: thrust ? 'firedog.thrust' : 'firedog.cut', id: a.id, x: a.x + s() * 1.4, y: 1, z: a.z + q() * 1.4, nx: s(), nz: q(), r: m.name === 'cutA' ? 1 : -1 });
      }
      if (m.t < m.dur) return;
      if (m.name === 'cutA' && d < 5 && !h.dead) return cut(w, a, 'cutB'); if (m.name === 'cutB' && d < 5.5 && !h.dead) return cut(w, a, 'cutC');
      a.ai.cd = w.rng.range(1.1, 2.2); a.ai.wait = 0.5; setMove(a, 'idle', 1); return;
    }
    if (h.dead) { slow(6); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    if (a.ai.parry) { a.ai.parry = 0; const hit = 0.5, dur = 1.5; a.facing = to; setMove(a, 'answer', dur, [hit / dur]); w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); w.telegraph({ owner: a.id, shape: 'line', x: a.x, z: a.z, facing: to, len: THRUST, width: 1, dur: hit }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'answer', x: a.x, z: a.z, dur: hit }); return; }
    if (d < REACH + 0.5 && a.ai.cd! <= 0 && busy(w) < 1 && !w.crowded(a)) return cut(w, a, 'cutA');
    // Walks in, then circles behind its iron, waiting to be hit.
    w.seek(a, dir); const s = a.ai.side!, near = d < 3.3 && w.onScreen(a.x, a.z), go = a.ai.cd! <= 0; if ((a.ai.wall ?? 0) > 0.5) a.ai.side = -s; let vx = dir.x, vz = dir.z; if (near) { const k = d < 2.2 ? -0.6 : go ? 0.7 : 0; vx = -dz / d * s * 0.7 + dx / d * k; vz = dx / d * s * 0.7 + dz / d * k; }
    const v = near ? 1.35 : 2.7, k = damp(5, DT); a.wx += (vx * v - a.wx) * k; a.wz += (vz * v - a.wz) * k; a.facing = turnTo(a.facing, d < 6 ? to : Math.atan2(a.wx, a.wz), 5 * DT); const mv = near && a.ai.wait! <= 0 ? 'ready' : Math.hypot(a.wx, a.wz) > 0.4 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  guard(w, a, s) {
    if (a.move.name !== 'ready' || s.kind === 'collide' || s.kind === 'arc' || Math.sin(a.facing) * s.nx + Math.cos(a.facing) * s.nz > -0.25) return 1;
    w.emit({ e: 'fx', name: 'firedog.clang', id: a.id, x: a.x - s.nx * 0.7, y: 1.2, z: a.z - s.nz * 0.7, nx: -s.nx, nz: -s.nz, r: 0.9 }); if (s.slot !== 'ember' && busy(w) < 2) a.ai.parry = 1; return 0.12;
  },
  stagger(w, a) { a.ai.parry = 0; setMove(a, 'stagger', 1.1); a.wx = a.wz = 0; w.status(a, 'staggered', 1, 1.1); a.ai.cd = 0.8; a.ai.wait = 0.4; w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); },
};
