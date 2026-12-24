import type { ContentFx } from './index.ts';
export const conewarden: ContentFx = {
  body: '#b99a7c',
  on: {
    shoot() { return true; },
    fx(k, e) { if (e.name !== 'conewarden.push') return; k.dustRing(e.x, e.z, 0.7, 18, 6, k.DUST, 0.6, 0.3); k.ringMark(e.x, e.z, e.r, k.DANGER, 0.35, 0.4); k.sparks(e.x, 0.3, e.z, 0, 0.4, 0, 22, 8, 3.14, k.HERO, 0.03); k.light(e.x, 0.8, e.z, '#ff7a24', 26, 6, 0.18); return true; },
    // A gout of kiln fire straight up through the floor.
    impact(k, e) { for (let i = 0; i < 3; i++) k.flames(e.x, 0.1 + i * 0.35, e.z, 0, 5 + i * 2, 0, 5, 0.42 - i * 0.07, 0.42, 0.22); k.fireball(e.x, 0.35, e.z, e.r * 0.6, k.HERO, 5); k.embers(e.x, 0.3, e.z, 9, 2, 4.5, k.HERO, 0.4, 0.8); k.chips(e.x, 0.1, e.z, 0, 1, 0, 7, 6, 0.9, k.SLATE, 0.08, 0.6); k.crackMark(e.x, e.z, e.r * 0.9, [0.9, 0.24, 0.05], 0.8, 1.6); k.light(e.x, 0.8, e.z, '#ff7a24', 30, 6, 0.28); return true; },
  },
  projectile: { 'conewarden.spot'(k, q, x, _y, z) { if (q.t < 0) return; const u = q.t / q.life; for (let i = k.every(6 + 26 * u * u); i--;) k.embers(x + k.rr(-0.7, 0.7) * q.radius, 0.05, z + k.rr(-0.7, 0.7) * q.radius, 1, 0.3, 1 + 2.5 * u, k.HERO, 0.1, 0.5); } },
};
