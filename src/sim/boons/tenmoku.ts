// Tenmoku is weight: pulls, throws and staggers.
import { pct, type BoonDef } from './kit.ts';

export const tenmoku: BoonDef[] = [
  { id: 'deadweight', name: 'Dead Weight', glaze: 'tenmoku', slot: 'attack', text: l => `Your third hit drags enemies in, then lands ${pct(0.35 + 0.15 * l)} wider.`,
    hooks: { slamGlaze: 'tenmoku', onGain(w, l) { w.mods.slamR = 1.35 + 0.15 * l; }, onSlam(w, x, z, r) { w.around(x, z, r + 2.2, (a, nx, nz, d) => { if (d > 0.8) { const m = Math.min(d - 0.6, 1.5) * Math.min(1, 130 / a.mass); a.x -= nx * m; a.z -= nz * m; } }); } } },
  { id: 'backwall', name: 'Mind the Wall', glaze: 'tenmoku', slot: 'special', text: l => `Your crescent throws enemies much further. Anything thrown into a wall, a pot or another enemy takes ${pct(0.6 + 0.4 * l)} more damage.`,
    hooks: { specialGlaze: 'tenmoku', onGain(w, l) { w.mods.collide = 1.6 + 0.4 * l; }, onHit(_w, a, s, _d, l) { if (s.slot === 'special') { a.kx += s.nx * (4 + 2 * l); a.kz += s.nz * (4 + 2 * l); a.thrown = 0.5; } } } },
  { id: 'castiron', name: 'Cast Iron', glaze: 'tenmoku', slot: 'passive', text: () => `Gain 25 integrity. When you stagger an enemy, a shockwave staggers the ones around it.`,
    hooks: { onGain(w) { w.hero.maxHp += 25; w.heal(25); }, onStagger(w, a, l) { if ((a.ai.iron ?? -9) > w.time - 1) return; w.emit({ e: 'slam', x: a.x, z: a.z, r: 2.3, hostile: false, glaze: 'tenmoku' }); w.around(a.x, a.z, 2.3, (b, nx, nz) => { b.ai.iron = w.time; w.damage(b, { base: 8 + 5 * l, kind: 'slam', nx, nz, knock: 6, poise: 22, slot: 'passive', glaze: 'tenmoku' }); }, a.id); } } },
];
