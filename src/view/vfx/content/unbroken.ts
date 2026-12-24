// The Unbroken is clean: white chips, cold dust and straight lines, and nothing burns until its face is gone. Then it is the kiln itself.
import type { ContentFx, FxKit } from './index.ts';
const COLD = '#cfdcff';
/** Porcelain dust leaping up along a line that was just cut into the floor. */
function cut(k: FxKit, x: number, z: number, nx: number, nz: number, len: number, w: number) {
  const n = Math.ceil(len * 2.4); for (let i = 0; i < n; i++) { const d = ((i + k.R()) / n) * len, o = k.rr(-w, w), X = x + nx * d + nz * o, Z = z + nz * d - nx * o; k.chips(X, 0.1, Z, nx * 0.3, 1, nz * 0.3, 1, 4.2, 0.4, k.CERAMIC, 0.05); if (i % 3 === 0) k.smoke(X, 0.12, Z, nx * 1.4, k.rr(0.5, 1.3), nz * 1.4, 0.26, 0.6, k.PALE, 0.4); }
}
export const unbroken: ContentFx = {
  body: '#e6e8ec',
  on: {
    // The fire is out of the door it was shut behind. What is left is sparks, for a long time.
    cleared(k, _e, w) { const h = w.hero, m = w.room.moon, x = (h.x + m.x) / 2, z = (h.z + m.z) / 2; k.embers(x, 0.4, z, 110, 1.4, 3, k.HERO, 6, 6); k.light(x, 3.2, z, '#ffb25a', 150, 22, 5); return true; },
    fx(k, e) {
      switch (e.name) {
        case 'unbroken.lunge': k.dustRing(e.x, e.z, 0.8, 14, 6, k.PALE, 0.55, 0.4); cut(k, e.x, e.z, e.nx, e.nz, e.r, 0.5); return true;
        case 'unbroken.bar': cut(k, e.x, e.z, e.nx, e.nz, e.r, 0.6); k.light(e.x + e.nx * e.r / 2, 0.8, e.z + e.nz * e.r / 2, COLD, 26, 8, 0.16); return true;
        case 'unbroken.shard': cut(k, e.x, e.z, e.nx, e.nz, e.r, 0.25); k.chips(e.x + e.nx * e.r, 0.8, e.z + e.nz * e.r, -e.nx, 0.7, -e.nz, 12, 5, 1, k.CERAMIC, 0.08); return true;
        case 'unbroken.land': k.dustRing(e.x, e.z, 1.2, 22, 7, k.PALE, 0.7, 0.5); k.crackMark(e.x, e.z, e.r * 0.9, k.SLATE, 1, 6); k.light(e.x, 1, e.z, COLD, 50, 9, 0.25); return true;
        case 'unbroken.wall': k.chips(e.x, 1.4, e.z, -e.nx, 0.5, -e.nz, 24, 6, 1, k.SLATE, 0.1); k.dustRing(e.x, e.z, 0.8, 10, 4, k.DUST, 0.6, 0.4); k.star(e.x, 1.5, e.z, 1.4, k.HERO, 0.16); return true;
        case 'unbroken.wait': k.star(e.x + e.nx * 0.5, 2.6, e.z + e.nz * 0.5, 1.5, k.pal('#ffffff', COLD, '#5f7ac8'), 0.35); k.light(e.x, 2.2, e.z, COLD, 34, 6, 0.35); return true;
        case 'unbroken.answer': for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832, s = Math.sin(a), c = Math.cos(a); k.smoke(e.x + s * 1.8, 0.5, e.z + c * 1.8, s * 7 + c * 3, 0.8, c * 7 - s * 3, 0.3, 0.4, k.PALE, 0.45); k.chips(e.x + s * e.r * 0.8, 0.1, e.z + c * e.r * 0.8, s, 1, c, 2, 4, 0.5, k.CERAMIC, 0.05); } k.light(e.x, 1.2, e.z, COLD, 60, 9, 0.2); return true;
        case 'unbroken.shock': k.embers(e.x, 1.4, e.z, 40, 3, 2.4); k.chips(e.x, 1.4, e.z, 0, 0.8, 0, 20, 4, 3, k.CERAMIC, 0.06); k.star(e.x, 1.7, e.z, 1.7, k.HERO, 0.2); k.light(e.x, 1.8, e.z, '#ff9a3a', 70, 9, 0.45); return true;
        case 'unbroken.snap': k.chips(e.x, 2, e.z, 0, 0.6, 0, 60, 7, 3, k.CERAMIC, 0.1); k.dustRing(e.x, e.z, 1, 22, 7, k.PALE, 0.7, 0.5); k.ringMark(e.x, e.z, 6, e.r > 1.5 ? k.HERO : k.pal('#ffffff', COLD, '#5f7ac8'), 0.6, 0.6); if (e.r > 1.5) { k.fireball(e.x, 2.1, e.z, 1.2, k.HERO, 18); k.embers(e.x, 2, e.z, 70, 4, 3); } k.light(e.x, 2, e.z, e.r > 1.5 ? '#ffb060' : COLD, 110, 13, 0.6); return true;
        case 'unbroken.burn': // nothing holds the fire in its head any more
          k.flames(e.x, e.y, e.z, e.nx, 2.2, e.nz, 2, 0.34, 0.42, 0.1, k.HERO); if (k.R() < 0.5) k.embers(e.x, e.y + 0.2, e.z, 1, 0.8, 2.2, k.HERO, 0.2, 1.2); if (k.R() < 0.12) k.light(e.x, e.y + 0.2, e.z, '#ff9a3a', 34, 6, 0.55); return true;
        case 'unbroken.ending': { // each crack lets more of the fire out
          const n = Math.round(e.r); k.chips(e.x, 1.5, e.z, 0, 0.7, 0, 10 + n * 5, 5, 3, k.CERAMIC, 0.08); k.embers(e.x, 1.5, e.z, 14 * n, 3, 3, k.HERO, 0.4, 2); k.star(e.x, 1.8, e.z, 0.9 + 0.35 * n, k.HERO, 0.22); k.light(e.x, 1.8, e.z, '#ffa040', 40 + 32 * n, 8 + n, 0.75);
          for (let i = 0; i < n * 2 - 1; i++) { const a = i * 2.4 + n * 1.3; k.jet(e.x, 1.1 + 0.25 * (i % 4), e.z, Math.sin(a), Math.cos(a), 1.6 + 0.5 * n, 9, k.HERO, 0.7); } return true; }
        case 'unbroken.blaze': k.fireball(e.x + e.nx * 0.6, 2, e.z + e.nz * 0.6, 0.9, k.HERO, 14); return true;
        case 'unbroken.beam': k.jet(e.x + e.nx * 0.5, 1.7, e.z + e.nz * 0.5, e.nx, e.nz, e.r, 9, k.HERO, 1.15); k.light(e.x + e.nx * 4, 1, e.z + e.nz * 4, '#ff9a3a', 60, 9, 0.12); if (k.R() < 0.7) k.sootMark(e.x + e.nx * k.rr(2, e.r), e.z + e.nz * k.rr(2, e.r), 0.9, undefined, 3); return true;
      }
    },
    boss(k, e, w) { const a = w.actors.find(o => o.id === e.id); if (a && e.stage === 'enter') { k.ringMark(a.x, a.z, 4, k.pal('#ffffff', COLD, '#5f7ac8'), 1, 0.5); k.light(a.x, 3, a.z, COLD, 60, 11, 1.4); } return true; },
    // Everything it was guarding, all at once: up through the floor all round, and white and gold pieces everywhere.
    death(k, { x, z }) {
      k.chips(x, 1.5, z, 0, 0.8, 0, 90, 8, 3, k.CERAMIC, 0.12); k.flakes(x, 1.4, z, 90, 7, 5, 0.8); k.fireball(x, 1.8, z, 2.6, k.HERO, 30); k.embers(x, 1.6, z, 130, 6, 5, k.HERO, 0.9, 4.5); k.dustRing(x, z, 1.6, 26, 9, k.PALE, 0.8, 0.6); k.ringMark(x, z, 13, k.HERO, 1.8, 1); k.ringMark(x, z, 6, k.HERO, 0.9, 1); k.crackMark(x, z, 7.5, k.rgb('#ff8a2a', 2), 1.4, 14);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832, s = Math.sin(a), c = Math.cos(a), R = k.rr(4.2, 6.5), X = x + s * R, Z = z + c * R; for (let j = 0; j < 5; j++) k.flames(X, 0.2 + j * 0.45, Z, 0, 3.4 - j * 0.3, 0, 2, 0.75 - j * 0.08, 0.9 + j * 0.2, 0.25, k.HERO); }
      k.light(x, 3, z, '#ffc070', 240, 24, 3.2); k.light(x, 1.2, z, '#ff7a2a', 120, 16, 2.2); return true;
    },
  },
};
