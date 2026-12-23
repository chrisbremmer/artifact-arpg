// The floor: worn octagon tiles with small glazed squares between them, a round centrepiece under the roof-light, gutters and slick patches.
import { Rng, hash2 } from '../../../core/rng.ts';
import type { Room } from '../../../sim/types.ts';
import { area, centroid, clipPoly, fbm, hex, inset, mix, mul, noise, roughen, slab, smooth, type Geo, type P2, type RGB } from '../geo.ts';
import { SET, type Layout } from '../layout.ts';
import type { Dish } from '../masonry.ts';
import { BONE, COPPER, DADO, EMERALD, GROUT, INDIGO, MILK, OCHRE, PLUM, TARNISH, WORN, type Hue } from './palette.ts';

/** The clear round of floor nearest the roof-light, for the centrepiece. taken(x, z, margin): something else lies there. */
export function findCentre(L: Layout, taken: (x: number, z: number, m: number) => boolean, wells: readonly { x0: number; z0: number; x1: number; z1: number }[]): Dish | null {
  const { moon, pillars, doors } = L.room, fits = (x: number, z: number, r: number) => { if (pillars.some(p => Math.hypot(p.x - x, p.z - z) < r + p.r + 0.25) || doors.some(d => Math.hypot(d.x - x, d.z - z) < r + 1.6) || wells.some(w => Math.hypot(Math.max(w.x0 - x, 0, x - w.x1), Math.max(w.z0 - z, 0, z - w.z1)) < r + 0.2) || taken(x, z, 0.3)) return false; for (let a = 0; a < 24; a++) { const c = x + Math.cos(a * 0.2618) * (r + 0.4), s = z + Math.sin(a * 0.2618) * (r + 0.4); if (!L.floor(c, s) || taken(c, s, -0.15)) return false; } return true; };
  let best: Dish | null = null, score = 0; for (let k = 0; k < 90; k++) { const d = Math.sqrt(k) * 0.6, x = moon.x + Math.cos(k * 2.4) * d, z = moon.z + Math.sin(k * 2.4) * d; for (let r = 3.3; r > 2; r -= 0.25) if (fits(x, z, r)) { const s = r - d * 0.16; if (s > score) { score = s; best = { x, z, r }; } break; } }
  return best;
}
export const PITCH = 1.08;
const CUT = PITCH * 0.21, BED = hex('#2a2438');
/** A straight gutter from a wall to the pool, along x or z. */
export interface Gutter { ax: 'x' | 'z'; at: number; from: number; to: number }
export const GUT = 0.17;
const inGutter = (q: Gutter, x: number, z: number, pad: number) => { const u = q.ax === 'x' ? x : z, v = q.ax === 'x' ? z : x; return Math.abs(v - q.at) < GUT + pad && u > q.from - pad && u < q.to + pad; };
/** Cut a tile along the gutter that crosses it: what is left on either side. */
function split(p: P2[], q: Gutter | null): P2[][] {
  if (!q) return [p]; const c = centroid(p); if (!inGutter(q, c[0], c[1], PITCH * 0.6)) return [p]; const x = q.ax === 'z' ? 1 : 0, z = 1 - x, w = GUT + 0.05;
  return [clipPoly(p, x, z, q.at - w), clipPoly(p, -x, -z, -q.at - w)].filter(v => v.length > 2);
}
export interface FloorPlan { L: Layout; seed: number; hue: Hue; centre: Dish | null; gutter: Gutter | null; wet: (x: number, z: number) => number }
/** wet: above 0 where liquid covers the floor. */
export function tiles(g: Geo, P: FloorPlan) {
  const { L, seed, hue, centre: D, gutter } = P, r = new Rng(hash2(seed, 41)), { room } = L, style = hash2(seed, 5) % 3;
  const under = (x: number, z: number, m: number) => P.wet(x, z) > m, dots: RGB[] = [mul(hue.pot.base, 0.62), INDIGO.base, mul(hue.pot.base, 0.42), DADO];
  const i0 = Math.floor((room.ox - 2) / PITCH), i1 = Math.ceil((room.ox + room.w + 1) / PITCH), j0 = Math.floor((room.oz - 2) / PITCH), j1 = Math.ceil((room.oz + room.d + 1) / PITCH);
  const lay = (p: P2[], col: RGB, rough: number, dot: boolean) => {
    const c0 = centroid(p); if (!L.paved(c0[0], c0[1])) return;
    if (D) { const dx = c0[0] - D.x, dz = c0[1] - D.z, l = Math.hypot(dx, dz) || 1; if (l < D.r) { p = clipPoly(p, -dx / l, -dz / l, -(dx * D.x + dz * D.z) / l - D.r - 0.03); if (p.length < 3) return; } else if (l < D.r + 1.6) p = clipPoly(p, -dx / l, -dz / l, -(dx * D.x + dz * D.z) / l - D.r - 0.03); if (p.length < 3) return; }
    for (let q of split(p, gutter)) {
      q = inset(q, dot ? 0.014 : r.range(0.014, 0.02)); if (q.length < 3 || Math.abs(area(q)) < 0.012) continue; const c = centroid(q); if (under(c[0], c[1], 0.45)) continue;
      const inside = L.dist(c[0], c[1]) === 0; if (inside && !dot && r.chance(0.012)) continue; // a tile that has gone, down to the bed
      const parts: P2[][] = !dot && r.chance(0.13) ? (() => { const a = r.range(0, Math.PI), x = Math.cos(a), z = Math.sin(a), k = x * c[0] + z * c[1] + r.range(-0.15, 0.15); return [inset(clipPoly(q, x, z, k), 0.006), inset(clipPoly(q, -x, -z, -k), 0.006)]; })() : [q];
      const stain = smooth(0.1, 0.7, fbm(c[0] * 0.3 + 3, c[1] * 0.3, seed % 89)), base = mix(col, mul(hue.base, 0.6), stain * (dot ? 0 : 0.26));
      for (const s of parts) { if (s.length < 3) continue; const t = r.range(0.9, 1.08), damp = smooth(-0.2, 0.5, fbm(c[0] * 0.22 + 5, c[1] * 0.22, 2)); slab(g, dot ? s : roughen(s, 0.6, 0.008, r), mul(base, t), { top: r.range(-0.008, 0.006), depth: 0.1, bevel: dot ? 0.018 : 0.026, tiltX: r.range(-0.006, 0.006), tiltZ: r.range(-0.006, 0.006), rough: rough - 0.2 * damp, edge: mul(base, 1.22), colFn: (a, b) => mul(base, t * (0.93 + 0.16 * fbm(a * 1.4, b * 1.4, 7))) }); }
    }
  };
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = (i + 0.5) * PITCH, z = (j + 0.5) * PITCH, h = PITCH / 2, k = CUT;
    // Laid in a pattern: a dark band a few tiles in from the walls, or stripes across the hall, or a scatter.
    const e = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !L.floor(x + a! * 1.9, z + b! * 1.9)), e2 = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !L.floor(x + a! * 0.85, z + b! * 0.85));
    const dark = style === 0 ? e && !e2 : style === 1 ? ((i % 4) + 4) % 4 === 0 && ((j % 2) + 2) % 2 === 0 : ((i + j) % 5 + 5) % 5 === 0 && noise(i * 0.4, j * 0.4, 2) > 0;
    const col = dark ? mix(WORN, DADO, 0.62) : mix(WORN, r.chance(0.2) ? mul(BONE, 0.62) : mul(WORN, 1.12), r.range(0, 0.5));
    lay([[x - h + k, z - h], [x + h - k, z - h], [x + h, z - h + k], [x + h, z + h - k], [x + h - k, z + h], [x - h + k, z + h], [x - h, z + h - k], [x - h, z - h + k]], col, 0.62, false);
    const X = x + h, Z = z + h; lay([[X, Z - k], [X + k, Z], [X, Z + k], [X - k, Z]], dots[(i * 3 + j * 5 + (style === 2 ? r.int(0, 3) : 0) & 3)]!, 0.34, true);
  }
  // Bed under the tiles, seen through the joints. Under liquid it lies a little lower.
  for (let j = -1; j < room.d + 1; j++) for (let i = -1; i < room.w + 1; i++) { const x = room.ox + i, z = room.oz + j; if (!L.paved(x + 0.5, z + 0.5)) continue; const q = [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]].map(v => g.v(v[0]!, -0.05, v[1]!, 0, 1, 0, BED, 0.4, 0.6)); g.quad(q[0]!, q[1]!, q[2]!, q[3]!); }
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
export function wheel(clay: Geo, copper: Geo, d: Dish, seed: number) {
  const r = new Rng(hash2(seed, 907)), R = d.r, turn = r.range(0, 6.28), keep = clay.noRings; clay.noRings = true; clay.at(d.x, 0, d.z); copper.at(d.x, 0, d.z);
  const N = FAN.length, rings: [number, number, number, number][] = [[0.95, 0.76, 2, 0], [0.75, 0.55, 2, 0.3], [0.54, 0.36, 1, 0.55], [0.35, 0.17, 1, 0.78]];
  rings.forEach(([b, a, per, thin], k) => { for (let i = 0; i < N * per; i++) {
    if (r.chance(0.035)) continue; const wd = Math.PI * 2 / (N * per), a0 = turn + i * wd, hue = FAN[Math.floor(i / per)]!, col = mul(mix(hue, mul(BONE, 0.8), thin), (per === 2 && i % 2 ? 0.8 : 1) * r.range(0.9, 1.06) * 0.8), dull = r.chance(0.12);
    slab(clay, wedge(a * R, b * R, a0, a0 + wd, 0.012), col, { top: 0.006 + r.range(-0.004, 0.004), depth: 0.05, bevel: 0.02, rough: dull ? 0.7 : 0.24, glaze: dull ? 0 : 0.9, edge: mix(col, BONE, 0.45), tiltX: r.range(-0.004, 0.004), tiltZ: r.range(-0.004, 0.004), colFn: (x, z) => mul(col, 0.82 + 0.3 * fbm(x * 1.6, z * 1.6, k + 3)) });
  } });
  slab(clay, Array.from({ length: 20 }, (_, i): P2 => [Math.cos(i * 0.31416) * R * 0.155, Math.sin(i * 0.31416) * R * 0.155]), mul(BONE, 0.6), { top: 0.01, depth: 0.05, bevel: 0.03, rough: 0.3, glaze: 0.8 });
  ringOf(copper, R * 0.955, R, 0, 0.022, mix(COPPER, TARNISH, 0.45), 0.4);
  const c = clay.v(0, -0.035, 0, 0, 1, 0, GROUT, 0.5, 0.8), rim: number[] = []; for (let i = 0; i < 48; i++) rim.push(clay.v(Math.cos(i / 48 * 6.28319) * R, -0.035, Math.sin(i / 48 * 6.28319) * R, 0, 1, 0, GROUT, 0.5, 0.8)); for (let i = 0; i < 48; i++) clay.tri(c, rim[(i + 1) % 48]!, rim[i]!);
  clay.pop(); copper.pop(); clay.noRings = keep;
}
/** A copper drain as wide as a room, with the glaze that ran down it still standing underneath. */
export function grate(clay: Geo, copper: Geo, d: Dish, seed: number) {
  const r = new Rng(hash2(seed, 911)), R = d.r, bar = (x0: number, z0: number, x1: number, z1: number, w: number, y: number) => { // flat bar with rounded shoulders
    const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, n = Math.max(1, Math.round(l / 0.5)); let was: number[] | null = null;
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, col = mul(mix(COPPER, TARNISH, 0.6 + 0.3 * noise(x * 2, z * 2)), 0.62), row = ([[-1, -0.09, -1, 0], [-1, -0.012, -0.8, 0.6], [-0.6, 0, 0, 1], [0.6, 0, 0, 1], [1, -0.012, 0.8, 0.6], [1, -0.09, 1, 0]] as const).map(([k, h, q, up]) => copper.v(x - uz * k * w, y + h, z + ux * k * w, -uz * q, up, ux * q, mul(col, h < -0.05 ? 0.3 : 1))); if (was) for (let k = 0; k < 5; k++) copper.quad(was[k]!, was[k + 1]!, row[k + 1]!, row[k]!); was = row; }
  };
  copper.at(d.x, 0, d.z); clay.at(d.x, 0, d.z); const turn = r.range(0, 1);
  for (const [a, b] of [[0.955, 1], [0.62, 0.68], [0.3, 0.37]] as const) ringOf(copper, R * a, R * b, 0, 0.014, mul(mix(COPPER, TARNISH, 0.55), 0.7), 0.4);
  for (const [n, a, b, w] of [[56, 0.67, 0.965, 0.052], [32, 0.36, 0.63, 0.05], [14, 0.1, 0.31, 0.05]] as const) for (let i = 0; i < n; i++) { const q = turn + i / n * Math.PI * 2, sk = 0.16; bar(Math.cos(q) * R * a, Math.sin(q) * R * a, Math.cos(q + sk) * R * b, Math.sin(q + sk) * R * b, w, 0.008); }
  slab(clay, Array.from({ length: 20 }, (_, i): P2 => [Math.cos(i * 0.31416) * R * 0.12, Math.sin(i * 0.31416) * R * 0.12]), mul(BONE, 0.6), { top: 0.02, depth: 0.08, bevel: 0.03, rough: 0.3, glaze: 0.8 });
  copper.pop(); clay.pop();
}
/** Copper edges of a gutter; the liquid is laid by the caller. */
export function gutterEdges(copper: Geo, floor: Geo, q: Gutter) {
  const n = Math.max(2, Math.round((q.to - q.from) / 0.7)), pt = (u: number, v: number): P2 => (q.ax === 'x' ? [u, q.at + v] : [q.at + v, u]), s0 = q.ax === 'x' ? 1 : -1;
  for (const sd of [-1, 1]) { let was: number[] | null = null; for (let i = 0; i <= n; i++) { const u = q.from + (q.to - q.from) * i / n, col = mix(COPPER, TARNISH, 0.4 + 0.3 * noise(u * 1.3, sd)), row = ([[0, -0.07, -1, 0], [0.005, 0, -0.6, 0.8], [0.018, 0.012, 0, 1], [0.04, 0.012, 0, 1], [0.052, 0, 0.7, 0.7]] as const).map(([k, y, a, up]) => { const p = pt(u, sd * (GUT + k)), m = pt(0, sd * a), o = pt(0, 0); return copper.v(p[0], y, p[1], m[0] - o[0], up, m[1] - o[1], mul(col, y < -0.05 ? 0.35 : 1)); }); if (was) for (let k = 0; k < 4; k++) { if (sd * s0 > 0) copper.quad(was[k]!, was[k + 1]!, row[k + 1]!, row[k]!); else copper.quad(was[k]!, row[k]!, row[k + 1]!, was[k + 1]!); } was = row; } }
  const a = [pt(q.from, -GUT - 0.03), pt(q.from, GUT + 0.03), pt(q.to, GUT + 0.03), pt(q.to, -GUT - 0.03)].map(p => floor.v(p[0], -0.045, p[1], 0, 1, 0, mul(GROUT, 1.3), 0.5, 0.5)); if (q.ax === 'x') floor.quad(a[0]!, a[1]!, a[2]!, a[3]!); else floor.quad(a[0]!, a[3]!, a[2]!, a[1]!);
}
/** Find a gutter: straight from the wall to the pool's middle, clear of pillars and the centrepiece. */
export function findGutter(L: Layout, pool: { x: number; z: number } | null, D: Dish | null, reach: (x: number, z: number) => number): { gutter: Gutter; run: number; s: number } | null {
  if (!pool) return null; const door = L.room.doors[0]; let best: { gutter: Gutter; run: number; s: number } | null = null, len = 1e9;
  L.runs.forEach((run, i) => {
    if (!run.far) return; for (const off of [0, 0.7, -0.7]) {
      const at = (run.ax === 'x' ? pool.z : pool.x) + off, s = run.ax === 'x' ? run.z0 - at : at - run.x0, from = run.ax === 'x' ? run.x0 : run.z0, end = run.ax === 'x' ? pool.x : pool.z; if (s < 1.6 || s > run.len - 1.6 || end < from + 1.5) continue;
      let to = from, ok = false; for (; to < end + 1; to += 0.1) { const x = run.ax === 'x' ? to : at, z = run.ax === 'x' ? at : to; if (reach(x, z) > 0.12) { ok = true; break; } if (to > from + 0.2 && !L.floor(x, z)) break; if (L.room.pillars.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 0.6) || (D && Math.hypot(D.x - x, D.z - z) < D.r + 0.45)) break; }
      if (!ok || (door && Math.hypot(door.x - (run.ax === 'x' ? from : at), door.z - (run.ax === 'x' ? at : from)) < 3.4) || L.wallH(run.ax === 'x' ? from - SET : at, run.ax === 'x' ? at : from - SET) < 3) continue;
      if (to - from < len) { len = to - from; best = { gutter: { ax: run.ax, at, from: from - 0.25, to: to + 0.12 }, run: i, s }; } break;
    }
  });
  return best;
}
export type { Room };
