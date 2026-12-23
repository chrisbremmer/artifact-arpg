import type { ContentFx } from './index.ts';
/** The note hangs in the air as pale dust, and settles on whoever hears it. */
export const bellwarden: ContentFx = {
  body: '#8a8a56',
  on: { fx(k, e) {
    if (e.name === 'bellwarden.heard') { k.sparks(e.x, e.y, e.z, 0, 1, 0, 8, 4, 1.2, k.HERO, 0.028, 0.4); k.motes(e.x, e.y * 0.6, e.z, 8, e.r + 0.5, 1, k.HERO, 0.5); return true; }
    k.star(e.x, e.y, e.z, 1.1, k.DANGER, 0.14); k.dustRing(e.x, e.z, e.r, 18, 5, k.DUST, 0.5, 0.26); k.light(e.x, 1.2, e.z, '#ff8a4a', 40, 7, 0.3); return true;
  }, shoot: () => true },
  projectile: { 'bellwarden.ring': (k, q) => { const n = Math.min(4, k.every(26 + q.radius * 8)); for (let i = 0; i < n; i++) { const a = k.R() * 6.283, x = q.x + Math.sin(a) * q.radius, z = q.z + Math.cos(a) * q.radius; k.smoke(x, 0.12, z, Math.sin(a) * 2, 0.7, Math.cos(a) * 2, 0.17, 0.4, k.DUST, 0.45); } } },
};
