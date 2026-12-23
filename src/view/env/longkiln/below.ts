// Beyond the near edges the hill drops away, and the lower chambers of the kiln climb it like the back of something asleep.
import { Rng, hash2 } from '../../../core/rng.ts';
import { Geo, block, fbm, mix, mul, noise, smooth, type RGB } from '../geo.ts';
import { SET, type Layout } from '../layout.ts';
import { Shell, fracture } from '../pots.ts';
import type { Bay } from './vault.ts';
import { saggar } from './ware.ts';
import { brick, type Surface } from './brick.ts';
import { ASH, DARK, FIREBRICK, PALE, ROCK, brickCol } from './look.ts';

/** Rock outside the floor. d: metres from the walkable edge. */
const ground = (x: number, z: number, d: number) => { const s = -0.55 - 0.62 * d + 0.9 * fbm(x * 0.24 + 4, z * 0.24, 8), step = 0.55, k = Math.floor(s / step), f = s / step - k; return Math.min(-0.35, (k + smooth(0.55, 0.95, f)) * step + 0.12 * noise(x * 1.3, z * 1.3, 2)); }; // ledges, not dunes
const HUMP = 2.15, OUT = 3.15, DEEP = -3.15; // radius of a lower chamber, how far out its spine runs, height of its centre

export function below(rock: Geo, bricks: Geo, core: Geo, L: Layout, seed: number) {
  const r = new Rng(hash2(seed, 71)), [X0, Z0, X1, Z1] = L.box, st = 0.55, nx = Math.round((X1 - X0) / st), nz = Math.round((Z1 - Z0) / st), id = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
  const hidden = (x: number, z: number) => { for (let k = 0.4; k < 6; k += 0.35) if (L.floor(x + k * 0.7071, z + k * 0.7071)) return L.wallH(x + (k - 0.8) * 0.7071, z + (k - 0.8) * 0.7071) > k * 1.19 + 0.4; return false; };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = X0 + i * st, z = Z0 + j * st, d = L.dist(x, z); if (d > 8.8 || (d === 0 && L.dist(x + 0.4, z + 0.4) === 0 && L.dist(x - 0.4, z - 0.4) === 0) || hidden(x, z)) continue;
    const y = d === 0 ? -1.4 : ground(x, z, d), e = 0.3, gx = (ground(x + e, z, d) - ground(x - e, z, d)) / (2 * e), gz = (ground(x, z + e, d) - ground(x, z - e, d)) / (2 * e), flat = smooth(0.9, 0.25, Math.hypot(gx, gz)), deep = smooth(-6.2, -0.6, y);
    id[j * (nx + 1) + i] = rock.v(x, y, z, -gx, 1, -gz, mul(mix(mul(ROCK[(i * 7 + j * 3) % 4]!, 1.25), ASH, flat * (0.25 + 0.4 * noise(x * 0.5, z * 0.5) ** 2)), 0.12 + 0.88 * deep), (0.35 + 0.65 * smooth(0, 0.8, d)) * (0.4 + 0.6 * deep), 0.9);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i, a = id[k]!, b = id[k + nx + 1]!, c = id[k + nx + 2]!, d = id[k + 1]!; if (a >= 0 && b >= 0 && c >= 0 && d >= 0) rock.quad(a, b, c, d); }
  const P = { x: 0, z: 0 };
  for (const run of L.runs) {
    if (run.far) continue; for (const g of [rock, bricks, core]) g.push(run.m);
    edge(bricks, r, run.len, run.a === 'out', run.b === 'out', run.x0, run.z0);
    // The chamber. Ring by ring, wherever it does not run into floor that lies further out.
    if (run.len >= 4.5) {
      const free = (s: number) => { for (const n of [OUT - HUMP * 0.7, OUT, OUT + HUMP]) { L.world(run, s, n, P); if (L.dist(P.x, P.z) < (n < OUT ? 0.7 : 1.4)) return false; } return true; };
      const skin: Surface = (s, t, d, o) => { const a = t / HUMP - 0.95, c = Math.cos(a), k = Math.sin(a), R = HUMP + d; o[0] = s; o[1] = DEEP + c * R; o[2] = OUT + k * R; o[3] = 0; o[4] = c; o[5] = k; o[6] = 0; o[7] = -k; o[8] = c; o[9] = 1; };
      const s0 = -1.6, s1 = run.len + 1.6, rows = 15, h = 0.3; let port = r.range(0.6, 1.8);
      for (let j = 0; j < rows; j++) for (let s = s0 - (j & 1) * 0.34; s < s1;) { const w = r.range(0.6, 0.74), c = s + w / 2; s += w; if (!free(c)) continue; const a = (j + 0.5) * h / HUMP - 0.95; L.world(run, c, OUT, P); const ash = smooth(0.75, 0.1, Math.abs(a + 0.1) + 0.35 * noise(P.x * 0.9, P.z * 0.9, j * 0.3)), dim = smooth(-1.35, 0.1, -Math.abs(a)); if (noise(P.x * 0.7, j * 0.35, P.z * 0.7) > 0.62) continue;
        // The surface runs down the far side as t grows, so a brick here is laid with s reversed to keep facing out.
        brick(bricks, r, flip(skin), -(c + w / 2), -(c - w / 2), j * h, (j + 1) * h, r.chance(0.07) ? r.range(-0.05, 0.06) : 0, mul(mix(brickCol(r, 0.18), ASH, ash * 0.62), 0.3 + 0.62 * dim), 0.9, 0.45 + 0.55 * dim); }
      for (let s = s0; s < s1; s += 0.9) { const e = Math.min(s1, s + 0.9); if (!free((s + e) / 2)) continue; for (let k = 0; k < 5; k++) { const a = -0.95 + k * 0.42, q = [[s, a], [s, a + 0.42], [e, a + 0.42], [e, a]].map(([x, v]) => bricks.v(x!, DEEP + Math.cos(v!) * (HUMP - 0.06), OUT + Math.sin(v!) * (HUMP - 0.06), 0, Math.cos(v!), Math.sin(v!), DARK, 0.3, 0.95)); bricks.noShadow(() => bricks.quad(q[0]!, q[1]!, q[2]!, q[3]!)); } }
      for (let s = 0.4; s < run.len; s += 2.5) { if (!free(s) || !free(s - 0.4) || !free(s + 0.4)) continue; // ribs, and between them a port with the fire still showing
        for (let k = 0; k < 8; k++) { const a = -0.9 + (k + 0.5) * 0.25; bricks.at(s, DEEP + Math.cos(a) * (HUMP + 0.06), OUT + Math.sin(a) * (HUMP + 0.06), a, 0, 0); block(bricks, r, 0.56, 0.3, HUMP * 0.25 - 0.02, mul(mix(mix(brickCol(r, 0.15), r.pick(FIREBRICK), 0.35), PALE, 0.3 * smooth(0.7, 0, Math.abs(a))), 0.45 + 0.4 * Math.cos(a)), { bevel: 0.045, wear: 1.4, skip: 4 }); bricks.pop(); }
        const c = s + port; if (c < run.len + 1 && free(c)) { const a = 0.62; for (const g of [bricks, core]) g.at(c, DEEP + Math.cos(a) * (HUMP + 0.03), OUT + Math.sin(a) * (HUMP + 0.03), a, 0, 0); for (const [x, z, w, d] of [[-0.27, 0, 0.16, 0.6], [0.27, 0, 0.16, 0.6], [0, -0.27, 0.42, 0.15], [0, 0.27, 0.42, 0.15]] as const) { bricks.at(x, 0.02, z); block(bricks, r, w, 0.16, d, mul(r.pick(FIREBRICK), 0.6), { bevel: 0.03, wear: 1.3 }); bricks.pop(); } const m = core.v(0, 0.025, 0, 0, 1, 0, DARK, 1, 0.9, 0, 0.95), q = [[-0.2, -0.2], [-0.2, 0.2], [0.2, 0.2], [0.2, -0.2]].map(([x, z]) => core.v(x!, 0.02, z!, 0, 1, 0, DARK, 1, 0.9, 0, 0.4)); core.noShadow(() => { for (let i = 0; i < 4; i++) core.tri(m, q[i]!, q[(i + 1) % 4]!); }); for (const g of [bricks, core]) g.pop(); } }
    }
    for (const g of [rock, bricks, core]) g.pop();
  }
}
const flip = (f: Surface): Surface => (s, t, d, o) => { f(-s, t, d, o); o[9] = -o[9]!; };

/** The floor's own broken edge: courses falling into the dark, and a kerb of loose bricks on top. */
function edge(g: Geo, r: Rng, len: number, outA: boolean, outB: boolean, x0: number, z0: number) {
  const s0 = outA ? -0.36 : 0, s1 = outB ? len + 0.36 : len, face: Surface = (s, t, d, o) => { o[0] = s; o[1] = t; o[2] = 0.3 + d; o[3] = 0; o[4] = 0; o[5] = 1; o[6] = 0; o[7] = 1; o[8] = 0; o[9] = 1; };
  for (let j = 0; j < 11; j++) { const y = -0.12 - (j + 1) * 0.24, dim = Math.pow(smooth(-3.1, 0.1, y), 1.3); for (let s = s0 - (j & 1) * 0.3; s < s1 - 0.04;) { const a = Math.max(s0, s), w = r.range(0.52, 0.68), b = Math.min(s1, s + w); s += w; if (b - a < 0.1 || noise((a + x0) * 0.6, y * 0.8, z0) > 0.5) continue; const col: RGB = mul(mix(brickCol(r, 0.2), ASH, j ? 0.05 : 0.3), 0.15 + 0.85 * dim); brick(g, r, face, a, b, y, y + 0.24, r.range(-0.05, 0.05), col, 0.9, 0.2 + 0.8 * dim); } }
  const q = [[s0, -3.3], [s1, -3.3], [s1, -0.1], [s0, -0.1]].map(([s, y]) => g.v(s!, y!, 0.2, 0, 0, 1, DARK, 0.15, 0.95)); g.noShadow(() => g.quad(q[0]!, q[1]!, q[2]!, q[3]!));
  for (let s = s0; s < s1 - 0.1;) { const w = Math.min(s1 - s, r.range(0.56, 0.72)), v = noise((s + x0) * 0.5, z0 * 0.9, 9), n = v > 0.25 ? 2 : v > -0.45 ? 1 : 0; for (let k = 0; k < n; k++) { g.at(s + w / 2, 0.0 + k * 0.2, 0.13 + r.range(-0.03, 0.03), r.range(-0.05, 0.05), r.range(-0.1, 0.1), r.range(-0.03, 0.03)); block(g, r, w - 0.03, 0.2, 0.34, mix(mix(brickCol(r, 0.1), r.pick(FIREBRICK), 0.3), ASH, k === n - 1 ? 0.42 : 0.2), { bevel: 0.035, wear: 1.6, rough: 0.86 }); g.pop(); } s += w; }
}

/** The rock the kiln was dug into, rising behind the broken vault. */
export function hill(g: Geo, L: Layout, seed: number) {
  const P = { x: 0, z: 0 }; for (const run of L.runs) {
    if (!run.far) continue; g.push(run.m); const s0 = run.a === 'in' ? -1.5 : -0.5, s1 = run.len + (run.b === 'in' ? 1.5 : 0.5), nx = Math.max(2, Math.round((s1 - s0) / 0.8)), rows = 8, id: number[][] = [];
    for (let j = 0; j <= rows; j++) { id.push([]); for (let i = 0; i <= nx; i++) { const s = s0 + (s1 - s0) * i / nx, n = -SET - 0.75 - j * 0.72; L.world(run, s, n, P); const h = L.wallH(P.x + (run.ax === 'x' ? 1 : 0), P.z + (run.ax === 'x' ? 0 : 1)), y = Math.min(h < 4.6 ? h - 1.2 : 9, 3.2 + j * 0.62 + 1.1 * fbm(P.x * 0.45, P.z * 0.45, seed % 31) + 0.35 * noise(P.x * 1.7, P.z * 1.7, 3)), dim = smooth(8.5, 3.2, y); id[j]!.push(g.v(s, y, n, 0, 1, 0.4, mul(mix(ROCK[(i * 5 + j) % 4]!, ASH, 0.22 * smooth(0, 0.5, noise(P.x, P.z, 7))), 0.12 + 0.95 * dim), 0.9, 0.9)); } }
    const base = id[0]![0]!, ib = g.idx.length; for (let j = 0; j < rows; j++) for (let i = 0; i < nx; i++) g.quad(id[j]![i]!, id[j]![i + 1]!, id[j + 1]![i + 1]!, id[j + 1]![i]!); g.relax(base, ib); g.pop();
  }
}

/** Broken bricks and saggar walls along the feet of the vault and at the edges. Nothing where people walk but flat chips. */
export function litter(bricks: Geo, clay: Geo, L: Layout, bays: Bay[], seed: number) {
  const r = new Rng(hash2(seed, 88)), sherds = [1, 2].flatMap(k => fracture(new Shell(saggar(0.42, 0.34, k * 7.3, 0.4)), r, 8, 16, 4, 0.06)), P = { x: 0, z: 0 };
  const one = (x: number, y: number, z: number, k: number) => {
    if (r.chance(0.55)) { bricks.at(x, y + 0.06 * k, z, r.range(-0.35, 0.35), r.range(0, 6.3), r.range(-0.35, 0.35)); block(bricks, r, r.range(0.2, 0.5) * k, 0.18 * k, 0.24 * k, mix(mix(brickCol(r, 0.15), r.pick(FIREBRICK), r.chance(0.3) ? 0.6 : 0.1), ASH, r.range(0.05, 0.45)), { bevel: 0.03 * k, wear: 2 }); bricks.pop(); }
    else { const p = r.pick(sherds); clay.at(x, y + 0.05, z, r.range(-0.4, 0.4) + 1.57 * (r.chance(0.7) ? 1 : 0), r.range(0, 6.3), r.range(-0.4, 0.4), k * r.range(0.8, 1.1)); clay.add(p.geo, [0.9, 0.86, 0.82]); clay.pop(); }
  };
  for (const b of bays) { if (b.kind === 'door' || b.h < 1) continue; for (let k = Math.round((b.s1 - b.s0) * (b.kind === 'stoke' ? 0.8 : 2.4)); k--;) { const s = r.range(b.s0, b.s1), n = -SET + SET * 0.95 * r.next() ** 1.4; if (b.kind === 'stoke' && Math.abs(s - b.c) < 1) continue; L.world(b.run, s, n, P); one(P.x, 0.18 * smooth(-0.2, -SET, n), P.z, r.range(0.6, 1.1)); } }
  const [X0, Z0, X1, Z1] = L.box; for (let k = 0, m = 0; k < 900 && m < 90; k++) { const x = r.range(X0, X1), z = r.range(Z0, Z1), d = L.dist(x, z); if (d < 0.7 || d > 4 || (!L.floor(x - d - 0.8, z) && !L.floor(x, z - d - 0.8))) continue; m++; one(x, ground(x, z, d), z, r.range(0.9, 1.7)); }
  for (let k = 0; k < 500; k++) { const x = r.range(L.room.ox, L.room.ox + L.room.w), z = r.range(L.room.oz, L.room.oz + L.room.d); if (!L.floor(x, z) || L.water(x, z)) continue; const near = !L.floor(x + 0.8, z) || !L.floor(x, z + 0.8) || !L.floor(x - 0.8, z) || !L.floor(x, z - 0.8); if (!r.chance(near ? 0.7 : 0.06)) continue; const w = r.range(0.06, 0.17); bricks.at(x, 0.015, z, r.range(-0.1, 0.1), r.range(0, 6.3), 0); block(bricks, r, w * 1.4, 0.05, w, mix(brickCol(r, 0.1), ASH, r.range(0.1, 0.6)), { bevel: 0.014, wear: 2 }); bricks.pop(); }
}
