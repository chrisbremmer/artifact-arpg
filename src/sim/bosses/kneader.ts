// The Kneader, boss of the Breakage. It was the hands of the pottery: it presses what is broken back into wet clay.
// Slow, huge and close. It punishes standing in front of it and leaves itself open after every heavy blow.
// Fire is its weakness: enough Scorch, or a fist brought down on a lit brazier, bakes its skin hard and brittle for a while.
import { tileAt } from '../room.ts';
import { DT, has, setMove, type Body, type World } from '../world.ts';
import { facingPoint, hush, raise, runway, strike, type BossDef } from './script.ts';

const FLIGHT = 1.05, BAKED = 6, RUSH = 15;
/** Skin turns to brittle biscuit: its armour is gone and blows shake it far more. */
export function bake(w: World, a: Body) { if (a.ai.baked! > 0 || a.ai.bakeCd! > 0 || a.ai.guard) return; a.ai.baked = BAKED; a.ai.bakeCd = BAKED + 7; w.emit({ e: 'zone', def: 'baked', x: a.x, z: a.z, r: 1.6 }); show(w, a, 'bake', 1.6); }
const show = (w: World, a: Body, what: string, r: number, d = 0) => { const nx = Math.sin(a.facing), nz = Math.cos(a.facing); w.emit({ e: 'fx', name: 'kneader.' + what, id: a.id, x: a.x + nx * d, y: 0, z: a.z + nz * d, nx, nz, r }); };
const slam = (w: World, x: number, z: number, r: number) => w.emit({ e: 'slam', x, z, r, hostile: true, glaze: null });

export const kneader: BossDef = {
  id: 'kneader', name: 'The Kneader', hp: 4000, radius: 1.25, height: 3.3, mass: 900, poise: 380, speed: 1.9, near: 1.1,
  phases: [0.66, 0.33], rest: [[1.15, 1.6], [0.8, 1.15], [0.55, 0.85]], pace: [1.08, 0.97, 0.88],
  arrive: 1.7, roar: 1.5, shift: 2.1, reel: 2.6,
  attacks: [
    { // Both fists, overhead. The biggest hit and the longest recovery.
      name: 'press', dur: 2.05, hits: [1.05], lead: 1.05, follow: 0.5, turn: 2.6, armor: 0.4,
      weight: l => l.d < 3 && l.off < 0.9 ? 3 : 0,
      mark: (_w, a) => ({ shape: 'circle', ...facingPoint(a, 2.7), r: 2.5 }),
      land: (w, a, _i, t) => { if (!t) return; slam(w, t.x, t.z, t.r); if (strike(w, t, 20, 12)) bake(w, a); w.zone('slip', t.x, t.z, 1.6, 6); },
    },
    { // A forearm swept round the front. Step out, or behind it.
      name: 'swipe', dur: 1.5, hits: [0.8], lead: 0.8, follow: 0.45, turn: 3.4, armor: 0.3,
      weight: l => l.d < 2.6 ? 2.2 + l.off : 0,
      mark: (_w, a) => ({ shape: 'cone', x: a.x, z: a.z, facing: a.facing, r: 4.5, angle: 2.7 }),
      land: (w, a, _i, t) => { if (!t) return; w.emit({ e: 'swing', id: a.id, move: 'swipe', x: a.x, z: a.z, facing: a.facing, reach: 4.5, arc: 2.7, dir: 1, heavy: true, glaze: null }); if (strike(w, t, 16, 15, 'heavy')) bake(w, a); },
    },
    { // Kneading: one fist after the other, each where the hero is heading when it is raised.
      name: 'knead', dur: 3.05, hits: [0.8, 1.35, 1.9, 2.4], lead: 0.75, turn: 2.6, armor: 0.3,
      weight: l => l.d < 4.5 && l.off < 1.2 ? 2.4 : 0,
      mark: (w, a, i) => { const h = w.hero, x = h.x + h.vx * 0.12, z = h.z + h.vz * 0.12, d = Math.hypot(x - a.x, z - a.z) || 1, k = Math.min(4.6, Math.max(1.9, d)) / d; void i; return { shape: 'circle', x: a.x + (x - a.x) * k, z: a.z + (z - a.z) * k, r: 1.6 }; },
      land: (w, a, _i, t) => { if (!t) return; slam(w, t.x, t.z, t.r); if (strike(w, t, 11, 8)) bake(w, a); },
      step: (w, a, t) => { if (t > 2.4) return; const h = w.hero, d = Math.hypot(h.x - a.x, h.z - a.z) || 1, v = d > 2.8 ? 1.5 : 0; a.wx = ((h.x - a.x) / d) * v; a.wz = ((h.z - a.z) / d) * v; a.facing += Math.max(-1.8 * DT, Math.min(1.8 * DT, Math.atan2(Math.sin(Math.atan2(h.x - a.x, h.z - a.z) - a.facing), Math.cos(Math.atan2(h.x - a.x, h.z - a.z) - a.facing)))); return true; },
    },
    { // Tears clay off itself and lobs it: one at the hero, one ahead, the rest around them.
      name: 'fling', dur: 1.5, hits: [0.7], lead: 0.1, turn: 3, armor: 0.2,
      weight: l => !l.w.onScreen(l.a.x, l.a.z) ? 0 : l.d > 2.6 ? 2 : 0.7,
      land: (w, a) => {
        const h = w.hero, n = 4 + a.ai.phase!, base = w.rng.range(0, 6.28), o = facingPoint(a, 0.9);
        for (let i = 0; i < n; i++) {
          const f = FLIGHT + i * 0.07, q = base + (i * 6.28) / Math.max(1, n - 2), d = w.rng.range(2, 3.4); let x = h.x, z = h.z; if (i === 1) { x += h.vx * f * 0.85; z += h.vz * f * 0.85; } else if (i > 1) { x += Math.sin(q) * d; z += Math.cos(q) * d; }
          const p = w.shoot({ def: 'slip', owner: a.id, hostile: true, x: o.x, y: 2.5, z: o.z, vx: (x - o.x) / f, vz: (z - o.z) / f, vy: (0.05 - 2.5 + 7 * f * f) / f, radius: 0.42, life: 4 }); w.telegraph({ owner: p.id, shape: 'circle', x, z, r: 1.25, dur: f });
        }
      },
    },
    { // Shoulders down, it drives across the floor pushing a wall of clay. Into a wall, it sticks.
      name: 'drive', dur: 1.75, hits: [1], lead: 1, follow: 0.55, turn: 3.6, armor: 0.6,
      weight: l => l.d > 0.3 && l.d < 10 && l.off < 0.8 && l.w.onScreen(l.a.x, l.a.z) && l.w.sight(l.a.x, l.a.z, l.w.hero.x, l.w.hero.z, 0.6) ? (l.d > 3 ? 2.6 : 1.7) : 0,
      mark: (w, a) => ({ shape: 'line', x: a.x, z: a.z, facing: a.facing, len: runway(w, a.x, a.z, a.facing, 9), width: 2.9, hold: 0.8 }),
      land: (_w, a) => { a.ai.hit = 0; a.ai.gone = 0; },
      step: (w, a, t) => {
        if (t < 1 || a.ai.gone! < 0) return; const fx = Math.sin(a.facing), fz = Math.cos(a.facing), h = w.hero, q = w.telegraphs.find(o => o.owner === a.id), v = RUSH * (1 - Math.max(0, t - 1) * 0.6);
        a.wx = fx * v; a.wz = fz * v; a.ai.gone! += v * DT;
        if (!a.ai.hit && q && !h.dead && w.inShape(q) && Math.hypot(h.x - a.x, h.z - a.z) < a.radius + h.radius + 0.35) { a.ai.hit = 1; w.damage(h, { base: 18, kind: 'heavy', nx: fx, nz: fz, knock: 15, poise: 0, slot: 'passive' }); }
        if (q) { q.len = Math.max(0.05, q.len - Math.hypot(a.x - q.x, a.z - q.z)); q.x = a.x; q.z = a.z; }
        for (const p of w.room.props) if (p.def === 'brazier' && p.lit && Math.hypot(p.x - a.x, p.z - a.z) < p.r + a.radius + 0.3) { w.hurtProp(p, 30, fx, fz, 9); bake(w, a); }
        if ((a.ai.wall ?? 0) > 6 && a.ai.gone! > 1) { a.wx = a.wz = 0; hush(w, a); w.emit({ e: 'slam', x: a.x + fx * 1.2, z: a.z + fz * 1.2, r: 1.25, hostile: false, glaze: null }); show(w, a, 'wall', 1.6, 1.3); setMove(a, 'stuck', 1.7); return true; }
        if (t > 1.62 || !q || q.len < 0.4) { hush(w, a); a.ai.gone = -1; } return true;
      },
    },
    { // From the second phase: it pounds the floor and the shock runs outward in three bands. Step in behind each one.
      name: 'quake', dur: 3.35, hits: [1.1, 1.75, 2.4], lead: 1.1, after: 0.64, turn: 0, armor: 0.7,
      weight: l => l.phase > 0 && l.d < 7 ? 1.7 : 0,
      mark: (_w, a, i) => ({ shape: i ? 'ring' : 'circle', x: a.x, z: a.z, r: [3.3, 5.5, 7.6][i]!, r2: [0, 3.55, 5.75][i]! }),
      land: (w, a, i, t) => { if (!t) return; if (!i) slam(w, a.x, a.z, 2.6); show(w, a, 'band', [2.2, 4.6, 6.7][i]!); if (strike(w, t, i ? 12 : 18, 9)) bake(w, a); },
    },
    { // Last phase only: both arms go into the floor, and its fists come up in a row, out past the hero and then back from behind.
      name: 'reach', dur: 3.2, hits: [0.95, 1.17, 1.39, 2.05, 2.27, 2.49], lead: 0.85, turn: 2.6, armor: 0.5,
      weight: l => l.phase > 1 && l.d < 8 ? 2.6 : 0,
      mark: (w, a, i) => { const h = w.hero; if (i % 3 === 0) a.ai.aim = Math.atan2(h.x + h.vx * 0.2 - a.x, h.z + h.vz * 0.2 - a.z); const d = i < 3 ? 2.7 + i * 2 : 6.7 - (i - 3) * 2, x = a.x + Math.sin(a.ai.aim!) * d, z = a.z + Math.cos(a.ai.aim!) * d; return tileAt(w.room, x, z) ? { shape: 'circle', x, z, r: 1.35 } : null; },
      land: (w, a, _i, t) => { if (!t) return; w.emit({ e: 'fx', name: 'kneader.fist', id: a.id, x: t.x, y: 0, z: t.z, nx: 0, nz: 0, r: t.r }); if (strike(w, t, 12, 8)) bake(w, a); },
    },
  ],
  onPhase(w, a, n) { a.ai.baked = 0; a.ai.bakeCd = 0; raise(w, a, 'waster'); if (n > 1) raise(w, a, 'waster'); raise(w, a, 'slipjar', 6); w.drop('mend', a.x, a.z, 10); },
  onStep(w, a) {
    if (a.ai.baked! > 0) a.brittle = 0.6; else a.brittle = 0;
    a.ai.bakeCd = Math.max(0, (a.ai.bakeCd ?? 0) - DT); a.ai.baked = Math.max(0, (a.ai.baked ?? 0) - DT);
    if ((has(a, 'scorch')?.stacks ?? 0) >= 8) bake(w, a);
  },
};
