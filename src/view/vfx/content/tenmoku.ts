// Tenmoku: dust and grit drawn along the floor. Brown and low, it says where the weight is.
import type { ContentFx } from './index.ts';

export const tenmoku: ContentFx = {
  on: {
    fx(k, e) {
      const c = k.PAL.tenmoku;
      switch (e.name) {
        case 'tenmoku.pull': for (let i = 0; i < 11; i++) { const a = (i + k.R()) * 0.571, d = e.r * k.rr(0.6, 1), s = Math.sin(a), q = Math.cos(a); k.smoke(e.x + s * d, 0.12, e.z + q * d, -s * d * 2.2, 0.15, -q * d * 2.2, 0.24, 0.5, k.PALE, 0.5, 1.5); k.sparks(e.x + s * d, 0.12, e.z + q * d, -s, 0.04, -q, 2, d * 3, 0.12, c, 0.034, 0.34); } return true;
        case 'tenmoku.net': { const n = Math.round(6 + e.r * 3); for (let i = 0; i < n; i++) { const f = (i / n) * e.r, w = k.rr(-1.5, 1.5), x = e.x + e.nx * f - e.nz * w, z = e.z + e.nz * f + e.nx * w, vx = e.nx * 3.4 + e.nz * w, vz = e.nz * 3.4 - e.nx * w; k.smoke(x, 0.12, z, vx, 0.2, vz, 0.28, 0.55, k.PALE, 0.5, 1.7); k.sparks(x, 0.15, z, vx / 3.4, 0.05, vz / 3.4, 2, 9, 0.12, c, 0.034, 0.36); } k.chips(e.x + e.nx * e.r * 0.5, 0.1, e.z + e.nz * e.r * 0.5, e.nx, 0.5, e.nz, 12, 6, 0.6, k.SLATE, 0.09); return true; }
        case 'tenmoku.dig': k.dustRing(e.x, e.z, 0.8, 8, 1.6, k.DUST, 0.5, 0.18); k.crackMark(e.x, e.z, 0.95, k.rgb('#7a3b12', 0.8), 0.1, 2.5); return true;
        case 'tenmoku.gather': k.motes(e.x, 0.4, e.z, 16, 1.6, 1, c, 0.3); return true;
      }
    },
    shoot() { return true; },
  },
  projectile: { 'tenmoku.piece'(k, q, x, y, z) { k.sherd(x, y, z, q.t * 14, q.id, q.t * 9, 0.62, '#7a4326'); if (k.every(24)) k.smoke(x, y, z, 0, 0.1, 0, 0.1, 0.3, k.DUST, 0.4); } },
};
