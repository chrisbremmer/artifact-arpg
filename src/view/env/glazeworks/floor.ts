// The floor: worn octagon tiles with small glazed squares between them, a round centrepiece under the roof-light, gutters and slick patches.
import { Rng, hash2 } from '../../../core/rng.ts';
import type { Room } from '../../../sim/types.ts';
import { area, centroid, clipPoly, fbm, hex, inset, mix, mul, noise, roughen, slab, smooth, tube, vec, type Geo, type P2, type RGB } from '../geo.ts';
import { SET, type Layout } from '../layout.ts';
import type { Dish } from '../masonry.ts';
import { BONE, COPPER, DADO, EMERALD, GROUT, INDIGO, MILK, OCHRE, PLUM, TARNISH, WOOD } from './palette.ts';
import type { Hall } from './halls.ts';

/** The clear round of floor nearest the roof-light, for the centrepiece. taken(x, z, margin): something else lies there. */
export function findCentre(L: Layout, taken: (x: number, z: number, m: number) => boolean, wells: readonly { x0: number; z0: number; x1: number; z1: number }[]): Dish | null {
  const { moon, pillars, doors } = L.room, fits = (x: number, z: number, r: number) => { if (pillars.some(p => Math.hypot(p.x - x, p.z - z) < r + p.r + 0.25) || doors.some(d => Math.hypot(d.x - x, d.z - z) < r + 1.6) || wells.some(w => Math.hypot(Math.max(w.x0 - x, 0, x - w.x1), Math.max(w.z0 - z, 0, z - w.z1)) < r + 0.2) || taken(x, z, 0.3)) return false; for (let a = 0; a < 24; a++) { const c = x + Math.cos(a * 0.2618) * (r + 0.4), s = z + Math.sin(a * 0.2618) * (r + 0.4); if (!L.floor(c, s) || taken(c, s, -0.15)) return false; } return true; };
  let best: Dish | null = null, score = 0; for (let k = 0; k < 90; k++) { const d = Math.sqrt(k) * 0.6, x = moon.x + Math.cos(k * 2.4) * d, z = moon.z + Math.sin(k * 2.4) * d; for (let r = 4; r > 2; r -= 0.25) if (fits(x, z, r)) { const s = r - d * 0.16; if (s > score) { score = s; best = { x, z, r }; } break; } }
  return best;
}
export const PITCH = 1.08;
const CUT = PITCH * 0.21, BED = hex('#2a2438');
/** A straight gutter from a wall to the pool, along x or z. */
/** half: half its width. deep: a trench with a grating instead of liquid. */
export interface Gutter { ax: 'x' | 'z'; at: number; from: number; to: number; half: number; deep?: boolean; /** Width of a stone kerb on each side. */ kerb?: number }
export const GUT = 0.17;
const inGutter = (q: Gutter, x: number, z: number, pad: number) => { const u = q.ax === 'x' ? x : z, v = q.ax === 'x' ? z : x; return Math.abs(v - q.at) < q.half + (q.kerb ?? 0) + pad && u > q.from - (q.half > 0.4 ? 9 : pad) && u < q.to + (q.half > 0.4 ? 9 : pad); };
/** Cut a tile along the gutter that crosses it: what is left on either side. */
function split(p: P2[], q: Gutter | null): P2[][] {
  if (!q) return [p]; const c = centroid(p); if (!inGutter(q, c[0], c[1], PITCH * 0.6)) return [p]; const x = q.ax === 'z' ? 1 : 0, z = 1 - x, w = q.half + 0.05 + (q.kerb ?? 0);
  return [clipPoly(p, x, z, q.at - w), clipPoly(p, -x, -z, -q.at - w)].filter(v => v.length > 2);
}
export interface FloorPlan { L: Layout; seed: number; hall: Hall; centre: Dish | null; gutters: Gutter[]; wet: (x: number, z: number) => number }
/** wet: above 0 where liquid covers the floor. */
export function tiles(g: Geo, P: FloorPlan) {
  const { L, seed, hall, centre: D } = P, { hue, light, dark } = hall, r = new Rng(hash2(seed, 41)), { room } = L, style = hash2(seed, 5) % 3;
  const under = (x: number, z: number, m: number) => P.wet(x, z) > m, dots: RGB[] = [mul(hue.pot.base, 0.62), INDIGO.base, mul(hue.pot.base, 0.42), DADO], X0 = room.ox - 2, Z0 = room.oz - 2, X1 = room.ox + room.w + 1, Z1 = room.oz + room.d + 1;
  const tone = () => mix(light, r.chance(0.2) ? mul(BONE, 0.62) : mul(light, 1.12), r.range(0, 0.5)); let inlay = false;
  const splits = (p: P2[]) => { let out = [p]; for (const q of P.gutters) out = out.flatMap(v => split(v, q)); return out; };
  const lay = (p: P2[], col: RGB, rough: number, dot: boolean, wood = false) => {
    const c0 = centroid(p); if (!L.paved(c0[0], c0[1])) return;
    if (D && !inlay) { const dx = c0[0] - D.x, dz = c0[1] - D.z, l = Math.hypot(dx, dz) || 1; if (l < D.r) { p = clipPoly(p, -dx / l, -dz / l, -(dx * D.x + dz * D.z) / l - D.r - 0.03); if (p.length < 3) return; } else if (l < D.r + 1.6) p = clipPoly(p, -dx / l, -dz / l, -(dx * D.x + dz * D.z) / l - D.r - 0.03); if (p.length < 3) return; }
    for (let q of splits(p)) {
      q = inset(q, dot ? 0.014 : r.range(0.014, 0.02)); if (q.length < 3 || Math.abs(area(q)) < 0.012) continue; const c = centroid(q); if (under(c[0], c[1], 0.45)) continue;
      const inside = L.dist(c[0], c[1]) === 0; if (inside && !dot && !wood && r.chance(0.012)) continue; // a tile that has gone, down to the bed
      const parts: P2[][] = !dot && !wood && r.chance(0.13) ? (() => { const a = r.range(0, Math.PI), x = Math.cos(a), z = Math.sin(a), k = x * c[0] + z * c[1] + r.range(-0.15, 0.15); return [inset(clipPoly(q, x, z, k), 0.006), inset(clipPoly(q, -x, -z, -k), 0.006)]; })() : [q];
      const stain = smooth(0.1, 0.7, fbm(c[0] * 0.3 + 3, c[1] * 0.3, seed % 89)), base = mix(col, mul(hue.base, 0.6), stain * (dot || wood ? 0 : 0.26));
      for (const s of parts) { if (s.length < 3) continue; const t = r.range(0.9, 1.08), damp = smooth(-0.2, 0.5, fbm(c[0] * 0.22 + 5, c[1] * 0.22, 2)); slab(g, dot ? s : roughen(s, 0.6, 0.008, r), mul(base, t), { top: r.range(-0.008, 0.006), depth: 0.1, bevel: dot ? 0.018 : 0.026, tiltX: r.range(-0.006, 0.006), tiltZ: r.range(-0.006, 0.006), rough: rough - 0.2 * damp, edge: mul(base, 1.22), colFn: (a, b) => mul(base, t * (0.93 + 0.16 * fbm(a * 1.4, b * 1.4, 7))) }); }
    }
  };
  if (hall.floor === 'octagon') { const i0 = Math.floor(X0 / PITCH), i1 = Math.ceil(X1 / PITCH), j0 = Math.floor(Z0 / PITCH), j1 = Math.ceil(Z1 / PITCH); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = (i + 0.5) * PITCH, z = (j + 0.5) * PITCH, h = PITCH / 2, k = CUT;
    // Laid in a pattern: a dark band a few tiles in from the walls, or stripes across the hall, or a scatter.
    const e = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !L.floor(x + a! * 1.9, z + b! * 1.9)), e2 = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !L.floor(x + a! * 0.85, z + b! * 0.85));
    const alt = style === 0 ? e && !e2 : style === 1 ? ((i % 4) + 4) % 4 === 0 && ((j % 2) + 2) % 2 === 0 : ((i + j) % 5 + 5) % 5 === 0 && noise(i * 0.4, j * 0.4, 2) > 0;
    const col = alt ? mix(light, dark, 0.62) : tone();
    lay([[x - h + k, z - h], [x + h - k, z - h], [x + h, z - h + k], [x + h, z + h - k], [x + h - k, z + h], [x - h + k, z + h], [x - h, z + h - k], [x - h, z - h + k]], col, 0.62, false);
    const X = x + h, Z = z + h; lay([[X, Z - k], [X + k, Z], [X, Z + k], [X - k, Z]], dots[(i * 3 + j * 5 + (style === 2 ? r.int(0, 3) : 0) & 3)]!, 0.34, true);
  }
  } else if (hall.floor === 'bond') { // long bricks, each course shifted by half
    const w = 1.5, h = 0.58; for (let j = Math.floor(Z0 / h); j * h < Z1; j++) for (let i = Math.floor(X0 / w) - 1; i * w < X1; i++) { const x = (i + (j & 1) * 0.5) * w, z = j * h; lay([[x, z], [x + w, z], [x + w, z + h], [x, z + h]], r.chance(0.16) ? mix(light, dark, 0.75) : r.chance(0.05) ? mul(hue.pot.base, 0.55) : tone(), 0.5, false); }
  } else if (hall.floor === 'hex') {
    const R = 0.56, w = R * Math.sqrt(3); for (let j = Math.floor(Z0 / (R * 1.5)); j * R * 1.5 < Z1; j++) for (let i = Math.floor(X0 / w) - 1; i * w < X1; i++) { const x = (i + (j & 1) * 0.5) * w, z = j * R * 1.5, k = (((i - (j >> 1)) % 3) + 3 + (j % 3) + 3) % 3; lay(Array.from({ length: 6 }, (_, n): P2 => [x + Math.sin(n * Math.PI / 3) * R, z - Math.cos(n * Math.PI / 3) * R]), k === 0 && style ? mix(light, dark, 0.8) : tone(), 0.46, false); }
  } else if (hall.floor === 'slab') { // broad slabs with a thin dark line between
    const w = 1.9; for (let j = Math.floor(Z0 / w); j * w < Z1; j++) for (let i = Math.floor(X0 / w); i * w < X1; i++) { const x = i * w, z = j * w, b = 0.11; lay([[x + b, z + b], [x + w - b, z + b], [x + w - b, z + w - b], [x + b, z + w - b]], tone(), 0.42, false); lay([[x + b, z - b], [x + w - b, z - b], [x + w - b, z + b], [x + b, z + b]], dark, 0.3, true); lay([[x - b, z + b], [x + b, z + b], [x + b, z + w - b], [x - b, z + w - b]], dark, 0.3, true); lay([[x - b, z - b], [x + b, z - b], [x + b, z + b], [x - b, z + b]], mul(MILK.base, 0.5), 0.3, true); }
  } else { // timber walks between beds of square tiles set out to dry
    const s = 0.72, bed = 4, walk = 1.7, T = bed * s + walk, along = hash2(seed, 6) % 2 === 0, at = (u: number, v: number): P2 => (along ? [u, v] : [v, u]), U0 = along ? X0 : Z0, U1 = along ? X1 : Z1, V0 = along ? Z0 : X0, V1 = along ? Z1 : X1, quad = (u0: number, v0: number, u1: number, v1: number): P2[] => { const q = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]; return along ? q : q.reverse(); };
    for (let k = Math.floor(V0 / T); k * T < V1; k++) {
      const v = k * T; for (let m = 0; m < bed; m++) for (let u = Math.floor(U0 / s) * s; u < U1; u += s) { const fresh = noise(u * 0.5, v + m * 0.8, 6) > 0.35; lay(quad(u, v + m * s, u + s, v + (m + 1) * s), fresh && (m + Math.round(u / s)) % 2 !== 0 ? mix(mul([PLUM, EMERALD, OCHRE][k % 3 < 0 ? k % 3 + 3 : k % 3]!.pot.base, 0.7), light, 0.35) : tone(), fresh ? 0.3 : 0.75, false); }
      for (let m = 0; m < 5; m++) { const w = walk / 5; for (let u = U0 + r.range(0, 2) - 2; u < U1;) { const l = r.range(1.7, 2.7); lay(quad(u, v + bed * s + m * w, u + l, v + bed * s + (m + 1) * w), mul(r.pick(WOOD), r.range(1.05, 1.4)), 0.8, false, true); u += l; } }
    }
  }
  if (D && (hall.feature === 'rose' || hall.feature === 'wheel')) rosette();
  /** A pattern as wide as the hall, laid as part of the floor: black and white petals, or every glaze the works ever made. */
  function rosette() {
    const { x, z, r: R } = D!, big = D; let k = 0; const turn = r.range(0, 1), wheel = hall.feature === 'wheel', N = wheel ? 24 : 32; // more tiles further out: their edges are straight, and long ones would part from the ring inside
    for (let a = R * 0.14; a < R - 0.02; k++) { const b = Math.min(R, a + (k % 3 === 2 ? 0.3 : 0.92)), thin = b - a < 0.4, n = a < 1.4 ? N / 2 : a < 3.4 ? N : 48; for (let i = 0; i < n; i++) {
      const wd = Math.PI * 2 / n, a0 = turn + (i + (wheel ? 0 : k * 0.5)) * wd, p = wedge(a, b, a0, a0 + wd, 0.004).map((q): P2 => [q[0] + x, q[1] + z]);
      const col = wheel ? (thin ? mul(BONE, 0.5) : mul(mix(FAN[Math.floor(i * FAN.length / n) % FAN.length]!, mul(BONE, 0.7), 0.4 - 0.32 * a / R), i % 2 ? 0.85 : 1)) : thin ? mul(hall.second.pot.base, 0.62) : (i + k) % 2 ? dark : mul(light, 1.1);
      inlay = true; lay(p, col, wheel ? 0.3 : 0.38, true); inlay = false; } a = b; }
    lay(Array.from({ length: 20 }, (_, i): P2 => [x + Math.cos(i * 0.31416) * big!.r * 0.14, z + Math.sin(i * 0.31416) * big!.r * 0.14]), mul(BONE, 0.6), 0.3, true);
  }

  // Bed under the tiles, seen through the joints.
  for (let j = -1; j < room.d + 1; j++) for (let i = -1; i < room.w + 1; i++) { const x = room.ox + i, z = room.oz + j; if (!L.paved(x + 0.5, z + 0.5)) continue; let ps: P2[][] = [[[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]]]; for (const q of P.gutters) if (q.deep) ps = ps.flatMap(p => split(p, q)); for (const p of ps) { const v = p.map(c => g.v(c[0], -0.05, c[1], 0, 1, 0, BED, 0.4, 0.6)); for (let n = 2; n < v.length; n++) g.tri(v[0]!, v[n - 1]!, v[n]!); } }
}

/** Glaze samples in the round: every hue the works ever made, each thinned step by step towards the middle. */
const FAN: RGB[] = [PLUM.pot.base, hex('#8a5a86'), INDIGO.base, hex('#5a5488'), hex('#7c7690'), MILK.base, hex('#8f7a62'), OCHRE.pot.base, hex('#6a4220'), hex('#5e6234'), EMERALD.pot.base, hex('#1c4a3c')];
const wedge = (r0: number, r1: number, a0: number, a1: number, gap: number): P2[] => {
  const n = Math.max(2, Math.ceil((a1 - a0) * r1 / 0.3)), out: P2[] = []; for (let i = 0; i <= n; i++) { const a = a0 + gap / r1 + (a1 - a0 - 2 * gap / r1) * i / n; out.push([Math.cos(a) * (r1 - gap), Math.sin(a) * (r1 - gap)]); }
  for (let i = n; i >= 0; i--) { const a = a0 + gap / r0 + (a1 - a0 - 2 * gap / r0) * i / n; out.push([Math.cos(a) * (r0 + gap), Math.sin(a) * (r0 + gap)]); } return out;
};
const ringOf = (g: Geo, r0: number, r1: number, y: number, h: number, col: RGB, rough: number, glaze = 0, N = 72) => {
  const pr: [number, number, number, number][] = [[r0, y - 0.05, -1, 0], [r0, y + h * 0.6, -0.7, 0.7], [r0 + (r1 - r0) * 0.25, y + h, 0, 1], [r1 - (r1 - r0) * 0.25, y + h, 0, 1], [r1, y + h * 0.6, 0.7, 0.7], [r1, y - 0.05, 1, 0]];
  const rows = pr.map(([q, yy, nr, ny]) => { const o: number[] = []; for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); o.push(g.v(c * q, yy, s * q, c * nr, ny, s * nr, mul(col, 0.88 + 0.2 * noise(c * 5, s * 5, q)), 1, rough, glaze)); } return o; });
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < N; k++) { const m = (k + 1) % N; g.quad(rows[i]![k]!, rows[i]![m]!, rows[i + 1]![m]!, rows[i + 1]![k]!); }
};
/** A copper drain as wide as a room, with the glaze that ran down it still standing underneath. */
export function grate(clay: Geo, copper: Geo, d: Dish, seed: number) {
  const r = new Rng(hash2(seed, 911)), R = d.r, bar = (x0: number, z0: number, x1: number, z1: number, w: number, y: number) => { // flat bar with rounded shoulders
    const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, n = Math.max(1, Math.round(l / 0.5)); let was: number[] | null = null;
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, col = mul(mix(COPPER, TARNISH, 0.6 + 0.3 * noise(x * 2, z * 2)), 0.62), row = ([[-1, -0.09, -1, 0], [-1, -0.012, -0.8, 0.6], [-0.6, 0, 0, 1], [0.6, 0, 0, 1], [1, -0.012, 0.8, 0.6], [1, -0.09, 1, 0]] as const).map(([k, h, q, up]) => copper.v(x - uz * k * w, y + h, z + ux * k * w, -uz * q, up, ux * q, mul(col, h < -0.05 ? 0.3 : 1))); if (was) for (let k = 0; k < 5; k++) copper.quad(was[k]!, was[k + 1]!, row[k + 1]!, row[k]!); was = row; }
  };
  copper.at(d.x, 0, d.z); clay.at(d.x, 0, d.z); const turn = r.range(0, 1);
  for (const [a, b] of [[0.955, 1], [0.62, 0.68], [0.3, 0.37]] as const) ringOf(copper, R * a, R * b, 0, 0.014, mul(mix(COPPER, TARNISH, 0.55), 0.7), 0.4);
  for (const [n, a, b, w] of [[40, 0.67, 0.965, 0.05], [24, 0.36, 0.63, 0.05], [12, 0.1, 0.31, 0.05]] as const) for (let i = 0; i < n; i++) { const q = turn + i / n * Math.PI * 2, sk = 0.16; bar(Math.cos(q) * R * a, Math.sin(q) * R * a, Math.cos(q + sk) * R * b, Math.sin(q + sk) * R * b, w, 0.008); }
  slab(clay, Array.from({ length: 20 }, (_, i): P2 => [Math.cos(i * 0.31416) * R * 0.12, Math.sin(i * 0.31416) * R * 0.12]), mul(BONE, 0.6), { top: 0.02, depth: 0.08, bevel: 0.03, rough: 0.3, glaze: 0.8 });
  copper.pop(); clay.pop();
}
/** Copper edges of a gutter; the liquid is laid by the caller. */
export function gutterEdges(copper: Geo, floor: Geo, q: Gutter) {
  const n = Math.max(2, Math.round((q.to - q.from) / 0.7)), pt = (u: number, v: number): P2 => (q.ax === 'x' ? [u, q.at + v] : [q.at + v, u]), s0 = q.ax === 'x' ? 1 : -1;
  for (const sd of [-1, 1]) { let was: number[] | null = null; for (let i = 0; i <= n; i++) { const u = q.from + (q.to - q.from) * i / n, col = mix(COPPER, TARNISH, 0.4 + 0.3 * noise(u * 1.3, sd)), row = ([[0, -0.07, -1, 0], [0.005, 0, -0.6, 0.8], [0.018, 0.012, 0, 1], [0.04, 0.012, 0, 1], [0.052, 0, 0.7, 0.7]] as const).map(([k, y, a, up]) => { const p = pt(u, sd * (q.half + k)), m = pt(0, sd * a), o = pt(0, 0); return copper.v(p[0], y, p[1], m[0] - o[0], up, m[1] - o[1], mul(col, y < -0.05 ? 0.35 : 1)); }); if (was) for (let k = 0; k < 4; k++) { if (sd * s0 > 0) copper.quad(was[k]!, was[k + 1]!, row[k + 1]!, row[k]!); else copper.quad(was[k]!, row[k]!, row[k + 1]!, was[k + 1]!); } was = row; } }
  const a = [pt(q.from, -q.half - 0.03), pt(q.from, q.half + 0.03), pt(q.to, q.half + 0.03), pt(q.to, -q.half - 0.03)].map(p => floor.v(p[0], -0.045, p[1], 0, 1, 0, mul(GROUT, 1.3), 0.5, 0.5)); if (q.ax === 'x') floor.quad(a[0]!, a[1]!, a[2]!, a[3]!); else floor.quad(a[0]!, a[3]!, a[2]!, a[1]!);
}
/** Find a gutter: straight from the wall to the pool's middle, clear of pillars and the centrepiece. */
export function findGutter(L: Layout, pool: { x: number; z: number } | null, D: Dish | null, reach: (x: number, z: number) => number): { gutter: Gutter; run: number; s: number } | null {
  if (!pool) return null; const door = L.room.doors[0]; let best: { gutter: Gutter; run: number; s: number } | null = null, len = 1e9;
  L.runs.forEach((run, i) => {
    if (!run.far) return; for (const off of [0, 0.7, -0.7]) {
      const at = (run.ax === 'x' ? pool.z : pool.x) + off, s = run.ax === 'x' ? run.z0 - at : at - run.x0, from = run.ax === 'x' ? run.x0 : run.z0, end = run.ax === 'x' ? pool.x : pool.z; if (s < 1.6 || s > run.len - 1.6 || end < from + 1.5) continue;
      let to = from, ok = false; for (; to < end + 1; to += 0.1) { const x = run.ax === 'x' ? to : at, z = run.ax === 'x' ? at : to; if (reach(x, z) > 0.12) { ok = true; break; } if (to > from + 0.2 && !L.floor(x, z)) break; if (L.room.pillars.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 0.6) || (D && Math.hypot(D.x - x, D.z - z) < D.r + 0.45)) break; }
      if (!ok || (door && Math.hypot(door.x - (run.ax === 'x' ? from : at), door.z - (run.ax === 'x' ? at : from)) < 3.4) || L.wallH(run.ax === 'x' ? from - SET : at, run.ax === 'x' ? at : from - SET) < 3) continue;
      if (to - from < len) { len = to - from; best = { gutter: { ax: run.ax, at, from: from - 0.25, to: to + 0.12, half: GUT }, run: i, s }; } break;
    }
  });
  return best;
}
/** A straight channel right across the hall, from a far wall to a near edge, clear of pillars, doors, tanks and slicks. */
export function findChannel(L: Layout, half: number, wells: readonly { x0: number; z0: number; x1: number; z1: number }[], deep: boolean, not: Gutter | null = null): Gutter | null {
  const { room } = L; let best: Gutter | null = null, score = 7;
  for (const ax of ['x', 'z'] as const) { if (not && not.ax !== ax) continue; const o = ax === 'x' ? room.oz : room.ox, n = ax === 'x' ? room.d : room.w, u0 = ax === 'x' ? room.ox : room.oz, un = ax === 'x' ? room.w : room.d, on = (p: { x: number; z: number }) => (ax === 'x' ? p.z : p.x);
    for (let at = o + 3; at < o + n - 3; at += 0.25) {
      if (not && Math.abs(at - not.at) < half * 2 + 1.2) continue; if (room.pillars.some(p => Math.abs(on(p) - at) < half + p.r + 0.3) || wells.some(w => at > (ax === 'x' ? w.z0 : w.x0) - half - 0.3 && at < (ax === 'x' ? w.z1 : w.x1) + half + 0.3)) continue;
      const ok = (u: number, v: number) => (ax === 'x' ? L.floor(u, v) : L.floor(v, u)), all = (u: number) => ok(u, at - half - 0.1) && ok(u, at) && ok(u, at + half + 0.1), door = room.doors[0]; if (door && Math.abs(on(door) - at) < half + 1.7) continue;
      let from = NaN, to = NaN; for (let u = u0; u <= u0 + un; u += 0.5) if (all(u + 0.25)) { if (Number.isNaN(from)) from = u; to = u + 0.5; } if (Number.isNaN(from)) continue; let whole = true; for (let u = from; u < to; u += 0.5) if (!all(u + 0.25)) whole = false; if (!whole) continue;
      const mid = Math.abs(at - (o + n / 2)), s = to - from - mid * 0.9 - 1.1 * room.props.filter(p => Math.abs(on(p) - at) < half + p.r * 0.5).length - 2.2 * room.hazards.filter(h => Math.abs(on(h) - at) < half + h.r * 0.6).length; if (s > score) { score = s; best = { ax, at, from: from - SET + 0.05, to, half, deep, ...(deep ? {} : { kerb: 0.3 }) }; }
    } }
  return best;
}
/** A trench of copper mains under a grating people walk on. */
export function trench(copper: Geo, tile: Geo, q: Gutter, seed: number) {
  const r = new Rng(hash2(seed, 917)), a = q.ax === 'x', len = q.to - q.from, h = q.half, V = (u: number, y: number, v: number) => (a ? vec(u, y, q.at + v) : vec(q.at + v, y, u)), D = 0.75;
  tile.noShadow(() => { for (const [v0, y0, v1, y1, c, ao] of [[-h, 0, -h, -D, 0.9, 0.5], [-h, -D, h, -D, 0.5, 0.25], [h, -D, h, 0, 0.9, 0.5]] as const) { const n = v0 === v1 ? [-Math.sign(v0), 0] : [0, 1], N = a ? [0, n[1]!, n[0]!] : [n[0]!, n[1]!, 0], p = [V(q.from, y0, v0), V(q.from, y1, v1), V(q.to, y1, v1), V(q.to, y0, v0)].map(k => tile.v(k.x, k.y, k.z, N[0]!, N[1]!, N[2]!, mul(GROUT, c * 1.6), ao, 0.6)); if (a) tile.quad(p[0]!, p[1]!, p[2]!, p[3]!); else tile.quad(p[3]!, p[2]!, p[1]!, p[0]!); } });
  for (const [v, R, y] of [[-h * 0.5, h * 0.3, -0.36], [h * 0.12, h * 0.21, -0.5], [h * 0.62, h * 0.24, -0.33]] as const) { const c = mix(COPPER, TARNISH, r.range(0.1, 0.5)); tube(copper, Array.from({ length: Math.ceil(len) + 1 }, (_, i) => V(q.from + len * i / Math.ceil(len), y, v)), () => R, 12, t => mul(c, 0.62 + 0.4 * noise(t * len * 0.7, v * 9))); for (let u = q.from + r.range(0.6, 1.6); u < q.to; u += r.range(1.8, 3)) tube(copper, [V(u - 0.07, y, v), V(u + 0.07, y, v)], () => R + 0.05, 12, mul(c, 0.8)); }
  // Bars across, and a rail down each side.
  const bar = (u0: number, v0: number, u1: number, v1: number, y: number, c: RGB) => { const p = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => { const k = V(u!, y, v!); return copper.v(k.x, k.y, k.z, 0, 1, 0, c, 1, 0.5); }), s = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => { const k = V(u!, y - 0.05, v!); return copper.v(k.x, k.y, k.z, a ? 0 : 0.7, 0.3, a ? 0.7 : 0, mul(c, 0.35), 0.6, 0.6); }); const Q = (i: number, j: number, k: number, l: number) => { if (a) copper.quad(l, k, j, i); else copper.quad(i, j, k, l); }; Q(p[0]!, p[1]!, p[2]!, p[3]!); for (let i = 0; i < 4; i++) { const m = (i + 1) % 4; Q(p[m]!, p[i]!, s[i]!, s[m]!); } };
  for (let u = q.from; u < q.to; u += 0.21) bar(u, -h, u + 0.075, h, 0.004, mul(mix(COPPER, TARNISH, 0.55 + 0.3 * noise(u * 0.8, q.at)), 0.66)); for (const v of [-h, -0.04, h - 0.08]) bar(q.from, v, q.to, v + 0.08, 0.012, mul(mix(COPPER, TARNISH, 0.5), 0.72));
}
/** Kerbs along a river, and flat stones across it. */
export function crossings(tile: Geo, q: Gutter, seed: number) {
  const r = new Rng(hash2(seed, 919)), a = q.ax === 'x', len = q.to - q.from, n = Math.max(2, Math.round(len / 6)), K = q.kerb ?? 0; for (const sd of [-1, 1]) for (let u = q.from; u < q.to - 0.1;) { const w = Math.min(q.to - u, r.range(0.6, 1.05)), v = sd * (q.half + K / 2), p = inset([[u, v - K / 2 - 0.03], [u + w, v - K / 2 - 0.03], [u + w, v + K / 2 + 0.03], [u, v + K / 2 + 0.03]], 0.012).map((c): P2 => (a ? [c[0], q.at + c[1]] : [q.at + c[1], c[0]])); slab(tile, p, mul(BONE, r.range(0.72, 0.9)), { top: 0.016, depth: 0.1, bevel: 0.05, rough: 0.34, edge: BONE }); u += w; }
  for (let k = 0; k < n; k++) { const u = q.from + len * (k + 0.5) / n + r.range(-0.8, 0.8); for (let i = 0; i < 3; i++) { const w = q.half * 2 / 3, v = -q.half + (i + 0.5) * w, p = roughen(inset([[u - 0.62, v - w / 2], [u + 0.62, v - w / 2], [u + 0.62, v + w / 2], [u - 0.62, v + w / 2]], 0.08), 0.5, 0.03, r).map((c): P2 => (a ? [c[0], q.at + c[1]] : [q.at + c[1], c[0]])); slab(tile, a ? p : p.reverse(), mul(BONE, r.range(0.5, 0.62)), { top: 0.018, depth: 0.1, bevel: 0.04, rough: 0.4, edge: mul(BONE, 0.7), tiltX: r.range(-0.006, 0.006), tiltZ: r.range(-0.006, 0.006) }); } }
}
export type { Room };
