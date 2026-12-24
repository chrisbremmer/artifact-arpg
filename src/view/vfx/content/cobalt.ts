// Cobalt beyond its arcs: bolts from above and small sparks over the hero's shell.
import type { ContentFx } from './index.ts';

export const cobalt: ContentFx = {
  on: { fx(k, e) {
    const c = k.PAL.cobalt;
    switch (e.name) {
      case 'cobalt.strike': k.bolt(e.x + k.rr(-0.8, 0.8), 6.5, e.z + k.rr(-0.8, 0.8), e.x, 0.1, e.z, 0.13, 0.2, c, 3); k.star(e.x, 0.6, e.z, 0.7, c, 0.09); k.sparks(e.x, 0.2, e.z, 0.7, 0.8, 0.7, 12, 7, 3.14, c, 0.026, 0.35); k.ringMark(e.x, e.z, 1.1, c, 0.22, 0.3); k.light(e.x, 1.6, e.z, c.hex, 34, 6, 0.16); return true;
      case 'cobalt.circuit': k.light(e.x, 1.5, e.z, c.hex, 50, 9, 0.25); return true;
      case 'cobalt.full': k.motes(e.x, 1, e.z, 14, 1.2, 1, c, 0.2); return true;
      case 'cobalt.wool': { const a = k.R() * 6.28, y = k.rr(0.2, 1.1); k.bolt(e.x + Math.sin(a) * 0.4, y, e.z + Math.cos(a) * 0.4, e.x + Math.sin(a + 1.4) * 0.45, y + k.rr(-0.3, 0.3), e.z + Math.cos(a + 1.4) * 0.45, 0.025, 0.12, c, 0); return true; }
    }
  } },
};
