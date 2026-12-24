// The machinery: mains and valves, alcove vats, racks, spills, the spout that feeds the gutter, hanging hooks, and the tanks below the floor.
import * as THREE from 'three';
import { Rng, hash2 } from '../../../core/rng.ts';
import type { PropDef, Room } from '../../../sim/types.ts';
import { Geo, block, clamp01, curve, mix, mul, noise, smooth, tube, vec, type RGB } from '../geo.ts';
import { SET, TAN, type Layout, type Run } from '../layout.ts';
import { Shell, pot, type PotSpec } from '../pots.ts';
import type { Decor } from '../props.ts';
import { type PoolOpts, Runs, disc, onRound, onWall, pool, runs } from './glaze.ts';
import { BISQUE, BONE, COPPER, DADO, EMERALD, HUES, INDIGO, MILK, OCHRE, PLUM, TARNISH, TILE, WOOD, WORN, type Hue } from './palette.ts';
import { works as lib, dipped } from './props.ts';
import type { Hall } from './halls.ts';
import { DADO_H, collar, patina, type Bay, type Sets } from './walls.ts';

export interface Works extends Sets { liquid: Geo; hang: Geo; sway: number[]; glow: Geo; lamps: { x: number; y: number; z: number }[]; steam: { x: number; y: number; z: number }[]; decor: Decor[]; drips: { x: number; z: number; y0: number; y1: number }[] }
const edgeOf = (h: Hue) => ({ base: h.pot.base, deep: h.pot.deep, edge: h.pot.edge });
/** A big open vat: thick clay wall, copper hoops, liquid to the brim and long runs down the side. Foot at the local origin. */
export function vat(W: Works, r: Rng, R: number, H: number, hue: Hue, o: { fill?: number; clay?: RGB; dim?: number; nu?: number; runs?: boolean; liquid?: PoolOpts } = {}) {
  const sp: PotSpec = { prof: [[0, 0], [R * 0.86, 0], [R * 0.9, 0.06], [R * 0.98, H * 0.45], [R, H * 0.86], [R * 1.06, H * 0.93], [R * 1.07, H]], wall: Math.max(0.07, R * 0.09), clay: mul(o.clay ?? MILK.deep, o.dim ?? 1), glaze: null, line: 1, drip: 0, seed: r.range(0, 40) }, keep = W.clay.noRings;
  W.clay.noRings = R > 1.2; pot(W.clay, new Shell(sp), o.nu ?? 34, 9); W.clay.noRings = keep; const d = o.dim ?? 1;
  for (const y of [0.2, 0.68]) collar(W.copper, H * y, R * (y < 0.5 ? 0.93 : 0.985), 0.08, 0.03 + R * 0.012, mul(patina(r), d), 28);
  const c = mul(hue.base, d); disc(W.liquid, 0, H * (o.fill ?? 0.93), 0, R * 0.99, c, { flow: 1.6, ...o.liquid });
  if (o.runs !== false) { const w = Math.PI * 2 * R, q = new Runs(r, w, H * 0.8, { wrap: true, every: Math.max(0.3, R * 0.32), sheet: 0.12 }); runs(W.clay, q, w, edgeOf(hue), onRound(H * 0.985, R, y => R * (y > H * 0.86 ? 1.055 : 0.9 + 0.1 * smooth(0, H * 0.86, y)) + 0.004), { ds: Math.max(0.06, R * 0.07), wrap: true }); }
}
/** Lantern of milky glass in a copper cage. */
function lantern(W: Works, r: Rng, s: number, y: number, n: number) {
  const m = W.copper, c = mul(COPPER, 0.8); m.at(s, y + 0.2, n + 0.02); block(m, r, 0.15, 0.36, 0.05, c, { bevel: 0.015 }); m.pop();
  tube(m, curve([vec(s, y + 0.3, n + 0.03), vec(s, y + 0.42, n + 0.14), vec(s, y + 0.4, n + 0.28), vec(s, y + 0.27, n + 0.3)], 10), () => 0.022, 6, c); m.at(s, y - 0.17, n + 0.3); collar(m, 0.36, 0.04, 0.05, 0.09, c, 16); collar(m, 0, 0.05, 0.04, 0.07, c, 16);
  for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; tube(m, curve([vec(Math.cos(a) * 0.1, 0.02, Math.sin(a) * 0.1), vec(Math.cos(a) * 0.155, 0.18, Math.sin(a) * 0.155), vec(Math.cos(a) * 0.1, 0.37, Math.sin(a) * 0.1)], 7), () => 0.011, 5, c); } m.pop();
  W.glow.at(s, y - 0.14, n + 0.3); const f = W.glow.count; pot(W.glow, new Shell({ prof: [[0, 0], [0.06, 0], [0.125, 0.1], [0.125, 0.22], [0.06, 0.33], [0, 0.34]], wall: 0.01, clay: BONE, glaze: null, line: 1, drip: 0, seed: 1 }), 14, 8, false); W.glow.pop(); for (let i = f; i < W.glow.count; i++) W.glow.s.a[i * 4 + 3] = 0.85;
}
/** Hand wheel facing out of the wall. */
function valve(m: Geo, s: number, y: number, n: number, R: number, col: RGB) { tube(m, [vec(s, y, n - 0.25), vec(s, y, n + 0.03)], () => 0.04, 7, mul(col, 0.8)); tube(m, Array.from({ length: 21 }, (_, i) => vec(s + Math.cos(i / 20 * 6.28319) * R, y + Math.sin(i / 20 * 6.28319) * R, n)), () => R * 0.115, 6, col); for (let k = 0; k < 2; k++) { const a = k * Math.PI / 2 + 0.5, c = Math.cos(a) * R, d = Math.sin(a) * R; tube(m, [vec(s - c, y - d, n), vec(s + c, y + d, n)], () => R * 0.075, 5, col); } }
/** Flange round a pipe that runs along x. */
const flange = (m: Geo, s: number, y: number, n: number, R: number, col: RGB, r: Rng) => { m.at(s, y, n, 0, 0, Math.PI / 2); collar(m, -0.09, R - 0.01, 0.085, 0.085, col, 22, 7, r); collar(m, 0.005, R - 0.01, 0.085, 0.085, mul(col, 0.85), 22); m.pop(); };

const MAIN_Y = 4.15, MAIN_N = -SET + 0.42, MAIN_R = 0.27;
/** The main, as thick as a body, along every tall stretch of wall. */
function mains(W: Works, L: Layout, run: Run, r: Rng) {
  const P = { x: 0, z: 0 }, tall = (s: number) => { L.world(run, s, -SET, P); return L.wallH(P.x, P.z) > MAIN_Y + 0.55; }, a = run.a === 'in' ? MAIN_N : 0.25, b = run.b === 'in' ? run.len - MAIN_N : run.len - 0.25; let from = -99;
  for (let s = a; s <= b + 0.3; s += 0.3) { const on = s <= b && tall(s); if (on && from < -50) from = s; if (!on && from > -50) { const to = Math.min(b, s - 0.3); if (to - from > 2) {
    const n = Math.round((to - from) / 0.6), base = patina(r), sd = r.range(0, 60); tube(W.copper, Array.from({ length: n + 1 }, (_, i) => vec(from + (to - from) * i / n, MAIN_Y, MAIN_N)), () => MAIN_R, 18, t => { const q = noise(t * (to - from) * 0.9, sd) * 0.5 + 0.5; return mul(mix(base, TARNISH, 0.75 * smooth(0.35, 0.9, q)), 0.85 + 0.25 * q); });
    for (let q = from + r.range(0.5, 1.2); q < to - 0.3; q += r.range(2, 2.9)) { flange(W.copper, q, MAIN_Y, MAIN_N, MAIN_R, patina(r), r); if (r.chance(0.6)) { const h = q + 0.6; if (h < to) { W.copper.at(h, MAIN_Y, -SET + 0.22); block(W.copper, r, 0.12, 0.74, 0.44, mul(TARNISH, 1), { bevel: 0.03 }); W.copper.pop(); } } }
    for (const [e, k, end] of [[from, -1, run.a], [to, 1, run.b]] as const) if (end !== 'in' || Math.abs(e - (k < 0 ? a : b)) > 0.31) { W.copper.at(e + k * 0.02, MAIN_Y, MAIN_N, 0, 0, Math.PI / 2); collar(W.copper, -0.07, MAIN_R - 0.02, 0.14, 0.09, patina(r), 22, 8, r); W.copper.pop(); }
    } from = -99; } }
}
export function furnish(L: Layout, bays: Bay[], seed: number, { hue, second, name }: Hall, W: Works) {
  const r = new Rng(hash2(seed, 301)), P = { x: 0, z: 0 }, m4 = new THREE.Matrix4(), all = [W.tile, W.clay, W.copper, W.liquid, W.hang, W.glow], L0 = lib(); let lamp = 0;
  const place = (b: Bay, def: PropDef, s: number, y: number, n: number, sc: number, id?: string) => { m4.compose(vec(s, y, n), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r.range(0, 6.28), 0)), vec(sc, sc, sc)); const t = r.range(0.85, 1.05); W.decor.push({ arch: id ?? L0.pick(def, r.int(1, 1e6)), m: new THREE.Matrix4().multiplyMatrices(b.run.m, m4), tint: [t, t, t] }); };
  const wall = (b: Bay, c: number, w: number, y: number, h: number, q: Hue, n = -SET + 0.004) => runs(W.clay, new Runs(r, w, h), w, edgeOf(q), onWall(c, y, n), { ao: d => 0.75 + 0.25 * smooth(0, 1, y - d) });
  for (const run of L.runs) if (run.far) { W.copper.push(run.m); mains(W, L, run, r); W.copper.pop(); }
  for (const b of bays) {
    for (const g of all) g.push(b.run.m); const other = name === 'vats' || name === 'lustre' ? r.pick(HUES.filter(h => h !== hue)) : second, wide = b.s1 - b.s0;
    if (b.kind === 'vat') {
      const R = Math.min(1.05, b.w - 0.12); for (const g of all) g.at(b.c, 0, -SET - 0.12); vat(W, r, R, r.range(1.0, 1.25), r.chance(0.6) ? hue : other, { clay: r.pick([MILK.deep, mul(BISQUE[1]!, 0.9), INDIGO.base]) }); for (const g of all) g.pop();
    } else if (b.kind === 'rack') rack(W, r, b, place);
    else if (b.kind === 'pipes') {
      const n = r.int(3, 4), tops: number[] = []; for (let k = 0; k < n; k++) { const s = b.c + (k - (n - 1) / 2) * 0.66, R = r.range(0.15, 0.23), low = k % 2 ? 0.5 : r.range(1.1, 1.7), nn = -SET + 0.3, col = patina(r), out = k % 2 === 0; tops.push(s);
        const pts = out ? [vec(s, MAIN_Y, nn + 0.1), vec(s, 3.4, nn), vec(s, low + 0.4, nn), vec(s, low + 0.1, nn + 0.05), vec(s, low, nn + 0.24), vec(s, low - 0.12, nn + 0.3)] : [vec(s, MAIN_Y, nn + 0.1), vec(s, 3.4, nn), vec(s, 1, nn), vec(s, -0.05, nn)];
        tube(W.copper, curve(pts, 18), () => R, 14, t => mul(mix(col, TARNISH, 0.6 * smooth(0.4, 0.9, noise(t * 5, s * 3) * 0.5 + 0.5)), 0.9 + 0.2 * noise(t * 11, s))); W.copper.at(s, 0, nn); for (const y of [3.1, 2.1]) collar(W.copper, y, R - 0.01, 0.09, 0.07, patina(r), 20, 6, r); W.copper.pop();
        if (k % 2) { valve(W.copper, s, 1.55, nn + R + 0.22, 0.24, mul(COPPER, 1.05)); L.world(b.run, s, nn + 0.3, P); W.steam.push({ x: P.x, y: 2.2, z: P.z }); }
        else { W.clay.at(s, 0, nn + 0.3); const h = low - 0.14; tube(W.clay, curve([vec(0, h, 0), vec(0.01, h * 0.6, 0.01), vec(0, 0.05, 0.02)], 10), t => 0.055 - 0.02 * Math.sin(t * 3), 9, mix(hue.pot.base, hue.pot.deep, 0.3), { rough: 0.15, glaze: 1 }); W.clay.pop(); disc(W.liquid, s, 0.012, nn + 0.34, r.range(0.32, 0.45), hue.base, { flow: 0.6 }); }
      }
      W.copper.at(b.c, 2.62, -SET + 0.1); block(W.copper, r, n * 0.66 + 0.2, 0.14, 0.1, TARNISH, { bevel: 0.03 }); W.copper.pop();
    } else if (b.kind === 'spill') {
      const w = Math.min(2.7, wide - 0.5), y = Math.min(3.55, b.h - 0.6); wall(b, b.c, w, y, y - 0.05, hue); wall(b, b.c + r.range(-0.4, 0.4), w * 0.45, y - 0.02, y * 0.75, other, -SET + 0.03);
      const q = hue.base; for (let k = 0; k < 3; k++) disc(W.liquid, b.c + (k - 1) * w * 0.3, 0.014 + k * 0.001, -SET + 0.3 + r.range(-0.08, 0.05), r.range(0.36, 0.5), q, { flow: 0, glow: 0.5 }); place(b, 'jarM', b.c + w * 0.36, 0.03, -SET + 0.38, 0.9); place(b, 'jarS', b.c + w * 0.36 - 0.5, 0.03, -SET + 0.5, 0.9);
    } else if (b.kind === 'swatch') swatches(W, r, b);
    else if (b.kind === 'spout') spout(W, r, b, hue, name === 'river' ? 1.9 : 1);
    else if (b.kind === 'plain' && b.h > 3 && wide > 1.4) { wall(b, b.c, Math.min(1.4, wide - 0.4), Math.min(3.5, b.h - 0.7), 1.9, other); for (let k = 0; k < 3; k++) place(b, k ? 'jarS' : 'jarM', b.c + (k - 1) * 0.55, 0, -SET + r.range(0.36, 0.5), 1); }
    if (b.h > 4.2 && b.kind !== 'door' && b.kind !== 'spout' && lamp < 5) { const s = b.s1 + 0.4; if (s < b.run.len - 0.3 && s > 0.3) { lantern(W, r, s, 2.3, -0.1); L.world(b.run, s, 0.5, P); W.lamps.push({ x: P.x, y: 2.4, z: P.z }); lamp++; } }
    if (b.h > 4.6 && b.kind !== 'door' && b.kind !== 'vat') for (let k = 0, n = r.int(1, 2); k < n; k++) hook(W, r, r.range(b.s0 + 0.3, b.s1 - 0.3), MAIN_Y - MAIN_R, MAIN_N + 0.02, r.range(0.5, 1.5));
    for (const g of all) g.pop();
  }
  const R = L.room; for (let k = 0; k < 500 && W.drips.length < 9; k++) { const x = r.range(R.ox, R.ox + R.w), z = r.range(R.oz, R.oz + R.d); if (L.water(x, z)) W.drips.push({ x, z, y0: 9, y1: 0.034 }); }
}
/** Drying rack: copper posts, slatted shelves, pots dipped to the shoulder. */
function rack(W: Works, r: Rng, b: Bay, place: (b: Bay, d: PropDef, s: number, y: number, n: number, sc: number, id?: string) => void) {
  const w = Math.min(2.8, b.s1 - b.s0 - 0.5), n = -SET + 0.36, H = 2.45, g = W.tile; for (const sd of [-1, 0, 1]) for (const d of [-0.22, 0.24]) tube(W.copper, [vec(b.c + sd * w / 2, -0.02, n + d), vec(b.c + sd * w / 2, H, n + d)], () => 0.035, 7, mul(COPPER, 0.75));
  for (const y of [0.32, 1.02, 1.72, 2.4]) { for (const d of [-0.17, 0.02, 0.2]) { g.at(b.c, y, n + d, 0, 0, r.range(-0.006, 0.006)); block(g, r, w + 0.16, 0.05, 0.165, mul(r.pick(WOOD), r.range(0.85, 1.15)), { bevel: 0.014, rough: 0.75, wear: 1.4 }); g.pop(); } if (y > 2.2) continue; for (let s = -w / 2 + 0.24; s < w / 2 - 0.12;) { const big = y < 0.4 && r.chance(0.6), k = big ? 0.42 : 0.26; if (!r.chance(0.1)) place(b, big ? 'jarM' : 'jarS', b.c + s + k * 0.3, y + 0.027, n + r.range(-0.04, 0.06), big ? 0.62 : r.range(0.78, 0.98), r.pick(big ? dipped.jarM : dipped.jarS)); s += k * r.range(1.35, 1.75); } }
}
/** Rows of numbered samples: the recipe book, fired into the wall. */
function swatches(W: Works, r: Rng, b: Bay) {
  const nx = Math.floor(Math.min(2.6, b.s1 - b.s0 - 0.6) / 0.33), ny = 6, col = [PLUM, EMERALD, OCHRE].map(h => h.pot.base).concat([INDIGO.base, MILK.base, mul(BISQUE[0]!, 0.8)]);
  W.tile.at(b.c, 2.24, -SET + 0.03); block(W.tile, r, nx * 0.33 + 0.24, ny * 0.33 + 0.24, 0.1, DADO, { bevel: 0.035, rough: 0.5, skip: 16 }); W.tile.pop(); const keep = W.clay.noRings; W.clay.noRings = true;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (r.chance(0.07)) continue; const s = b.c + (i - (nx - 1) / 2) * 0.33, y = 2.24 + (j - (ny - 1) / 2) * 0.33, c = mix(col[(ny - 1 - j) % 6]!, mul(BONE, 0.9), i / nx * 0.65); W.clay.at(s, y, -SET + 0.1, r.range(-0.03, 0.03), r.range(-0.03, 0.03), r.chance(0.08) ? 0.3 : r.range(-0.02, 0.02)); block(W.clay, r, 0.27, 0.27, 0.05, mul(c, r.range(0.9, 1.05)), { bevel: 0.022, rough: 0.2, glaze: 0.95, skip: 16, wear: 0.6 }); W.clay.pop(); } W.clay.noRings = keep;
}
/** A copper mouth in the wall, pouring into the head of the gutter. */
function spout(W: Works, r: Rng, b: Bay, hue: Hue, big: number) {
  const y = 1.5, n = -SET; if (big > 1) { const wd = Math.min(2.6, b.s1 - b.s0 - 0.2), q = new Runs(r, wd, 2.9, { every: 0.17, sheet: 0.5 }); for (const f of q.f) { f.w *= 1.5; f.end = Math.max(f.end, 2.6); } runs(W.clay, q, wd, edgeOf(hue), onWall(b.c, 2.75, n + 0.05), { ds: 0.06 }); } // a whole wall of it feeds a river W.copper.at(b.c, y, n, Math.PI / 2 - 0.12); collar(W.copper, -0.02, 0.24, 0.1, 0.18, patina(r), 28, 8, r); pot(W.copper, new Shell({ prof: [[0.2, -0.2], [0.21, 0.1], [0.24, 0.34], [0.32, 0.5], [0.34, 0.55]], wall: 0.045, clay: COPPER, glaze: null, line: 1, drip: 0, seed: 2 }), 28, 8); W.copper.pop();
  const m = hue.pot, keep = W.clay.noRings; W.clay.noRings = true; tube(W.clay, curve([vec(b.c, y - 0.1, n + 0.3), vec(b.c, y - 0.2, n + 0.56), vec(b.c, y - 0.5, n + 0.66), vec(b.c, 0.55, n + 0.69), vec(b.c, 0.02, n + 0.7)], 16), t => 0.155 - 0.075 * smooth(0.1, 0.7, t) + 0.05 * smooth(0.9, 1, t), 14, t => mix(m.base, m.deep, 0.25 + 0.3 * t), { rough: 0.12, glaze: 1 }); W.clay.noRings = keep;
  runs(W.clay, new Runs(r, 1.1, 1.2), 1.1, edgeOf(hue), onWall(b.c, y - 0.2, n + 0.004));
  for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI; if (k > 3 && k < 5) continue; W.tile.at(b.c + Math.cos(a) * 0.56, 0.1, n + 0.42 + Math.sin(a) * 0.34, 0, -a + Math.PI / 2); block(W.tile, r, 0.25, 0.26, 0.13, mul(BONE, r.range(0.85, 1)), { bevel: 0.045, rough: 0.3 }); W.tile.pop(); }
  disc(W.liquid, b.c, 0.06, n + 0.5, 0.44, hue.base, { flow: 3 }); valve(W.copper, b.c + 0.85, 1.85, n + 0.2, 0.2, COPPER);
}
/** A chain with a hook, and often a pot hung up to drip. */
function hook(W: Works, r: Rng, s: number, y: number, n: number, len: number) {
  const g = W.hang, from = g.count, LK = 0.12, c = Math.round(len / LK), col = mul(TARNISH, 0.9); g.noRings = true;
  for (let k = 0; k < c; k++) { const p: THREE.Vector3[] = [], cy = y - k * LK - 0.06, tw = (k % 2) * Math.PI / 2 + r.range(-0.15, 0.15); for (let i = 0; i <= 10; i++) { const a = i / 10 * 6.2832, u = Math.cos(a) * 0.038; p.push(vec(s + u * Math.cos(tw), cy + Math.sin(a) * 0.074, n + u * Math.sin(tw))); } tube(g, p, () => 0.013, 4, col, { rough: 0.4 }); }
  const e = y - c * LK; tube(g, curve([vec(s, e + 0.02, n), vec(s, e - 0.12, n), vec(s + 0.08, e - 0.2, n), vec(s + 0.13, e - 0.1, n)], 9), () => 0.018, 5, col, { rough: 0.4 }); g.noRings = false;
  if (r.chance(0.75)) { const h = r.pick(HUES); g.at(s + 0.07, e - 0.66, n, r.range(-0.12, 0.12)); pot(g, new Shell({ prof: [[0, 0], [0.1, 0], [0.19, 0.12], [0.2, 0.26], [0.13, 0.38], [0.15, 0.43]], wall: 0.018, clay: r.pick(BISQUE), glaze: h.pot, line: 0.45, drip: 0.25, seed: r.range(0, 30), handles: [{ n: 2, from: 0.8, to: 0.97, out: 0.05, r: 0.016 }] }), 16, 9); g.pop(); }
  const top = y, L1 = len + 0.7, ph = r.range(0, 6); for (let i = from; i < g.count; i++) { const k = clamp01((top - g.p.a[i * 3 + 1]!) / L1); W.sway.push(k * k * 0.07 * L1, ph); }
}

/** A gap in the middle of the floor: here it is a walled tank, which explains why nobody can walk there. */
export interface Well { x0: number; z0: number; x1: number; z1: number }
export function findWells(room: Room): Well[] {
  const { w, d, grid, ox, oz } = room, seen = new Uint8Array(w * d), out: Well[] = [];
  for (let k = 0; k < w * d; k++) { if (grid[k] || seen[k]) continue; const q = [k]; seen[k] = 1; let i0 = w, i1 = 0, j0 = d, j1 = 0, n = 0; while (q.length) { const c = q.pop()!, i = c % w, j = (c / w) | 0; n++; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= w || z >= d) continue; const m = z * w + x; if (!grid[m] && !seen[m]) { seen[m] = 1; q.push(m); } } } if (i0 > 0 && j0 > 0 && i1 < w - 1 && j1 < d - 1 && n === (i1 - i0 + 1) * (j1 - j0 + 1) && n < 40) out.push({ x0: ox + i0, z0: oz + j0, x1: ox + i1 + 1, z1: oz + j1 + 1 }); }
  return out;
}
/** Is this wall or edge one side of the tank? */
export const onWell = (w: Well, r: Run) => (r.ax === 'x' ? (Math.abs(r.x0 - w.x0) < 0.01 || Math.abs(r.x0 - w.x1) < 0.01) && r.z0 <= w.z1 + 0.01 && r.z0 - r.len >= w.z0 - 0.01 : (Math.abs(r.z0 - w.z0) < 0.01 || Math.abs(r.z0 - w.z1) < 0.01) && r.x0 >= w.x0 - 0.01 && r.x0 + r.len <= w.x1 + 0.01);
export function well(W: Works, w: Well, seed: number, hue: Hue) {
  const r = new Rng(hash2(seed, 401)), lx = w.x1 - w.x0, lz = w.z1 - w.z0, cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2, H = 0.6, T = 0.26;
  for (const [ry, len, dep] of [[0, lx, lz], [Math.PI / 2, lz, lx], [Math.PI, lx, lz], [-Math.PI / 2, lz, lx]] as const) {
    for (const g of [W.tile, W.clay]) g.at(cx, 0, cz, 0, ry); const n = Math.round(len / 0.4), t = len / n;
    for (let k = 0; k < n; k++) { const s = -len / 2 + (k + 0.5) * t; W.tile.at(s, H * 0.42, dep / 2 - T / 2); block(W.tile, r, t - 0.014, H * 0.86, T, mul(k % 2 ? mix(INDIGO.base, DADO, 0.4) : mix(TILE, BONE, 0.3), r.range(0.88, 1.06)), { bevel: 0.03, rough: 0.28, wear: 0.7, skip: 16 }); W.tile.pop(); }
    const m = Math.max(2, Math.round(len / 0.66)), u = (len + 0.06) / m; for (let k = 0; k < m; k++) { W.tile.at(-len / 2 - 0.03 + (k + 0.5) * u, H + 0.03, dep / 2 - T / 2 + 0.01, 0, 0, r.range(-0.01, 0.01)); block(W.tile, r, u - 0.014, 0.17, T + 0.12, mul(BONE, r.range(0.85, 1.02)), { bevel: 0.065, rough: 0.26, wear: 0.8 }); W.tile.pop(); }
    if (ry === 0 || ry === Math.PI / 2) { const wd = Math.min(1.5, len * 0.6), s = r.range(-0.2, 0.2) * (len - wd); runs(W.clay, new Runs(r, wd, 0.82), wd, edgeOf(hue), (a, d, o) => { const z = dep / 2 - T - 0.03, top = T + 0.12, y = H + 0.125; o[0] = s + a; o[3] = 0; if (d < top) { o[1] = y; o[2] = z + d; o[4] = 1; o[5] = 0; } else { o[1] = Math.max(0.02, y - (d - top)); o[2] = dep / 2 + 0.082 - 0.05 * smooth(0.1, 0.2, d - top); o[4] = 0; o[5] = 1; } }, { dd: 0.07 }); }
    for (const g of [W.tile, W.clay]) g.pop();
  }
  const a = lx / 2 - T + 0.02, b = lz / 2 - T + 0.02; pool(W.liquid, [cx - a, cz - b, cx + a, cz + b], (x, z) => Math.min(a - Math.abs(x - cx), b - Math.abs(z - cz)), hue.base, { y: H - 0.07, lip: 0.02, flow: 1.5 });
}

const outside = (L: Layout) => (x: number, z: number) => { for (let k = 0.4; k < 7; k += 0.35) if (L.floor(x + k * 0.7071, z + k * 0.7071)) return true; return false; };
/** What lies below the near edges, so the hall stands among its own works. */
export function surroundings(W: Works, L: Layout, seed: number, hall: Hall) {
  const kind = hall.outside; if (kind === 'tanks') return tanks(W, L, seed, hall.hue); const r = new Rng(hash2(seed, 73)), [X0, Z0, X1, Z1] = L.box, hid = outside(L), far = (d: number) => 1 - 0.8 * smooth(1.5, 7.5, d);
  if (kind === 'lake') { // one still sheet of glaze, with the stumps of drowned piers
    const st = 0.9, Y = -1.35, nx = Math.ceil((X1 - X0) / st), nz = Math.ceil((Z1 - Z0) / st), id = new Int32Array((nx + 1) * (nz + 1)).fill(-1), at = (i: number, j: number) => { const k = j * (nx + 1) + i; if (id[k]! < 0) { const x = X0 + i * st, z = Z0 + j * st, d = L.dist(x, z); id[k] = W.liquid.v(x, Y, z, 0, 1, 0, mul(hall.hue.base, 1.1 * (1 - smooth(1.5, 7.8, d))), clamp01(0.1 + d * 0.5), 2.2, 1.3, 1); } return id[k]!; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + (i + 0.5) * st, z = Z0 + (j + 0.5) * st, d = L.dist(x, z); if (d > 8.5 || d === 0 && L.floor(x, z) && L.dist(x + st, z + st) === 0 || hid(x, z) && d > 1.6) continue; W.liquid.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)); }
    for (let k = 0, n = 0; k < 200 && n < 9; k++) { const x = r.range(X0, X1), z = r.range(Z0, Z1), d = L.dist(x, z); if (d < 1.9 || d > 6 || hid(x, z)) continue; n++; const h = r.range(0.35, 0.8), R = r.range(0.5, 0.75); for (let c = 0; c < 2; c++) { W.tile.at(x + r.range(-0.04, 0.04), Y + h * (c - 0.1), z, r.range(-0.04, 0.04), r.range(0, 1), r.range(-0.04, 0.04)); block(W.tile, r, R * 2 - c * 0.2, h, R * 2 - c * 0.2, mul(mix(DADO, hall.tile, 0.3 + 0.4 * c), far(d)), { bevel: 0.12, wear: 1.8, rough: 0.4 }); W.tile.pop(); } }
    return;
  }
  if (kind === 'pipes') { // mains as thick as a tree, layer over layer
    const ax = hash2(seed, 8) % 2 === 0, a0 = ax ? Z0 : X0, a1 = ax ? Z1 : X1, b0 = ax ? X0 : Z0, b1 = ax ? X1 : Z1, P = (u: number, y: number, v: number) => (ax ? vec(u, y, v) : vec(v, y, u)), D = (u: number, v: number) => (ax ? L.dist(u, v) : L.dist(v, u)), H = (u: number, v: number) => (ax ? hid(u, v) : hid(v, u));
    let row = 0; for (let v = a0; v < a1; row++) { const R = r.range(0.32, 0.72), y = -1.25 - (row % 2) * 0.75, c = patina(r); v += R; let from = NaN; const lay = (to: number) => { if (to - from < 1.4) return; const f = from, n = Math.ceil((to - f) / 0.8), k = (u: number) => 0.9 * far(D(u, v)); tube(W.copper, Array.from({ length: n + 1 }, (_, i) => P(f + (to - f) * i / n, y, v)), () => R, 16, t => mul(mix(c, TARNISH, 0.5 + 0.5 * noise(t * n * 0.5, v)), k(f + (to - f) * t))); for (let u = f + r.range(0.4, 2); u < to - 0.2; u += r.range(2.2, 4)) for (const e of [-0.09, 0.09]) tube(W.copper, [P(u + e - 0.05, y, v), P(u + e + 0.05, y, v)], () => R + 0.09, 16, mul(c, k(u))); };
      for (let u = b0; u <= b1 + 0.5; u += 0.5) { const d = D(u, v), on = u <= b1 && d > R + 0.4 && d < 7.6 && !H(u, v); if (on && Number.isNaN(from)) from = u; if (!on && !Number.isNaN(from)) { lay(u - 0.5); from = NaN; } } v += R + r.range(0.08, 0.5); }
    return;
  }
  const g = W.tile, w = kind === 'steps' ? 1.15 : 1.5; // steps: a bath going down into the dark. stacks: tiles and boxes piled as far as the light goes.
  for (let j = Math.floor(Z0 / w); j * w < Z1; j++) for (let i = Math.floor(X0 / w); i * w < X1; i++) {
    const x = (i + 0.5) * w, z = (j + 0.5) * w, d = L.dist(x, z); if (d > 7.6 || d < w * 0.62 + 0.3 || hid(x, z)) continue; const k = far(d);
    if (kind === 'steps') { const s = Math.floor(d / 1.5), y = -0.75 - s * 0.42; g.at(x, y - 0.35, z, r.range(-0.008, 0.008), 0, r.range(-0.008, 0.008)); block(g, r, w - 0.02, 0.7, w - 0.02, mul((i + j) % 2 ? mix(MILK.base, BONE, r.range(0.2, 0.8)) : mix(MILK.base, TILE, r.range(0.4, 0.9)), k * 0.62), { bevel: 0.05, rough: 0.26, wear: 0.6, ao: 0.9 }); g.pop(); }
    else { if (r.chance(0.16)) continue; const top = -0.55 - 0.16 * d - r.range(0, 1.1), n = r.int(4, 7), c = r.chance(0.3) ? mul(r.pick(HUES).pot.base, 0.8) : r.pick(BISQUE), h = r.chance(0.5) ? 0.13 : 0.3, s = r.range(0.85, 1.12); for (let q = 0; q < n; q++) { g.at(x + r.range(-0.04, 0.04), top - (q + 0.5) * h, z + r.range(-0.04, 0.04), 0, r.range(-0.1, 0.1)); block(g, r, s, h - 0.02, s, mul(c, k * r.range(0.6, 0.8) * (1 - q * 0.06)), { bevel: 0.03, rough: 0.6, wear: 1, ao: 1 - q * 0.09 }); g.pop(); } }
  }
}
/** Below the near edges: rows of open tanks, every colour the works ever made, with pipes laid between them. */
export function tanks(W: Works, L: Layout, seed: number, hue: Hue) {
  const r = new Rng(hash2(seed, 71)), [X0, Z0, X1, Z1] = L.box, gap = 3.7, spots: { x: number; z: number; R: number; y: number }[] = [];
  const hidden = (x: number, z: number) => { for (let k = 0.4; k < 7; k += 0.35) if (L.floor(x + k * 0.7071, z + k * 0.7071)) return true; return false; }; let n = 0;
  for (let j = Math.floor(Z0 / gap); j * gap < Z1; j++) for (let i = Math.floor(X0 / gap); i * gap < X1; i++) {
    const x = (i + (j & 1) * 0.5) * gap + r.range(-0.12, 0.12), z = j * gap * 0.9 + r.range(-0.12, 0.12); let R = r.range(1.3, 1.6); const d = L.dist(x, z); if (d > 7.6 || hidden(x, z)) continue; R = Math.min(R, d - 0.55); if (R < 0.85) continue;
    const y = -0.75 - 0.22 * d + r.range(-0.15, 0.15), dim = 0.95 * (1 - 0.62 * smooth(1.5, 7, d)), h = r.chance(0.42) ? hue : r.pick(HUES), H = 2.6; for (const g of [W.clay, W.copper, W.liquid, W.tile]) g.at(x, y - H, z);
    vat(W, r, R, H, h, { dim, nu: 30, clay: r.pick([MILK.deep, WORN, INDIGO.base, mul(TILE, 0.8)]), fill: r.range(0.86, 0.95), runs: d < 4.5 });
    if (r.chance(0.3)) { W.tile.at(0, H + 0.03, 0, 0, r.range(0, 3)); block(W.tile, r, R * 2.4, 0.07, 0.26, mul(r.pick(WOOD), dim), { bevel: 0.02, rough: 0.8, wear: 1.5 }); W.tile.pop(); tube(W.copper, [vec(R * 0.2, H + 0.7, 0), vec(R * 0.34, H - 0.5, 0.2)], () => 0.035, 6, mul(COPPER, dim * 0.8)); }
    for (const g of [W.clay, W.copper, W.liquid, W.tile]) g.pop(); spots.push({ x, z, R, y }); n++;
  }
  // Pipes from tank to tank.
  for (const a of spots) for (const b of spots) { if (a === b || b.x < a.x || !r.chance(0.3)) continue; const l = Math.hypot(a.x - b.x, a.z - b.z); if (l > gap * 1.15) continue; const ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, y = Math.min(a.y, b.y) - 0.75, k = 0.8 * (1 - 0.6 * smooth(1.5, 7, L.dist(a.x, a.z))); tube(W.copper, [vec(a.x + ux * a.R * 0.9, y, a.z + uz * a.R * 0.9), vec(b.x - ux * b.R * 0.9, y, b.z - uz * b.R * 0.9)], () => 0.13, 10, mul(patina(r), k)); }
  return n;
}
export { DADO_H };
