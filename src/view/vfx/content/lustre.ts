// Lustre: gold leaf, a thin bright seam, and a disc that skips like a flat stone.
import type { ContentFx } from './index.ts';

export const lustre: ContentFx = {
  on: {
    fx(k, e) {
      const c = k.PAL.lustre;
      switch (e.name) {
        case 'lustre.call': k.star(e.x, e.y + 0.2, e.z, 0.3, c, 0.12); return true;
        case 'lustre.spill': k.flakes(e.x, e.y, e.z, 4, 2.4, 2.4); return true;
        case 'lustre.seam': k.star(e.x, e.y, e.z, 0.5, c, 0.14); k.motes(e.x, e.y, e.z, 9, 0.9, 1, c, 0.2); return true;
        case 'lustre.glint': k.star(e.x + k.rr(-0.25, 0.25), e.y, e.z + k.rr(-0.25, 0.25), 0.3, c, 0.16); return true;
        case 'lustre.tear': k.star(e.x, e.y, e.z, 0.85, c, 0.1); k.flakes(e.x, e.y, e.z, 16, 4.5, 3); k.sparks(e.x, e.y, e.z, 0.6, 0.8, 0.6, 14, 8, 3.14, c, 0.03, 0.35); k.light(e.x, 1, e.z, c.hex, 22, 5, 0.18); return true;
        case 'lustre.fill': k.flakes(e.x, 1, e.z, 3, 0.8, 1.4, 0.35); return true;
        case 'lustre.clean': k.flakes(e.x, 1.3, e.z, 14, 1.6, 2.6, 0.3); k.ringMark(e.x, e.z, 1.4, c, 0.45, 0.2); return true;
        case 'lustre.lost': k.flakes(e.x, 1.1, e.z, 12, 4, 1.5, 0.3); return true;
        case 'lustre.paid': k.flakes(e.x, 1.1, e.z, 60, 6, 4, 0.4); k.ringMark(e.x, e.z, e.r, c, 0.6, 0.8); k.star(e.x, 1.2, e.z, 1.3, c, 0.16); k.light(e.x, 1.5, e.z, c.hex, 90, 11, 0.7); return true;
      }
    },
    shoot() { return true; },
  },
  projectile: { 'lustre.disc'(k, q, x, y, z) { k.sherd(x, y, z, 0.15, q.t * 30, 0.1, 0.42, '#ffc64a'); if (k.every(70)) k.embers(x, y, z, 1, 0.3, 0.2, k.PAL.lustre, 0.04, 0.35); } },
  zone: { 'lustre.pool'(k, z) { const left = Math.min(1, z.t * 4, (z.life - z.t) * 1.5); k.pool(z.x, z.z, z.r * 1.25, [0.62 * left, 0.32 * left, 0.05 * left]); k.pool(z.x, z.z, z.r * 0.7, [0.5 * left, 0.3 * left, 0.07 * left]); if (k.every(6)) k.flakes(z.x, 0.1, z.z, 1, 0.5, 1.6, z.r * 0.6); if (k.every(5)) k.embers(z.x, 0.1, z.z, 1, 0.4, 1.4, k.HERO, z.r * 0.6, 0.8); if (k.every(6)) k.light(z.x, 0.5, z.z, '#ffb040', 10, 4, 0.25); } },
};
