import type { ContentFx } from './index.ts';
const RUN = 15; // as in sim/enemies/ladler.ts
/** The stream falls from the spout for as long as its front is still running. */
export const ladler: ContentFx = {
  body: '#8d87a3',
  on: { fx(k, e) {
    if (e.name === 'ladler.swing') { k.dustRing(e.x, e.z, e.r * 0.7, 20, 4.5, k.DUST, 0.5, 0.26); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; k.drops(e.x + Math.sin(a) * 0.9, e.y, e.z + Math.cos(a) * 0.9, Math.cos(a) + Math.sin(a) * 0.6, 0.2, Math.cos(a) * 0.6 - Math.sin(a), 2, 5, 0.3, 0.05, k.HERO.mid); } k.embers(e.x, e.y, e.z, 16, 4, 1.4, k.HERO, 0.8); k.light(e.x, 1.1, e.z, '#ff8a2a', 34, 6, 0.25); return true; }
    k.drops(e.x, e.y, e.z, e.nx, 0.2, e.nz, 20, 4, 0.5, 0.075, k.HERO.mid); k.sparks(e.x, 0.2, e.z, e.nx, 0.6, e.nz, 14, 6, 1.4, k.HERO, 0.03); k.light(e.x, 0.9, e.z, '#ff8a2a', 45, 7, 0.45); return true;
  }, shoot: () => true, impact: () => true },
  projectile: { 'ladler.pour': (k, q, x, _y, z, fx, fz) => {
    const sx = x - fx * RUN * q.t, sz = z - fz * RUN * q.t; for (let n = k.every(70); n > 0; n--) k.drops(sx + k.rr(-0.05, 0.05), k.rr(0.3, 1.05), sz + k.rr(-0.05, 0.05), fx * 0.5, -1, fz * 0.5, 1, 2.5, 0.12, 0.09, k.HERO.mid);
    for (let n = k.every(60); n > 0; n--) k.drops(x + k.rr(-0.4, 0.4), 0.12, z + k.rr(-0.4, 0.4), fx, 0.7, fz, 1, 4, 0.9, 0.06, k.HERO.mid);
    if (k.every(30)) { k.smoke(x, 0.2, z, 0, 1.4, 0, 0.22, 0.5, k.SMOKE, 0.4); k.embers(x, 0.15, z, 2, 1.6, 2, k.HERO, 0.4); } k.pool(x, z, 1.1, [1.1, 0.42, 0.1]);
  } },
};
