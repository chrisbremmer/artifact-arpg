// Celadon: a web of fine cracks, a clear ring, and pale green sherds. Small and cold, so the hero's fire stays the brightest thing.
import type { ContentFx, FxKit, Pal } from './index.ts';

const SHERDS = ['#7fd6b0', '#a9e6cb', '#5fb893'] as const;
/** On the floor it is a leaf green, so that it is never taken for the hero's own ring. */
let leaf: Pal | null = null; const floor = (k: FxKit) => (leaf ??= k.pal('#c4e89a', '#6fae58', '#2f5a34'));
export const celadon: ContentFx = {
  on: {
    fx(k, e) {
      const c = k.PAL.celadon;
      if (e.name === 'celadon.shatter') {
        const big = e.r > 1.5; k.star(e.x, e.y, e.z, big ? 0.8 : 0.5, c, 0.09); k.chips(e.x, e.y, e.z, 0.7, 0.5, 0.7, big ? 16 : 7, 6, 3.14, c.mid, 0.075, 0.1); k.sparks(e.x, e.y, e.z, 0.7, 0.3, 0.7, big ? 12 : 6, 9, 3.14, c, 0.026, 0.3);
        if (big) { k.crackMark(e.x, e.z, e.r, k.rgb('#8fd07a', 0.6), 0.2, 2); k.light(e.x, 1, e.z, c.hex, 20, 5, 0.16); } return true;
      }
      if (e.name === 'celadon.fault') { k.crackMark(e.x, e.z, e.r * 1.25, k.rgb('#b98a4a', 0.9), 0.3, 3); k.dustRing(e.x, e.z, 0.8, 5, 2, k.DUST, 0.55, 0.24); k.chips(e.x, 0.1, e.z, e.nx * 0.4, 1, e.nz * 0.4, 8, 6, 0.8, k.SLATE, 0.1, 0.15); k.sparks(e.x, 0.1, e.z, e.nx, 0.9, e.nz, 5, 6, 0.8, c, 0.024, 0.3); return true; }
      if (e.name === 'celadon.ring') { k.ringMark(e.x, e.z, e.r * 0.85, floor(k), 0.36, 0.1); return true; }
      if (e.name === 'celadon.last') { k.motes(e.x, e.y, e.z, 14, 1.2, 1, c, 0.16); k.chips(e.x, e.y, e.z, 0.6, 1, 0.6, 14, 7, 3.14, c.mid, 0.09, 0.1); return true; }
    },
    shoot() { return true; },
    zone(k, e) { k.crackMark(e.x, e.z, e.r, k.rgb('#8fd07a', 0.8), 0.15, 4.5); return true; },
  },
  projectile: { 'celadon.sherd'(k, q, x, y, z, fx, fz) { k.sherd(x, y, z, q.t * 21, q.id + q.t * 13, 0.6, 0.34, SHERDS[q.id % 3]!); if (k.every(30)) k.sparks(x, y, z, -fx, 0.1, -fz, 1, 2, 0.4, k.PAL.celadon, 0.02, 0.2); } },
  zone: { 'celadon.floor'(k, z) {
    const left = Math.min(1, (z.life - z.t) * 1.5, z.t * 5); k.pool(z.x, z.z, z.r * 1.15, [0.08 * left, 0.18 * left, 0.07 * left]);
    if (k.every(5)) { const a = k.R() * 6.28, d = z.r * Math.sqrt(k.R()); k.sparks(z.x + Math.sin(a) * d, 0.05, z.z + Math.cos(a) * d, 0.1, 1, 0.1, 2, 2.4, 0.8, k.PAL.celadon, 0.018, 0.3); }
  } },
};
