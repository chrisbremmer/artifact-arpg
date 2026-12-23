import { angDiff, clamp, turnTo } from '../core/math.ts';
import { DT, has, setMove, type World } from './world.ts';
import { WEAPONS } from './weapons/index.ts';
import type { Input } from './types.ts';

export const RUN = 6.4, DASH_T = 0.17, DASH_D = 4.4, BUFFER = 0.16;
/** Getting up can be cut short after this long. */
const WAKE_LOCK = 0.4;
export interface HeroCtl { attack: number; special: number; ember: number; dash: number; dashT: number; dx: number; dz: number; sinceDash: number; comboT: number; locked: boolean; fired: number; throwing: boolean }
export const newHeroCtl = (): HeroCtl => ({ attack: 0, special: 0, ember: 0, dash: 0, dashT: 0, dx: 0, dz: 1, sinceDash: 9, comboT: 0, locked: false, fired: 0, throwing: false });

/** Aim, with a gentle pull towards an enemy the player is clearly pointing at. */
export function aimAngle(w: World, reach = 3.6): { f: number; d: number } {
  const h = w.hero, base = Math.atan2(h.aimX - h.x, h.aimZ - h.z); let best = 1e9, f = base, dist = 99;
  for (const a of w.actors) {
    if (a.dead || a.spawnT > 0) continue; const dx = a.x - h.x, dz = a.z - h.z, d = Math.hypot(dx, dz) - a.radius; if (d > reach) continue;
    const g = Math.atan2(dx, dz), off = Math.abs(angDiff(base, g)); if (off > 0.75) continue;
    const s = off * 2.2 + d * 0.35; if (s < best) { best = s; f = base + angDiff(base, g) * 0.85; dist = d; }
  }
  return { f, d: dist };
}

export function stepHero(w: World, inp: Input) {
  const h = w.hero, c = w.ctl, wp = WEAPONS[h.weapon]!;
  // Buffers fill even during hit-stop, so no press is ever lost. A hero reeling from a blow remembers everything until they can act.
  if (h.move.name === 'hurt') { if (c.attack > 0) c.attack = BUFFER; if (c.special > 0) c.special = BUFFER; if (c.ember > 0) c.ember = BUFFER; }
  if (c.throwing && h.move.name !== 'ember') { c.throwing = false; if (!h.emberOut) c.ember = BUFFER; } // knocked or dashed out of a throw before it left the hand
  c.attack = inp.attack ? BUFFER : Math.max(0, c.attack - DT); 
  c.special = inp.special ? BUFFER : Math.max(0, c.special - DT);
  // A held button counts as pressed the moment the hero is free, whatever it was held through.
  if (inp.attackHeld && c.attack <= 0) c.attack = DT * 2; if (inp.specialHeld && c.special <= 0) c.special = DT * 2;
  c.ember = inp.ember ? BUFFER : Math.max(0, c.ember - DT); c.dash = inp.dash ? BUFFER : Math.max(0, c.dash - DT);
  h.aimX = inp.ax; h.aimZ = inp.az;
  if (h.hitstop > 0) return;
  h.move.t += DT; c.sinceDash += DT; c.comboT -= DT; if (c.comboT <= 0) h.combo = 0; if (h.invuln > 0) h.invuln -= DT;
  if (h.dashes < h.maxDashes && (h.dashCd -= DT * w.mods.dash) <= 0) { h.dashes++; h.dashCd = 0.75; w.emit({ e: 'dashReady' }); }

  const m = h.move, done = m.t >= m.dur, moving = Math.hypot(inp.mx, inp.mz) > 0.1;
  // Dash cancels everything.
  if (c.dash > 0 && !(m.name === 'wake' && m.t < WAKE_LOCK) && m.name !== 'dash') {
    c.dash = 0;
    if (h.dashes > 0) {
      if (h.dashes === h.maxDashes) h.dashCd = 0.75; h.dashes--;
      const l = Math.hypot(inp.mx, inp.mz); if (l > 0.1) { c.dx = inp.mx / l; c.dz = inp.mz / l; } else { c.dx = Math.sin(h.facing); c.dz = Math.cos(h.facing); }
      setMove(h, 'dash', DASH_T); h.facing = Math.atan2(c.dx, c.dz); h.invuln = Math.max(h.invuln, DASH_T + 0.06); h.charge = 0; h.kx = h.kz = 0; c.sinceDash = 0; c.locked = false;
      const g = w.glazeOf('dashGlaze');
      w.emit({ e: 'dash', id: 1, x: h.x, z: h.z, nx: c.dx, nz: c.dz, dur: DASH_T, glaze: g }); for (const b of w.hooks) b.h.onDash?.(w, b.level);
      return;
    } w.emit({ e: 'denied', what: 'dash' });
  }
  if (h.move.name === 'dash') {
    const k = m.t / DASH_T, v = (DASH_D / DASH_T) * (1.25 - 0.5 * k); h.wx = c.dx * v; h.wz = c.dz * v; for (const b of w.hooks) b.h.onDashStep?.(w, b.level);
    if (!done) { if (c.attack > 0 && m.t > 0.07) { c.attack = 0; wp.start(w, 'dashslash'); } return; }
    h.wx *= 0.3; h.wz *= 0.3; setMove(h, moving ? 'run' : 'idle', 1); for (const b of w.hooks) b.h.onDashEnd?.(w, b.level);
  }
  if (h.move.name === 'wake') { h.wx = h.wz = 0; h.invuln = 0.3; if (done || (m.t > WAKE_LOCK && (moving || c.attack || c.special || c.ember))) setMove(h, 'idle', 1); return; }
  if (h.move.name === 'hurt') { h.wx *= 0.9; h.wz *= 0.9; if (!done) return; setMove(h, 'idle', 1); }

  if (wp.step(w, inp)) return;                     // the weapon owns the body

  if (h.move.name === 'ember') {
    if (m.t >= 0.05 && c.fired !== m.n) { c.fired = m.n; c.throwing = false; h.emberOut = 1; const s = 25, p = w.shoot({ def: 'ember', x: h.x + Math.sin(h.facing) * 0.5, z: h.z + Math.cos(h.facing) * 0.5, y: 1.25, vx: Math.sin(h.facing) * s, vz: Math.cos(h.facing) * s, radius: 0.34, life: 0.62, glaze: 'oxblood' }); for (const b of w.hooks) b.h.onEmber?.(w, p, b.level); h.kx -= Math.sin(h.facing) * 2.5; h.kz -= Math.cos(h.facing) * 2.5; }
    h.wx *= 0.9; h.wz *= 0.9; if (!done) return; setMove(h, 'idle', 1);
  }
  if (c.ember > 0) { c.ember = 0; if (!h.emberOut) { h.facing = aimAngle(w, 14).f; setMove(h, 'ember', 0.2, [0.25]); c.throwing = true; return; } w.emit({ e: 'denied', what: 'ember' }); }
  if (c.special > 0) { c.special = 0; wp.start(w, 'special'); for (const b of w.hooks) b.h.onSpecial?.(w, b.level); return; } // before attack, so holding attack never blocks it
  if (c.attack > 0) { c.attack = 0; wp.start(w, c.sinceDash < 0.24 ? 'dashslash' : 'attack'); return; }
  locomote(w, inp, 1);
}

/** Run. scale < 1 while charging or recovering. */
export function locomote(w: World, inp: Input, scale: number, face = true) {
  const h = w.hero, l = Math.hypot(inp.mx, inp.mz), k = l > 1 ? 1 / l : 1, tx = inp.mx * k * RUN * scale * w.mods.speed, tz = inp.mz * k * RUN * scale * w.mods.speed;
  const rate = l > 0.1 ? RUN / 0.07 : RUN / 0.06, dx = tx - h.wx, dz = tz - h.wz, d = Math.hypot(dx, dz), s = d > 0 ? Math.min(1, (rate * DT) / d) : 0; h.wx += dx * s; h.wz += dz * s;
  if (!face) return; if (l > 0.1) h.facing = turnTo(h.facing, Math.atan2(inp.mx, inp.mz), 16 * DT);
  const want = l > 0.1 ? 'run' : 'idle'; if (h.move.name !== want) setMove(h, want, 1); void has; void clamp;
}
