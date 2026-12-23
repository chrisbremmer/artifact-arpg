// Raku: smoke-black bursts with an oily pink and green flash. Short, so that a chain of them never hides the hero.
import type { ContentFx, FxKit, Pal } from './index.ts';

let p: Pal | null = null; const pink = (k: FxKit) => (p ??= k.pal('#ffb0e8', '#e0489f', '#5a1a58'));
export const raku: ContentFx = {
  on: { fx(k, e) {
    const c = pink(k);
    switch (e.name) {
      case 'raku.boom': {
        const big = Math.min(1.6, e.r / 2.2), y = e.y; k.star(e.x, y, e.z, 0.6 * big, c, 0.08); k.fireball(e.x, y, e.z, e.r * 0.36, c, 9); k.ringMark(e.x, e.z, e.r * 1.1, c, 0.28, 0.2);
        k.sparks(e.x, y, e.z, 0.7, 0.4, 0.7, Math.round(9 * big), 10, 3.14, k.PAL.raku, 0.028, 0.32); k.chips(e.x, 0.2, e.z, 0.6, 0.9, 0.6, Math.round(6 * big), 6, 3.14, k.SLATE, 0.08, 0.2);
        for (let i = 0; i < 4 * big; i++) { const a = k.R() * 6.28; k.smoke(e.x + Math.sin(a) * e.r * 0.4, 0.4, e.z + Math.cos(a) * e.r * 0.4, Math.sin(a) * 1.8, k.rr(0.6, 1.4), Math.cos(a) * 1.8, 0.26, 0.55, k.SMOKE, 0.45); }
        k.light(e.x, 1, e.z, c.hex, 26 * big, 4 + e.r, 0.2); if (e.r > 2.4) k.sootMark(e.x, e.z, e.r * 0.8, c.mid, 4); return true;
      }
      case 'raku.fuse': k.star(e.x, e.y, e.z, 0.4, c, 0.1); return true;
      case 'raku.sizzle': k.sparks(e.x, e.y, e.z, 0.4, 1, 0.4, 3, 4, 3.14, k.PAL.raku, 0.02, 0.25); return true;
      case 'raku.grudge': k.embers(e.x, e.y, e.z, 2, 0.5, 1.4, c, 0.2, 0.6); return true;
      case 'raku.fed': k.motes(e.x, 1.1, e.z, 12, 1.2, 1, c, 0.25); return true;
    }
  }, shoot() { return true; } },
  projectile: { 'raku.ball'(k, q, x, y, z) {
    const c = k.PAL.cobalt, left = Math.min(1, (q.life - q.t) * 3), bob = y + 0.12 * Math.sin(q.t * 7); if (k.every(24)) k.star(x, bob, z, 0.42 * left, c, 0.07); k.pool(x, z, 1.3, [0.05 * left, 0.1 * left, 0.3 * left]);
    if (k.every(20)) { const a = k.R() * 6.28, b = a + k.rr(0.8, 2); k.bolt(x + Math.sin(a) * 0.32, bob + k.rr(-0.3, 0.3), z + Math.cos(a) * 0.32, x + Math.sin(b) * 0.36, bob + k.rr(-0.3, 0.3), z + Math.cos(b) * 0.36, 0.03, 0.1, c, 0); } if (k.every(9)) k.sparks(x, bob, z, 0.4, -0.2, 0.4, 1, 3, 3.14, pink(k), 0.02, 0.3);
  } },
};
