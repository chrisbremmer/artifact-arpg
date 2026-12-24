// The part every boss shares: entrance, phases, choosing an attack, warnings that turn into blows, poise breaks.
// A boss file is a list of attacks and a few numbers. The runner guarantees that a blow lands only where its warning was
// drawn, at the moment the warning is full, because both come from the same Telegraph.
import { angDiff, damp, turnTo } from '../../core/math.ts';
import { DT, setMove, type Body, type World } from '../world.ts';
import { tileAt } from '../room.ts';
import type { EnemyDef } from '../enemies/index.ts';
import type { Things } from '../things.ts';
import type { HitKind, Telegraph } from '../types.ts';

export type Mark = Partial<Telegraph> & { shape: Telegraph['shape']; x: number; z: number };
export interface Look { /** Metres from the boss's skin to the hero. */ d: number; /** How far off its heading the hero is, radians. */ off: number; phase: number; w: World; a: Body }
export interface Attack {
  name: string; dur: number;
  /** Seconds at which each blow lands, and how long before that its warning appears. */
  hits: readonly number[]; lead: number;
  /** A shorter lead for the blows after the first, so that only the next one is on the floor. */
  after?: number;
  /** Which attack to use: 0 is never, larger is likelier. */
  weight(l: Look): number;
  /** Where blow i will land. Called when its warning appears. */
  mark?(w: World, a: Body, i: number): Mark | null;
  /** More warnings for the same blow, for shapes one mark cannot draw. They reach land() as `more`. */
  also?(w: World, a: Body, i: number, first: Telegraph): Mark[];
  /** The warning may follow the boss's turning body for this share of the lead. */
  follow?: number;
  /** Blow i lands. `t` is its warning; test the hero with strike(). */
  land?(w: World, a: Body, i: number, t: Telegraph | null, more: readonly Telegraph[]): void;
  /** Runs every step, after the blows. Return true to have taken over the body's movement. */
  step?(w: World, a: Body, t: number): boolean | void;
  /** Radians per second the body turns towards the hero until the first blow. */
  turn?: number;
  armor?: number;
}
export interface BossDef extends Things {
  id: string; name: string; hp: number; radius: number; height: number; mass: number; poise: number; speed: number;
  /** Health shares at which the next phase begins, highest first. */
  phases: readonly number[];
  /** Seconds between attacks, per phase, and how fast attacks run (1 = as written, lower is quicker). */
  rest: readonly (readonly [number, number])[]; pace: readonly number[];
  attacks: readonly Attack[];
  /** Metres it likes to keep between its skin and the hero. */
  near: number;
  /** Rise, then the roar that ends the entrance. */
  arrive: number; roar: number; shift: number; reel: number;
  onPhase?(w: World, a: Body, phase: number): void;
  onStep?(w: World, a: Body): void;
  /** Asked when a blow would kill. True: it hangs on at 1 health, so the last phase is always seen. */
  spare?(w: World, a: Body): boolean;
  /** Seconds it takes to fall once its last health is gone. It plays the move `end`, cannot be hurt, hurts nobody, and then breaks. */
  end?: number;
  /** Share of a blow's damage that gets through. */
  guard?: EnemyDef['guard'];
}
interface Live { attack: Attack | null; marks: (Telegraph | null)[]; more: Telegraph[][]; last: string }
const NONE: Telegraph[] = [];
const live = new WeakMap<Body, Live>();
const dir = { x: 0, z: 0 };

export const facingPoint = (a: Body, ahead: number, side = 0) => { const s = Math.sin(a.facing), c = Math.cos(a.facing); return { x: a.x + s * ahead + c * side, z: a.z + c * ahead - s * side }; };
/** Free floor ahead, up to max metres. Warnings never run on into the wall. */
export function runway(w: World, x: number, z: number, f: number, max: number): number { let d = 0; for (; d < max; d += 0.25) if (!tileAt(w.room, x + Math.sin(f) * d, z + Math.cos(f) * d)) break; return d; }

/** A blow: hurts the hero inside the warned shape and breaks pots there. Returns true if a lit brazier was caught in it. */
export function strike(w: World, t: Telegraph, base: number, knock: number, kind: HitKind = 'slam'): boolean {
  const h = w.hero; let coals = false;
  if (!h.dead && w.inShape(t)) { const line = t.shape === 'line', dx = h.x - t.x, dz = h.z - t.z, d = Math.hypot(dx, dz) || 1; w.damage(h, { base, kind, nx: line ? Math.sin(t.facing) : dx / d, nz: line ? Math.cos(t.facing) : dz / d, knock, poise: 0, slot: 'passive' }); }
  for (const p of w.room.props) {
    if (p.broken) continue; const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz) || 1; let hit: boolean;
    if (t.shape === 'line') { const f = dx * Math.sin(t.facing) + dz * Math.cos(t.facing), s = Math.abs(-dx * Math.cos(t.facing) + dz * Math.sin(t.facing)); hit = f > -p.r && f < t.len + p.r && s < t.width / 2 + p.r; }
    else hit = d < t.r + p.r && (t.shape !== 'ring' || d > t.r2 - p.r) && (t.shape !== 'cone' || Math.abs(angDiff(t.facing, Math.atan2(dx, dz))) < t.angle / 2);
    if (!hit) continue; if (p.def === 'brazier') { if (!p.lit) continue; coals = true; } w.hurtProp(p, 30, dx / d, dz / d, 9);
  }
  return coals;
}
/** Withdraw every warning this body has out. */
export const hush = (w: World, a: Body) => { w.telegraphs = w.telegraphs.filter(t => t.owner !== a.id); };

export function boss(b: BossDef): EnemyDef {
  const stop = (w: World, a: Body) => { const l = live.get(a)!; l.attack = null; l.marks.length = l.more.length = 0; hush(w, a); };
  return {
    hp: b.hp, radius: b.radius, height: b.height, mass: b.mass, poise: b.poise, boss: b.name, projectiles: b.projectiles, zones: b.zones, guard: b.guard,
    spare: (w, a) => { if (a.ai.ending || b.spare?.(w, a)) return true; if (!b.end) return false; if (a.ai.phase! < b.phases.length) return true; a.ai.ending = a.ai.guard = 1; stop(w, a); a.statuses.length = 0; w.projectiles = w.projectiles.filter(p => !p.hostile); setMove(a, 'end', b.end); w.emit({ e: 'boss', id: a.id, def: b.id, stage: 'down', n: 0 }); return true; },
    init(w, a) {
      const m = w.room.moon, depth = 1 + 0.12 * Math.max(0, w.room.index - 5); live.set(a, { attack: null, marks: [], more: [], last: '' });
      a.x = a.px = m.x; a.z = a.pz = m.z; a.hp = a.maxHp = b.hp * depth; a.spawnT = b.arrive; a.facing = a.pfacing = Math.atan2(w.hero.x - a.x, w.hero.z - a.z); a.ai.phase = 0; a.ai.cd = 0.4; a.ai.pace = 1; a.ai.guard = 1;
      w.emit({ e: 'boss', id: a.id, def: b.id, stage: 'enter', n: 0 });
    },
    think(w, a) {
      const h = w.hero, L = live.get(a)!, m = a.move, dx = h.x - a.x, dz = h.z - a.z, dist = Math.hypot(dx, dz) || 1, to = Math.atan2(dx, dz), phase = a.ai.phase!;
      const slow = (k: number) => { const f = 1 - damp(k, DT); a.wx *= f; a.wz *= f; };
      a.ai.cd! -= DT; a.armor = 0; b.onStep?.(w, a);
      if (a.ai.ending) { slow(10); a.armor = 1; a.kx = a.kz = 0; if (m.name === 'end' && m.t >= m.dur) w.kill(a, { base: 0, kind: 'heavy', nx: Math.sin(a.facing), nz: Math.cos(a.facing), knock: 6, poise: 0, slot: 'passive' }); return; }
      if (!a.ai.met) { a.ai.met = 1; setMove(a, 'roar', b.roar); w.emit({ e: 'windup', id: a.id, def: a.def, move: 'roar', x: a.x, z: a.z, dur: b.roar }); return; }
      // The next phase starts the moment its health is reached, whatever it was doing.
      const at = b.phases[phase]; if (at !== undefined && a.hp <= a.maxHp * at && m.name !== 'shift') {
        a.ai.phase = phase + 1; a.poise = a.maxPoise; a.statuses = a.statuses.filter(s => s.id !== 'staggered'); stop(w, a); a.ai.guard = 1; setMove(a, 'shift', b.shift); w.emit({ e: 'boss', id: a.id, def: b.id, stage: 'phase', n: phase + 1 }); b.onPhase?.(w, a, phase + 1); return;
      }
      if (m.name === 'roar' || m.name === 'shift') { slow(12); a.armor = 1; a.facing = turnTo(a.facing, to, 2 * DT); if (m.t >= m.dur) { a.ai.guard = 0; a.ai.cd = 0.25; setMove(a, 'idle', 1); } return; }
      if (m.name === 'stagger' || m.name === 'stuck') { slow(9); if (m.t >= m.dur) { a.ai.cd = 0.35; setMove(a, 'idle', 1); } return; }
      const k = L.attack; if (k && m.name === k.name) {
        const pace = a.ai.pace!, lead = k.lead * pace; a.armor = k.armor ?? 0.3;
        if (m.t < k.hits[0]! * pace * 0.62) a.facing = turnTo(a.facing, to, (k.turn ?? 2.4) * DT);
        for (let i = 0; i < k.hits.length; i++) {
          const land = k.hits[i]! * pace, from = Math.max(DT, land - (i ? (k.after ?? k.lead) * pace : lead));
          if (m.t >= from && m.t - DT < from) { const q = k.mark?.(w, a, i); L.marks[i] = q ? w.telegraph({ owner: a.id, dur: land - from, ...q }) : null; const o = L.marks[i]; L.more[i] = o && k.also ? k.also(w, a, i, o).map(e => w.telegraph({ owner: a.id, dur: land - from, ...e })) : NONE; }
          const t = L.marks[i]; if (t && k.follow && k.mark && m.t < from + (land - from) * k.follow) { const q = k.mark(w, a, i); if (q) { t.x = q.x; t.z = q.z; t.facing = q.facing ?? t.facing; t.len = q.len ?? t.len; } }
          if (m.t >= land && m.t - DT < land) k.land?.(w, a, i, t ?? null, L.more[i] ?? NONE);
          if (a.move !== m) return;   // the blow changed what the body is doing
        }
        if (!k.step?.(w, a, m.t / pace)) slow(10);
        if (a.move === m && m.t >= m.dur) { const r = b.rest[phase]!; a.ai.cd = w.rng.range(r[0], r[1]); L.attack = null; setMove(a, 'idle', 1); }
        return;
      }
      if (h.dead) { slow(6); if (m.name !== 'idle') setMove(a, 'idle', 1); return; }
      const off = Math.abs(angDiff(a.facing, to)), d = dist - a.radius;
      if (a.ai.cd! <= 0) {
        const l: Look = { d, off, phase, w, a }; let sum = 0; const ws = b.attacks.map(q => { const v = q.weight(l) * (q.name === L.last ? 0.25 : 1); sum += v; return v; });
        if (sum > 0) {
          let r = w.rng.next() * sum, i = 0; while (i < ws.length - 1 && (r -= ws[i]!) > 0) i++; const q = b.attacks[i]!, p = a.ai.pace = b.pace[phase]!;
          L.attack = q; L.last = q.name; L.marks.length = L.more.length = 0; setMove(a, q.name, q.dur * p, q.hits.map(t => t / q.dur)); w.emit({ e: 'windup', id: a.id, def: a.def, move: q.name, x: a.x, z: a.z, dur: q.hits[0]! * p }); return;
        }
      }
      // Walk: close in, stand off at `near`, always bring the front round.
      w.seek(a, dir); const go = d > b.near + 0.4 ? 1 : d < b.near - 0.8 ? -0.35 : 0, v = b.speed * go * (1 + 0.12 * phase) * (off > 1.2 ? 0.4 : 1), e = damp(4, DT); a.wx += (dir.x * v - a.wx) * e; a.wz += (dir.z * v - a.wz) * e;
      a.facing = turnTo(a.facing, to, 2.6 * DT); const mv = Math.hypot(a.wx, a.wz) > 0.35 || off > 0.5 ? 'walk' : 'idle'; if (m.name !== mv) setMove(a, mv, 1);
    },
    stagger(w, a) { if (a.ai.guard || a.move.name === 'stagger') return; stop(w, a); setMove(a, 'stagger', b.reel); w.status(a, 'staggered', 1, b.reel); },
    onDeath(w, a) {
      hush(w, a); if (!a.ai.ending) w.emit({ e: 'boss', id: a.id, def: b.id, stage: 'down', n: 0 }); w.projectiles = w.projectiles.filter(p => !p.hostile);
      for (const o of [...w.actors]) if (o !== a && !o.dead) { const dx = o.x - a.x, dz = o.z - a.z, d = Math.hypot(dx, dz) || 1; w.kill(o, { base: 0, kind: 'collide', nx: dx / d, nz: dz / d, knock: 7, poise: 0, slot: 'passive' }); }
      for (let i = 0; i < 12; i++) w.drop('grog', a.x, a.z, 2); for (let i = 0; i < 3; i++) w.drop('mend', a.x, a.z, 10);
    },
  };
}
/** Helpers climb out of the floor around the boss, never on top of the hero. */
export function raise(w: World, a: Body, def: string, far = 4.5) {
  let x = a.x, z = a.z; for (let i = 0; i < 40; i++) { const t = w.rng.range(0, 6.28), r = w.rng.range(far - 1, far + 2); x = a.x + Math.sin(t) * r; z = a.z + Math.cos(t) * r; if (w.open(x, z, 1) && Math.hypot(x - w.hero.x, z - w.hero.z) > 3.2 && w.actors.every(o => Math.hypot(o.x - x, o.z - z) > o.radius + 1)) break; if (i === 39) return; }
  w.spawn(def, false, x, z);
}
