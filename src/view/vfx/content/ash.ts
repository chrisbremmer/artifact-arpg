// Ash: a pale figure that hangs where the hero was, then falls apart. Grey and soft, never brighter than the hero.
import type { ContentFx } from './index.ts';

export const ash: ContentFx = {
  on: {
    fx(k, e) {
      const c = k.PAL.ash, grey = k.rgb('#a59f97', 0.55);
      switch (e.name) {
        case 'ash.strike': k.dustRing(e.x, e.z, e.r, 9, e.r * 3, grey, 0.5, 0.28); k.sparks(e.x, 0.9, e.z, 0.6, 0.3, 0.6, 10, 8, 3.14, c, 0.024, 0.28); k.chips(e.x, 0.7, e.z, 0.6, 0.6, 0.6, 8, 5, 3.14, grey, 0.06); k.ringMark(e.x, e.z, e.r * 1.1, c, 0.26, 0.05); return true;
        case 'ash.miss': for (let i = 0; i < 6; i++) k.smoke(e.x + k.rr(-0.2, 0.2), 0.3 + i * 0.28, e.z + k.rr(-0.2, 0.2), e.nx * k.rr(1.5, 3), 0.2, e.nz * k.rr(1.5, 3), 0.2, 0.45, grey, 0.45); k.embers(e.x, 1, e.z, 14, 2, 1, c, 0.3, 0.6); return true;
        case 'ash.close': k.motes(e.x, 1.1, e.z, 20, 1.5, 1, c, 0.22); k.ringMark(e.x, e.z, 1.6, c, 0.3, 0.3); return true;
        case 'ash.ready': k.motes(e.x, 1.1, e.z, 8, 0.9, 1, c, 0.3); return true;
      }
    },
    zone(k, e) { if (e.def === 'ash.cloud') for (let i = 0; i < 6; i++) { const a = i * 1.05; k.smoke(e.x + Math.sin(a) * e.r * 0.5, 0.25, e.z + Math.cos(a) * e.r * 0.5, Math.sin(a) * 1.4, 0.2, Math.cos(a) * 1.4, 0.4, 1, k.rgb('#a59f97', 0.45), 0.4); } return true; },
  },
  zone: {
    /** The figure: five puffs a frame or two apart, legs to head, gathering as the strike comes. */
    'ash.image'(k, z) { const t = z.t / z.life, grey = k.rgb('#e4ddd2', 1.1); for (let i = k.every(95); i--;) { const y = k.rr(0.15, 1.75), w = y > 1.45 ? 0.08 : y > 0.8 ? 0.24 : 0.14; k.smoke(z.x + k.rr(-w, w), y, z.z + k.rr(-w, w), 0, 0.15, 0, 0.15 + 0.04 * t, 0.3, grey, 0.85, 1.2); } if (k.every(18)) k.embers(z.x, k.rr(0.3, 1.6), z.z, 1, 0.3, 0.4, k.PAL.ash, 0.2, 0.4); },
    /** Low and ragged, so feet and warnings stay visible. */
    'ash.cloud'(k, z) { const left = Math.min(1, z.t * 4, (z.life - z.t) * 2); k.pool(z.x, z.z, z.r * 1.2, [0.13 * left, 0.12 * left, 0.115 * left]); if (z.life - z.t < 0.4) return; const grey = k.rgb('#bdb6ac', 0.9); for (let i = k.every(8 * z.r); i--;) { const a = k.R() * 6.28, d = z.r * Math.sqrt(k.R()); k.smoke(z.x + Math.sin(a) * d, k.rr(0.1, 0.45), z.z + Math.cos(a) * d, Math.cos(a) * 0.5, 0.06, -Math.sin(a) * 0.5, 0.38, 1.2, grey, 0.5, 1.9); } if (k.every(3)) k.embers(z.x, 0.4, z.z, 1, 0.5, 0.5, k.PAL.ash, z.r * 0.6, 1.2); },
  },
};
