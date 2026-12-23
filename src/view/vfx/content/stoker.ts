import type { ContentFx } from './index.ts';
export const stoker: ContentFx = {
  body: '#9c6148',
  on: { fx(k, e) { if (e.name !== 'stoker.jet') return; k.jet(e.x, e.y, e.z, e.nx, e.nz, e.r, 7, k.HERO, 0.44); if (k.R() < 0.5) { const d = k.rr(0.5, e.r); k.light(e.x + e.nx * d, 0.9, e.z + e.nz * d, '#ff7a24', 34, 6.5, 0.14); } if (k.R() < 0.14) k.sootMark(e.x + e.nx * e.r * k.rr(0.4, 0.95), e.z + e.nz * e.r * k.rr(0.4, 0.95), 0.9, undefined, 3); return true; } },
};
