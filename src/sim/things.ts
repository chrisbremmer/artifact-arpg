// How projectiles and patches of ground behave. The shared ones live here; an enemy, weapon or boon brings its own in its
// definition (`projectiles`, `zones`), named '<owner>.<what>', and they are collected on first use.
import { ENEMIES } from './enemies/index.ts';
import { WEAPONS } from './weapons/index.ts';
import { BOONS } from './boons/index.ts';
import { tileAt } from './room.ts';
import { DT, type Body, type World } from './world.ts';
import type { Projectile, Zone } from './types.ts';

export interface ProjectileDef {
  /** Runs every step, after the projectile has moved. `wall`: it is inside a wall or a pillar. Set p.dead to end it. */
  step(w: World, p: Projectile, wall: boolean): void;
  /** Hostile shots can be knocked out of the air by blades and waves unless this is false. */
  bat?: boolean;
}
export interface ZoneDef {
  /** Runs every step. `tick` is true every 0.4 s, for damage and statuses. */
  step?(w: World, z: Zone, tick: boolean): void;
}
export interface Things { projectiles?: Record<string, ProjectileDef>; zones?: Record<string, ZoneDef> }

const on = (a: Body, z: Zone) => Math.hypot(a.x - z.x, a.z - z.z) < z.r;
/** Everybody whose feet are on it. A dash passes over. */
const each = (w: World, z: Zone, cb: (a: Body) => void) => {
  if (!w.hero.dead && w.hero.move.name !== 'dash' && on(w.hero, z)) cb(w.hero);
  for (const a of w.actors) if (!a.dead && a.spawnT <= 0 && !ENEMIES[a.def]!.flies && on(a, z)) cb(a);
};

/** The beat of a floor vent: quiet, then a full warning, then fire. */
export const VENT = { every: 4.6, warn: 1, dmg: 14 };

const core: Required<Things> = {
  projectiles: {
    slip: { step(w, p) { p.vy -= 14 * DT; if (p.y <= 0.05 && p.vy < 0) { p.dead = true; w.splat(p); } } },
    ember: {
      step(w, p, wall) {
        for (const a of w.actors) if (!a.dead && a.spawnT <= 0 && Math.hypot(a.x - p.x, a.z - p.z) < a.radius + p.radius) {
          p.dead = true; const l = Math.hypot(p.vx, p.vz) || 1; a.embered = true; a.ai.emberT = 6;
          w.emit({ e: 'impact', def: 'ember', x: p.x, y: p.y, z: p.z, nx: p.vx / l, nz: p.vz / l, r: 0.6 });
          w.damage(a, { base: 15, kind: 'ember', nx: p.vx / l, nz: p.vz / l, knock: 4, poise: 14, slot: 'ember' });
          for (const b of w.hooks) b.h.onEmberHit?.(w, a, b.level);
          if (a.dead && a.embered) { a.embered = false; w.drop('ember', a.x, a.z, 1); } break;
        }
        if (p.dead) return;
        for (const q of w.room.props) if (!q.broken && Math.hypot(q.x - p.x, q.z - p.z) < q.r + p.radius) { const l = Math.hypot(p.vx, p.vz) || 1; w.hurtProp(q, 20, p.vx / l, p.vz / l, 6, true); if (q.def === 'brazier' || !q.broken) p.dead = true; }
        w.bake(p.x, p.z, 0.6);
        if (wall || p.t > p.life) p.dead = true;
        if (p.dead) { w.emit({ e: 'impact', def: 'ember', x: p.px, y: p.y, z: p.pz, nx: 0, nz: 0, r: 0.4 }); w.drop('ember', p.px, p.pz, 1); }
      },
    },
    crescent: {
      step(w, p) {
        const l = Math.hypot(p.vx, p.vz) || 1, nx = p.vx / l, nz = p.vz / l, hit = w.pierced.get(p.id) ?? w.pierced.set(p.id, new Set()).get(p.id)!, half = p.radius;
        const near = (x: number, z: number, r: number) => { const dx = x - p.x, dz = z - p.z, f = dx * nx + dz * nz, s = Math.abs(-dx * nz + dz * nx); return Math.abs(f) < 0.55 + r && s < half + r; };
        for (const a of w.actors) if (!hit.has(a.id) && near(a.x, a.z, a.radius)) { hit.add(a.id); w.damage(a, { base: 26 + 34 * (p.life - 0.35), kind: 'wave', nx, nz, knock: 11, poise: 40, slot: 'special', heavy: true, glaze: p.glaze }); }
        for (const q of w.room.props) if (!q.broken && !hit.has(-q.id) && near(q.x, q.z, q.r)) { hit.add(-q.id); w.hurtProp(q, 40, nx, nz, 11, true); }
        for (const q of w.projectiles) if (q.y < 2.4 && near(q.x, q.z, 0.4)) w.bat(q, nx, nz, 0.5);
        w.bake(p.x, p.z, half);
        if (!tileAt(w.room, p.x, p.z) || p.t > p.life) { p.dead = true; w.pierced.delete(p.id); w.emit({ e: 'impact', def: 'crescent', x: p.px, y: 0.6, z: p.pz, nx, nz, r: half }); }
      },
    },
  },
  zones: {
    /** Wet clay: slows whoever wades in. Fire bakes it. */
    slip: { step(w, z) { each(w, z, a => { if (a.def !== 'slipjar') w.status(a, 'slowed', 1, 0.15); }); } },
    baked: {},
    fire: { step(w, z, tick) { if (tick) w.around(z.x, z.z, z.r, a => w.status(a, 'scorch', 1, 3)); } },
    /** Spilled glaze: feet keep going where they were going. */
    slick: { step(w, z) { each(w, z, a => { a.glide = 0.1; }); } },
    /** Molten glaze: small bites for the hero, Scorch for everyone else. */
    molten: { step(w, z, tick) { if (tick) each(w, z, a => { if (a.kind === 'hero') w.singe(5); else w.status(a, 'scorch', 1, 3); }); } },
    /** A grate over the fire below. It breathes on a slow beat, always after a full warning. */
    vent: {
      step(w, z) {
        if (w.phase === 'fight' && w.projectiles.some(p => p.def === 'conewarden.spot') && (z.t + (z.seed % 7) * 0.61) % VENT.every < VENT.every - VENT.warn) { z.t -= DT; return; } // holds its breath while a Conewarden draws: one pattern on the floor at a time
        const T = VENT.every, t = (z.t + (z.seed % 7) * 0.61) % T, at = (s: number) => t >= s && t - DT < s; if (w.phase !== 'fight') return;
        if (at(T - VENT.warn)) { w.telegraph({ shape: 'circle', x: z.x, z: z.z, r: z.r, dur: VENT.warn }); w.emit({ e: 'fx', name: 'vent.warn', id: z.id, x: z.x, y: 0, z: z.z, nx: 0, nz: 0, r: z.r }); }
        if (t < DT && z.t > VENT.warn) w.ventBlow(z);
      },
    },
  },
};

let all: Required<Things> | null = null;
function collect(): Required<Things> {
  if (all) return all; const out: Required<Things> = { projectiles: { ...core.projectiles }, zones: { ...core.zones } };
  for (const [who, t] of [...Object.entries(ENEMIES), ...Object.entries(WEAPONS), ...Object.entries(BOONS)] as [string, Things][]) for (const k of ['projectiles', 'zones'] as const) for (const [id, d] of Object.entries(t[k] ?? {})) {
    if (out[k][id] && out[k][id] !== d) throw new Error(`${who}: ${k} '${id}' already exists`); (out[k] as Record<string, unknown>)[id] = d;
  }
  return (all = out);
}
export const projectileDef = (id: string): ProjectileDef => { const d = collect().projectiles[id]; if (!d) throw new Error(`unknown projectile '${id}'`); return d; };
export const zoneDef = (id: string): ZoneDef => { const d = collect().zones[id]; if (!d) throw new Error(`unknown zone '${id}'`); return d; };
