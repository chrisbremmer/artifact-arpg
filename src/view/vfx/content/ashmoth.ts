import type { ContentFx } from './index.ts';
export const ashmoth: ContentFx = {
  body: '#d8cdb8',
  on: { fx(k, e) {
    const ash = k.rgb('#b0a49e');
    if (e.name === 'ashmoth.land') { k.dustRing(e.x, e.z, e.r * 0.5, 12, 3.4, ash, 0.6, 0.3); k.smoke(e.x, 0.3, e.z, e.nx, 0.7, e.nz, 0.5, 0.8, ash, 0.5); k.chips(e.x, 0.2, e.z, e.nx, 0.6, e.nz, 8, 4, 1.2, k.CERAMIC, 0.05); return true; }
    if (e.name === 'ashmoth.shed') { k.sootMark(e.x, e.z, e.r, [0.03, 0.028, 0.03], 5); for (let i = 0; i < 16; i++) { const a = k.R() * 6.283, r = Math.sqrt(k.R()) * e.r * 0.85; k.smoke(e.x + Math.cos(a) * r, k.rr(0.9, 1.9), e.z + Math.sin(a) * r, 0, -1.3, 0, 0.5, 1.1, ash, 0.5); } k.embers(e.x, 1.4, e.z, 14, 1, -0.4, k.HERO, e.r * 0.7, 1.2); return true; }
    return;
  } },
  zone: { 'ashmoth.ash'(k, z) {
    const left = Math.min(1, (z.life - z.t) / 0.8, z.t / 0.25 + 0.2), ash = k.rgb('#b8aca6'); if (left <= 0) return; k.shadow(z.x, z.z, z.r, 0.45 * left);
    for (let i = k.every(24 * left); i--;) { const a = k.R() * 6.283, r = Math.sqrt(k.R()) * z.r * 0.92; k.smoke(z.x + Math.cos(a) * r, k.rr(0.1, 0.7), z.z + Math.sin(a) * r, -Math.sin(a) * 0.5, 0.18, Math.cos(a) * 0.5, k.rr(0.6, 1), 1.4, ash, 0.8); }
    if (k.every(7)) { const a = k.R() * 6.283, r = Math.sqrt(k.R()) * z.r; k.embers(z.x + Math.cos(a) * r, 0.2, z.z + Math.sin(a) * r, 1, 0.3, 0.6, k.HERO, 0.1, 1); }
  } },
};
