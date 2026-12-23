// Molten glass: a breath of heat at the pipe, and a hard bright burst of splinters when it breaks. The hero's view draws the bubbles.
import type { ContentFx } from './index.ts';
export const blowpipe: Record<string, ContentFx> = {
  blowpipe: {
    projectile: { 'blowpipe.bubble': null },
    on: {
      shoot(k, e) { const l = Math.hypot(e.vx, e.vz) || 1; k.embers(e.x, e.y, e.z, 3, 1, 0.8, k.HERO, 0.05, 0.4); k.smoke(e.x, e.y, e.z, e.vx / l, 0.4, e.vz / l, 0.1, 0.35, k.SMOKE, 0.35); return true; },
      impact(k, e) {
        const s = e.r, n = Math.round(9 + 11 * s); k.star(e.x, e.y, e.z, 0.35 + 0.35 * s, k.HERO, 0.1); k.sparks(e.x, e.y, e.z, 0, 0.5, 0, n, 5 + 3 * s, 3.14, k.HERO, 0.03, 0.4);
        k.chips(e.x, e.y, e.z, 0, 0.6, 0, n >> 1, 4 + 2 * s, 3.14, [0.9, 0.42, 0.12], 0.04, 1); if (s > 1) k.fireball(e.x, e.y, e.z, 0.45 * s, k.HERO, 8); k.light(e.x, e.y + 0.2, e.z, '#ff9a3c', 18 + 16 * s, 4 + 2 * s, 0.18); return true;
      },
    },
  },
};
