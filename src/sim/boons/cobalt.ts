// Cobalt arcs: lightning that jumps, and charged enemies.
import { has } from '../world.ts';
import { arc, pct, type BoonDef } from './kit.ts';

export const cobalt: BoonDef[] = [
  { id: 'livewire', name: 'Live Wire', glaze: 'cobalt', slot: 'attack', text: l => `Your attacks arc to ${1 + l} nearby enemies for ${pct(0.45)} of the damage.`,
    hooks: { swingGlaze: 'cobalt', onHit(w, a, s, d, l) { if (s.slot === 'attack') arc(w, a, 1 + l, d * 0.45); } } },
  { id: 'lightningrod', name: 'Lightning Rod', glaze: 'cobalt', slot: 'ember', text: l => `While your Ember is lodged in an enemy, it strikes ${1 + l} others every half second.`,
    hooks: { onStep(w, l) { for (const a of w.actors) if (a.embered && !a.dead) { a.ai.rod = (a.ai.rod ?? 0.25) - 1 / 120; if (a.ai.rod <= 0) { a.ai.rod = 0.5; arc(w, a, 1 + l, 11, 6); } } } } },
  { id: 'staticcling', name: 'Static Cling', glaze: 'cobalt', slot: 'dash', text: l => `Dashing past enemies charges them. The next hit on a charged enemy deals ${18 + 10 * l} extra and arcs to everyone near it.`,
    hooks: { dashGlaze: 'cobalt', onDashStep(w) { w.around(w.hero.x, w.hero.z, 1.5, a => { if (!has(a, 'charged')) w.status(a, 'charged', 1, 6); }); },
      onHit(w, a, _s, _d, l) { const c = has(a, 'charged'); if (!c) return; a.statuses = a.statuses.filter(q => q !== c); w.damage(a, { base: 18 + 10 * l, kind: 'arc', nx: 0, nz: 0, knock: 0, poise: 15, slot: 'passive', glaze: 'cobalt' }); arc(w, a, 6, 10 + 6 * l, 4.5); } } },
];
