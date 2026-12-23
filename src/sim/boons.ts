import type { Body, Strike, World } from './world.ts';
import { has } from './world.ts';
import type { BoonOffer, GlazeId } from './types.ts';

/** Every boon is a small set of hooks. They stack freely: stacking is where the synergies come from. */
export interface Hooks {
  swingGlaze?: GlazeId; slamGlaze?: GlazeId; dashGlaze?: GlazeId; specialGlaze?: GlazeId;
  onGain?(w: World, level: number): void;
  onStep?(w: World, level: number): void;
  onHit?(w: World, a: Body, s: Strike, dmg: number, level: number): void;
  onKill?(w: World, a: Body, s: Strike, level: number): void;
  onStagger?(w: World, a: Body, level: number): void;
  onSlam?(w: World, x: number, z: number, r: number, level: number): void;
  onDash?(w: World, level: number): void;
  onDashStep?(w: World, level: number): void;
}
export interface BoonDef { id: string; name: string; glaze: GlazeId; slot: BoonOffer['slot']; text(level: number): string; hooks: Hooks }

/** Lightning to the nearest bodies. Chains never re-trigger chains of the same kind, so nothing loops forever. */
export function arc(w: World, from: Body, count: number, dmg: number, range = 5) {
  const near = w.actors.filter(a => a !== from && !a.dead && a.spawnT <= 0).map(a => ({ a, d: Math.hypot(a.x - from.x, a.z - from.z) })).filter(q => q.d < range).sort((p, q) => p.d - q.d).slice(0, count);
  for (const { a, d } of near) { w.emit({ e: 'arc', x0: from.x, y0: from.height * 0.6, z0: from.z, x1: a.x, y1: a.height * 0.6, z1: a.z, glaze: 'cobalt' }); w.damage(a, { base: dmg, kind: 'arc', nx: (a.x - from.x) / (d || 1), nz: (a.z - from.z) / (d || 1), knock: 1.5, poise: 7, slot: 'passive', glaze: 'cobalt' }); }
  return near.length;
}
const pct = (n: number) => Math.round(n * 100) + '%';

const LIST: BoonDef[] = [
  { id: 'slowburn', name: 'Slow Burn', glaze: 'oxblood', slot: 'attack', text: l => `Your attacks add ${1 + l} Scorch. Scorched enemies burn for as long as you keep hitting them.`,
    hooks: { swingGlaze: 'oxblood', onHit(w, a, s, _d, l) { if (s.slot === 'attack') w.status(a, 'scorch', 1 + l); } } },
  { id: 'hotfoot', name: 'Hot Foot', glaze: 'oxblood', slot: 'dash', text: l => `Your dash leaves fire behind for ${2 + l} seconds. Fire bakes wet clay hard.`,
    hooks: { dashGlaze: 'oxblood', onDashStep(w, l) { const h = w.hero, k = Math.floor((h.move.t / h.move.dur) * 4); if (w.ctl.fired !== h.move.n * 10 + k) { w.ctl.fired = h.move.n * 10 + k; w.zone('fire', h.x, h.z, 0.95, 2 + l); } } } },
  { id: 'flashover', name: 'Flashover', glaze: 'oxblood', slot: 'passive', text: l => `Scorched enemies explode when they break, for ${20 + 12 * l} damage, and set their neighbours burning.`,
    hooks: { onKill(w, a, _s, l) { if (!has(a, 'scorch')) return; w.emit({ e: 'slam', x: a.x, z: a.z, r: 2.6, hostile: false, glaze: 'oxblood' }); w.around(a.x, a.z, 2.6, b => w.status(b, 'scorch', 3), a.id); w.blast(a.x, a.z, 2.6, { base: 20 + 12 * l, kind: 'slam', knock: 9, poise: 20, slot: 'passive', glaze: 'oxblood' }, a.id); } } },
  { id: 'livewire', name: 'Live Wire', glaze: 'cobalt', slot: 'attack', text: l => `Your attacks arc to ${1 + l} nearby enemies for ${pct(0.45)} of the damage.`,
    hooks: { swingGlaze: 'cobalt', onHit(w, a, s, d, l) { if (s.slot === 'attack') arc(w, a, 1 + l, d * 0.45); } } },
  { id: 'lightningrod', name: 'Lightning Rod', glaze: 'cobalt', slot: 'ember', text: l => `While your Ember is lodged in an enemy, it strikes ${1 + l} others every half second.`,
    hooks: { onStep(w, l) { for (const a of w.actors) if (a.embered && !a.dead) { a.ai.rod = (a.ai.rod ?? 0.25) - 1 / 120; if (a.ai.rod <= 0) { a.ai.rod = 0.5; arc(w, a, 1 + l, 11, 6); } } } } },
  { id: 'staticcling', name: 'Static Cling', glaze: 'cobalt', slot: 'dash', text: l => `Dashing past enemies charges them. The next hit on a charged enemy deals ${18 + 10 * l} extra and arcs to everyone near it.`,
    hooks: { dashGlaze: 'cobalt', onDashStep(w) { w.around(w.hero.x, w.hero.z, 1.5, a => { if (!has(a, 'charged')) w.status(a, 'charged', 1, 6); }); },
      onHit(w, a, _s, _d, l) { const c = has(a, 'charged'); if (!c) return; a.statuses = a.statuses.filter(q => q !== c); w.damage(a, { base: 18 + 10 * l, kind: 'arc', nx: 0, nz: 0, knock: 0, poise: 15, slot: 'passive', glaze: 'cobalt' }); arc(w, a, 6, 10 + 6 * l, 4.5); } } },
  { id: 'deadweight', name: 'Dead Weight', glaze: 'tenmoku', slot: 'attack', text: l => `Your third hit drags enemies in, then lands ${pct(0.35 + 0.15 * l)} wider.`,
    hooks: { slamGlaze: 'tenmoku', onGain(w, l) { w.mods.slamR = 1.35 + 0.15 * l; }, onSlam(w, x, z, r) { w.around(x, z, r + 2.2, (a, nx, nz, d) => { if (d > 0.8) { const m = Math.min(d - 0.6, 1.5) * Math.min(1, 130 / a.mass); a.x -= nx * m; a.z -= nz * m; } }); } } },
  { id: 'backwall', name: 'Mind the Wall', glaze: 'tenmoku', slot: 'special', text: l => `Your crescent throws enemies much further. Anything thrown into a wall, a pot or another enemy takes ${pct(0.6 + 0.4 * l)} more damage.`,
    hooks: { specialGlaze: 'tenmoku', onGain(w, l) { w.mods.collide = 1.6 + 0.4 * l; }, onHit(_w, a, s, _d, l) { if (s.slot === 'special') { a.kx += s.nx * (4 + 2 * l); a.kz += s.nz * (4 + 2 * l); a.thrown = 0.5; } } } },
  { id: 'castiron', name: 'Cast Iron', glaze: 'tenmoku', slot: 'passive', text: () => `Gain 25 integrity. When you stagger an enemy, a shockwave staggers the ones around it.`,
    hooks: { onGain(w) { w.hero.maxHp += 25; w.heal(25); }, onStagger(w, a, l) { if ((a.ai.iron ?? -9) > w.time - 1) return; w.emit({ e: 'slam', x: a.x, z: a.z, r: 2.3, hostile: false, glaze: 'tenmoku' }); w.around(a.x, a.z, 2.3, (b, nx, nz) => { b.ai.iron = w.time; w.damage(b, { base: 8 + 5 * l, kind: 'slam', nx, nz, knock: 6, poise: 22, slot: 'passive', glaze: 'tenmoku' }); }, a.id); } } },
];
export const BOONS: Record<string, BoonDef> = Object.fromEntries(LIST.map(b => [b.id, b]));

/** Three choices from three different glazes when possible. */
export function offersFor(w: World): BoonOffer[] {
  const burns = w.hero.boons.some(q => q.id === 'slowburn' || q.id === 'hotfoot'), pool = w.rng.shuffle(LIST.filter(b => b.id !== 'flashover' || burns)), // useless without a source of Scorch
    out: BoonDef[] = [];
  for (const b of pool) if (out.length < 3 && !out.some(o => o.glaze === b.glaze) && !(w.hero.boons.find(q => q.id === b.id && q.level >= 3))) out.push(b);
  for (const b of pool) if (out.length < 3 && !out.includes(b)) out.push(b);
  return out.map(b => { const l = (w.hero.boons.find(q => q.id === b.id)?.level ?? 0) + 1; return { id: b.id, name: b.name + (l > 1 ? ' ' + 'I'.repeat(l) : ''), glaze: b.glaze, slot: b.slot, rarity: l === 1 ? 'raw' : l === 2 ? 'glazed' : 'gilded', text: b.text(l) }; });
}
