// Cobalt arcs: lightning that jumps, and charged enemies.
import { DT, has, type Body, type World } from '../world.ts';
import { arc, family, nearest, owns, pct, ready, show, soon, sting, type BoonDef } from './kit.ts';

const CHARGERS = ['staticcling', 'stormfront', 'conductor', 'groundfault'];
/** Charge an enemy. The blow that did it never sets it off. */
export function charge(w: World, a: Body) { if (a.dead || has(a, 'charged')) return; w.status(a, 'charged', 1, 6); a.ai.chargedAt = w.time; }
/** The next hit on a charged enemy. Whichever boon asks first spends it. */
function discharge(w: World, a: Body) {
  const c = has(a, 'charged'); if (!c || (a.ai.chargedAt ?? -9) > w.time - 0.06) return; let l = 1; for (const b of w.hero.boons) if (CHARGERS.includes(b.id)) l = Math.max(l, b.level);
  a.statuses = a.statuses.filter(q => q !== c); w.emit({ e: 'status', id: a.id, status: 'charged', x: a.x, z: a.z, on: false }); w.damage(a, { base: 18 + 10 * l, kind: 'arc', nx: 0, nz: 0, knock: 0, poise: 15, slot: 'passive', glaze: 'cobalt' }); arc(w, a, 6, 10 + 6 * l, 4.5);
}
/** Lightning from above on the nearest enemies, one after another. */
export function callDown(w: World, x: number, z: number, n: number, dmg: number, skip = 0) {
  nearest(w, x, z, 7, n, skip).forEach((a, i) => soon(w, 0.14 + i * 0.08, () => { if (a.dead) return; show(w, 'cobalt.strike', a.x, a.z, 1, { id: a.id, y: a.height }); sting(w, a, 'cobalt', dmg, 0, 0, 0, 16); }));
}
const charges = (w: World) => owns(w, ...CHARGERS), arcs = (w: World) => owns(w, 'livewire', 'lightningrod', 'staticcling', 'stormfront', 'woolsocks');
const FULL = 12;

export const cobalt: BoonDef[] = family('cobalt', [
  { id: 'livewire', name: 'Live Wire', glaze: 'cobalt', slot: 'attack', text: l => `Your attacks arc to ${1 + l} nearby enemies for ${pct(0.45)} of the damage.`,
    hooks: { swingGlaze: 'cobalt', onHit(w, a, s, d, l) { if (s.slot === 'attack') arc(w, a, 1 + l, d * 0.45); } } },
  { id: 'lightningrod', name: 'Lightning Rod', glaze: 'cobalt', slot: 'ember', text: l => `While your Ember is lodged in an enemy, it strikes ${1 + l} others every half second.`,
    hooks: { onStep(w, l) { for (const a of w.actors) if (a.embered && !a.dead) { a.ai.rod = (a.ai.rod ?? 0.25) - DT; if (a.ai.rod <= 0) { a.ai.rod = 0.5; arc(w, a, 1 + l, 11, 6); } } } } },
  { id: 'staticcling', name: 'Static Cling', glaze: 'cobalt', slot: 'dash', text: l => `Dashing past enemies charges them. The next hit on a charged enemy deals ${18 + 10 * l} extra and arcs to everyone near it.`,
    hooks: { dashGlaze: 'cobalt', onDashStep(w) { w.around(w.hero.x, w.hero.z, 1.5, a => charge(w, a)); }, onHit: discharge } },
  { id: 'stormfront', name: 'Storm Front', glaze: 'cobalt', slot: 'special', text: l => `Your special charges what it hits and everyone within ${2 + l} metres. The next hit on a charged enemy arcs to all its neighbours.`,
    hooks: { specialGlaze: 'cobalt', onHit(w, a, s, _d, l) { discharge(w, a); if (s.slot === 'special' && !a.dead && ready(w, 'storm', 1.2, a)) { charge(w, a); w.around(a.x, a.z, 2 + l, b => charge(w, b), a.id); } } } },
  { id: 'calleddown', name: 'Weather Permitting', glaze: 'cobalt', slot: 'attack', text: l => `Your finisher calls lightning down on the ${1 + l} nearest enemies for ${12 + 8 * l} damage each.`,
    hooks: { slamGlaze: 'cobalt', onSlam(w, x, z, _r, l) { if (ready(w, 'sky', 0.3)) callDown(w, x, z, 1 + l, 12 + 8 * l); } } },
  { id: 'conductor', name: 'Good Conductor', glaze: 'cobalt', slot: 'passive', text: l => `Lightning charges whatever it jumps to, every ${5 - l} seconds at most for each enemy. The next hit on it arcs to all its neighbours.`, needs: arcs,
    hooks: { onHit: discharge, scale(w, a, s, l) { if (s.kind === 'arc' && !has(a, 'charged') && ready(w, 'conduct', 5 - l, a)) soon(w, 0.02, () => charge(w, a)); return 1; } } },
  { id: 'closedcircuit', name: 'Closed Circuit', glaze: 'cobalt', slot: 'passive', text: l => `While three or more enemies are charged at once, lightning runs through all of them every 2 seconds for ${16 + 10 * l} damage each.`, needs: charges,
    hooks: { onStep(w, l) { let n = 0; for (const a of w.actors) if (!a.dead && has(a, 'charged')) n++; if (n < 3 || !ready(w, 'circuit', 2)) return; const all = w.actors.filter(a => !a.dead && has(a, 'charged'));
      all.forEach((a, i) => { const b = all[(i + 1) % all.length]!; w.emit({ e: 'arc', x0: a.x, y0: a.height * 0.6, z0: a.z, x1: b.x, y1: b.height * 0.6, z1: b.z, glaze: 'cobalt' }); }); show(w, 'cobalt.circuit', all[0]!.x, all[0]!.z, 2); for (const a of all) sting(w, a, 'cobalt', 16 + 10 * l, 0, 0, 0, 24); } } },
  { id: 'woolsocks', name: 'Wool Socks', glaze: 'cobalt', slot: 'passive', text: l => `Every ${FULL} metres you run or dash build up a spark. Your next blow lets it go at ${1 + l} enemies for ${16 + 6 * l} damage.`,
    hooks: { onStep(w) { const h = w.hero, was = w.mem.wool ?? 0; if (was >= FULL) { if (ready(w, 'wool.fx', 0.22)) show(w, 'cobalt.wool', h.x, h.z, 0.5, { id: 1, y: 1 }); return; } if (h.move.name !== 'run' && h.move.name !== 'dash') return; w.mem.wool = was + h.speed * DT; if (w.mem.wool >= FULL) show(w, 'cobalt.full', h.x, h.z, 1, { id: 1, y: 1 }); },
      onHit(w, a, _s, _d, l) { if ((w.mem.wool ?? 0) < FULL) return; w.mem.wool = 0; w.damage(a, { base: 16 + 6 * l, kind: 'arc', nx: 0, nz: 0, knock: 0, poise: 12, slot: 'passive', glaze: 'cobalt' }); arc(w, a, l, 16 + 6 * l, 6); } } },
  { id: 'groundfault', name: 'Ground Fault', glaze: 'cobalt', slot: 'passive', text: l => `A blow that hurts you goes to ground through everyone within 5 metres, for ${10 + 10 * l} damage, and leaves them charged for your next hit.`,
    hooks: { onHit: discharge, onHurt(w, s, _d, l) { if (s.kind === 'burn') return; const h = w.hero; arc(w, h, 6, 10 + 10 * l, 5); soon(w, 0.05, () => w.around(h.x, h.z, 5, a => charge(w, a))); } } },
]);
