// Tiled walls in stacked courses, piers with copper collars, the tank edge the floor ends in, and the pillars.
import { Rng, hash2 } from '../../../core/rng.ts';
import { block, clamp01, curve, fbm, mix, mul, noise, smooth, tube, vec, type Geo, type RGB } from '../geo.ts';
import { SET, type Layout, type Run } from '../layout.ts';
import { Runs, onRound, onWall, runs } from './glaze.ts';
import type { Hall } from './halls.ts';
import { BISQUE, BONE, COPPER, DADO, DARK, EMERALD, GROUT, INDIGO, MILK, OCHRE, PLUM, TARNISH, TILE, VERDIGRIS, WOOD, WORN, type Hue } from './palette.ts';
import { Shell, pot } from '../pots.ts';

export type BayKind = 'vat' | 'rack' | 'pipes' | 'spill' | 'swatch' | 'spout' | 'plain' | 'door';
export interface Bay { run: Run; kind: BayKind; s0: number; s1: number; c: number; w: number; spring: number; h: number }
/** Where things go: tile (matt glaze, stone shader), clay (glossy ceramic), copper. All in the frame that is current. */
export interface Sets { tile: Geo; clay: Geo; copper: Geo }
export const TW = 0.36, TH = 0.36, DADO_H = 1.08;
const patina = (r: Rng): RGB => mix(mix(COPPER, TARNISH, r.range(0.05, 0.6)), VERDIGRIS, r.chance(0.2) ? 0.35 : 0);

/** One pillowed tile: a flat face, a soft rim and a side that falls into the joint. */
function tile(g: Geo, s: number, y: number, n: number, w: number, h: number, col: RGB, rough: number, ao: number, tx: number, ty: number, glaze = 0) {
  const e = 0.03, q = (x: number, yy: number, z: number, a: number, b: number, c: number, k: number, o: number) => g.v(s + x, y + yy, n + z + x * tx + yy * ty, a - tx, b - ty, c, mul(col, k), ao * o, rough, glaze), W = w / 2, H = h / 2, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  const a = C.map(([u, v]) => q(u * (W - e), v * (H - e), 0, u * 0.12, v * 0.12, 1, 1, 1)), b = C.map(([u, v]) => q(u * W, v * H, -0.014, u * 0.75, v * 0.75, 0.7, 1.1, 0.9)), c = C.map(([u, v]) => q(u * W, v * H, -0.05, u, v, 0.1, 0.6, 0.35));
  g.quad(a[0]!, a[1]!, a[2]!, a[3]!); for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; g.quad(b[k]!, b[m]!, a[m]!, a[k]!); g.quad(c[k]!, c[m]!, b[m]!, b[k]!); }
}
export interface TileOpts { n: number; top: (s: number) => number; y0?: number; hole?: (y: number) => [number, number] | null; col: (s: number, y: number, r: Rng) => RGB; ao?: (s: number, y: number) => number; lost?: number; tw?: number; th?: number; rough?: number }
export function tiled(g: Geo, r: Rng, s0: number, s1: number, o: TileOpts) {
  const nx = Math.max(1, Math.round((s1 - s0) / (o.tw ?? TW))), w = (s1 - s0) / nx, h = o.th ?? TH, seed = r.range(0, 50); let hi = 0; for (let i = 0; i <= 8; i++) hi = Math.max(hi, o.top(s0 + (s1 - s0) * i / 8));
  g.noShadow(() => { for (let y = o.y0 ?? 0; y < hi; y += h) { const gap = o.hole?.(y + h / 2) ?? null; for (let i = 0; i < nx; i++) {
    let a = s0 + i * w, b = a + w; const c = (a + b) / 2, t = o.top(c); if (y + h > t + 0.12) continue; if (gap) { if (a >= gap[0] && b <= gap[1]) continue; if (a < gap[1] && b > gap[0]) { if (c < (gap[0] + gap[1]) / 2) b = Math.min(b, gap[0]); else a = Math.max(a, gap[1]); if (b - a < 0.07) continue; } }
    // Tiles come away in patches, and first along the broken top.
    const patch = noise(c * 0.7, y * 0.7, seed) - 0.62 + (t < 5 || y > t - 0.8 ? 0.22 * smooth(1.2, 0, t - y) : 0); if (patch > 0 || r.chance(o.lost ?? 0.012)) continue; const loose = patch > -0.12;
    tile(g, (a + b) / 2, y + h / 2, o.n + (loose ? 0.012 : 0) + r.range(-0.003, 0.003), b - a - 0.016, h - 0.016, o.col(c, y + h / 2, r), (o.rough ?? 0.3) + r.range(-0.06, 0.12), o.ao?.(c, y) ?? 1, r.range(-0.012, 0.012) * (loose ? 5 : 1), r.range(-0.012, 0.012) * (loose ? 5 : 1));
  } } });
}
const plane = (g: Geo, s0: number, s1: number, y0: number, y1: number, n: number, c: RGB, ao: number, shadow = false) => { const f = () => { const q = [[s0, y0], [s1, y0], [s1, y1], [s0, y1]].map(v => g.v(v[0]!, v[1]!, n, 0, 0, 1, c, ao, 0.9)); g.quad(q[0]!, q[1]!, q[2]!, q[3]!); if (shadow) { const b = [[s0, y0], [s1, y0], [s1, y1], [s0, y1]].map(v => g.shadowV(v[0]!, v[1]!, n - 0.4)); g.shadowQuad(b[1]!, b[0]!, b[3]!, b[2]!); g.shadowQuad(q[3]!, q[2]!, b[2]!, b[3]!); } }; if (shadow) f(); else g.noShadow(f); };
/** Pale above, dark indigo below a trim, dirtied by what has run down it. */
export const wallCol = ({ hue, dado: low, tile: pale }: Hall) => (s: number, y: number, r: Rng): RGB => {
  const dado = y < DADO_H, k = r.next(), stain = smooth(0.15, 0.75, noise(s * 0.8, y * 0.22, 3) * 0.7 + 0.3 * noise(s * 2.6, y * 0.5, 7));
  const base = dado ? mix(low, DADO, 0.15 + 0.4 * k) : k < 0.045 ? mul(hue.pot.base, 0.9) : k < 0.08 ? INDIGO.base : mix(pale, k < 0.4 ? BONE : WORN, 0.12 + 0.3 * r.next());
  return mul(mix(base, mul(hue.base, 0.7), stain * (dado ? 0.15 : 0.4)), r.range(0.86, 1.08));
};

const P = { x: 0, z: 0 };
/** Arch of glazed wedge bricks. */
function arch(g: Geo, r: Rng, c: number, y: number, R: number, n: number, count: number, depth: number, a: RGB, b: RGB) {
  for (let k = 0; k < count; k++) { const wd = Math.PI / count, am = (k + 0.5) * wd, key = k === (count - 1) / 2, t = key ? 0.42 : 0.32; g.at(c + Math.cos(am) * (R + t / 2), y + Math.sin(am) * (R + t / 2), n - depth / 2 + (key ? 0.05 : 0), 0, 0, am); block(g, r, t, wd * (R + t / 2) - 0.018, depth, mul(k % 2 ? a : b, r.range(0.9, 1.08)), { bevel: 0.045, rough: 0.32, wear: 0.7, skip: 16, bend: p => { p.y += Math.sign(p.y) * wd * 0.72 * p.x * 0.9; } }); g.pop(); }
}
export function farWalls(G: Sets, L: Layout, seed: number, hall: Hall, spout: { run: number; s: number } | null): Bay[] {
  const { hue } = hall, bays: Bay[] = [], r = new Rng(hash2(seed, 11)), g = G.tile; let turn = r.int(0, 5);
  const cycle = hall.bays;
  L.runs.forEach((run, ri) => {
    if (!run.far) return; const top = (s: number) => { L.world(run, s, -SET, P); return L.wallH(P.x, P.z); };
    for (const q of [G.tile, G.clay, G.copper]) q.push(run.m);
    const PW = 0.8, S0 = run.a === 'in' ? -SET : 0, S1 = run.b === 'in' ? run.len + SET : run.len, piers: [number, number][] = [];
    const door = L.room.doors.map(d => (run.ax === 'x' ? (Math.abs(d.x - run.x0) < 0.6 && d.z < run.z0 && d.z > run.z0 - run.len ? run.z0 - d.z : -1) : (Math.abs(d.z - run.z0) < 0.6 && d.x > run.x0 && d.x < run.x0 + run.len ? d.x - run.x0 : -1))).find(v => v >= 0);
    if (run.a !== 'in') piers.push([0, PW]); if (run.b !== 'in') piers.push([run.len - PW, run.len]); if (door !== undefined) piers.push([door - 2.9, door - 2.2], [door + 2.2, door + 2.9]);
    piers.sort((a, b) => a[0] - b[0]); for (let i = piers.length - 1; i > 0; i--) if (piers[i]![0] < piers[i - 1]![1] + 0.35) { piers[i - 1]![1] = Math.max(piers[i]![1], piers[i - 1]![1]); piers.splice(i, 1); }
    const gaps: [number, number][] = []; let e = S0; for (const p of piers) { if (p[0] - e > 0.05) gaps.push([e, p[0]]); e = p[1]; } if (S1 - e > 0.05) gaps.push([e, S1]);
    for (const [a, b] of gaps) {
      const isDoor = door !== undefined && a < door && b > door, n = isDoor ? 1 : Math.max(1, Math.round((b - a + PW) / 4.4)), bw = (b - a + PW) / n;
      for (let k = 0; k < n; k++) {
        const s0 = a + k * bw, s1 = s0 + bw - PW, c = (s0 + s1) / 2, h = Math.min(top(s0), top(c), top(s1)); if (k < n - 1) piers.push([s1, s1 + PW]);
        const here = spout && spout.run === ri && spout.s > s0 - PW / 2 && spout.s < s1 + PW / 2, W = Math.min(1.2, (s1 - s0) / 2 - 0.4), kind: BayKind = isDoor ? 'door' : here ? 'spout' : h < 4 || W < 0.75 ? 'plain' : cycle[turn++ % cycle.length]!;
        const bay: Bay = { run, kind, s0, s1, c: isDoor ? door! : here ? Math.max(s0 + 0.5, Math.min(s1 - 0.5, spout.s)) : c, w: isDoor ? 1.3 : W, spring: isDoor ? 1.32 : 1.95, h }; bays.push(bay); bayWall(g, new Rng(hash2(seed, bays.length * 31)), bay, top, hall);
      }
    }
    for (const [a, b] of piers) { if (run.ax === 'z' && run.b === 'out' && b > run.len - 0.01) continue; L.world(run, (a + b) / 2, -SET / 2, P); pier(G, new Rng(hash2(seed, Math.round(a * 97 + run.x0 * 13 + run.z0 * 7))), a, b, L.wallH(P.x, P.z) + 0.2, hall); }
    for (const q of [G.tile, G.clay, G.copper]) q.pop();
  });
  return bays;
}
function bayWall(g: Geo, r: Rng, b: Bay, top: (s: number) => number, hall: Hall) {
  const { hue } = hall, { s0, s1, c, w: W, spring, kind } = b, n = -SET, arched = kind === 'vat' || kind === 'door', R = W + 0.32;
  const hole = arched ? (y: number): [number, number] | null => { const d = y - spring; if (d < 0) return [c - W - 0.02, c + W + 0.02]; return d < R ? [c - Math.sqrt(R * R - d * d), c + Math.sqrt(R * R - d * d)] : null; } : undefined;
  const ao = (s: number, y: number) => (0.5 + 0.5 * smooth(0, 0.6, Math.min(s - s0, s1 - s))) * (0.6 + 0.4 * smooth(-0.1, 0.9, y)), col = wallCol(hall);
  tiled(g, r, s0 - 0.06, s1 + 0.06, { n, top, hole, col, ao });
  // Trim between dado and pale tile, and a heavier one under the broken top.
  for (const [y, h, d] of [[DADO_H, 0.09, 0.05], [3.62, 0.15, 0.09]] as const) { if (b.h < y + 0.4) continue; for (let s = s0; s < s1 - 0.05;) { const w = Math.min(s1 - s, 0.72), hh = hole?.(y), cut = hh && s + w > hh[0] && s < hh[1]; if (!cut && !r.chance(0.05)) { g.at(s + w / 2, y, n + d / 2); block(g, r, w - 0.014, h, d + 0.16, mul(y < 2 ? mul(hue.pot.base, 0.8) : BONE, r.range(0.85, 1.05)), { bevel: 0.035, rough: 0.28, wear: 0.6, skip: 16, ao: 0.95 }); g.pop(); } s += w; } }
  if (arched) arch(g, r, c, spring, W, n + 0.08, kind === 'door' ? 15 : 13, 0.6, mix(TILE, BONE, 0.5), mul(INDIGO.base, 1.15));
  if (kind === 'vat') { // inside of the alcove
    const D = n - 1.15, dim = (q: RGB) => mul(q, 0.75); for (const sd of [-1, 1]) for (let y = 0; y < spring; y += 0.4) { g.at(c + sd * (W + 0.14), y + 0.2, n - 0.62); block(g, r, 0.28, 0.385, 1.14, dim(y < DADO_H ? DADO : TILE), { bevel: 0.03, ao: 0.42, rough: 0.35 }); g.pop(); }
    for (let k = 0; k < 9; k++) { const a = (k + 0.5) / 9 * Math.PI; g.at(c + Math.cos(a) * (W + 0.12), spring + Math.sin(a) * (W + 0.12), n - 0.72, 0, 0, a); block(g, r, 0.24, Math.PI * W / 9 * 1.06, 0.95, dim(DADO), { bevel: 0.03, ao: 0.34, rough: 0.4 }); g.pop(); }
    tiled(g, r, c - W, c + W, { n: D, top: () => spring + W + 0.2, col: (s, y, q) => mul(wallCol(hall)(s, y, q), 0.8), ao: () => 0.42 }); plane(g, c - W - 0.2, c + W + 0.2, -0.1, spring + W + 0.2, D - 0.03, GROUT, 0.3);
    const f = [[c - W, n], [c + W, n], [c + W, D], [c - W, D]].map(v => g.v(v[0]!, 0.0, v[1]!, 0, 1, 0, DADO, 0.4, 0.5)); g.quad(f[0]!, f[1]!, f[2]!, f[3]!);
  }
  // What shows where tiles are gone, and what the shadows see.
  const H = Math.max(0.25, b.h - 0.15); if (arched) { const y = spring + R * 0.98; for (const [a, z] of [[s0 - 0.5, c - W - 0.06], [c + W + 0.06, s1 + 0.5]] as const) plane(g, a, z, -0.4, H, n - 0.032, GROUT, 0.55, true); if (H > y) plane(g, c - W - 0.1, c + W + 0.1, y, H, n - 0.032, GROUT, 0.55, true); } else plane(g, s0 - 0.5, s1 + 0.5, -0.4, H, n - 0.032, GROUT, 0.55, true);
  capstones(g, r, s0, s1, n, top);
}
/** The wall's broken top edge: a few courses of rough core, stepping. */
function capstones(g: Geo, r: Rng, s0: number, s1: number, n: number, top: (s: number) => number) { for (let s = s0 - 0.05; s < s1;) { const w = Math.min(s1 + 0.05 - s, r.range(0.5, 0.95)), t = top(s + w / 2); g.at(s + w / 2, t - 0.14 + r.range(-0.06, 0.05), n - 0.24, r.range(-0.03, 0.03), r.range(-0.05, 0.05), r.range(-0.04, 0.04)); block(g, r, w - 0.02, 0.3, 0.46, mix(DADO, WORN, r.range(0.2, 0.7)), { bevel: 0.055, wear: 1.7, rough: 0.7 }); g.pop(); s += w; } }
export function collar(g: Geo, y: number, R: number, h: number, out: number, col: RGB, N = 30, bolts = 0, r?: Rng) { // ring round the local y axis
  const pr = [[0, 0, 0.1, -1], [out * 0.8, 0, 0.8, -0.7], [out, h * 0.18, 1, -0.1], [out, h * 0.82, 1, 0.1], [out * 0.8, h, 0.8, 0.7], [0, h, 0.1, 1]] as const, rows = pr.map(([o, yy, nr, ny]) => Array.from({ length: N }, (_, k) => { const a = k / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return g.v(c * (R + o), y + yy, s * (R + o), c * nr, ny, s * nr, mul(col, 0.85 + 0.3 * noise(c * 3 + y, s * 3, R) + (o < out * 0.5 ? -0.3 : 0)), 1, 0.4); }));
  g.noShadow(() => { for (let i = 0; i < 5; i++) for (let k = 0; k < N; k++) { const m = (k + 1) % N; g.quad(rows[i]![k]!, rows[i + 1]![k]!, rows[i + 1]![m]!, rows[i]![m]!); } });
  if (r) for (let k = 0; k < bolts; k++) { const a = (k + 0.5) / bolts * Math.PI * 2; g.at(Math.cos(a) * (R + out * 0.55), y + h, Math.sin(a) * (R + out * 0.55), 0, a); block(g, r, 0.07, 0.05, 0.07, mul(col, 0.8), { bevel: 0.018, wear: 0.3 }); g.pop(); }
}
/** Pilaster: dark plinth, rounded tiled shaft, copper collar, and the start of a vault. */
function pier(G: Sets, r: Rng, a: number, b: number, H: number, { hue, dado, tile: pale }: Hall) {
  const g = G.tile, c = (a + b) / 2, w = b - a, f = -0.12, full = H > 4.4, sh = 3.3, D = SET - 0.02 + f; const round = (hw: number, d: number) => (p: { x: number; z: number }) => { const k = Math.min(1, Math.abs(p.x) / hw); if (p.z > 0) p.z -= d * k * k * k * k; };
  if (H < 1.2) { g.at(c, H / 2 - 0.1, f - 0.4); block(g, r, w, Math.max(0.3, H), 0.8, mix(DADO, WORN, 0.4), { bevel: 0.07, wear: 1.6, rough: 0.5 }); g.pop(); return; }
  g.at(c, 0.14, f - D / 2 + 0.03); block(g, r, w + 0.12, 0.36, D + 0.12, mul(DADO, 1.15), { bevel: 0.07, rough: 0.35, skip: 16 }); g.pop();
  const top = full ? sh : H, n = Math.max(1, Math.round((top - 0.32) / 0.46)), h = (top - 0.32) / n;
  for (let k = 0; k < n; k++) { const y = 0.32 + (k + 0.5) * h, band = y < DADO_H, col = band ? mix(dado, DADO, r.range(0.1, 0.6)) : mix(pale, k % 3 === 2 ? mul(INDIGO.base, 1.4) : BONE, k % 3 === 2 ? 0.75 : r.range(0.1, 0.4)); g.at(c + r.range(-0.006, 0.006), y, f - D / 2); block(g, r, w - 0.04, h - 0.016, D, mul(col, r.range(0.9, 1.06)), { bevel: 0.05, rough: 0.3, wear: 0.8, skip: 16, nx: 7, bx: 0.05, bend: round(w / 2, 0.2), ao: 0.62 + 0.38 * smooth(0, 0.9, y) }); g.pop(); }
  if (!full) return;
  for (const [y, hh, o] of [[sh + 0.08, 0.18, 0.05], [sh + 0.27, 0.2, 0.14]] as const) { g.at(c, y, f - D / 2 + o / 2); block(g, r, w + o * 1.5, hh, D + o, mul(BONE, 0.95), { bevel: 0.05, rough: 0.3, skip: 16, nx: 7, bx: 0.05, bend: round(w / 2 + o, 0.2) }); g.pop(); }
  const m = G.copper, pts = curve([vec(c - w / 2 - 0.02, 0.0, -SET + 0.02), vec(c - w / 2 - 0.02, 0, f - 0.3), vec(c - w * 0.32, 0, f + 0.012), vec(c, 0, f + 0.03), vec(c + w * 0.32, 0, f + 0.012), vec(c + w / 2 + 0.02, 0, f - 0.3), vec(c + w / 2 + 0.02, 0, -SET + 0.02)], 16); for (const y of [DADO_H, 2.9]) tube(m, pts.map(p => vec(p.x, y, p.z)), () => 0.045, 6, patina(r));
  // Springing of the vault, broken off.
  const N = r.int(3, 5), R = 3.4; for (let k = 0; k < N; k++) { const t = (k + 0.5) * 0.165, an = Math.PI - t; g.at(c, sh + 0.4 + Math.sin(an) * R, f - 0.42 + R + Math.cos(an) * R, t); block(g, r, w * 0.66, 0.54, 0.4, mul(k % 2 ? INDIGO.base : mix(TILE, BONE, 0.4), 1), { bevel: 0.055, rough: 0.32, wear: k === N - 1 ? 2.6 : 0.8 }); g.pop(); }
  for (let y = sh + 0.38; y < H - 0.1; y += 0.42) { g.at(c, y + 0.21, -SET + 0.02); block(g, r, w - 0.04, 0.4, 0.5, mix(TILE, WORN, r.next()), { bevel: 0.045, rough: 0.4, skip: 16 }); g.pop(); }
  if (r.chance(0.45)) { const q = new Runs(r, w * 0.8, r.range(1.2, 2.6), { every: 0.2 }); runs(G.clay, q, w * 0.8, { base: hue.pot.base, deep: hue.pot.deep, edge: hue.pot.edge }, onWall(c, sh - 0.02, f + 0.002), { ds: 0.045 }); }
}

/** The floor ends in the wall of a tank: a rounded kerb, tiles going down into the dark, and what slopped over. */
export function nearEdges(G: Sets, L: Layout, seed: number, hue: Hue) {
  const r = new Rng(hash2(seed, 23)), g = G.tile;
  for (const run of L.runs) {
    if (run.far) continue; for (const q of [G.tile, G.clay]) q.push(run.m); const s0 = run.a === 'out' ? -0.3 : 0, s1 = run.b === 'out' ? run.len + 0.3 : run.len, n = 0.32;
    tiled(g, r, s0, s1, { n, y0: -3.12, top: () => -0.2, th: 0.48, tw: 0.48, col: (_s, y, q) => mul(y > -0.8 ? mix(INDIGO.base, DADO, q.next()) : mix(TILE, WORN, q.range(0.3, 1)), q.range(0.7, 0.95)), ao: (_s, y) => 0.9 * Math.pow(smooth(-3.3, 0, y), 1.3) + 0.03, lost: 0.03 });
    g.noShadow(() => { plane(g, s0, s1, -3.4, -0.1, n - 0.04, DARK, 0.3); });
    for (let s = s0; s < s1 - 0.05;) { const w = Math.min(s1 - s, r.range(0.6, 0.8)), gone = noise((s + run.x0) * 0.5, run.z0 * 0.9, 9) > 0.5; g.at(s + w / 2, gone ? -0.12 : 0.02, 0.17 + r.range(-0.01, 0.015), 0, 0, r.range(-0.012, 0.012)); block(g, r, w - 0.014, gone ? 0.16 : 0.34, 0.36, mul(gone ? DADO : mix(BONE, TILE, r.range(0.3, 0.8)), r.range(0.85, 1)), { bevel: 0.085, rough: 0.3, wear: gone ? 2.4 : 0.8 }); g.pop(); s += w; }
    for (let s = s0 + r.range(0.5, 3); s < s1 - 1.2; s += r.range(3.4, 6.5)) { const W = r.range(0.8, 1.7), q = new Runs(r, W, r.range(1, 2.3)); if (s + W < s1) runs(G.clay, q, W, { base: hue.pot.base, deep: hue.pot.deep, edge: hue.pot.edge }, (u, d, o) => { const k = d - 0.3; if (k < 0) { const a = d / 0.3 * Math.PI / 2; o[0] = s + W / 2 + u; o[1] = 0.08 + Math.cos(a) * 0.11; o[2] = 0.2 + Math.sin(a) * 0.155; o[3] = 0; o[4] = Math.cos(a); o[5] = Math.sin(a); } else { o[0] = s + W / 2 + u; o[1] = 0.08 - k; o[2] = 0.355; o[3] = 0; o[4] = 0; o[5] = 1; } }, { ao: d => 1 - 0.7 * smooth(0.4, 2.4, d) }); }
    for (const q of [G.tile, G.clay]) q.pop();
  }
}

export type PillarStyle = 'drum' | 'pipe' | 'tree' | 'column' | 'vat';
/** drum: a round tiled column that glaze has run down. column: the same, clean, black and white. pipe: a copper standpipe with a wheel.
 *  tree: a drying post with round shelves. (vat stands low and never fades: see works.ts.) Returns its height. */
export function pillar(G: Sets, p: { x: number; z: number; r: number }, seed: number, hue: Hue, style: PillarStyle, foot: Geo): number {
  const r = new Rng(hash2(seed, Math.round(p.x * 91 + p.z * 37))), R = p.r - 0.05, H = r.range(4.4, 5.8); for (const q of [G.tile, G.clay, G.copper, foot]) q.at(p.x, 0, p.z);
  let g = foot; const drum = (y0: number, y1: number, rad: number, n: number, ph: number, col: (k: number) => RGB, o: { bevel?: number; wear?: number; ao?: number; drop?: number } = {}) => { for (let k = 0; k < n; k++) { if (o.drop && r.chance(o.drop)) continue; const wd = Math.PI * 2 / n * (1 - 0.012 / rad), dp = 0.28; g.at(0, (y0 + y1) / 2, 0, 0, (k + ph) / n * Math.PI * 2); block(g, r, 1, y1 - y0 - 0.014, dp, mul(col(k), r.range(0.9, 1.07)), { bevel: o.bevel ?? 0.04, rough: 0.3, skip: 16, nx: n > 10 ? 3 : 6, bx: 0.04 / (rad * wd), wear: o.wear ?? 0.7, ao: o.ao ?? 1, bend: q => { const u = q.x * wd, rr = rad - dp / 2 + q.z; q.x = Math.sin(u) * rr; q.z = Math.cos(u) * rr; } }); g.pop(); } };
  drum(-0.05, 0.22, R + 0.17, 8, 0, () => mul(DADO, 1.2), { bevel: 0.07 }); drum(0.22, 0.38, R + 0.07, 8, 0.5, () => BONE, { bevel: 0.055 });
  { const c = foot.v(0, 0.372, 0, 0, 1, 0, mul(BONE, 0.62), 0.8, 0.4), rim = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2; return foot.v(Math.sin(a) * (R - 0.1), 0.372, Math.cos(a) * (R - 0.1), 0, 1, 0, mul(BONE, 0.5), 0.6, 0.4); }); rim.forEach((v, i) => foot.tri(c, v, rim[(i + 1) % 16]!)); } // solid once the pillar has thinned away
  foot.pop(); g = G.tile;
  if (style === 'tree') {
    const top = 3.3; g.at(0, top / 2 + 0.3, 0); block(g, r, 0.3, top, 0.3, mul(WOOD[1]!, 0.9), { bevel: 0.05, rough: 0.8, wear: 1.6 }); g.pop(); const pots = G.clay, keep = pots.noRings; pots.noRings = true;
    [[0.78, 0.68], [1.66, 0.6], [2.5, 0.5]].forEach(([y, R0], k) => {
      for (let i = 0; i < 5; i++) { const x = (i - 2) * R0! * 0.4, l = 2 * Math.sqrt(Math.max(0.05, R0! * R0! - x * x)); g.at(x, y!, 0, 0, r.range(-0.01, 0.01)); block(g, r, R0! * 0.38, 0.055, l, mul(r.pick(WOOD), r.range(1, 1.35)), { bevel: 0.014, rough: 0.8, wear: 1.4 }); g.pop(); }
      for (const a of [0, Math.PI / 2]) { g.at(0, y! - 0.07, 0, 0, a); block(g, r, R0! * 1.7, 0.08, 0.09, mul(WOOD[2]!, 1.1), { bevel: 0.015, rough: 0.8 }); g.pop(); }
      const n = 6 - k; for (let i = 0; i < n; i++) { if (r.chance(0.12)) continue; const a = (i + r.range(-0.15, 0.15)) / n * 6.283 + k, s = r.range(0.8, 1.1), done = r.chance(0.45), d = R0! - 0.18; pots.at(Math.cos(a) * d, y! + 0.028, Math.sin(a) * d, 0, r.range(0, 6)); pot(pots, new Shell({ prof: [[0, 0], [0.08 * s, 0], [0.15 * s, 0.12 * s], [0.145 * s, 0.25 * s], [0.09 * s, 0.35 * s], [0.115 * s, 0.4 * s]], wall: 0.016, clay: r.pick(BISQUE), glaze: done ? r.pick([PLUM, EMERALD, OCHRE]).pot : null, line: 0.45, drip: 0.25, seed: r.range(0, 30) }), 14, 8); pots.pop(); }
    }); pots.noRings = keep; return top + 0.3;
  }
  if (style === 'drum' || style === 'column') {
    const plain = style === 'column', lo = plain ? mul(DADO, 0.7) : INDIGO.base;
    let y = 0.38, k = 0; while (y < H) { const h = 0.44, band = k === 3 || k === 8, dado = k < 3; drum(y, y + h, R - 0.02 - (k > 3 ? 0.03 : 0), 14, 0, i => (plain ? ((i >> 1) + k) % 7 === 0 || band || dado ? lo : mix(MILK.base, BONE, i % 2 ? 0.7 : 0.2) : band ? mul(hue.pot.base, 0.95) : dado ? mix(INDIGO.base, DADO, (i % 2) * 0.6) : mix(TILE, BONE, i % 2 ? 0.5 : 0.1)), { ao: 0.7 + 0.3 * smooth(0, 1, y), ...(y + h >= H ? { drop: 0.5, wear: 2.4 } : {}) }); y += h; k++; }
    g.at(0, y * 0.5 - 0.2, 0); block(g, r, R * 1.3, y - 0.5, R * 1.3, DADO, { bevel: 0.25, wear: 2, ao: 0.6 }); g.pop();
    for (const [yy, hh] of [[1.7, 0.1], [3.9, 0.1]] as const) if (yy < H) collar(G.copper, yy, R - 0.04, hh, 0.07, patina(r));
    if (plain) return y; const W = Math.PI * 2 * R, q = new Runs(r, W, Math.min(3.4, H - 1.2), { wrap: true, every: 0.24 }); runs(G.clay, q, W, { base: hue.pot.base, deep: hue.pot.deep, edge: hue.pot.edge }, onRound(y - 0.5, R, () => R - 0.035), { ds: 0.055, dd: 0.14, wrap: true }); r.next(); return y;
  }
  const m = G.copper, Q = R * 0.74; drum(0.38, 0.86, R - 0.02, 12, 0, i => mix(INDIGO.base, DADO, (i % 2) * 0.6), { ao: 0.85 }); drum(0.86, 1.0, R + 0.05, 8, 0, () => BONE, { bevel: 0.05 });
  const body: RGB = patina(r), bend = vec(r.range(-0.3, 0.3), 0, r.range(-0.3, 0.3)); tube(m, curve([vec(0, 0.95, 0), vec(0, 2, 0), vec(0, H - 0.4, 0), vec(bend.x * 0.2, H, bend.z * 0.2)], 12), () => Q, 26, t => mul(mix(body, TARNISH, 0.5 * smooth(0.5, 1, fbm(t * 9, 1, seed % 77) + 0.5)), 1));
  for (const y of [1.0, 2.55, H - 0.55]) { collar(m, y, Q - 0.01, 0.1, 0.14, mul(patina(r), 1.05), 30, 10, r); if (y > 1) collar(m, y - 0.11, Q - 0.01, 0.1, 0.14, mul(patina(r), 0.9)); }
  // Hand wheel and gauge, on the side the player sees.
  const f = 0.5 + r.range(-0.4, 0.4); m.at(0, 1.78, 0, 0, f); tube(m, [vec(0, 0, Q * 0.8), vec(0, 0, Q + 0.3)], () => 0.05, 8, body); const pts = Array.from({ length: 25 }, (_, i) => vec(Math.cos(i / 24 * 6.28319) * 0.3, Math.sin(i / 24 * 6.28319) * 0.3, Q + 0.26)); tube(m, pts, () => 0.034, 7, mul(COPPER, 1.1)); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + 0.4; tube(m, [vec(Math.cos(a) * 0.3, Math.sin(a) * 0.3, Q + 0.26), vec(-Math.cos(a) * 0.3, -Math.sin(a) * 0.3, Q + 0.26)], () => 0.022, 6, COPPER); } m.pop();
  const W = Math.PI * 2 * Q, q = new Runs(r, W, 1.5, { wrap: true, every: 0.3, sheet: 0.1 }); runs(G.clay, q, W, { base: hue.pot.base, deep: hue.pot.deep, edge: hue.pot.edge }, onRound(2.5, Q, () => Q + 0.004), { ds: 0.055, wrap: true }); return H;
}
export { clamp01, patina, MILK };
