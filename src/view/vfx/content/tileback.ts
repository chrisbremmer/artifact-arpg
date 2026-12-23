import type { ContentFx } from './index.ts';
const TONE = ['#3f5570', '#8a5743', '#5d6b3c', '#b8a684'];
export const tileback: ContentFx = {
  body: '#8a5743',
  on: {
    fx(k, e) {
      if (e.name === 'tileback.shed') { k.chips(e.x, e.y, e.z, e.nx, 0.5, e.nz, 8 + e.r * 7, 7, 0.9, k.rgb(TONE[Math.floor(k.R() * 4)]!), 0.1); k.smoke(e.x, e.y, e.z, e.nx, 0.6, e.nz, 0.3, 0.5, k.DUST, 0.5); return true; }
      if (e.name === 'tileback.snap') { k.sparks(e.x, e.y, e.z, e.nx, 0.3, e.nz, 14, 7, 0.8, k.HERO, 0.03); k.chips(e.x, 0.15, e.z, e.nx, 0.4, e.nz, 8, 5, 1, k.SLATE, 0.07); k.dustRing(e.x, e.z, 0.7, 7, 2.5, k.DUST, 0.5, 0.22); return true; }
      return;
    },
    impact(k, e) { k.chips(e.x, 0.15, e.z, 0, 1, 0.01, 26, 5.5, 3.14, k.rgb(TONE[Math.floor(k.R() * 4)]!), 0.12); k.dustRing(e.x, e.z, e.r, 10, 3.2, k.DUST, 0.65, 0.28); k.crackMark(e.x, e.z, e.r * 0.8, [0.05, 0.05, 0.06], 0.5, 5); return true; },
  },
  projectile: { 'tileback.tile'(k, q, x, y, z) { k.sherd(x, y, z, q.t * 11 + q.id, q.t * 5, q.t * 7, 0.55, TONE[q.id % 4]!); k.sherd(x, y + 0.03, z, q.t * 11 + q.id + 0.5, q.t * 5, q.t * 7, 0.45, TONE[q.id % 4]!); k.shadow(x, z, 0.35 + 0.1 * y, 0.6); } },
};
