// The room's focal point: a dish as wide as a room, broken and half mended with gold, lying under the hole in the roof.
import { Rng, hash2 } from '../../core/rng.ts';
import { Geo, centroid, clipPoly, fbm, hex, inset, mix, mul, noise, type P2, type RGB } from './geo.ts';
import type { Layout } from './layout.ts';
import { GLAZES } from './pots.ts';
import type { Dish } from './masonry.ts';

const BASE = mix(GLAZES.slate!.base, hex('#1c3a4c'), 0.5), PALE = hex('#5f7a80'), INK = hex('#101a28'), RAW = hex('#7d5a48'), GRIME = hex('#2b3036');
export function dishFor(L: Layout): Dish | null {
  const { x, z } = L.room.moon; let r = 3.3;
  for (; r > 1.7; r -= 0.15) { let ok = true; for (let a = 0; a < 32 && ok; a++) ok = L.floor(x + Math.cos(a * 0.19635) * (r + 0.5), z + Math.sin(a * 0.19635) * (r + 0.5)); for (const p of L.room.pillars) ok &&= Math.hypot(p.x - x, p.z - z) > r + p.r + 0.2; if (ok) return { x, z, r }; }
  return null;
}
export function dish(clay: Geo, gold: Geo, d: Dish, seed: number): P2[] {
  const r = new Rng(hash2(seed, 907)), R = d.r, sites: P2[] = [], cells: P2[][] = [];
  for (let k = 0; sites.length < 19 && k < 900; k++) { const a = r.range(0, 6.283), q = R * Math.sqrt(r.next()) * 1.02, p: P2 = [Math.cos(a) * q, Math.sin(a) * q]; if (sites.every(s => Math.hypot(s[0] - p[0], s[1] - p[1]) > R * (k < 500 ? 0.36 : 0.22))) sites.push(p); }
  for (const s of sites) { let c: P2[] = [[-R - 1, -R - 1], [R + 1, -R - 1], [R + 1, R + 1], [-R - 1, R + 1]]; for (const o of sites) { if (o === s) continue; const dx = o[0] - s[0], dz = o[1] - s[1], l = Math.hypot(dx, dz); c = clipPoly(c, dx / l, dz / l, (dx * (s[0] + dx / 2) + dz * (s[1] + dz / 2)) / l); } cells.push(c); }
  const order = sites.map((_, i) => i).sort((a, b) => Math.hypot(...sites[b]!) - Math.hypot(...sites[a]!)), gone = new Set([order[r.int(0, 3)]!, order[r.int(4, 7)]!]), N = 64, out: P2[] = [];
  const prof = (q: number) => { const k = q / R; return k > 0.985 ? 0.035 - (k - 0.985) * 5 : k > 0.93 ? 0.014 + 0.021 * Math.sin((k - 0.93) / 0.055 * Math.PI / 2) : 0.006 + 0.008 * Math.pow(k / 0.93, 6); };
  // Painted bands, by fraction of the radius. Petal edges follow the grid lines, so the brushwork stays crisp.
  const rings = [0, 0.07, 0.1, 0.12, 0.17, 0.23, 0.29, 0.35, 0.4, 0.43, 0.445, 0.5, 0.56, 0.575, 0.6, 0.64, 0.69, 0.74, 0.79, 0.83, 0.845, 0.9, 0.93, 0.95, 0.97, 0.985, 1, 1.012].map(k => k * R);
  const petal = (k: number, q: number) => { const t = q / R, w = t > 0.12 && t < 0.43 ? Math.sin((t - 0.12) / 0.31 * Math.PI) * 0.6 - 0.3 : t > 0.6 && t < 0.83 ? Math.sin((t - 0.6) / 0.23 * Math.PI) * 0.75 - 0.42 : 0; return (k + (k & 1 ? w : -w) * 0.95) * Math.PI * 2 / N; };
  const paint = (i: number, k: number): RGB => { const t = (rings[i]! + rings[i + 1]!) / 2 / R, odd = !(k & 1); if (t > 0.96) return RAW; if (t < 0.1) return PALE; if (t < 0.12) return INK; if (t < 0.43) return (k >> 1) % 2 ? (odd ? PALE : BASE) : BASE; if (t < 0.445) return PALE; if (t < 0.56) return Math.floor(k / 2) % 2 && t < 0.52 ? INK : BASE; if (t < 0.6) return PALE; if (t < 0.83) return odd ? mix(PALE, BASE, 0.25) : BASE; if (t < 0.845) return INK; return BASE; };
  clay.at(d.x, 0, d.z); gold.at(d.x, 0, d.z);
  sites.forEach((_, ci) => {
    if (gone.has(ci)) { out.push([sites[ci]![0] + d.x, sites[ci]![1] + d.z]); return; }
    const cell = inset(cells[ci]!, 0.012); if (cell.length < 3) return; const tx = r.range(-0.004, 0.004), tz = r.range(-0.004, 0.004), tone = r.range(0.88, 1.1);
    const c0 = centroid(cell);
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < N; k++) {
      const q0 = rings[i]!, q1 = rings[i + 1]!, P = (q: number, kk: number): P2 => { const a = petal(kk, q); return [Math.cos(a) * q, Math.sin(a) * q]; };
      let p: P2[] = i ? [P(q0, k), P(q1, k), P(q1, k + 1), P(q0, k + 1)] : [P(0, k), P(q1, k), P(q1, k + 1)];
      const wind = (cell[1]![0] - cell[0]![0]) * (cell[2]![1] - cell[1]![1]) - (cell[1]![1] - cell[0]![1]) * (cell[2]![0] - cell[1]![0]) > 0 ? 1 : -1; let edge = false;
      for (let e = 0; e < cell.length && p.length > 2; e++) { const a = cell[e]!, b = cell[(e + 1) % cell.length]!, ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1, nx = ez / l * wind, nz = -ex / l * wind, n = p.length; const dd = nx * a[0] + nz * a[1]; if (p.some(v => nx * v[0] + nz * v[1] > dd - 1e-6)) edge = true; p = clipPoly(p, nx, nz, dd); if (p.length !== n) edge = true; }
      if (p.length < 3) continue; const col = mul(paint(i, k), tone), t = (q0 + q1) / 2 / R, gl = t < 0.955 ? 1 : 0;
      const ids = p.map(v => { const q = Math.hypot(v[0], v[1]), e = 0.02 * R, sl = (prof(q + e) - prof(Math.max(0, q - e))) / (2 * e), y = Math.max(prof(q), -0.02) + (v[0] - c0[0]) * tx + (v[1] - c0[1]) * tz, w = 0.78 + 0.34 * fbm(v[0] * 1.1, v[1] * 1.1, 3), wear = Math.max(0, fbm(v[0] * 0.8 + 3, v[1] * 0.8, seed % 97) * 1.6 - 0.1) + (t > 0.85 ? 0.12 : 0); return clay.v(v[0], y, v[1], q ? -v[0] / q * sl - tx : 0, 1, q ? -v[1] / q * sl - tz : 0, mul(mix(col, GRIME, Math.min(0.75, wear)), w), edge ? 0.8 : 1, gl ? 0.2 : 0.85, gl); });
      for (let e = 1; e < ids.length - 1; e++) clay.tri(ids[0]!, ids[e + 1]!, ids[e]!);
    }
  });
  // Gold: a proud, uneven bead along about two thirds of the breaks.
  cells.forEach((c, ci) => { for (let e = 0; e < c.length; e++) {
    const a = c[e]!, b = c[(e + 1) % c.length]!, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let o = -1, best = 1e9; sites.forEach((s, i) => { if (i === ci) return; const q = Math.abs(Math.hypot(s[0] - mx, s[1] - mz) - Math.hypot(sites[ci]![0] - mx, sites[ci]![1] - mz)); if (q < best) { best = q; o = i; } });
    if (o < ci || gone.has(ci) || gone.has(o) || hash2(seed + ci * 31, o) % 100 < 30) continue;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.ceil(l / 0.07)), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; let prev: number[] | null = null;
    for (let k = 0; k <= n; k++) { const j = 0.016 * noise((a[0] + (b[0] - a[0]) * k / n) * 9, (a[1] + (b[1] - a[1]) * k / n) * 9, 8) * Math.min(1, 6 * Math.min(k, n - k) / n), x = a[0] + (b[0] - a[0]) * k / n + nx * j, z = a[1] + (b[1] - a[1]) * k / n + nz * j, q = Math.hypot(x, z); if (q > R * 1.0) { prev = null; continue; } const w = 0.031 + 0.012 * noise(x * 6, z * 6) + 0.012 * Math.max(0, noise(x * 2, z * 2, 4)), h = 0.012, y = prof(q) - 0.002, row: number[] = []; for (let s = -2; s <= 2; s++) { const u = s / 2; row.push(gold.v(x + nx * u * w, y + h * (1 - u * u), z + nz * u * w, nx * u * 1.3, 1, nz * u * 1.3, [1, 1, 1], 1, 0.25)); } if (prev) for (let s = 0; s < 4; s++) gold.quad(prev[s]!, prev[s + 1]!, row[s + 1]!, row[s]!); prev = row; }
  } });
  clay.pop(); gold.pop(); return out;
}
