// The Kneader throws wet clay about: bands of it burst up as its pounding runs out through the floor, and steam pours off when fire catches its skin.
import type { ContentFx, FxKit } from './index.ts';
/** Clay bursting up in a circle between two radii. */
function band(k: FxKit, x: number, z: number, r0: number, r1: number, n: number, up: number) {
  for (let i = 0; i < n; i++) { const a = ((i + k.R() * 0.8) / n) * 6.2832, r = k.rr(r0, r1), s = Math.sin(a), c = Math.cos(a), X = x + s * r, Z = z + c * r; k.drops(X, 0.1, Z, s * 0.35, 1, c * 0.35, 3, up * k.rr(0.6, 1.2), 0.5, 0.07); if (i % 2) k.smoke(X, 0.15, Z, s * 1.2, k.rr(0.8, 1.8), c * 1.2, 0.34, 0.7, k.DUST, 0.6); if (i % 3 === 0) k.chips(X, 0.1, Z, s, 1.1, c, 2, up, 0.6, k.CLAY, 0.09); }
}
export const kneader: ContentFx = {
  body: '#6b625a',
  on: {
    fx(k, e) {
      if (e.name === 'kneader.band') { band(k, e.x, e.z, e.r - 1, e.r + 1, Math.round(9 + e.r * 3.2), 4.2); k.light(e.x, 1, e.z, '#ff8a3a', 22, e.r + 3, 0.2); return true; }
      if (e.name === 'kneader.fist') { band(k, e.x, e.z, 0.1, e.r, 12, 5.5); k.dustRing(e.x, e.z, 0.7, 10, 4, k.DUST, 0.5, 0.4); k.clayMark(e.x, e.z, 1.2, 5); k.light(e.x, 1, e.z, '#ff8a3a', 26, 5, 0.18); return true; }
      if (e.name === 'kneader.wall') { k.dustRing(e.x, e.z, 1.6, 14, 4, k.DUST, 0.75, 0.5); k.chips(e.x, 1.4, e.z, -e.nx, 0.5, -e.nz, 26, 7, 1, k.SLATE, 0.12); k.drops(e.x, 1.2, e.z, -e.nx, 0.6, -e.nz, 22, 6, 1.1, 0.08); k.clayMark(e.x - e.nx, e.z - e.nz, 1.6, 9); return true; }
      if (e.name === 'kneader.bake') { for (let i = 0; i < 22; i++) { const a = k.R() * 6.2832, r = k.rr(0.6, 1.4); k.smoke(e.x + Math.sin(a) * r, k.rr(0.3, 2.8), e.z + Math.cos(a) * r, Math.sin(a) * 1.6, k.rr(1.2, 3.2), Math.cos(a) * 1.6, 0.5, 1.1, k.PALE, 0.5); } k.fireball(e.x, 1.5, e.z, 1.1, k.HERO, 12); k.embers(e.x, 1.6, e.z, 40, 3, 2.6); k.light(e.x, 2, e.z, '#ff8a2a', 70, 9, 0.5); return true; }
    },
    boss(k, e, w) {
      const a = w.actors.find(o => o.id === e.id), x = a?.x ?? 0, z = a?.z ?? 0;
      if (e.stage === 'enter') { band(k, x, z, 0.8, 2, 16, 3.4); k.clayMark(x, z, 2.6, 12); }
      else if (e.stage === 'phase') { band(k, x, z, 1.2, 2.4, 20, 4.6); k.fireball(x, 1.9, z, 1.4, k.HERO, 16); k.embers(x, 2, z, 60, 4, 3); k.ringMark(x, z, 6, k.HERO, 0.7, 0.5); k.light(x, 2.2, z, '#ff8a2a', 90, 12, 0.7); }
      return true;
    },
    death(k, { x, z }) { band(k, x, z, 0.5, 2.8, 34, 6.2); k.fireball(x, 1.8, z, 2.2, k.HERO, 26); k.embers(x, 1.8, z, 120, 6, 4, k.HERO, 0.8, 2.6); k.ringMark(x, z, 9, k.HERO, 1.1, 0.8); k.dustRing(x, z, 2.4, 22, 6, k.DUST, 0.8, 0.6); k.clayMark(x, z, 3.2, 30); k.light(x, 2, z, '#ff9a3a', 140, 16, 1); },
  },
};
