// The stone wheel: grit where it bites stone, a ring of light when it is met cleanly. The hero's view draws the wheel itself.
import type { ContentFx } from './index.ts';
export const wheel: Record<string, ContentFx> = {
  wheel: {
    projectile: { wheel: null },
    on: {
      shoot: () => true,
      impact(k, e) {
        if (e.def === 'wheel.catch') { if (e.r > 0.9) { k.star(e.x, e.y, e.z, 0.7, k.HERO, 0.12); k.sparks(e.x, e.y, e.z, e.nx, 0.4, e.nz, 14, 7, 1.4, k.HERO, 0.028, 0.3); k.ringMark(e.x, e.z, 1.3, k.HERO, 0.22, 0.8); k.light(e.x, e.y + 0.3, e.z, '#ffa040', 26, 6, 0.16); } return true; }
        if (e.nx === 0 && e.nz === 0) { k.dustRing(e.x, e.z, 0.5, 14, 3, k.DUST, 0.6, 0.35); k.crackMark(e.x, e.z, 1, k.SLATE, 0.6, 3); k.chips(e.x, 0.1, e.z, 0, 1, 0, 10, 4, 1.2, k.SLATE, 0.05); return true; }
        k.sparks(e.x, e.y, e.z, e.nx, 0.35, e.nz, 12, 8, 1, k.HERO, 0.026, 0.3); k.chips(e.x, e.y, e.z, e.nx, 0.6, e.nz, 7, 4.5, 0.9, k.SLATE, 0.05); return true;
      },
    },
  },
};
