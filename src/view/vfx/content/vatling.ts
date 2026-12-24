import type { ContentFx, FxKit } from './index.ts';
import type { RGB } from '../shared.ts';
let green: RGB | null = null, plum: RGB | null = null;
const splat = (k: FxKit, x: number, z: number, r: number, n: number) => { green ??= k.rgb('#1f9f5e'); plum ??= k.rgb('#8a2f7a'); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + k.R() * 0.3, s = Math.sin(a), c = Math.cos(a); k.drops(x + s * r * 0.4, 0.15, z + c * r * 0.4, s, k.rr(0.4, 1.1), c, 2, k.rr(3, 5.5), 0.25, k.rr(0.05, 0.09), k.R() < 0.75 ? green : plum); } };
export const vatling: ContentFx = {
  body: '#1f9f5e',
  on: { fx(k, e) {
    if (e.name === 'vatling.split') { splat(k, e.x, e.z, 1, 22); k.chips(e.x, 0.4, e.z, 0, 1, 0, 14, 5, 2, k.TERRA, 0.07); return true; }
    splat(k, e.x, e.z, e.r, e.r > 1 ? 22 : 12); k.dustRing(e.x, e.z, e.r * 0.8, e.r > 1 ? 18 : 9, 4, k.DUST, 0.45, 0.24); k.ringMark(e.x, e.z, e.r * 1.2, k.DANGER, 0.25, 0.4); return true;
  } },
};
