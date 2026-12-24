import type { ContentFx } from './index.ts';
export const firedog: ContentFx = {
  body: '#9a5f47',
  on: { fx(k, e) {
    if (e.name === 'firedog.clang') { k.star(e.x, e.y, e.z, 0.85, k.HERO, 0.12); k.sparks(e.x, e.y, e.z, e.nx, 0.4, e.nz, 34, 11, 1.1, k.HERO, 0.035); k.light(e.x, e.y, e.z, '#ffd090', 40, 7, 0.16); return true; }
    if (e.name === 'firedog.cut') { for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.2 * -e.r, s = Math.sin(a), c = Math.cos(a), x = e.nx * c + e.nz * s, z = e.nz * c - e.nx * s, ox = e.x - e.nx * 1.4 + x * 2.2, oz = e.z - e.nz * 1.4 + z * 2.2; k.sparks(ox, 0.9, oz, z * -e.r, 0.2, -x * -e.r, 4, 6, 0.6, k.HERO, 0.03); k.flames(ox, 0.9, oz, z * -e.r * 2, 0.6, -x * -e.r * 2, 1, 0.2, 0.22, 0.08); } k.light(e.x, 1, e.z, '#ff7a24', 18, 5, 0.12); return true; }
    if (e.name === 'firedog.thrust') { k.sparks(e.x, e.y, e.z, e.nx, 0.05, e.nz, 26, 13, 0.25, k.HERO, 0.035); k.flames(e.x + e.nx, e.y, e.z + e.nz, e.nx * 5, 0.3, e.nz * 5, 6, 0.24, 0.24, 0.1); k.light(e.x + e.nx, e.y, e.z + e.nz, '#ff7a24', 26, 6, 0.14); return true; }
    return;
  } },
};
