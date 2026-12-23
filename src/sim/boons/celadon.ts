// Celadon crackles: Crazed builds up on an enemy, then shatters for a burst.
import { has, type Body, type World } from '../world.ts';
import { callDown } from './cobalt.ts';
import { family, nearest, owns, pct, ready, show, soon, sting, type BoonDef } from './kit.ts';

/** Stacks that shatter, damage of a full shatter, seconds before the same enemy can be crazed again. */
export const FULL = 4, SHATTER = 44, FRESH = 0.7;
const level = (w: World, id: string) => w.hero.boons.find(b => b.id === id)?.level ?? 0;

/** Add cracks. At FULL they shatter a moment later, so that a chain runs through a crowd as a ripple. */
export function craze(w: World, a: Body, n: number) {
  if (a.dead || a.spawnT > 0 || (a.ai.fresh ?? -9) > w.time) return;
  if (w.hero.emberOut && owns(w, 'thermalshock')) n++;
  w.status(a, 'crazed', n, 7); if (has(a, 'crazed')!.stacks >= FULL) shatter(w, a, 0.09);
}
/** Break the cracks now, for as much as they hold. */
export function shatter(w: World, a: Body, wait = 0.05) {
  const s = has(a, 'crazed'); if (!s || a.dead || (a.ai.fresh ?? -9) > w.time) return; a.ai.fresh = w.time + wait + FRESH;
  soon(w, wait, () => {
    if (a.dead) return; const share = Math.min(1, s.stacks / FULL), x = a.x, z = a.z, dmg = SHATTER * share * w.mods.burst, r = 1.9, big = share >= 1; a.statuses = a.statuses.filter(q => q !== s);
    w.emit({ e: 'status', id: a.id, status: 'crazed', x, z, on: false }); show(w, 'celadon.shatter', x, z, big ? r : 1.2, { id: a.id, y: a.height * 0.55 });
    const last = level(w, 'pastmending');
    // Pieces first, so that the boons below see everyone who is still standing.
    if (last && big && a.hp - dmg < a.maxHp * (0.12 + 0.06 * last) && !a.ai.guard && a.def !== w.room.boss) { show(w, 'celadon.last', x, z, 1.4, { id: a.id, y: a.height * 0.55 }); sting(w, a, 'celadon', a.hp + 1, 0, 0, 4, 0); }
    else sting(w, a, 'celadon', dmg, 0, 0, 0, 22);
    if (!big) return;
    w.around(x, z, r, (b, nx, nz) => { sting(w, b, 'celadon', dmg * 0.5, nx, nz, 4, 10); }, a.id);
    const ring = level(w, 'sympathy'); if (ring) { show(w, 'celadon.ring', x, z, 3.4); w.around(x, z, 3.4, b => craze(w, b, ring), a.id); }
    const sherds = level(w, 'sherdstorm'); if (sherds) nearest(w, x, z, 7, 2 + sherds, a.id).forEach(b => {
      const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz) || 1; w.shoot({ def: 'celadon.sherd', x: x + (dx / d) * 0.3, z: z + (dz / d) * 0.3, y: 1, vx: (dx / d) * 15, vz: (dz / d) * 15, radius: 0.22, life: 0.6, glaze: 'celadon', owner: a.id });
    });
    if (owns(w, 'fulgurite') && ready(w, 'fulgurite', 0.25)) callDown(w, x, z, 3, 22, a.id);
    if (owns(w, 'thinice') && Math.hypot(x - w.hero.x, z - w.hero.z) < 4 && w.hero.dashes < w.hero.maxDashes && ready(w, 'thinice.back', 1.6)) { w.hero.dashes++; w.emit({ e: 'dashReady' }); }
  });
}
export const crazes = (w: World) => owns(w, 'crackleglaze', 'hairline', 'thermalshock', 'thinice', 'crackledfloor', 'passiton');

export const celadon: BoonDef[] = family('celadon', [
  { id: 'crackleglaze', name: 'Crackle Glaze', glaze: 'celadon', slot: 'attack', text: l => `Your attacks leave 1 Crazed, heavy blows 2. At ${FULL}, an enemy shatters for ${Math.round(SHATTER * (1 + 0.35 * (l - 1)))} damage and hurts those beside it.`,
    hooks: { swingGlaze: 'celadon', onGain(w, l) { if (l > 1) w.mods.burst += 0.35; }, onHit(w, a, s) { if (s.slot === 'attack') craze(w, a, s.heavy ? 2 : 1); } } },
  { id: 'hairline', name: 'Hairline', glaze: 'celadon', slot: 'special', text: l => `Your special shatters Crazed enemies at once, for as much as they hold. Enemies without cracks get ${1 + l}.`,
    hooks: { specialGlaze: 'celadon', onHit(w, a, s, _d, l) { if (s.slot !== 'special') return; if (has(a, 'crazed')) { if ((a.ai.hair ?? -9) < w.time - 0.35) shatter(w, a); } else { a.ai.hair = w.time; craze(w, a, 1 + l); } } } },
  { id: 'thermalshock', name: 'Thermal Shock', glaze: 'celadon', slot: 'ember', text: l => `Your Ember leaves ${2 + l} Crazed. Until it comes home, everything that crazes leaves 1 more.`,
    hooks: { onEmberHit(w, a, l) { craze(w, a, 1 + l); } } }, // the ember is out, so craze() adds the other one
  { id: 'thinice', name: 'Thin Ice', glaze: 'celadon', slot: 'dash', text: l => `Dashing past enemies leaves ${1 + l} Crazed. A shatter close to you gives a dash back.`,
    hooks: { dashGlaze: 'celadon', onDashStep(w, l) { const h = w.hero; w.around(h.x, h.z, 1.4, a => { if (a.ai.ice !== h.move.n) { a.ai.ice = h.move.n; craze(w, a, 1 + l); } }); } } },
  { id: 'crackledfloor', name: 'Crackled Floor', glaze: 'celadon', slot: 'attack', text: l => `Your finisher leaves crackled ground for ${2 + l} seconds. Enemies standing on it keep gaining Crazed.`,
    hooks: { slamGlaze: 'celadon', onSlam(w, x, z, _r, l) { if (ready(w, 'floor.cd', 0.25)) w.zone('celadon.floor', x, z, 2, 2 + l); } },
    zones: { 'celadon.floor': { step(w, z, tick) { if (tick) w.around(z.x, z.z, z.r, a => { if (ready(w, 'floor', 0.75, a)) craze(w, a, 1); }); } } } },
  { id: 'passiton', name: 'Pass It On', glaze: 'celadon', slot: 'passive', text: l => `When a blow hurts you, enemies within 4 metres gain ${2 + l} Crazed and are pushed back.`,
    hooks: { onHurt(w, s, _d, l) { if (s.kind === 'burn') return; const h = w.hero; show(w, 'celadon.ring', h.x, h.z, 4); w.around(h.x, h.z, 4, (a, nx, nz) => { const k = 9 * Math.min(1, 100 / a.mass); a.kx += nx * k; a.kz += nz * k; craze(w, a, 2 + l); }); } } },
  { id: 'sympathy', name: 'Sympathetic Ring', glaze: 'celadon', slot: 'passive', text: l => `A shattering enemy rings, and leaves ${l} Crazed on everyone within 3 metres.`, needs: crazes, hooks: {} },
  { id: 'sherdstorm', name: 'Sherd Storm', glaze: 'celadon', slot: 'passive', text: l => `A shattering enemy throws ${2 + l} sherds at others for ${SHERD(l)} damage each.`, needs: crazes, hooks: {},
    projectiles: { 'celadon.sherd': { bat: false, step(w, p, wall) {
      for (const a of w.actors) if (!a.dead && a.spawnT <= 0 && a.id !== p.owner && Math.hypot(a.x - p.x, a.z - p.z) < a.radius + p.radius) { p.dead = true; const v = Math.hypot(p.vx, p.vz) || 1; sting(w, a, 'celadon', SHERD(level(w, 'sherdstorm')), p.vx / v, p.vz / v, 3, 6); return; }
      if (wall || p.t > p.life) p.dead = true;
    } } } },
  { id: 'pastmending', name: 'Past Mending', glaze: 'celadon', slot: 'passive', text: l => `A full shatter breaks any enemy it leaves below ${pct(0.12 + 0.06 * l)} integrity. Bosses are too stubborn.`, needs: crazes, hooks: {} },
]);
function SHERD(l: number) { return 10 + 5 * l; }

