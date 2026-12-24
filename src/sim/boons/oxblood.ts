// Oxblood burns: Scorch, fire on the floor, explosions.
import { has, type World } from '../world.ts';
import { family, owns, pct, ready, show, sting, type BoonDef } from './kit.ts';

/** Is there anything that sets enemies alight? */
export const burns = (w: World) => owns(w, 'slowburn', 'hotfoot', 'stokehole', 'pilotlight', 'burnout');
const inFire = (w: World) => w.zones.some(z => z.def === 'fire' && Math.hypot(z.x - w.hero.x, z.z - w.hero.z) < z.r + 0.3);
const HARD = 4;

export const oxblood: BoonDef[] = family('oxblood', [
  { id: 'slowburn', name: 'Slow Burn', glaze: 'oxblood', slot: 'attack', text: l => `Your attacks add ${1 + l} Scorch. Scorched enemies burn for as long as you keep hitting them.`,
    hooks: { swingGlaze: 'oxblood', onHit(w, a, s, _d, l) { if (s.slot === 'attack') w.status(a, 'scorch', 1 + l); } } },
  { id: 'hotfoot', name: 'Hot Foot', glaze: 'oxblood', slot: 'dash', text: l => `Your dash leaves fire behind for ${2 + l} seconds. Fire bakes wet clay hard.`,
    hooks: { dashGlaze: 'oxblood', onDashStep(w, l) { const h = w.hero, k = Math.floor((h.move.t / h.move.dur) * 4); if (w.ctl.fired !== h.move.n * 10 + k) { w.ctl.fired = h.move.n * 10 + k; w.zone('fire', h.x, h.z, 0.95, 2 + l); } } } },
  { id: 'flashover', name: 'Flashover', glaze: 'oxblood', slot: 'passive', text: l => `Scorched enemies explode when they break, for ${20 + 12 * l} damage, and set their neighbours burning.`, needs: burns,
    hooks: { onKill(w, a, _s, l) { if (!has(a, 'scorch')) return; w.emit({ e: 'slam', x: a.x, z: a.z, r: 2.6, hostile: false, glaze: 'oxblood' }); w.around(a.x, a.z, 2.6, b => w.status(b, 'scorch', 3), a.id); w.blast(a.x, a.z, 2.6, { base: 20 + 12 * l, kind: 'slam', knock: 9, poise: 20, slot: 'passive', glaze: 'oxblood' }, a.id); } } },
  { id: 'burnout', name: 'Burn Out', glaze: 'oxblood', slot: 'special', text: l => `Your special burns all the Scorch out of an enemy at once, for ${5 + 2 * l} damage a stack. One that is not burning catches fire.`,
    hooks: { specialGlaze: 'oxblood', onHit(w, a, s, _d, l) { if (s.slot !== 'special' || !ready(w, 'burnout', 0.4, a)) return; const q = has(a, 'scorch'); if (!q) { w.status(a, 'scorch', 2 + l); return; } const n = q.stacks; a.statuses = a.statuses.filter(o => o !== q); w.emit({ e: 'status', id: a.id, status: 'scorch', x: a.x, z: a.z, on: false }); show(w, 'oxblood.burnout', a.x, a.z, 0.5 + n * 0.09, { id: a.id, y: a.height * 0.55 }); sting(w, a, 'oxblood', n * (5 + 2 * l), s.nx, s.nz, 2, n * 2); } } },
  { id: 'pilotlight', name: 'Pilot Light', glaze: 'oxblood', slot: 'ember', text: l => `An enemy that holds your Ember burns, and leaves a trail of fire for ${1 + l} seconds wherever it walks.`,
    hooks: { onEmberHit(w, a, l) { w.status(a, 'scorch', 2 + l, 6); }, onStep(w, l) { for (const a of w.actors) if (a.embered && !a.dead && ready(w, 'pilot', 0.4, a)) { w.zone('fire', a.x, a.z, 0.9, 1 + l); w.status(a, 'scorch', 1, 2); } } } },
  { id: 'stokehole', name: 'Stoke Hole', glaze: 'oxblood', slot: 'attack', text: l => `Your finisher leaves the ground burning for ${2 + l} seconds.`,
    hooks: { slamGlaze: 'oxblood', onSlam(w, x, z, r, l) { if (ready(w, 'stoke', 0.25)) w.zone('fire', x, z, Math.max(1.2, r * 0.85), 2 + l); } } },
  { id: 'bakedthrough', name: 'Baked Through', glaze: 'oxblood', slot: 'passive', text: l => `Enemies with ${HARD} or more Scorch bake hard and brittle. Heavy blows do ${pct(0.2 + 0.2 * l)} more to them.`, needs: burns,
    hooks: { scale(_w, a, s, l) { return s.heavy && s.slot !== 'passive' && (has(a, 'scorch')?.stacks ?? 0) >= HARD ? 1.2 + 0.2 * l : 1; } } },
  { id: 'catching', name: 'It Spreads', glaze: 'oxblood', slot: 'passive', text: l => `Scorch jumps from burning enemies to anyone within ${(1.5 + 0.5 * l).toFixed(1).replace('.0', '')} metres of them.`, needs: burns,
    hooks: { onStep(w, l) { if (!ready(w, 'spread', 0.5)) return; for (const a of w.actors) { const n = has(a, 'scorch')?.stacks ?? 0; if (n < 2 || a.dead) continue; w.around(a.x, a.z, 1.5 + 0.5 * l - 0.5, b => { if ((has(b, 'scorch')?.stacks ?? 0) < Math.floor(n / 2)) w.status(b, 'scorch', 1, 2.5); }, a.id); } } } }, // never more than half of what it came from, so a crowd cannot keep itself alight for ever
  { id: 'firewalker', name: 'Fire Walker', glaze: 'oxblood', slot: 'passive', text: l => `While you stand in fire, everything you do hits ${pct(0.15 + 0.1 * l)} harder.`, needs: w => owns(w, 'hotfoot', 'stokehole', 'pilotlight'),
    hooks: { scale(w, _a, _s, l) { return w.mem.walker ? 1.15 + 0.1 * l : 1; }, onStep(w) { const on = inFire(w); if (on && ready(w, 'walk.fx', 0.2)) show(w, 'oxblood.walker', w.hero.x, w.hero.z, 0.5, { id: 1 }); w.mem.walker = on ? 1 : 0; } } },
]);

