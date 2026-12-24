// Oxblood beyond its shared fire: the flash of a burn-out, and heat round the feet of a hero who stands in flames.
import type { ContentFx } from './index.ts';

export const oxblood: ContentFx = {
  on: { fx(k, e) {
    const c = k.PAL.oxblood;
    if (e.name === 'oxblood.burnout') { k.star(e.x, e.y, e.z, 0.35 + e.r * 0.15, c, 0.07); k.fireball(e.x, e.y, e.z, e.r * 0.7, c, 10); k.embers(e.x, e.y, e.z, 14, 2.4, 3, c, 0.2, 0.9); k.light(e.x, 1.2, e.z, c.hex, 28 * e.r, 6, 0.2); return true; }
    if (e.name === 'oxblood.walker') { k.embers(e.x, 0.3, e.z, 3, 0.6, 2.2, k.HERO, 0.3, 0.7); return true; }
  } },
};
