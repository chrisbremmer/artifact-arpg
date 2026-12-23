import type { ContentFx, FxKit, Pal } from './index.ts';
let glass: Pal | null = null; const pal = (k: FxKit) => (glass ??= k.pal('#f4eeff', '#a88cff', '#4a2a8a'));
/** Lilac for where it goes; the cuts themselves stay in the enemies' red and white. */
export const glasswight: ContentFx = {
  body: '#a894f0',
  on: { fx(k, e) {
    const c = pal(k), what = e.name.slice(11);
    if (what === 'mark') { k.ringMark(e.x, e.z, e.r * 1.5, c, 0.4, 0.6); k.motes(e.x, 0.9, e.z, 14, 0.9, 1.6, c, 0.4); }
    else if (what === 'gone') { const l = Math.hypot(e.nx, e.nz) || 1; k.sparks(e.x, 1.1, e.z, e.nx / l, 0.1, e.nz / l, 18, 9, 0.5, c, 0.028, 0.3); k.motes(e.x, 1.1, e.z, 10, 0.5, 1, c, 0.35); }
    else if (what === 'here') { k.star(e.x, 1.2, e.z, 0.9, c, 0.14); k.sparks(e.x, 1.1, e.z, 0, 1, 0, 16, 5, 3.14, c, 0.026, 0.35); k.dustRing(e.x, e.z, 0.4, 10, 2.6, k.DUST, 0.4, 0.2); k.light(e.x, 1.2, e.z, '#a88cff', 26, 5, 0.25); }
    else if (what === 'cut') { const r = Math.abs(e.r), s = Math.sign(e.r); for (let i = 0; i < 12; i++) { const t = (i / 11 - 0.5) * 1.8 * s, a = Math.atan2(e.nx, e.nz) + t, x = Math.sin(a), z = Math.cos(a); k.sparks(e.x + x * r * 0.85, e.y, e.z + z * r * 0.85, z * s, 0.05, -x * s, 2, 7, 0.3, k.DANGER, 0.034, 0.22); } k.light(e.x + e.nx, 1.1, e.z + e.nz, '#ff8a5a', 26, 5, 0.18); }
    else { k.ringMark(e.x, e.z, 1.1, c, 0.7, 0.5); k.motes(e.x, 1.3, e.z, 10, 0.7, -0.6, c, 0.7); }
    return true;
  } },
};
