// The floor's own dangers, shared by every biome: vents, spilled and molten glaze. Also the hero getting up again.
import type { ContentFx } from './index.ts';

const GLAZES = ['#8a2f7a', '#1f8f5a', '#b8862a'] as const;
export const floor: Record<string, ContentFx> = {
  vent: { on: { fx(k, e) {
    if (e.name === 'vent.warn') { for (let i = 0; i < 6; i++) k.smoke(e.x + k.rr(-0.5, 0.5), 0.1, e.z + k.rr(-0.5, 0.5), 0, k.rr(0.8, 1.8), 0, 0.2, 0.8, k.SMOKE, 0.5); k.embers(e.x, 0.1, e.z, 8, 0.5, 1.6, k.HERO, e.r * 0.5); return true; }
    k.fireball(e.x, 0.4, e.z, e.r * 0.8, k.HERO, 14); k.flames(e.x, 0.3, e.z, 0, 7.5, 0, 26, 0.42, 0.5, e.r * 0.55); k.embers(e.x, 0.6, e.z, 34, 1.8, 5, k.HERO, e.r * 0.5, 1.7); k.sootMark(e.x, e.z, e.r * 1.1, undefined, 4); k.ringMark(e.x, e.z, e.r * 1.5, k.HERO, 0.32, 0.7); k.light(e.x, 1.4, e.z, '#ff8a2a', 85, 10, 0.5); return true;
  } } },
  slick: { on: { zone(k, e) { k.drops(e.x, 0.2, e.z, 0, 1, 0.3, 30, 4.5, 3.14, 0.06, k.rgb(GLAZES[Math.floor(k.R() * 3)]!)); return true; } } },
  molten: {
    on: { zone(k, e) { k.drops(e.x, 0.15, e.z, 0, 0.9, 0.3, 14, 3.5, 3.14, 0.05, k.HERO.mid); k.embers(e.x, 0.1, e.z, 10, 1.2, 1.6, k.HERO, e.r * 0.5); k.light(e.x, 0.6, e.z, '#ff8a2a', 26, 6, 0.3); return true; } },
    zone: { molten(k, z) { if (z.life - z.t < 0.3) return; if (k.every(5 * z.r)) k.embers(z.x, 0.1, z.z, 1, 0.5, 1.3, k.HERO, z.r * 0.6, 1.1); if (k.every(9)) k.light(z.x, 0.5, z.z, '#ff8434', 13 * k.rr(0.85, 1.1), 4.5, 0.24); } },
  },
  revive: { on: { fx(k, e) { k.fireball(e.x, 1, e.z, 1.2, k.HERO, 20); k.flakes(e.x, 1.1, e.z, 60, 6, 4, 0.4); k.ringMark(e.x, e.z, 4.5, k.PAL.lustre, 0.6, 1); k.light(e.x, 1.5, e.z, '#ffc64a', 110, 13, 0.8); return true; } } },
};
