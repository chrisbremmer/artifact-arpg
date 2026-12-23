// Oxblood burns: Scorch, fire on the floor, explosions.
import { has } from '../world.ts';
import { owns, type BoonDef } from './kit.ts';

export const oxblood: BoonDef[] = [
  { id: 'slowburn', name: 'Slow Burn', glaze: 'oxblood', slot: 'attack', text: l => `Your attacks add ${1 + l} Scorch. Scorched enemies burn for as long as you keep hitting them.`,
    hooks: { swingGlaze: 'oxblood', onHit(w, a, s, _d, l) { if (s.slot === 'attack') w.status(a, 'scorch', 1 + l); } } },
  { id: 'hotfoot', name: 'Hot Foot', glaze: 'oxblood', slot: 'dash', text: l => `Your dash leaves fire behind for ${2 + l} seconds. Fire bakes wet clay hard.`,
    hooks: { dashGlaze: 'oxblood', onDashStep(w, l) { const h = w.hero, k = Math.floor((h.move.t / h.move.dur) * 4); if (w.ctl.fired !== h.move.n * 10 + k) { w.ctl.fired = h.move.n * 10 + k; w.zone('fire', h.x, h.z, 0.95, 2 + l); } } } },
  { id: 'flashover', name: 'Flashover', glaze: 'oxblood', slot: 'passive', text: l => `Scorched enemies explode when they break, for ${20 + 12 * l} damage, and set their neighbours burning.`,
    needs: w => owns(w, 'slowburn', 'hotfoot'), // useless without a source of Scorch
    hooks: { onKill(w, a, _s, l) { if (!has(a, 'scorch')) return; w.emit({ e: 'slam', x: a.x, z: a.z, r: 2.6, hostile: false, glaze: 'oxblood' }); w.around(a.x, a.z, 2.6, b => w.status(b, 'scorch', 3), a.id); w.blast(a.x, a.z, 2.6, { base: 20 + 12 * l, kind: 'slam', knock: 9, poise: 20, slot: 'passive', glaze: 'oxblood' }, a.id); } } },
];
