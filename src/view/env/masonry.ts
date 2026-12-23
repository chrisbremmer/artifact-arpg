// Walls, piers, arches, vault stubs, near-edge cliffs, pillars and the paved floor. Every stone is a real bevelled block.
import * as THREE from 'three';
import { Rng, hash2 } from '../../core/rng.ts';
import type { Room } from '../../sim/types.ts';
import { Geo, area, block, centroid, clamp01, clipPoly, fbm, hex, inset, mix, mul, noise, roughen, slab, smooth, vec, type BlockOpts, type P2, type RGB } from './geo.ts';
import { SET, type Layout, type Run } from './layout.ts';

const STONES: RGB[] = ['#4a5262', '#3f4757', '#565e6e', '#5f6470', '#454a58', '#666a74', '#50535c'].map(hex);
const BRICK: RGB[] = ['#7a4433', '#6b3b2e', '#865040', '#5d3a32'].map(hex), CLAY = hex('#5a4a40'), DARK = hex('#0e1018');
export type BayKind = 'niche' | 'pots' | 'breach' | 'drain' | 'plain' | 'door' | 'corner';
export interface Bay { run: Run; kind: BayKind; s0: number; s1: number; c: number; w: number; spring: number; h: number /* wall height mid-bay */ }

/** Damp and soot gather low down; the deeper into a recess, the darker. */
const stoneCol = (r: Rng, y: number): RGB => { let c = mul(r.pick(STONES), r.range(0.85, 1.15)); if (r.chance(0.07)) c = mix(c, r.pick(BRICK), 0.55); return mix(c, CLAY, 0.55 * (1 - smooth(0, 1.5, y)) + 0.1); };
const rough = (y: number) => 0.55 + 0.33 * smooth(0, 2.2, y);

interface CourseOpts { n: number; depth: number; top: (s: number) => number; hole?: (y: number, h: number) => [number, number][]; end?: boolean; ao?: (s: number, y: number) => number; hMin?: number; hMax?: number; wMin?: number; wMax?: number; jut?: number; skip?: (s: number, y: number) => number; phase?: number }
/** Rows of blocks with their front faces at depth n, leaving out the given holes. */
function courses(g: Geo, r: Rng, s0: number, s1: number, y0: number, o: CourseOpts) {
  let y = y0, odd = 0; const maxTop = Math.max(o.top(s0), o.top((s0 + s1) / 2), o.top(s1), o.top(s0 * 0.75 + s1 * 0.25), o.top(s0 * 0.25 + s1 * 0.75));
  while (y < maxTop) {
    const h = r.range(o.hMin ?? 0.36, o.hMax ?? 0.54); let segs: [number, number][] = [[s0, s1]];
    for (const [a, b] of o.hole?.(y, h) ?? []) segs = segs.flatMap(([p, q]) => { const out: [number, number][] = []; if (a > p) out.push([p, Math.min(q, a)]); if (b < q) out.push([Math.max(p, b), q]); return a >= q || b <= p ? [[p, q] as [number, number]] : out; });
    for (const [p, q] of segs) {
      let s = p, first = true;
      while (q - s > 0.06) {
        let w = first && odd ? r.range(0.3, 0.5) : r.range(o.wMin ?? 0.55, o.wMax ?? 1.1); first = false; if (q - s - w < 0.28) w = q - s;
        const c = s + w / 2, t = o.top(c);
        if (y + h * 0.55 < t && r.next() >= (o.skip?.(c, y + h / 2) ?? 0)) {
          const j = (r.next() - 0.35) * (o.jut ?? 0.09), loose = t - y < 0.9 && r.chance(0.35), k = o.ao?.(c, y + h / 2) ?? 1;
          g.at(c, y + h / 2, o.n - o.depth / 2 + j, loose ? r.range(-0.05, 0.05) : 0, loose ? r.range(-0.12, 0.12) : r.range(-0.012, 0.012), loose ? r.range(-0.06, 0.06) : 0);
          block(g, r, w - 0.022, h - 0.022, o.depth, stoneCol(r, y), { bevel: r.range(0.035, 0.065), rough: rough(y), ao: k, skip: 16, aoFn: (_x, by, bz) => (bz > 0 ? 1 : 0.35) * (by < 0 ? 0.88 : 1) }); g.pop();
        }
        s += w;
      }
    }
    y += h; odd ^= 1;
  }
}
/** Ring of wedge stones around a half circle, plus an optional second order. */
function arch(g: Geo, r: Rng, c: number, y: number, R: number, n: number, depth: number, count: number, thick: number, from = 0, to = Math.PI, brick = false, drop?: (k: number) => boolean) {
  for (let k = 0; k < count; k++) {
    if (drop?.(k)) continue;
    const a0 = from + (to - from) * k / count, a1 = from + (to - from) * (k + 1) / count, am = (a0 + a1) / 2, key = k === (count - 1) / 2, t = thick * (key ? 1.25 : r.range(0.94, 1.06)), len = (a1 - a0) * (R + thick / 2);
    g.at(c + Math.cos(am) * (R + t / 2), y + Math.sin(am) * (R + t / 2), n - depth / 2 + (key ? 0.05 : r.range(-0.02, 0.03)), 0, 0, am);
    // Local x is radial. Wedge: narrower towards the opening.
    const tap = (a1 - a0) * 0.72; block(g, r, t, len - 0.02, depth, brick ? mul(r.pick(BRICK), r.range(0.85, 1.1)) : mix(stoneCol(r, 3), STONES[5]!, 0.4), { bevel: 0.04, rough: 0.8, skip: 16, bend: p => { p.y += Math.sign(p.y) * tap * p.x * 0.9; } }); g.pop();
  }
}
const plane = (g: Geo, s0: number, s1: number, y0: number, y1: number, n: number, c: RGB, ao: number) => { const a = g.v(s0, y0, n, 0, 0, 1, c, ao, 0.95), b = g.v(s1, y0, n, 0, 0, 1, c, ao, 0.95), d = g.v(s1, y1, n, 0, 0, 1, c, ao, 0.95), e = g.v(s0, y1, n, 0, 0, 1, c, ao, 0.95); g.quad(a, b, d, e); };

const P = { x: 0, z: 0 };
export function farWalls(g: Geo, L: Layout, seed: number): Bay[] {
  const bays: Bay[] = [], r = new Rng(hash2(seed, 11)); let turn = r.int(0, 4);
  const cycle: BayKind[] = ['niche', 'breach', 'pots', 'plain', 'niche', 'drain', 'pots', 'breach'];
  for (const run of L.runs) {
    if (!run.far) continue;
    const top = (s: number, n = -SET) => { L.world(run, s, n, P); return L.wallH(P.x, P.z); };
    g.push(run.m);
    // Piers at exposed ends and between bays; a door keeps its own pair.
    const piers: [number, number][] = [], PW = 0.95, S0 = run.a === 'in' ? -SET : 0, S1 = run.b === 'in' ? run.len + SET : run.len;
    const door = L.room.doors.map(d => (run.ax === 'x' ? (Math.abs(d.x - run.x0) < 0.6 && d.z < run.z0 && d.z > run.z0 - run.len ? run.z0 - d.z : -1) : (Math.abs(d.z - run.z0) < 0.6 && d.x > run.x0 && d.x < run.x0 + run.len ? d.x - run.x0 : -1))).find(v => v >= 0);
    if (run.a !== 'in') piers.push([0, PW]);
    if (run.b !== 'in') piers.push([run.len - PW, run.len]);
    if (door !== undefined) piers.push([door - 2.25 - PW * 0.8, door - 2.25], [door + 2.25, door + 2.25 + PW * 0.8]);
    piers.sort((a, b) => a[0] - b[0]);
    for (let i = piers.length - 1; i > 0; i--) if (piers[i]![0] < piers[i - 1]![1] + 0.35) { piers[i - 1]![1] = Math.max(piers[i]![1], piers[i - 1]![1]); piers.splice(i, 1); }
    const gaps: [number, number][] = []; let e = S0; for (const p of piers) { if (p[0] - e > 0.05) gaps.push([e, p[0]]); e = p[1]; } if (S1 - e > 0.05) gaps.push([e, S1]);
    for (const [a, b] of gaps) {
      const isDoor = door !== undefined && a < door && b > door, n = isDoor ? 1 : Math.max(1, Math.round((b - a + PW) / 4.1)), bw = (b - a + PW) / n;
      for (let k = 0; k < n; k++) {
        const s0 = a + k * bw, s1 = s0 + bw - PW, c = (s0 + s1) / 2, h = Math.min(top(s0), top(c), top(s1)); if (k < n - 1) piers.push([s1, s1 + PW]);
        const W = Math.min(1.25, (s1 - s0) / 2 - 0.32); let kind: BayKind = isDoor ? 'door' : h < 4.2 || W < 0.8 ? 'plain' : cycle[turn++ % cycle.length]!;
        const bay: Bay = { run, kind, s0, s1, c: isDoor ? door! : c, w: isDoor ? 1.3 : W, spring: isDoor ? 1.32 : 2.05, h }; bays.push(bay);
        bayWall(g, new Rng(hash2(seed, bays.length * 31)), bay, s => top(s));
      }
    }
    for (const [a, b] of piers) {
      if (run.ax === 'z' && run.b === 'out' && b > run.len - 0.01) continue; // the x run owns the shared corner pier
      L.world(run, (a + b) / 2, -SET / 2, P); pier(g, new Rng(hash2(seed, Math.round(a * 97 + run.x0 * 13 + run.z0 * 7))), a, b, L.wallH(P.x, P.z) + 0.25);
    }
    g.pop();
  }
  return bays;
}
function bayWall(g: Geo, r: Rng, b: Bay, top: (s: number) => number) {
  const { s0, s1, c, w: W, spring, kind } = b, n = -SET, tall = b.h > 3.4;
  const arched = kind === 'niche' || kind === 'pots' || kind === 'door';
  const hole = arched ? (y: number, h: number): [number, number][] => { const T = 0.3, R = W + T, m = y + h * 0.55; if (m < spring) return [[c - W, c + W]]; const d = m - spring; return d < R ? [[c - Math.sqrt(R * R - d * d), c + Math.sqrt(R * R - d * d)]] : []; }
    : kind === 'drain' ? (y: number, h: number): [number, number][] => { const R = 0.62, d = y + h / 2 - 1.75; return Math.abs(d) < R ? [[c - Math.sqrt(R * R - d * d), c + Math.sqrt(R * R - d * d)]] : []; } : undefined;
  // A breach: blocks punched out in a ragged vertical wound.
  const skip = kind === 'breach' ? (s: number, y: number) => (Math.hypot((s - c) / (W * 0.95), (y - 1.9) / 1.9) + noise(s * 1.7, y * 1.7, 5) * 0.32 < 1 ? 1 : 0) : undefined;
  const ao = (s: number, y: number) => { const e = Math.min(s - s0, s1 - s); return (0.5 + 0.5 * smooth(0, 0.7, e)) * (0.62 + 0.38 * smooth(-0.1, 1.0, y)); };
  courses(g, r, s0 - 0.1, s1 + 0.1, -0.1, { n, depth: 0.5, top, hole, skip, ao });
  if (arched) {
    arch(g, r, c, spring, W, n + 0.07, 0.62, kind === 'door' ? 15 : 11, 0.34, 0, Math.PI, false);
    const D = n - 0.95; // inside of the recess: jambs, soffit in shadow, back
    if (kind !== 'door') { for (const sd of [-1, 1]) for (let y = 0; y < spring; y += 0.5) { g.at(c + sd * (W + 0.12), y + 0.25, n - 0.62, 0, 0, 0); block(g, r, 0.26, 0.48, 0.6, stoneCol(r, y), { bevel: 0.03, ao: 0.4 }); g.pop(); }
      for (let k = 0; k < 9; k++) { const a = (k + 0.5) / 9 * Math.PI; g.at(c + Math.cos(a) * (W + 0.1), spring + Math.sin(a) * (W + 0.1), n - 0.72, 0, 0, a); block(g, r, 0.24, Math.PI * W / 9 * 1.05, 0.5, mul(r.pick(BRICK), 0.8), { bevel: 0.03, ao: 0.32 }); g.pop(); }
      courses(g, r, c - W - 0.2, c + W + 0.2, -0.1, { n: D, depth: 0.2, top: () => spring + W + 0.3, hMin: 0.2, hMax: 0.26, wMin: 0.35, wMax: 0.55, jut: 0.03, ao: () => 0.36 }); }
  }
  if (tall) { // string course: a projecting band that catches light and gives scale
    const y = kind === 'door' ? 3.35 : 4.0; for (let s = s0; s < s1 - 0.1;) { const w = Math.min(s1 - s, r.range(0.7, 1.2)); if (top(s + w / 2) > y + 0.3 && !r.chance(0.12)) { g.at(s + w / 2, y, n + 0.02); block(g, r, w - 0.02, 0.2, 0.46, mix(stoneCol(r, 4), STONES[5]!, 0.5), { bevel: 0.05, skip: 16, bend: p => { if (p.y < 0 && p.z > 0) p.z -= 0.09; } }); g.pop(); } s += w; }
  }
  if (kind !== 'door') plane(g, s0 - 0.6, s1 + 0.6, -0.5, Math.max(0.2, b.h - 0.5), n - (arched ? 1.2 : kind === 'breach' ? 0.95 : 0.42), DARK, 0.15);
}
/** Buttress: plinth, shaft, impost, and the broken springing of a vault rib. */
function pier(g: Geo, r: Rng, a: number, b: number, H: number) {
  const c = (a + b) / 2, w = b - a, full = H > 4.6, sh = 3.45, f = -0.04;
  if (H < 1.2) { courses(g, r, a, b, -0.1, { n: f - 0.1, depth: 0.8, top: () => Math.max(0.35, H), wMin: 0.4, wMax: 0.6 }); return; }
  g.at(c, 0.16, f - 0.5); block(g, r, w + 0.1, 0.42, 1.02, mix(stoneCol(r, 0.2), STONES[1]!, 0.3), { bevel: 0.07, rough: 0.55, skip: 16 }); g.pop();
  g.at(c, 0.46, f - 0.52); block(g, r, w + 0.02, 0.2, 0.96, stoneCol(r, 0.5), { bevel: 0.06, rough: 0.6, skip: 16, bend: p => { if (p.y > 0) { p.x *= 0.94; if (p.z > 0) p.z -= 0.05; } } }); g.pop();
  courses(g, r, a + 0.03, b - 0.03, 0.56, { n: f - 0.1, depth: 0.85, top: () => (full ? sh : H), hMin: 0.4, hMax: 0.56, wMin: 0.4, wMax: 0.95, jut: 0.035 });
  if (!full) return;
  for (const [y, h, o] of [[sh + 0.08, 0.2, 0.02], [sh + 0.27, 0.2, 0.1]] as const) { g.at(c, y, f - 0.5 + o / 2); block(g, r, w + o * 1.6, h, 0.94 + o, mix(stoneCol(r, 4), STONES[5]!, 0.55), { bevel: 0.055, skip: 16 }); g.pop(); }
  // Vault rib springing out over the room, snapped off after a few stones.
  const n = r.int(3, 6), R = 3.2; for (let k = 0; k < n; k++) { const t = (k + 0.5) * 0.17, ang = Math.PI - t; g.at(c, sh + 0.38 + Math.sin(ang) * R, f - 0.62 + R + Math.cos(ang) * R, t, 0, 0); block(g, r, w * 0.62, 0.52, 0.5, mix(stoneCol(r, 5), STONES[6]!, 0.4), { bevel: 0.06, wear: k === n - 1 ? 2.5 : 1 }); g.pop(); }
  courses(g, r, a + 0.02, b - 0.02, sh + 0.38, { n: f - 0.62, depth: 0.7, top: () => H, wMin: 0.4, wMax: 0.8 });
}

/** The floor's broken near edges: a low rim of loose stones, then courses falling away into the dark. */
export function nearEdges(g: Geo, L: Layout, seed: number) {
  const r = new Rng(hash2(seed, 23));
  for (const run of L.runs) {
    if (run.far) continue; g.push(run.m);
    const s0 = run.a === 'out' ? -0.42 : 0, s1 = run.b === 'out' ? run.len + 0.42 : run.len, fade = (y: number) => 0.9 * Math.pow(smooth(-3.6, 0.1, y), 1.4) + 0.02;
    courses(g, r, s0, s1, -3.9, { n: 0.36, depth: 0.55, top: () => -0.1, hMin: 0.4, hMax: 0.62, jut: 0.2, ao: (_s, y) => fade(y), skip: (s, y) => (noise(s * 0.6 + run.x0, y * 0.8, run.z0) > 0.42 ? 0.7 : 0.04) });
    plane(g, s0, s1, -4, -0.14, -0.05, DARK, 0.1);
    for (let s = s0; s < s1 - 0.1;) {
      const w = Math.min(s1 - s, r.range(0.5, 1.15)), v = noise((s + run.x0) * 0.45, run.z0 * 0.9, 9);
      if (v > -0.5) { const h = 0.3 + Math.max(0, v) * 0.34 + r.range(0, 0.06); g.at(s + w / 2, -0.16 + h / 2, 0.17 + r.range(-0.03, 0.05), r.range(-0.05, 0.08), r.range(-0.09, 0.09), r.range(-0.03, 0.03)); block(g, r, w - 0.03, h, r.range(0.36, 0.5), mix(stoneCol(r, 1), STONES[5]!, 0.35), { bevel: 0.065, wear: 1.5, rough: 0.7 }); g.pop(); }
      s += w;
    }
    g.pop();
  }
}

/** Fallen stones for breaches and corners. */
export function rubble(g: Geo, r: Rng, x: number, y: number, z: number, s: number, ao = 0.8) { g.at(x, y, z, r.range(-0.5, 0.5), r.range(0, 6.3), r.range(-0.5, 0.5)); block(g, r, s * r.range(0.8, 1.3), s * r.range(0.5, 0.8), s * r.range(0.7, 1), stoneCol(r, 1.2), { bevel: s * 0.13, wear: 2, ao }); g.pop(); }

/** Monumental column clad low down with a mosaic of broken pots, snapped at the top. */
export function pillar(g: Geo, mosaic: Geo, p: { x: number; z: number; r: number }, seed: number, tints: RGB[]) {
  const r = new Rng(hash2(seed, Math.round(p.x * 91 + p.z * 37))), H = r.range(4.6, 6.4), R = p.r - 0.06;
  g.at(p.x, 0, p.z, 0, r.range(0, 6), 0);
  const ring = (y0: number, y1: number, rad: number, n: number, ph: number, o: BlockOpts & { drop?: number } = {}) => { // one drum built from curved blocks
    for (let k = 0; k < n; k++) { if (o.drop && r.chance(o.drop)) continue; const a = (k + ph) / n * Math.PI * 2, wd = Math.PI * 2 / n * (1 - 0.018 / rad), dp = rad * 0.55; g.at(0, (y0 + y1) / 2, 0, 0, a, 0);
      block(g, r, 1, y1 - y0 - 0.02, dp, mix(stoneCol(r, y0 + 0.6), STONES[5]!, 0.25), { bevel: 0.045, rough: rough(y0), skip: 16, nx: 7, bx: 0.045 / (rad * wd), ...o, bend: q => { const u = q.x * wd, rr = rad - dp / 2 + q.z; q.x = Math.sin(u) * rr; q.z = Math.cos(u) * rr; } }); g.pop(); }
  };
  ring(-0.05, 0.24, R + 0.2, 9, 0, { bevel: 0.07 }); ring(0.24, 0.42, R + 0.09, 9, 0.5, { bevel: 0.07 });
  const y1 = 1.75; ring(0.42, y1, R - 0.05, 9, 0, { ao: 0.5 }); ring(y1, y1 + 0.2, R + 0.05, 8, 0.3, { bevel: 0.06 });
  let y = y1 + 0.2, k = 0; while (y < H) { const h = r.range(0.42, 0.6), t = (y - 1) / H; ring(y, y + h, (R - 0.02) * (1 - 0.05 * t) + r.range(-0.012, 0.012), 5, (k++ % 2) * 0.5 + r.range(0, 0.1)); y += h; }
  // The break: a rubble core, and one last course that kept only some of its stones, side by side.
  g.at(0, y * 0.5, 0); block(g, r, R * 1.25, y - 0.06, R * 1.25, STONES[1]!, { bevel: 0.2, wear: 2.2, ao: 0.7 }); g.pop();
  { const h = r.range(0.42, 0.6), a0 = r.range(0, 6.28); for (let i = 0; i < 3; i++) { const hh = h * (1 - i * 0.26); g.at(0, y + hh / 2, 0, 0, a0 + i * 1.256, 0); block(g, r, 1, hh, R * 0.55, mix(stoneCol(r, y), STONES[5]!, 0.25), { bevel: 0.06, wear: 2.4, nx: 7, bx: 0.07, bend: q => { const rr = R * 0.67 + q.z, u = q.x * 1.23; q.x = Math.sin(u) * rr; q.z = Math.cos(u) * rr; } }); g.pop(); } for (let i = 0; i < 5; i++) { const a = r.range(0, 6.28), q = r.range(0, 0.4); g.at(Math.cos(a) * q, y + 0.06, Math.sin(a) * q, r.range(-0.4, 0.4), a, r.range(-0.4, 0.4)); block(g, r, r.range(0.2, 0.36), r.range(0.14, 0.22), r.range(0.18, 0.3), stoneCol(r, 3), { bevel: 0.05, wear: 2 }); g.pop(); } }
  g.pop();
  // Sherd mosaic in the band 0.45..1.7.
  const W = Math.PI * 2 * R, sites: P2[] = []; for (let j = 0; j < 7; j++) for (let i = 0; i < 24; i++) sites.push([(i + (j % 2) * 0.5 + r.range(-0.36, 0.36)) / 24 * W, 0.46 + (j + 0.5 + r.range(-0.36, 0.36)) / 7 * (y1 - 0.5)]);
  mosaic.at(p.x, 0, p.z);
  for (const s of sites) {
    let poly: P2[] = [[s[0] - 0.4, 0.45], [s[0] + 0.4, 0.45], [s[0] + 0.4, y1 - 0.03], [s[0] - 0.4, y1 - 0.03]];
    for (const o of sites) for (const w of [-W, 0, W]) { const dx = o[0] + w - s[0], dy = o[1] - s[1], l = Math.hypot(dx, dy); if (l < 1e-6 || l > 0.9) continue; poly = clipPoly(poly, dx / l, dy / l, (dx * (s[0] + dx / 2) + dy * (s[1] + dy / 2)) / l); }
    poly = inset(poly, 0.012).filter((q, i, a) => { const n = a[(i + 1) % a.length]!; return Math.hypot(n[0] - q[0], n[1] - q[1]) > 0.012; }); if (poly.length < 3 || Math.abs(area(poly)) < 0.0012 || r.chance(0.06)) continue;
    if (area(poly) < 0) poly.reverse();
    const c = centroid(poly), col = mul(r.pick(tints), r.range(0.75, 1.2)), gl = r.chance(0.75), out = R + r.range(0.0, 0.02), n = poly.length, tl = r.range(-0.12, 0.12), tv = r.range(-0.1, 0.1);
    const put = (q: P2, rr: number, k: number, ao: number, cc: RGB, gz: number) => { const a = q[0] / R, na = a + (q[0] - c[0]) * k * 4 + tl; return mosaic.v(Math.sin(a) * rr, q[1], Math.cos(a) * rr, Math.sin(na), (q[1] - c[1]) * k * 4 + tv, Math.cos(na), cc, ao, gz ? 0.16 : 0.75, gz); };
    const m = put(c, out + 0.006, 0, 1, col, gl ? 1 : 0), i1: number[] = [], i2: number[] = [];
    for (const q of poly) { i1.push(put([c[0] + (q[0] - c[0]) * 0.8, c[1] + (q[1] - c[1]) * 0.8], out, 0.4, 1, col, gl ? 1 : 0)); i2.push(put(q, out - 0.035, 2.2, 0.55, mix(col, hex('#c98d68'), 0.5), 0)); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; mosaic.tri(m, i1[i]!, i1[j]!); mosaic.quad(i1[i]!, i2[i]!, i2[j]!, i1[j]!); }
  }
  mosaic.pop();
}

// ---------- Floor ----------
export interface Dish { x: number; z: number; r: number }
/** Large worn slabs in courses, cracked and lifted; smaller drowned ones under the pool. */
export function paving(g: Geo, L: Layout, seed: number, dish: Dish | null): P2[] {
  const r = new Rng(hash2(seed, 41)), { room } = L, X0 = room.ox - 2, X1 = room.ox + room.w + 1, Z1 = room.oz + room.d + 1, gone: P2[] = [];
  let z = room.oz - 2;
  while (z < Z1) {
    const d = r.range(0.95, 1.4); let x = X0 - r.range(0, 1);
    while (x < X1) {
      const w = r.range(0.85, 2.1); let parts: P2[][] = [[[x, z], [x + w, z], [x + w, z + d], [x, z + d]]];
      const crack = (p: P2[]): P2[][] => { const c = centroid(p), a = r.range(0, Math.PI), nx = Math.cos(a), nz = Math.sin(a), k = nx * c[0] + nz * c[1] + r.range(-0.15, 0.15); return [clipPoly(p, nx, nz, k), clipPoly(p, -nx, -nz, -k)]; };
      if (r.chance(0.34)) { parts = parts.flatMap(crack); if (r.chance(0.55)) parts = parts.flatMap(p => (r.chance(0.7) ? crack(p) : [p])); }
      const base = r.pick(STONES), tone = r.range(0.8, 1.15);
      for (let p of parts) {
        let c = centroid(p); if (!L.paved(c[0], c[1])) continue;
        const wet = L.water(c[0], c[1]);
        if (dish) { const dx = c[0] - dish.x, dz = c[1] - dish.z, l = Math.hypot(dx, dz) || 1; if (l < dish.r + 1.8) p = clipPoly(p, -dx / l, -dz / l, -(dx * dish.x + dz * dish.z) / l - dish.r - 0.02); if (p.length < 3) continue; }
        p = inset(p, r.range(0.012, 0.024)); if (p.length < 3 || Math.abs(area(p)) < 0.03) continue; c = centroid(p);
        if (!wet && r.chance(0.035) && L.dist(c[0], c[1]) === 0) { gone.push(c); continue; }
        const damp = smooth(-0.25, 0.55, fbm(c[0] * 0.22 + 5, c[1] * 0.22, 2)), col = mix(mul(base, tone * r.range(0.92, 1.08)), CLAY, 0.18 + 0.4 * damp), top = wet ? -0.17 + r.range(-0.03, 0.02) : r.range(-0.01, 0.008);
        slab(g, roughen(p, 0.42, 0.018, r), col, { top, depth: 0.2, bevel: r.range(0.028, 0.05), tiltX: r.range(-0.008, 0.008), tiltZ: r.range(-0.008, 0.008), rough: wet ? 0.3 : 0.72 - 0.42 * damp, ao: wet ? 0.6 : 1, colFn: (a, b) => mul(col, 0.92 + 0.22 * fbm(a * 1.3, b * 1.3, 7)) });
      }
      x += w;
    }
    z += d;
  }
  // Silt bed under the slabs, seen through the joints.
  for (let j = -1; j < room.d + 1; j++) for (let i = -1; i < room.w + 1; i++) { const x = room.ox + i, z = room.oz + j, w = L.water(x + 0.5, z + 0.5); if (!L.paved(x + 0.5, z + 0.5)) continue; const y = w ? -0.22 : -0.045, c = mul(CLAY, w ? 0.35 : 0.5), q = [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]].map(v => g.v(v[0]!, y, v[1]!, 0, 1, 0, c, 0.4, 0.4)); g.quad(q[0]!, q[1]!, q[2]!, q[3]!); }
  return gone;
}
export { STONES, CLAY, vec, clamp01 }; export type { Room };
