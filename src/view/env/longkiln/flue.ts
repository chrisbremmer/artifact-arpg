// A square brick flue rising through the room, chequered with draught holes that show the fire inside.
import type { Rng } from '../../../core/rng.ts';
import { Geo, block, mix, smooth } from '../geo.ts';
import { ASH, DARK, FIREBRICK, SOOT, brickCol } from './look.ts';

export function flueColumn(g: Geo, inside: Geo, p: { x: number; z: number; r: number }, r: Rng) {
  const H = r.range(4.2, 5.6), W = p.r * 1.5, D = 0.3, q = 0.262; for (const b of [g, inside]) b.at(p.x, 0, p.z, 0, r.range(-0.06, 0.06), 0);
  g.at(0, 0.13, 0); block(g, r, W + 0.3, 0.36, W + 0.3, mix(brickCol(r, 0.1), ASH, 0.45), { bevel: 0.07, wear: 1.5 }); g.pop(); g.at(0, 0.38, 0); block(g, r, W + 0.14, 0.18, W + 0.14, mix(brickCol(r, 0.1), r.pick(FIREBRICK), 0.4), { bevel: 0.05 }); g.pop();
  for (let y = 0.47, k = 0; y < H; y += q, k++) {
    const holes = k % 6 > 1 && k % 6 < 5 && y < 3.6, top = y + q * 2 > H, soot = 0.1 + 0.32 * smooth(1, 4.4, y), n = holes ? 5 : 2;
    for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2, L = W - D; for (let i = 0; i < n; i++) { if ((holes && (i + k) & 1 && i > 0) || (top && r.chance(0.35))) continue; const w = L / n; g.at(0, y + q / 2, 0, 0, a, 0); g.at(-W / 2 + D * (k & 1 ? 0 : 1) + (i + 0.5) * w, 0, W / 2 - D / 2 + r.range(-0.012, 0.012)); block(g, r, w - 0.014, q - 0.014, D, mix(mix(brickCol(r, soot), r.pick(FIREBRICK), holes ? 0.45 : 0.18), ASH, top ? 0.5 : 0), { bevel: 0.03, wear: top ? 2 : 1, ao: 0.7 + 0.3 * smooth(0, 1.2, y), skip: top ? 0 : 16 }); g.pop(); g.pop(); } }
  }
  g.at(0, H / 2 - 0.2, 0); block(g, r, W - D * 2 - 0.05, H - 0.7, W - D * 2 - 0.05, DARK, { bevel: 0.05 }); g.pop();
  const c = W / 2 - D + 0.035; for (let s = 0; s < 4; s++) { inside.at(0, 0, 0, 0, s * Math.PI / 2, 0); const v = [[-c, 0.5, 0.75], [c, 0.5, 0.75], [c, 3.7, 0.08], [-c, 3.7, 0.08]].map(([x, y, f]) => inside.v(x!, y!, c, 0, 0, 1, SOOT, 1, 0.9, 0, f!)); inside.noShadow(() => inside.quad(v[0]!, v[1]!, v[2]!, v[3]!)); inside.pop(); }
  for (const b of [g, inside]) b.pop();
}
