import type { ContentFx } from './index.ts';
export const platter: ContentFx = {
  body: '#cdbf9f',
  on: {
    fx(k, e) { if (e.name !== 'platter.clang') return; k.star(e.x, e.y, e.z, 0.6, k.HERO, 0.09); k.sparks(e.x, e.y, e.z, e.nx, 0.5, e.nz, 20, 9, 0.9, k.HERO, 0.03); k.light(e.x, e.y, e.z, '#ffb060', 22, 5, 0.12); return true; },
    impact(k, e) { k.star(e.x, e.y, e.z, 0.5, k.HERO, 0.1); k.flames(e.x, e.y, e.z, e.nx, 1, e.nz, 6, 0.24, 0.3, 0.12); k.sparks(e.x, e.y, e.z, e.nx, 0.5, e.nz, 14, 7, 1.4, k.HERO, 0.03); k.light(e.x, e.y, e.z, '#ff7a24', 26, 6, 0.18); return true; },
  },
  // The thrown-back shot is enemy red, so nobody takes it for their own.
  projectile: { 'platter.back'(k, q, x, y, z, fx, fz) { k.coal(x, y, z, fx, fz, 0.24, 1, q.id); for (let i = k.every(70); i--;) k.flames(x - fx * 0.2, y, z - fz * 0.2, fx * 3, 0.5, fz * 3, 1, 0.26, 0.26, 0.06, k.DANGER); if (k.every(24)) k.light(x, y, z, '#ff3b30', 22, 5, 0.1); k.pool(x, z, 1, [0.8, 0.1, 0.04]); } },
};
