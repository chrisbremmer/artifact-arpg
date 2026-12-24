// Mother Lustre flings glaze: long ropes from the ladle, sheets from her hems, rings that close over the floor. Three colours, always
// wet and heavy, never glowing red, so her warnings stay the only red thing on the floor.
import type { ContentFx, FxKit } from './index.ts';
const HEX = ['#7a3488', '#2c7a3a', '#b8862a'] as const;
const hue = (k: FxKit, i = Math.floor(k.R() * 3)) => k.rgb(HEX[i % 3]!);
/** Glaze thrown up in a circle between two radii. `turn` drags it round, `draw` pulls it inward. */
function sheet(k: FxKit, x: number, z: number, r0: number, r1: number, n: number, up: number, turn = 0, draw = 0.4) {
  for (let i = 0; i < n; i++) { const a = ((i + k.R() * 0.8) / n) * 6.2832, r = k.rr(r0, r1), s = Math.sin(a), c = Math.cos(a), X = x + s * r, Z = z + c * r; k.drops(X, 0.12, Z, s * draw + c * turn, 0.9, c * draw - s * turn, 3, up * k.rr(0.6, 1.2), 0.35, 0.065, hue(k, i)); }
}
export const mother: ContentFx = {
  body: '#8d6a74',
  on: {
    fx(k, e, w) {
      switch (e.name) {
        case 'mother.twirl': sheet(k, e.x, e.z, 1.6, e.r, 24, 4, 1.1, 0.9); k.dustRing(e.x, e.z, 1.6, 16, 7, k.PALE, 0.45, 0.4); k.light(e.x, 1.2, e.z, '#ffb04a', 34, 7, 0.22); return true;
        case 'mother.spray': sheet(k, e.x, e.z, 3.6, e.r, 34, 4.4, 0.7, 0.9); return true;
        case 'mother.flail': k.dustRing(e.x, e.z, 0.8, 12, 5, k.DUST, 0.5, 0.35); k.chips(e.x, 0.4, e.z, 0, 1, 0, 8, 3, 2, k.TERRA, 0.05); return true;
        case 'mother.pour': { const n = Math.ceil(e.r * 3.2), c = Math.floor(k.R() * 3); for (let i = 0; i < n; i++) { const d = ((i + k.R()) / n) * e.r, o = k.rr(-0.5, 0.5); k.drops(e.x + e.nx * d + e.nz * o, 0.15 + 0.5 * k.R(), e.z + e.nz * d - e.nx * o, e.nx * 0.8, 0.8, e.nz * 0.8, 3, 3.8, 0.3, 0.075, hue(k, i % 5 ? c : c + 1)); } k.light(e.x + e.nx * e.r * 0.4, 0.8, e.z + e.nz * e.r * 0.4, '#ffb04a', 24, 6, 0.2); return true; }
        case 'mother.skate': k.dustRing(e.x, e.z, 0.9, 12, 4, k.PALE, 0.5, 0.4); for (let i = 0; i < 6; i++) k.drops(e.x, 0.15, e.z, -e.nx + k.rr(-0.6, 0.6), 0.7, -e.nz + k.rr(-0.6, 0.6), 5, 4.5, 0.4, 0.07, hue(k)); return true;
        case 'mother.land': { const c = hue(k); k.drops(e.x, 0.12, e.z, 0, 1, 0, 26, 4.2, 1.5, 0.07, c); k.dustRing(e.x, e.z, 0.5, 8, 3, c, 0.5, 0.25); return true; }
        case 'mother.ripple': sheet(k, e.x, e.z, e.r - 1, e.r + 1, Math.round(10 + e.r * 3), 3.8, 0.25, -0.8); k.light(e.x, 1, e.z, '#ffb04a', 22, e.r + 3, 0.2); return true;
        case 'mother.craze': for (let i = 0; i < 14; i++) { const a = k.R() * 6.2832; k.smoke(e.x + Math.sin(a) * 0.8, k.rr(0.3, 2.6), e.z + Math.cos(a) * 0.8, Math.sin(a) * 1.4, k.rr(1, 2.6), Math.cos(a) * 1.4, 0.36, 0.9, k.PALE, 0.45); } for (let i = 0; i < 3; i++) k.chips(e.x, 0.7 + i * 0.8, e.z, 0, 0.6, 0, 14, 4, 3, hue(k, i), 0.06); k.star(e.x, 1.9, e.z, 1.6, k.HERO, 0.2); k.light(e.x, 2, e.z, '#ffc070', 60, 8, 0.4); return true;
        case 'mother.shed': {
          const n = Math.round(e.r) - 1, c = hue(k, Math.min(2, n)), last = n >= 2; void w;
          for (let i = 0; i < 4; i++) k.chips(e.x, 0.6 + i * 0.55, e.z, 0, 0.5, 0, last ? 26 : 16, 7, 3, c, 0.1); k.drops(e.x, 1.4, e.z, 0, 1, 0, 50, 6, 2.6, 0.08, c); k.dustRing(e.x, e.z, 1.4, 20, 6, k.PALE, 0.7, 0.5); k.ringMark(e.x, e.z, last ? 7 : 5, k.pal('#fff0d0', HEX[Math.min(2, n)]!, '#2a1840'), 0.6, 0.5); k.light(e.x, 1.8, e.z, '#ffd9a0', last ? 120 : 70, 12, 0.6); return true;
        }
      }
    },
    boss(k, e, w) {
      const a = w.actors.find(o => o.id === e.id), x = a?.x ?? 0, z = a?.z ?? 0;
      if (e.stage === 'enter') { sheet(k, x, z, 0.3, 2.2, 30, 5.5, 0.9, 0.3); k.light(x, 1.5, z, '#ffb04a', 60, 10, 0.8); }
      return true;
    },
    // No fireball: a small pot breaks, every glaze she ever hid behind rises out of it, and then it is quiet.
    death(k, { x, z }) {
      k.chips(x, 0.5, z, 0, 1, 0, 40, 5, 3, k.TERRA, 0.09); k.dustRing(x, z, 0.8, 18, 5, k.DUST, 0.9, 0.5); k.star(x, 0.8, z, 2.2, k.HERO, 0.3);
      for (let i = 0; i < 3; i++) { const c = hue(k, i), p = k.pal('#fff0d0', HEX[i]!, '#2a1840'); k.drops(x, 0.6, z, 0, 1, 0, 34, 7 + i * 2, 0.8 + i * 0.5, 0.085, c); sheet(k, x, z, 1 + i * 1.7, 2 + i * 1.7, 14 + i * 8, 5 - i, 1.4, 0.3); k.ringMark(x, z, 3.5 + i * 2.2, p, 0.9 + i * 0.55, 0.6); k.embers(x, 0.6 + i * 0.5, z, 40, 1.4 + i, 4 + i, p, 0.9, 3 + i * 0.6); }
      k.embers(x, 0.5, z, 60, 1.6, 3.4, k.HERO, 0.5, 3.6); k.light(x, 1.4, z, '#ffd9a0', 130, 14, 2.6); return true;
    },
  },
  projectile: { 'mother.drop': (k, q, x, y, z) => { const c = hue(k, q.id); k.shadow(x, z, 0.5, 0.5); k.glob(x, y, z, q.vx, q.vy, q.vz, 0.4, HEX[q.id % 3]!); for (let i = k.every(30); i--;) k.drops(x, y, z, -q.vx * 0.05, 0.1, -q.vz * 0.05, 1, 1.4, 1.2, 0.05, c); if (k.every(20)) k.light(x, y, z, HEX[q.id % 3]!, 10, 3.5, 0.12); } },
};
