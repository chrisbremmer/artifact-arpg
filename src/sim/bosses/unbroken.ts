// The Unbroken, boss of the Long Kiln and the end of a run: flawless white porcelain that has never been hit, and thinks what is
// broken should stay broken. A duellist. It fights alone, moves fast, strikes in long clean lines, and now and then it simply
// stands still: hit it then and it answers. Each phase breaks something off it that it will not pick up: the great plate behind its
// head, then its face, and with that the fire of the kiln gets out.
import { angDiff, turnTo } from '../../core/math.ts';
import { DT, has, setMove, type Body, type World } from '../world.ts';
import type { Telegraph } from '../types.ts';
import { hush, runway, strike, type BossDef } from './script.ts';

const SHOCKED = 5.5, LUNGE = 24, SWEEP = 1.15, BEAM = 9.5, WAIT = [0.3, 0.86] as const;
/** Seconds into a change of phase at which the piece breaks off. */
export const SNAP = 0.7;
/** Seconds into its fall at which it cracks a little further. */
const CRACKS = [0.05, 0.95, 1.6, 2.1, 2.5] as const;
const show = (w: World, a: Body, what: string, r: number, d = 0, f = a.facing) => { const nx = Math.sin(f), nz = Math.cos(f); w.emit({ e: 'fx', name: 'unbroken.' + what, id: a.id, x: a.x + nx * d, y: 0, z: a.z + nz * d, nx, nz, r }); };
/** Heat goes through it unevenly: for a while it is as brittle as anything else. */
export function shock(w: World, a: Body) { if (a.ai.hot! > 0 || a.ai.hotCd! > 0 || a.ai.guard) return; a.ai.hot = SHOCKED; a.ai.hotCd = SHOCKED + 8; show(w, a, 'shock', 1.6); }
const aim = (w: World, a: Body, ahead: number) => Math.atan2(w.hero.x + w.hero.vx * ahead - a.x, w.hero.z + w.hero.vz * ahead - a.z);
/** A line right through the body, both ways. */
const bar = (w: World, a: Body, f: number) => { const back = runway(w, a.x, a.z, f + Math.PI, 8), len = back + runway(w, a.x, a.z, f, 8); return { shape: 'line' as const, x: a.x - Math.sin(f) * back, z: a.z - Math.cos(f) * back, facing: f, len: Math.max(1, len), width: 1.7 }; };
const waiting = (a: Body) => a.move.name === 'wait' && a.move.t > WAIT[0] && a.move.t < WAIT[1] + 0.02;
/** One blow in several shapes: the hero is hurt once, everything else in any of them. */
const all = (w: World, shapes: readonly Telegraph[], dmg: number, knock: number) => { let coals = false, done = false; for (const t of shapes) { const inside = w.inShape(t); if (inside && done) continue; coals = strike(w, t, dmg, knock, 'heavy') || coals; done ||= inside; } return coals; };

export const unbroken: BossDef = {
  id: 'unbroken', name: 'The Unbroken', hp: 4400, radius: 0.85, height: 3.3, mass: 500, poise: 460, speed: 3.6, near: 1.5,
  phases: [0.66, 0.33], rest: [[0.6, 0.95], [0.45, 0.75], [0.35, 0.6]], pace: [1.06, 0.98, 0.9],
  arrive: 1.8, roar: 1.6, shift: 2.1, reel: 2.4, end: 2.9,
  attacks: [
    { // Three cuts, each aimed afresh. The third waits for whoever dodges by the clock.
      name: 'cuts', dur: 2.75, hits: [0.72, 1.3, 2.05], lead: 0.7, after: 0.56, turn: 4, armor: 0.3,
      weight: l => l.d < 3.2 && l.off < 1.1 ? 2.5 : 0,
      mark: (w, a, i) => { const f = i ? aim(w, a, 0.05) : a.facing; a.ai.head = f; return { shape: 'cone', x: a.x, z: a.z, facing: f, r: 4, angle: i === 2 ? 2.6 : 1.9 }; },
      land: (w, a, i, t) => { if (!t) return; a.facing = t.facing; w.emit({ e: 'swing', id: a.id, move: 'cuts', x: a.x, z: a.z, facing: a.facing, reach: 4, arc: t.angle, dir: i % 2 ? -1 : 1, heavy: i === 2, glaze: null }); if (strike(w, t, i === 2 ? 12 : 8, i === 2 ? 12 : 6, 'heavy')) shock(w, a); },
      step: (w, a) => { if (a.move.t > 0.5) a.facing = turnTo(a.facing, a.ai.head ?? a.facing, 8 * DT); const q = w.telegraphs.some(t => t.owner === a.id); a.wx *= q ? 0.85 : 0.96; a.wz *= q ? 0.85 : 0.96; if (!q && a.move.t < 1.6) { const h = w.hero, d = Math.hypot(h.x - a.x, h.z - a.z) || 1, v = d > 2.4 ? 5 : 0; a.wx += (((h.x - a.x) / d) * v - a.wx) * 0.12; a.wz += (((h.z - a.z) / d) * v - a.wz) * 0.12; } return true; },
    },
    { // The whole length of the room behind one point. Into a wall, the blade sticks.
      name: 'lunge', dur: 1.9, hits: [0.85], lead: 0.85, follow: 0.55, turn: 5, armor: 0.5,
      weight: l => l.d > 1 && l.d < 11 && l.off < 0.7 && l.w.onScreen(l.a.x, l.a.z) && l.w.sight(l.a.x, l.a.z, l.w.hero.x, l.w.hero.z, 0.5) ? (l.d > 3 ? 3 : 1.4) : 0,
      mark: (w, a) => ({ shape: 'line', x: a.x, z: a.z, facing: a.facing, len: runway(w, a.x, a.z, a.facing, 10.5), width: 1.7, hold: 0.7 }),
      land: (w, a, _i, t) => { a.ai.hit = 0; a.ai.gone = 0; show(w, a, 'lunge', t?.len ?? 1); },
      step: (w, a, t) => {
        if (t < 0.85 || a.ai.gone! < 0) { a.wx *= 0.88; a.wz *= 0.88; return true; } const fx = Math.sin(a.facing), fz = Math.cos(a.facing), h = w.hero, q = w.telegraphs.find(o => o.owner === a.id); a.wx = fx * LUNGE; a.wz = fz * LUNGE; a.ai.gone! += LUNGE * DT;
        if (!a.ai.hit && q && !h.dead && w.inShape(q) && Math.hypot(h.x - a.x - fx * 0.8, h.z - a.z - fz * 0.8) < a.radius + h.radius + 0.7) { a.ai.hit = 1; w.damage(h, { base: 16, kind: 'heavy', nx: fx, nz: fz, knock: 13, poise: 0, slot: 'passive' }); }
        if (q) { q.len = Math.max(0.05, q.len - Math.hypot(a.x - q.x, a.z - q.z)); q.x = a.x; q.z = a.z; }
        for (const p of w.room.props) if (!p.broken && Math.hypot(p.x - a.x - fx * 0.5, p.z - a.z - fz * 0.5) < p.r + a.radius + 0.35) { if (p.def !== 'brazier') w.hurtProp(p, 30, fx, fz, 9); else if (p.lit) { w.hurtProp(p, 30, fx, fz, 9); shock(w, a); } }
        if ((a.ai.wall ?? 0) > 8 && a.ai.gone! > 1.5) { a.wx = a.wz = 0; hush(w, a); show(w, a, 'wall', 1.2, 1.1); setMove(a, 'stuck', 1.6); return true; }
        if (!q || q.len < 0.5) { hush(w, a); a.ai.gone = -1; } return true;
      },
    },
    { // Rises out of reach and comes down on its point.
      name: 'fall', dur: 2.6, hits: [1.45], lead: 0.95, follow: 0.45, turn: 3, armor: 0.8,
      weight: l => l.d < 9 && l.w.onScreen(l.a.x, l.a.z) ? 1.7 : 0,
      mark: (w, _a) => { const h = w.hero; return { shape: 'circle', x: h.x + h.vx * 0.1, z: h.z + h.vz * 0.1, r: 3 }; },
      land: (w, a, _i, t) => { if (!t) return; w.emit({ e: 'slam', x: t.x, z: t.z, r: t.r, hostile: true, glaze: null }); show(w, a, 'land', t.r); if (strike(w, t, 17, 13)) shock(w, a); },
      step: (w, a, t) => { const q = w.telegraphs.find(o => o.owner === a.id); if (t > 0.6 && t < 1.45 && q) { const k = Math.min(1, DT / Math.max(DT, (1.45 - t) * 0.6)); a.wx = ((q.x - a.x) * k) / DT; a.wz = ((q.z - a.z) * k) / DT; const v = Math.hypot(a.wx, a.wz); if (v > 26) { a.wx *= 26 / v; a.wz *= 26 / v; } } else { a.wx *= 0.8; a.wz *= 0.8; } return true; },
    },
    { // Perfectly still, blade upright. Blows hardly touch it, and if one lands it answers all round. Left alone, it has wasted its turn.
      name: 'wait', dur: 2.3, hits: [1.45], lead: 0.56, turn: 6, armor: 1,
      weight: l => l.d < 3.5 ? 1.5 : 0,
      mark: (_w, a) => a.ai.struck ? { shape: 'circle', x: a.x, z: a.z, r: 4.2 } : null,
      land: (w, a, _i, t) => { if (!t) return; show(w, a, 'answer', t.r); if (strike(w, t, 15, 14, 'heavy')) shock(w, a); },
    },
    { // From the second phase: the pieces of its plate go out one after another, like a hand of cards.
      name: 'fan', dur: 2.7, hits: [0.85, 1.02, 1.19, 1.36, 1.53, 1.7], lead: 0.75, turn: 3, armor: 0.3,
      weight: l => l.phase > 0 && l.d < 11 && l.w.onScreen(l.a.x, l.a.z) ? (l.d > 3 ? 2.6 : 1.2) : 0,
      mark: (w, a, i) => { if (!i) { a.ai.head = aim(w, a, 0.1); a.ai.side = w.rng.chance(0.5) ? 1 : -1; } const f = a.ai.head! + a.ai.side! * (i - 2.5) * 0.3, x = a.x + Math.sin(f) * 0.6, z = a.z + Math.cos(f) * 0.6; return { shape: 'line', x, z, facing: f, len: Math.max(1, runway(w, x, z, f, 10)), width: 1 }; },
      land: (w, a, _i, t) => { if (!t) return; w.emit({ e: 'fx', name: 'unbroken.shard', id: a.id, x: t.x, y: 1.4, z: t.z, nx: Math.sin(t.facing), nz: Math.cos(t.facing), r: t.len }); if (strike(w, t, 11, 6)) shock(w, a); },
    },
    { // From the second phase: two crossed cuts through the whole room, then again an eighth of a turn on.
      name: 'cross', dur: 3.2, hits: [1, 1.7, 2.4], lead: 0.95, after: 0.66, turn: 0, armor: 0.6,
      weight: l => l.phase > 0 && l.d < 8 ? 2 : 0,
      mark: (w, a, i) => { if (!i) a.ai.head = aim(w, a, 0); return bar(w, a, a.ai.head! + i * Math.PI / 4); },
      also: (w, a, _i, t) => [bar(w, a, t.facing + Math.PI / 2)],
      land: (w, a, _i, t, more) => { if (!t) return; for (const m of [t, ...more]) w.emit({ e: 'fx', name: 'unbroken.bar', id: a.id, x: m.x, y: 0, z: m.z, nx: Math.sin(m.facing), nz: Math.cos(m.facing), r: m.len }); if (all(w, [t, ...more], 14, 8)) shock(w, a); },
    },
    { // Last phase: with its face gone nothing holds the fire in. It sweeps the room with it, once, side to side.
      name: 'blaze', dur: 3.3, hits: [1.05], lead: 1.05, follow: 0.5, turn: 2.6, armor: 0.7,
      weight: l => l.phase > 1 && l.d < 9 && l.off < 1.3 ? 2.8 : 0,
      mark: (_w, a) => ({ shape: 'cone', x: a.x, z: a.z, facing: a.facing, r: BEAM, angle: 2, hold: SWEEP * a.ai.pace! }),
      land: (w, a, _i, t) => { a.ai.head = t?.facing ?? a.facing; a.ai.side = w.rng.chance(0.5) ? 1 : -1; a.ai.hit = 0; show(w, a, 'blaze', BEAM); },
      step: (w, a, t) => {
        a.wx *= 0.8; a.wz *= 0.8; const u = (t - 1.05) / SWEEP; if (u < 0 || u > 1) { if (u > 1) a.ai.beam = 0; return true; } const f = a.ai.head! + a.ai.side! * (u * 2 - 1); a.facing = f; if (!a.ai.beam || (a.ai.beam += DT) > 1.045) { a.ai.beam = 1; show(w, a, 'beam', BEAM); } const h = w.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz);
        if (!a.ai.hit && !h.dead && d < BEAM && Math.abs(angDiff(f, Math.atan2(dx, dz))) < 0.1 + 0.5 / Math.max(1, d) && Math.abs(angDiff(a.ai.head!, Math.atan2(dx, dz))) < 1) { a.ai.hit = 1; w.damage(h, { base: 20, kind: 'slam', nx: dx / (d || 1), nz: dz / (d || 1), knock: 9, poise: 0, slot: 'passive' }); }
        return true;
      },
    },
  ],
  guard(_w, a, s) { if (a.move.name === 'fall' && a.move.t > 0.5 && a.move.t < 1.35 * a.ai.pace!) return 0; if (!waiting(a) || s.kind === 'burn') return 1; a.ai.struck = 1; return 0.15; },
  onPhase(w, a, n) { a.hp = Math.max(a.hp, a.maxHp * (n > 1 ? 0.12 : 0.36)); a.ai.hot = a.ai.hotCd = a.ai.beam = 0; w.drop('mend', a.x, a.z, 12); },
  onStep(w, a) {
    const m = a.move; if (m.name !== 'blaze') a.ai.beam = 0; if (m.name === 'wait' && m.t <= DT * 1.5) { a.ai.struck = 0; show(w, a, 'wait', 1); }
    if (m.name === 'shift' && m.t >= SNAP && m.t - DT < SNAP) show(w, a, 'snap', a.ai.phase!);
    if (m.name === 'end') { a.brittle = 0; CRACKS.forEach((t, i) => { if (m.t >= t && m.t - DT < t) show(w, a, 'ending', i + 1); }); return; }
    a.brittle = a.ai.hot! > 0 ? 0.6 : 0; a.ai.hotCd = Math.max(0, (a.ai.hotCd ?? 0) - DT); a.ai.hot = Math.max(0, (a.ai.hot ?? 0) - DT);
    if ((has(a, 'scorch')?.stacks ?? 0) >= 8) shock(w, a);
  },
};
