// Mother Lustre, boss of the Glazeworks. The finest hand with a glaze there ever was, and nobody may see the pot beneath.
// Quick, graceful and never still: she skates on the glaze she spills, so the floor gets worse the longer it takes.
// Spinning in a pool throws a second ring of it. Heat crazes her: enough Scorch, or skating into a lit brazier, and the
// coat turns brittle. Each phase knocks a coat off her. Under the last one is a plain, thumbed little pot.
import { turnTo } from '../../core/math.ts';
import { tileAt } from '../room.ts';
import { DT, has, type Body, type World } from '../world.ts';
import type { ProjectileDef } from '../things.ts';
import type { Projectile, Telegraph } from '../types.ts';
import { facingPoint, raise, runway, strike, type Attack, type BossDef } from './script.ts';

/** Seconds into a change of phase at which the coat comes off. */
export const SHED = 0.85;
const FLIGHT = 1, CRAZED = 5, GLIDE = 13, POOL = 11, BARE = 3, DROP = 1.2;
const show = (w: World, a: Body, what: string, r: number, d = 0) => { const nx = Math.sin(a.facing), nz = Math.cos(a.facing); w.emit({ e: 'fx', name: 'mother.' + what, id: a.id, x: a.x + nx * d, y: 0, z: a.z + nz * d, nx, nz, r }); };
/** The glaze cracks all over: no armour, and every blow shakes her far more. */
export function craze(w: World, a: Body) { if (a.ai.crazed! > 0 || a.ai.crazeCd! > 0 || a.ai.guard || a.ai.phase === BARE) return; a.ai.crazed = CRAZED; a.ai.crazeCd = CRAZED + 7; show(w, a, 'craze', 1.6); }
const pool = (w: World, x: number, z: number, r: number) => { if (!w.zones.some(q => q.def === 'slick' && q.life - q.t > 3 && Math.hypot(q.x - x, q.z - z) < r * 0.7)) w.zone('slick', x, z, r, POOL); };
const wet = (w: World, a: Body) => w.zones.some(q => q.def === 'slick' && q.t > 0.12 && Math.hypot(q.x - a.x, q.z - a.z) < q.r + 0.4);
const coated = (a: Body) => a.ai.phase !== BARE;

/** Skirts tucked, she goes where the line points and paints it behind her. One pass for every blow in the attack. */
const pass = (len: number, dmg: number): Pick<Attack, 'mark' | 'land' | 'step'> => ({
  mark: (w, a, i) => { const h = w.hero, f = i ? Math.atan2(h.x + h.vx * 0.15 - a.x, h.z + h.vz * 0.15 - a.z) : a.facing; a.ai.head = f; return { shape: 'line', x: a.x, z: a.z, facing: f, len: Math.max(1, runway(w, a.x, a.z, f, len)), width: 2.3, hold: 0.9 }; },
  land: (w, a, _i, t) => { a.ai.hit = 0; a.ai.left = t ? t.len : 0; a.ai.line = t?.id ?? 0; if (t) { a.facing = t.facing; pool(w, a.x, a.z, 1.2); show(w, a, 'skate', t.len); } },
  step: (w, a) => {
    const q: Telegraph | undefined = a.ai.left! > 0 ? w.telegraphs.find(o => o.id === a.ai.line) : undefined;
    if (!q) { a.ai.left = 0; a.wx *= 0.93; a.wz *= 0.93; if (a.move.n > 0 || a.move.t > 0.3) a.facing = turnTo(a.facing, a.ai.head ?? a.facing, 7 * DT); return true; }
    const fx = Math.sin(q.facing), fz = Math.cos(q.facing), h = w.hero, v = Math.min(GLIDE, 4 + a.ai.left! * 5); a.facing = q.facing; a.wx = fx * v; a.wz = fz * v; a.ai.left! -= v * DT;
    if (!a.ai.hit && !h.dead && w.inShape(q) && Math.hypot(h.x - a.x, h.z - a.z) < a.radius + h.radius + 0.3) { a.ai.hit = 1; w.damage(h, { base: dmg, kind: 'heavy', nx: fx, nz: fz, knock: 11, poise: 0, slot: 'passive' }); }
    a.ai.paint = (a.ai.paint ?? 0) - v * DT; if (a.ai.paint < 0) { a.ai.paint = 1.7; pool(w, a.x, a.z, 1.15); }
    q.len = Math.max(0.05, q.len - Math.max(0, (a.x - q.x) * fx + (a.z - q.z) * fz)); q.x = a.x; q.z = a.z;
    for (const p of w.room.props) { if (p.broken || Math.hypot(p.x - a.x, p.z - a.z) > p.r + a.radius + 0.25) continue; if (p.def !== 'brazier') w.hurtProp(p, 30, fx, fz, 8); else if (p.lit) { w.hurtProp(p, 30, fx, fz, 9); craze(w, a); } }
    if (a.ai.left! <= 0.1 || (a.ai.wall ?? 0) > 6) { a.ai.left = 0; w.telegraphs = w.telegraphs.filter(o => o !== q); }
    return true;
  },
});

/** A gob of glaze: lands on its mark, stings, and leaves a pool. */
const drop: ProjectileDef = { step(w: World, p: Projectile) {
  p.vy -= 14 * DT; if (p.y > 0.05 || p.vy > 0) return; p.dead = true; const h = w.hero, dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1;
  w.emit({ e: 'fx', name: 'mother.land', id: p.id, x: p.x, y: 0, z: p.z, nx: 0, nz: 0, r: DROP });
  if (!h.dead && d < DROP + h.radius * 0.5) w.damage(h, { base: 11, kind: 'clay', nx: dx / d, nz: dz / d, knock: 3, poise: 0, slot: 'passive' });
  for (const q of w.room.props) if (!q.broken && q.hp <= 1 && Math.hypot(q.x - p.x, q.z - p.z) < 1 + q.r) w.hurtProp(q, 5, 0, 0, 5);
  if (tileAt(w.room, p.x, p.z)) pool(w, p.x, p.z, 1.3);
} };

export const mother: BossDef = {
  id: 'mother', name: 'Mother Lustre', hp: 3100, radius: 1.05, height: 3.2, mass: 700, poise: 440, speed: 2.7, near: 2.3,
  phases: [0.7, 0.4, 0.09], rest: [[0.75, 1.1], [0.6, 0.9], [0.45, 0.7], [0.7, 1]], pace: [1, 0.95, 0.9, 1],
  arrive: 1.7, roar: 1.6, shift: 2, reel: 2.5,
  projectiles: { 'mother.drop': drop },
  attacks: [
    { // Skirts out, all the way round. Standing in a pool, the hem flings a second ring.
      name: 'twirl', dur: 2, hits: [0.85, 1.3], lead: 0.85, turn: 1, armor: 0.4,
      weight: l => coated(l.a) && l.d < 2.6 ? wet(l.w, l.a) ? 3.2 : 1.7 : 0, // pools are where she likes to spin
      mark: (w, a, i) => { if (!i) a.ai.wet = wet(w, a) ? 1 : 0; return i ? a.ai.wet ? { shape: 'ring', x: a.x, z: a.z, r: 5.8, r2: 3.5 } : null : { shape: 'circle', x: a.x, z: a.z, r: 3.5 }; },
      land: (w, a, i, t) => { if (!t) return; show(w, a, i ? 'spray' : 'twirl', t.r); if (i) { strike(w, t, 11, 7, 'clay'); for (let k = 0; k < 4; k++) { const f = a.facing + 0.7 + k * 1.571; pool(w, a.x + Math.sin(f) * 4.6, a.z + Math.cos(f) * 4.6, 1.1); } } else if (strike(w, t, 16, 13, 'heavy')) craze(w, a); },
      step: (_w, a) => { a.wx *= 0.9; a.wz *= 0.9; return true; },
    },
    { // Three long pours from the ladle, each laid along the way the hero is going.
      name: 'pour', dur: 2.35, hits: [0.8, 1.25, 1.7], lead: 0.75, turn: 3.2, armor: 0.2,
      weight: l => coated(l.a) && l.d > 0.9 && l.d < 9 && l.off < 1.1 && l.w.onScreen(l.a.x, l.a.z) ? 1.9 : 0,
      mark: (w, a, i) => { const h = w.hero, k = 0.3 * i, f = Math.atan2(h.x + h.vx * k - a.x, h.z + h.vz * k - a.z), o = { x: a.x + Math.sin(f) * 0.7, z: a.z + Math.cos(f) * 0.7 }; return { shape: 'line', ...o, facing: f, len: Math.max(1, runway(w, o.x, o.z, f, 8)), width: 1.5 }; },
      land: (w, a, i, t) => { if (!t) return; a.facing = t.facing; w.emit({ e: 'fx', name: 'mother.pour', id: a.id, x: t.x, y: 0, z: t.z, nx: Math.sin(t.facing), nz: Math.cos(t.facing), r: t.len }); if (strike(w, t, 9, 6, 'clay') && i === 2) craze(w, a); const d = Math.min(t.len - 0.8, w.rng.range(3.5, 6.5)); if (d > 1) pool(w, t.x + Math.sin(t.facing) * d, t.z + Math.cos(t.facing) * d, 1.35); },
      step: (w, a, t) => { const q = w.telegraphs.find(o => o.owner === a.id); if (q && t > 0.5) a.facing = turnTo(a.facing, q.facing, 9 * DT); },
    },
    { // One long glide through the hero.
      name: 'skate', dur: 2, hits: [0.95], lead: 0.95, follow: 0.5, turn: 3.6, armor: 0.4, ...pass(9, 15),
      weight: l => coated(l.a) && l.d > 1.3 && l.d < 9 && l.off < 0.9 && l.w.onScreen(l.a.x, l.a.z) && l.w.sight(l.a.x, l.a.z, l.w.hero.x, l.w.hero.z, 0.6) ? 2.3 : 0,
    },
    { // From the second phase: three short glides, turning on the spot between them.
      name: 'waltz', dur: 4.7, hits: [1, 2.35, 3.7], lead: 0.88, turn: 3.6, armor: 0.4, ...pass(5.6, 10),
      weight: l => coated(l.a) && l.phase > 0 && l.d < 6 && l.w.onScreen(l.a.x, l.a.z) ? 1.8 : 0,
    },
    { // A ladleful thrown at the ceiling.
      name: 'rain', dur: 1.5, hits: [0.65], lead: 0.1, turn: 3, armor: 0.2,
      weight: l => l.w.onScreen(l.a.x, l.a.z) ? l.phase === BARE ? 1.4 : l.d > 2 ? 1.7 : 0.6 : 0,
      land: (w, a) => {
        const h = w.hero, n = a.ai.phase === BARE ? 3 : 5 + a.ai.phase!, base = w.rng.range(0, 6.28), o = facingPoint(a, 0.6);
        for (let i = 0; i < n; i++) {
          const f = FLIGHT + i * 0.11, q = base + i * 2.4, d = i ? w.rng.range(1.9, 4.2) : 0, x = h.x + (i === 1 ? h.vx * f * 0.8 : Math.sin(q) * d), z = h.z + (i === 1 ? h.vz * f * 0.8 : Math.cos(q) * d);
          const p = w.shoot({ def: 'mother.drop', owner: a.id, hostile: true, x: o.x, y: 2.6, z: o.z, vx: (x - o.x) / f, vz: (z - o.z) / f, vy: (0.05 - 2.6 + 7 * f * f) / f, radius: 0.36, life: 4, glaze: null }); w.telegraph({ owner: p.id, shape: 'circle', x, z, r: DROP, dur: f });
        }
      },
    },
    { // From the second phase: rings close in on her from the outside. Wait by her side, then get out.
      name: 'ripple', dur: 3.35, hits: [1.15, 1.8, 2.45], lead: 1.1, after: 0.64, turn: 0, armor: 0.7,
      weight: l => coated(l.a) && l.phase > 0 && l.d < 7 ? 1.7 : 0,
      mark: (_w, a, i) => ({ shape: i < 2 ? 'ring' : 'circle', x: a.x, z: a.z, r: [8.6, 6, 3.4][i]!, r2: [6.25, 3.65, 0][i]! }),
      land: (w, a, i, t) => { if (!t) return; show(w, a, 'ripple', [7.3, 4.7, 2.2][i]!); if (strike(w, t, i < 2 ? 12 : 17, i < 2 ? 5 : 10)) craze(w, a); },
    },
    { // Bare: she spins to keep them away from her, with nothing left to fling.
      name: 'flail', dur: 1.7, hits: [0.75], lead: 0.75, turn: 2, armor: 0,
      weight: l => !coated(l.a) && l.d < 2.4 ? 3 : 0,
      mark: (_w, a) => ({ shape: 'circle', x: a.x, z: a.z, r: 2.1 }),
      land: (w, a, _i, t) => { if (!t) return; show(w, a, 'flail', t.r); strike(w, t, 9, 8, 'heavy'); },
    },
  ],
  // Nobody gets to break her without seeing what is underneath.
  spare: (_w, a) => a.ai.phase !== BARE,
  onPhase(w, a, n) {
    a.ai.crazed = a.ai.crazeCd = a.ai.left = 0;
    if (n === BARE) { a.hp = Math.max(a.hp, a.maxHp * 0.06); a.radius = 0.62; a.height = 1.1; w.zones = w.zones.filter(q => q.life === Infinity); w.projectiles = w.projectiles.filter(q => !q.hostile); return; } // the floor clears, and for a breath there is only the pot
    raise(w, a, 'crockling', 5.5); if (n > 1) raise(w, a, 'slipjar', 6); w.drop('mend', a.x, a.z, 10);
  },
  onStep(w, a) {
    if (a.move.name === 'shift' && a.move.t >= SHED && a.move.t - DT < SHED) show(w, a, 'shed', a.ai.phase!);
    a.glide = 0; a.brittle = a.ai.crazed! > 0 ? 0.6 : 0;
    a.ai.crazeCd = Math.max(0, (a.ai.crazeCd ?? 0) - DT); a.ai.crazed = Math.max(0, (a.ai.crazed ?? 0) - DT);
    if ((has(a, 'scorch')?.stacks ?? 0) >= 8) craze(w, a);
  },
};
