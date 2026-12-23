import { angDiff, turnTo, damp } from '../../core/math.ts';
import { DT, setMove, type World } from '../world.ts';
import type { EnemyDef } from './index.ts';

// Low, slow and roofed. While it has tiles a blow mostly breaks tiles; it also throws them, so waiting strips it too, at a price.
// Bare, it is quick and angry and soft. A blow that breaks its poise turns it over, tiles or no tiles.
const TILES = 10, FLIGHT = 0.85, BITE = 2.3, dir = { x: 0, z: 0 };
const busy = (w: World) => w.actors.filter(a => a.def === 'tileback' && (a.move.name === 'bite' || a.move.name === 'lob')).length;

export const tileback: EnemyDef = {
  hp: 120, radius: 0.72, height: 1, mass: 200, poise: 44,
  init(w, a) { a.ai.tiles = TILES; a.ai.cd = w.rng.range(0.5, 1.5); a.ai.lob = w.rng.range(1, 3); a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.gap = 0; },
  think(w, a) {
    const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, m = a.move, to = Math.atan2(dx, dz), bare = a.ai.tiles! <= 0; a.ai.cd! -= DT; a.ai.lob! -= DT; a.ai.gap! -= DT; a.armor = 0;
    const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; }, mark = w.telegraphs.find(t => t.owner === a.id);
    if (m.name === 'over' || m.name === 'stagger') { slow(10); if (m.t >= m.dur) setMove(a, 'idle', 1); return; }
    if (m.name === 'bite') {
      const hit = m.hitAt[0]! * m.dur; if (m.t < hit * 0.55) { a.facing = turnTo(a.facing, to, 4 * DT); if (mark) { mark.facing = a.facing; mark.x = a.x; mark.z = a.z; } }
      if (m.t > hit - 0.09 && m.t < hit) { a.wx = Math.sin(a.facing) * 7; a.wz = Math.cos(a.facing) * 7; } else slow(12);
      if (m.t >= hit && m.t - DT < hit) { const off = Math.abs(angDiff(a.facing, to)); w.emit({ e: 'fx', name: 'tileback.snap', id: a.id, x: a.x + Math.sin(a.facing) * 1.3, y: 0.5, z: a.z + Math.cos(a.facing) * 1.3, nx: Math.sin(a.facing), nz: Math.cos(a.facing), r: 0.7 }); if (d < BITE + h.radius * 0.5 - 0.35 && off < 0.62 && !h.dead) w.damage(h, { base: a.elite ? 21 : 16, kind: 'heavy', nx: dx / d, nz: dz / d, knock: 7, poise: 0, slot: 'passive' }); }
      if (m.t >= m.dur) { a.ai.cd = bare && !a.ai.twice ? 0.05 : w.rng.range(0.9, 1.6); a.ai.twice = a.ai.twice ? 0 : 1; setMove(a, 'idle', 1); } return;
    }
    if (m.name === 'lob') {
      slow(10); a.facing = turnTo(a.facing, to, 2.5 * DT); const hit = m.hitAt[0]! * m.dur;
      if (m.t >= hit && m.t - DT < hit && !h.dead) for (let k = 0; k < (a.elite ? 3 : 2) && a.ai.tiles! > 0; k++) {
        a.ai.tiles!--; const lead = k ? FLIGHT * 0.9 : 0, sp = k > 1 ? 2.2 : 0.4; let tx = h.x + h.vx * lead + w.rng.range(-sp, sp), tz = h.z + h.vz * lead + w.rng.range(-sp, sp); const l = Math.hypot(tx - a.x, tz - a.z); if (l > 10) { tx = a.x + (tx - a.x) / l * 10; tz = a.z + (tz - a.z) / l * 10; }
        const y = 1, q = w.shoot({ def: 'tileback.tile', owner: a.id, hostile: true, x: a.x, y, z: a.z, vx: (tx - a.x) / FLIGHT, vz: (tz - a.z) / FLIGHT, vy: (0.05 - y + 7 * FLIGHT * FLIGHT) / FLIGHT, radius: 0.3, life: 3 }); w.telegraph({ owner: q.id, shape: 'circle', x: tx, z: tz, r: 1.05, dur: FLIGHT });
      }
      if (m.t >= m.dur) { a.ai.lob = w.rng.range(2.6, 4.2); setMove(a, 'idle', 1); } return;
    }
    if (h.dead) { slow(6); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
    const off = Math.abs(angDiff(a.facing, to)), free = busy(w) < 2 && !w.crowded(a);
    if (d < BITE - 0.15 && off < 0.6 && a.ai.cd! <= 0 && free) { const dur = bare ? 0.85 : 1.05, hit = bare ? 0.47 : 0.58; setMove(a, 'bite', dur, [hit / dur]); w.telegraph({ owner: a.id, shape: 'cone', x: a.x, z: a.z, facing: a.facing, r: BITE, angle: 1.2, dur: hit }); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'bite', x: a.x, z: a.z, dur: hit }); return; }
    if (!bare && a.ai.lob! <= 0 && d > 3.2 && d < 10 && free && w.onScreen(a.x, a.z)) { const dur = 1.05, hit = 0.55; setMove(a, 'lob', dur, [hit / dur]); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'lob', x: a.x, z: a.z, dur: hit }); return; }
    w.seek(a, dir); const s = a.ai.side!; let vx = dir.x, vz = dir.z; if (d < 1.9) { vx = -dir.z * s * 0.4 - (a.ai.cd! > 0 ? dir.x * 0.4 : 0); vz = dir.x * s * 0.4 - (a.ai.cd! > 0 ? dir.z * 0.4 : 0); }
    const v = bare ? 3.6 : 1.9, k = damp(5, DT); a.wx += (vx * v - a.wx) * k; a.wz += (vz * v - a.wz) * k; a.facing = turnTo(a.facing, d < 4 ? to : Math.atan2(a.wx, a.wz), (bare ? 5 : 2.3) * DT); const mv = Math.hypot(a.wx, a.wz) > 0.35 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
  },
  guard(w, a, s) {
    if (a.ai.tiles! <= 0 || a.move.name === 'over') return 1;
    if (a.ai.gap! <= 0 && s.kind !== 'arc') { a.ai.gap = 0.08; const n = Math.min(a.ai.tiles!, s.heavy ? 3 : 1); a.ai.tiles! -= n; w.emit({ e: 'fx', name: 'tileback.shed', id: a.id, x: a.x, y: 0.85, z: a.z, nx: s.nx, nz: s.nz, r: n }); }
    return 0.3;
  },
  stagger(w, a, s) { const over = !!s.heavy || a.ai.tiles! <= 0; setMove(a, over ? 'over' : 'stagger', over ? 2.2 : 0.7); w.status(a, 'staggered', 1, over ? 2.2 : 0.7); a.ai.cd = 0.7; w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); },
  projectiles: { 'tileback.tile': { step(w, p) {
    p.vy -= 14 * DT; if (p.y > 0.05 || p.vy > 0) return; p.dead = true; w.emit({ e: 'impact', def: p.def, x: p.x, y: 0.05, z: p.z, nx: 0, nz: 0, r: 1.05 }); const h = w.hero, dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1;
    if (d < 1.05 + h.radius * 0.5 && !h.dead) w.damage(h, { base: 13, kind: 'slam', nx: dx / d, nz: dz / d, knock: 5, poise: 0, slot: 'passive' }); for (const q of w.room.props) if (!q.broken && Math.hypot(q.x - p.x, q.z - p.z) < 0.8 + q.r) w.hurtProp(q, 8, 0, 1, 5);
  } } },
};
