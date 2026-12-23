// Isosurface meshing (surface nets), quadric decimation and attribute baking. Bake-time only.
import { clamp, gradient, inter, noise, shell, union, cut as subtract, type P3, type Sdf } from './sdf.ts';

export type Skin = 'outer' | 'edge' | 'inner';
/** What a paint function may read and must fill in. Colours are sRGB 0..1. */
export interface Brush {
  x: number; y: number; z: number; nx: number; ny: number; nz: number;
  /** Depth below the unbroken outer skin (m), wall thickness, and which part of the wall this is. */
  depth: number; skin: Skin; ao: number; curv: number;
  /** Which side of the glaze line this copy of the vertex belongs to (0 = nowhere near it). */
  side: number;
  r: number; g: number; b: number; rough: number; glaze: number; fire: number;
}
/** `dip` is the signed glaze boundary (positive = glazed); the mesh is cut exactly along it so the line stays crisp at any density. */
export type Paint = ((b: Brush) => void) & { dip?: Sdf };
export interface Seg {
  name: string; bone: string; group: 'body' | 'gold' | 'blade' | 'cloth';
  /** Unbroken outer form. If wall is set it is hollowed; cuts break pieces off; extra is fused on after that. */
  solid: Sdf; wall?: number; cuts?: Sdf[]; extra?: Sdf;
  paint: Paint; box: [P3, P3]; h: number; tris: number;
  /** Pre-broken pieces for shattering. */
  sherds?: number;
  /** Solid lumps instead of hollow pots: how thick the walls of the broken pieces are (m). They are then thinned out harder too. */
  chunk?: number;
  /** Largest quadric error one collapse may cost (default 6e-9, right for hero-sized pieces). Bigger bodies need more to reach tris. */
  cap?: number;
  /** Builds the mesh directly instead of sculpting it from `solid`. */
  mesh?: () => Baked;
  /** Gold seams appear in this order as the hero earns them. */
  order?: number;
}
export interface Baked { pos: Float32Array; nor: Float32Array; col: Float32Array; surf: Float32Array; idx: Uint32Array }

export function surfaceNets(f: Sdf, [lo, hi]: [P3, P3], h: number): { pos: Float64Array; tri: Uint32Array } {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 2, ny = Math.ceil((hi[1] - lo[1]) / h) + 2, nz = Math.ceil((hi[2] - lo[2]) / h) + 2, B = 8;
  const g = new Float32Array(nx * ny * nz), sx = 1, sy = nx, sz = nx * ny;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const m = (B - 1) / 2, c = f(lo[0] + (i + m) * h, lo[1] + (j + m) * h, lo[2] + (k + m) * h), far = Math.abs(c) > h * B * 1.45;
    for (let c2 = k; c2 < Math.min(k + B, nz); c2++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++)
      g[a + b * sy + c2 * sz] = far ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h);
  }
  // Seal the border so every mesh is closed.
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!i || !j || !k || i === nx - 1 || j === ny - 1 || k === nz - 1) { const o = i + j * sy + k * sz; if (g[o]! <= 0) g[o] = h * 0.3; }
  const id = new Int32Array(g.length).fill(-1), pos: number[] = [], tri: number[] = [], cs = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sy + k * sz; let m = 0; for (let c = 0; c < 8; c++) if (g[o + cs[c]!]! < 0) m |= 1 << c;
    if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, n = 0;
    for (const [a, b] of E) { const A = g[o + cs[a]!]!, C = g[o + cs[b]!]!; if ((A < 0) === (C < 0)) continue; const t = A / (A - C); X += (a & 1) + ((b & 1) - (a & 1)) * t; Y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; Z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    let x = lo[0] + (i + X / n) * h, y = lo[1] + (j + Y / n) * h, z = lo[2] + (k + Z / n) * h;
    for (let it = 0; it < 2; it++) { const d = clamp(f(x, y, z), -h * 0.4, h * 0.4), N = gradient(f, x, y, z, h * 0.3); x -= N[0] * d; y -= N[1] * d; z -= N[2] * d; }
    id[o] = pos.length / 3; pos.push(x, y, z);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + j * sy + k * sz, s = g[o]! < 0;
    for (const [d, u, v] of [[sx, sy, sz], [sy, sz, sx], [sz, sx, sy]] as const) {
      if (s === g[o + d]! < 0) continue;
      const a = id[o]!, b = id[o - u]!, c = id[o - u - v]!, e = id[o - v]!; if (a < 0 || b < 0 || c < 0 || e < 0) continue;
      if (s) tri.push(a, b, c, a, c, e); else tri.push(a, c, b, a, e, c);
    }
  }
  return { pos: Float64Array.from(pos), tri: Uint32Array.from(tri) };
}

/** Quadric edge collapse. `attr` (k floats per vertex) adds a cost for smearing painted detail; `weight` scales importance. */
export function decimate(pos: Float64Array, tri: Uint32Array, target: number, attr: Float32Array, k: number, weight: Float32Array, cap = 6e-9): { pos: Float64Array; tri: Uint32Array; from: Uint32Array } {
  const n = pos.length / 3, Q = new Float64Array(n * 10), nt = tri.length / 3, dead = new Uint8Array(nt), vdead = new Uint8Array(n), ver = new Uint32Array(n), vf: number[][] = Array.from({ length: n }, () => []);
  const N = (a: number, b: number, c: number, o: Float64Array) => {
    const ux = pos[b * 3]! - pos[a * 3]!, uy = pos[b * 3 + 1]! - pos[a * 3 + 1]!, uz = pos[b * 3 + 2]! - pos[a * 3 + 2]!, vx = pos[c * 3]! - pos[a * 3]!, vy = pos[c * 3 + 1]! - pos[a * 3 + 1]!, vz = pos[c * 3 + 2]! - pos[a * 3 + 2]!;
    o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx; const l = Math.hypot(o[0]!, o[1]!, o[2]!); if (l > 0) { o[0]! /= l; o[1]! /= l; o[2]! /= l; } return l / 2;
  };
  const t0 = new Float64Array(3), t1 = new Float64Array(3);
  for (let f = 0; f < nt; f++) {
    const a = tri[f * 3]!, b = tri[f * 3 + 1]!, c = tri[f * 3 + 2]!, A = N(a, b, c, t0), [x, y, z] = t0 as unknown as P3, d = -(x * pos[a * 3]! + y * pos[a * 3 + 1]! + z * pos[a * 3 + 2]!);
    const q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d];
    for (const v of [a, b, c]) { vf[v]!.push(f); const w = A / 3 * weight[v]!; for (let i = 0; i < 10; i++) Q[v * 10 + i]! += q[i]! * w; }
  }
  const q = new Float64Array(10), best = new Float64Array(3);
  const err = (x: number, y: number, z: number) => q[0]! * x * x + 2 * q[1]! * x * y + 2 * q[2]! * x * z + 2 * q[3]! * x + q[4]! * y * y + 2 * q[5]! * y * z + 2 * q[6]! * y + q[7]! * z * z + 2 * q[8]! * z + q[9]!;
  const cost = (u: number, v: number) => {
    for (let i = 0; i < 10; i++) q[i] = Q[u * 10 + i]! + Q[v * 10 + i]!;
    const ux = pos[u * 3]!, uy = pos[u * 3 + 1]!, uz = pos[u * 3 + 2]!, vx = pos[v * 3]!, vy = pos[v * 3 + 1]!, vz = pos[v * 3 + 2]!, l2 = (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2;
    const [a, b, c, d, e, f, g, h, i] = q as unknown as number[], A = e! * h! - f! * f!, B = c! * f! - b! * h!, C = b! * f! - c! * e!, D = a! * A + b! * B + c! * C;
    const mx = (ux + vx) / 2, my = (uy + vy) / 2, mz = (uz + vz) / 2; let x = mx, y = my, z = mz, E = err(x, y, z);
    if (Math.abs(D) > 1e-30) { // optimal point, if it is not far away
      const X = -(A * d! + B * g! + C * i!) / D, Y = -(B * d! + (a! * h! - c! * c!) * g! + (b! * c! - a! * f!) * i!) / D, Z = -(C * d! + (b! * c! - a! * f!) * g! + (a! * e! - b! * b!) * i!) / D;
      if ((X - mx) ** 2 + (Y - my) ** 2 + (Z - mz) ** 2 < l2 * 1.0) { const e2 = err(X, Y, Z); if (e2 < E) { x = X; y = Y; z = Z; E = e2; } }
    }
    const eu = err(ux, uy, uz), ev = err(vx, vy, vz); if (eu < E) { E = eu; x = ux; y = uy; z = uz; } if (ev < E) { E = ev; x = vx; y = vy; z = vz; }
    best[0] = x; best[1] = y; best[2] = z; let s = 0; for (let j = 0; j < k; j++) s += (attr[u * k + j]! - attr[v * k + j]!) ** 2;
    return Math.max(E, 0) + (s * 0.012 + 0.0002) * l2 * l2 * Math.min(weight[u]!, weight[v]!);
  };
  // Binary heap with lazy deletion: entries carry the vertex versions they were computed for.
  const hc: number[] = [], hu: number[] = [], hv: number[] = [], hs: number[] = [];
  const swap = (i: number, j: number) => { for (const h of [hc, hu, hv, hs]) { const t = h[i]!; h[i] = h[j]!; h[j] = t; } };
  const push = (u: number, v: number) => { let i = hc.length; hc.push(cost(u, v)); hu.push(u); hv.push(v); hs.push(ver[u]! + ver[v]!); while (i) { const p = (i - 1) >> 1; if (hc[p]! <= hc[i]!) break; swap(i, p); i = p; } };
  const pop = () => { const l = hc.length - 1; swap(0, l); hc.pop(); hu.pop(); hv.pop(); hs.pop(); for (let i = 0; ;) { let m = i; const a = i * 2 + 1, b = a + 1; if (a < l && hc[a]! < hc[m]!) m = a; if (b < l && hc[b]! < hc[m]!) m = b; if (m === i) break; swap(i, m); i = m; } };
  for (let f = 0; f < nt; f++) for (let e = 0; e < 3; e++) { const a = tri[f * 3 + e]!, b = tri[f * 3 + (e + 1) % 3]!; if (a < b) push(a, b); }
  let left = nt; const mark = new Uint32Array(n); let mk = 0;
  while (left > target && hc.length && hc[0]! < cap) { // the cap stops a tangled spot from eating the rest of the mesh
    const u = hu[0]!, v = hv[0]!, s = hs[0]!; pop(); if (vdead[u] || vdead[v] || ver[u]! + ver[v]! !== s) continue;
    // Keep it a manifold: the two ends may share exactly two neighbours.
    mk++; let shared = 0; for (const f of vf[u]!) if (!dead[f]) for (let e = 0; e < 3; e++) mark[tri[f * 3 + e]!] = mk;
    const seen = new Set<number>(); for (const f of vf[v]!) if (!dead[f]) for (let e = 0; e < 3; e++) { const w = tri[f * 3 + e]!; if (w !== u && w !== v && mark[w] === mk) seen.add(w); }
    shared = seen.size; if (shared !== 2) continue;
    cost(u, v); const bx = best[0]!, by = best[1]!, bz = best[2]!; let ok = true;
    for (const w of [u, v]) { if (!ok) break; const ox = pos[w * 3]!, oy = pos[w * 3 + 1]!, oz = pos[w * 3 + 2]!;
      for (const f of vf[w]!) { if (dead[f]) continue; const a = tri[f * 3]!, b = tri[f * 3 + 1]!, c = tri[f * 3 + 2]!; if ((a === u || b === u || c === u) && (a === v || b === v || c === v)) continue;
        N(a, b, c, t0); pos[w * 3] = bx; pos[w * 3 + 1] = by; pos[w * 3 + 2] = bz; const A = N(a, b, c, t1); pos[w * 3] = ox; pos[w * 3 + 1] = oy; pos[w * 3 + 2] = oz;
        if (A < 1e-12 || t0[0]! * t1[0]! + t0[1]! * t1[1]! + t0[2]! * t1[2]! < 0.25) { ok = false; break; } } }
    if (!ok) continue;
    const wu = weight[u]!, wv = weight[v]!; weight[u] = Math.max(wu, wv);
    for (let j = 0; j < k; j++) attr[u * k + j] = (attr[u * k + j]! + attr[v * k + j]!) / 2;
    pos[u * 3] = bx; pos[u * 3 + 1] = by; pos[u * 3 + 2] = bz; for (let i = 0; i < 10; i++) Q[u * 10 + i]! += Q[v * 10 + i]!;
    vdead[v] = 1; ver[u]!++; const keep: number[] = [];
    for (const f of vf[u]!) if (!dead[f]) { if (tri[f * 3] === v || tri[f * 3 + 1] === v || tri[f * 3 + 2] === v) { dead[f] = 1; left--; } else keep.push(f); }
    for (const f of vf[v]!) if (!dead[f]) { for (let e = 0; e < 3; e++) if (tri[f * 3 + e] === v) tri[f * 3 + e] = u; keep.push(f); }
    vf[u] = keep; mk++; for (const f of keep) for (let e = 0; e < 3; e++) { const w = tri[f * 3 + e]!; if (w !== u && mark[w] !== mk) { mark[w] = mk; push(u, w); } }
  }
  const map = new Int32Array(n).fill(-1), P: number[] = [], T: number[] = [], from: number[] = [];
  for (let f = 0; f < nt; f++) if (!dead[f]) for (let e = 0; e < 3; e++) { const v = tri[f * 3 + e]!; if (map[v]! < 0) { map[v] = P.length / 3; P.push(pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!); from.push(v); } T.push(map[v]!); }
  return { pos: Float64Array.from(P), tri: Uint32Array.from(T), from: Uint32Array.from(from) };
}

const DIRS: P3[] = Array.from({ length: 22 }, (_, i) => { const z = 1 - (i + 0.5) / 22, r = Math.sqrt(1 - z * z), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), z]; });
/** Ambient visibility 0..1 from the distance field, looking out to `reach` metres. */
export function occlusion(f: Sdf, x: number, y: number, z: number, n: P3, reach: number): number {
  const s = n[2] >= 0 ? 1 : -1, a = -1 / (s + n[2]), b = n[0] * n[1] * a, tx: P3 = [1 + s * n[0] * n[0] * a, s * b, -s * n[0]], ty: P3 = [b, s + n[1] * n[1] * a, -n[1]]; let sum = 0, w = 0;
  for (const [u, v, c] of DIRS) {
    const dx = tx[0] * u + ty[0] * v + n[0] * c, dy = tx[1] * u + ty[1] * v + n[1] * c, dz = tx[2] * u + ty[2] * v + n[2] * c; let vis = 1;
    for (const q of [0.06, 0.16, 0.36, 0.68, 1]) { const t = reach * q, d = f(x + dx * t + n[0] * 0.002, y + dy * t + n[1] * 0.002, z + dz * t + n[2] * 0.002); vis = Math.min(vis, clamp(d / (t * 0.45) + 0.05 + q * 0.35)); }
    sum += vis * (0.25 + c); w += 0.25 + c;
  }
  return sum / w;
}

export function form(s: Seg): Sdf {
  let f = s.wall ? shell(s.solid, s.wall, 0.005) : s.solid; if (s.cuts) for (const c of s.cuts) f = subtract(f, c, 0.005); return s.extra ? union(f, s.extra) : f;
}
/** Cut every triangle that straddles f = 0, sliding vertices that already sit almost on the line. */
function splitAlong(pos: number[], tri: number[], f: Sdf, on: (i: number) => boolean): { pos: number[]; tri: number[]; side: Int8Array } {
  const val: number[] = []; for (let i = 0; i < pos.length / 3; i++) val.push(on(i) ? f(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!) : NaN);
  const mids = new Map<number, number>(), out: number[] = [], sides: number[] = [], big = 1 << 22;
  const mid = (a: number, b: number) => {
    const k = Math.min(a, b) * big + Math.max(a, b), h = mids.get(k); if (h !== undefined) return h;
    let lo = 0, hi = 1, t = 0.5; const P = (t: number) => [0, 1, 2].map(c => pos[a * 3 + c]! + (pos[b * 3 + c]! - pos[a * 3 + c]!) * t) as P3, s = val[a]! > 0;
    for (let i = 0; i < 9; i++) { t = (lo + hi) / 2; if (f(...P(t)) > 0 === s) lo = t; else hi = t; }
    const id = pos.length / 3; pos.push(...P(Math.min(0.94, Math.max(0.06, t)))); val.push(0); mids.set(k, id); return id;
  };
  for (let t = 0; t < tri.length; t += 3) {
    const v = [tri[t]!, tri[t + 1]!, tri[t + 2]!], q = v.map(i => val[i]!); if (q.some(Number.isNaN)) { out.push(...v); sides.push(0); continue; }
    const s = q.map(x => x > 0), n = +s[0]! + +s[1]! + +s[2]!; if (n === 0 || n === 3) { out.push(...v); sides.push(n ? 1 : -1); continue; }
    const o = s.findIndex(x => x === (n === 1)), a = v[o]!, b = v[(o + 1) % 3]!, c = v[(o + 2) % 3]!, ab = mid(a, b), ac = mid(a, c), S = n === 1 ? 1 : -1;
    out.push(a, ab, ac, ab, b, c, ab, c, ac); sides.push(S, -S, -S);
  }
  return { pos, tri: out, side: Int8Array.from(sides) };
}
function finish(s: Seg, f: Sdf, box: [P3, P3], h: number, tris: number, reach: number): Baked {
  const raw = surfaceNets(f, box, h), n = raw.pos.length / 3, attr = new Float32Array(n * 5), weight = new Float32Array(n), wall = s.wall ?? 1e9;
  const b: Brush = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, depth: 0, skin: 'outer', ao: 1, curv: 0, side: 0, r: 1, g: 1, b: 1, rough: 0.6, glaze: 0, fire: 0 };
  const depthAt = (x: number, y: number, z: number) => s.extra && s.extra(x, y, z) < 0.002 ? 0 : -s.solid(x, y, z), skinAt = (d: number): Skin => d < 0.0045 ? 'outer' : d > wall - 0.0045 ? 'inner' : 'edge';
  const paint = (x: number, y: number, z: number, N: P3, ao: number, curv: number, skin?: Skin, side = 0) => {
    b.x = x; b.y = y; b.z = z; b.nx = N[0]; b.ny = N[1]; b.nz = N[2]; b.ao = ao; b.curv = curv; b.r = b.g = b.b = 0.8; b.rough = 0.6; b.glaze = 0; b.fire = 0;
    b.depth = depthAt(x, y, z); b.skin = skin ?? skinAt(b.depth); b.side = side; s.paint(b);
  };
  for (let i = 0; i < n; i++) {
    const x = raw.pos[i * 3]!, y = raw.pos[i * 3 + 1]!, z = raw.pos[i * 3 + 2]!; paint(x, y, z, gradient(f, x, y, z, h * 0.6), 1, 0);
    attr.set([b.r * 1.3, b.g * 1.3, b.b * 1.3, b.glaze, b.fire * 0.5], i * 5); weight[i] = b.skin === 'inner' ? 0.06 : b.skin === 'edge' ? 1.6 : 1;
  }
  const thin = decimate(raw.pos, raw.tri, tris, attr, 5, weight, s.cap), dip = s.paint.dip, P0 = Array.from(thin.pos);
  const d = dip ? splitAlong(P0, Array.from(thin.tri), dip, i => skinAt(depthAt(P0[i * 3]!, P0[i * 3 + 1]!, P0[i * 3 + 2]!)) === 'outer') : { pos: P0, tri: Array.from(thin.tri), side: new Int8Array(thin.tri.length / 3) }, m = d.pos.length / 3, vn: P3[] = [];
  for (let i = 0; i < m; i++) vn.push(gradient(f, d.pos[i * 3]!, d.pos[i * 3 + 1]!, d.pos[i * 3 + 2]!, Math.max(h * 0.7, 0.002)));
  // Split normals where the form really has a crease (fresh fractures); elsewhere trust the field.
  const nt = d.tri.length / 3, fn: P3[] = [], at: number[][] = Array.from({ length: m }, () => []);
  for (let t = 0; t < nt; t++) {
    const [p, q, r] = [0, 1, 2].map(e => d.tri[t * 3 + e]! * 3) as P3, P = d.pos, ux = P[q]! - P[p]!, uy = P[q + 1]! - P[p + 1]!, uz = P[q + 2]! - P[p + 2]!, vx = P[r]! - P[p]!, vy = P[r + 1]! - P[p + 1]!, vz = P[r + 2]! - P[p + 2]!;
    fn.push([uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]); for (const e of [p, q, r]) at[e / 3]!.push(t);
  }
  const O = { pos: [] as number[], nor: [] as number[], col: [] as number[], surf: [] as number[], idx: [] as number[] }, slots: { n: P3; k: string; id: number }[][] = Array.from({ length: m }, () => []);
  const add = (v: number, N: P3, skin: Skin, side: number) => {
    const key = skin + side; for (const s of slots[v]!) if (s.k === key && s.n[0] * N[0] + s.n[1] * N[1] + s.n[2] * N[2] > 0.94) return s.id;
    const x = d.pos[v * 3]!, y = d.pos[v * 3 + 1]!, z = d.pos[v * 3 + 2]!, id = O.pos.length / 3, e = 0.007; let c = 0;
    const g = vn[v]!, ax: P3 = Math.abs(g[1]) < 0.8 ? [-g[2], 0, g[0]] : [0, g[2], -g[1]], l = Math.hypot(...ax), t: P3 = [ax[0] / l, ax[1] / l, ax[2] / l], w: P3 = [g[1] * t[2] - g[2] * t[1], g[2] * t[0] - g[0] * t[2], g[0] * t[1] - g[1] * t[0]];
    for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) c += f(x + (t[0] * p + w[0] * q) * e, y + (t[1] * p + w[1] * q) * e, z + (t[2] * p + w[2] * q) * e);
    paint(x, y, z, N, occlusion(f, x, y, z, g, reach), clamp(c / 4 / e * 3, -1, 1), skin, side);
    O.pos.push(x, y, z); O.nor.push(...N); O.col.push(clamp(b.r), clamp(b.g), clamp(b.b)); O.surf.push(clamp(b.ao), clamp(b.rough), clamp(b.glaze), clamp(b.fire)); slots[v]!.push({ n: N, k: key, id }); return id;
  };
  for (let t = 0; t < nt; t++) {
    const at3 = (c: number) => (d.pos[d.tri[t * 3]! * 3 + c]! + d.pos[d.tri[t * 3 + 1]! * 3 + c]! + d.pos[d.tri[t * 3 + 2]! * 3 + c]!) / 3, skin = skinAt(depthAt(at3(0), at3(1), at3(2)));
    for (let e = 0; e < 3; e++) {
    const v = d.tri[t * 3 + e]!, F = fn[t]!, l = Math.hypot(...F) || 1, g = vn[v]!; let N = g;
    if ((F[0] * g[0] + F[1] * g[1] + F[2] * g[2]) / l < 0.62) { let X = 0, Y = 0, Z = 0; for (const o of at[v]!) { const G = fn[o]!, k = Math.hypot(...G) || 1; if ((G[0] * F[0] + G[1] * F[1] + G[2] * F[2]) / (l * k) > 0.72) { X += G[0]; Y += G[1]; Z += G[2]; } } const k = Math.hypot(X, Y, Z) || 1; N = [X / k, Y / k, Z / k]; }
    O.idx.push(add(v, N, skin, skin === 'outer' ? d.side[t]! : 0));
    }
  }
  return { pos: Float32Array.from(O.pos), nor: Float32Array.from(O.nor), col: Float32Array.from(O.col), surf: Float32Array.from(O.surf), idx: Uint32Array.from(O.idx) };
}
export const bakeSeg = (s: Seg): Baked => s.mesh ? s.mesh() : finish(s, form(s), s.box, s.h, s.tris, 0.14);
/** One of the pre-broken pieces: the hollow form cut by a noisy Voronoi cell. */
export function bakeSherd(s: Seg, i: number): Baked {
  const n = s.sherds!, [lo, hi] = s.box, size = hi.map((v, c) => v - lo[c]!) as P3, L = Math.max(...size), h = Math.max(s.h, L / (s.chunk ? 42 : 90));
  const seeds: P3[] = Array.from({ length: n }, (_, k) => { const t = (k + 0.5) / n; return size.map((w, c) => lo[c]! + w * (w === L ? t : 0.5 + 0.3 * (((k * 7 + c * 3) % 5) / 2 - 1))) as P3; });
  const a = seeds[i]!, cell: Sdf = (x, y, z) => {
    let d = -1e9; for (let k = 0; k < n; k++) if (k !== i) { const b = seeds[k]!, X = b[0] - a[0], Y = b[1] - a[1], Z = b[2] - a[2], l = Math.hypot(X, Y, Z); d = Math.max(d, ((x - (a[0] + b[0]) / 2) * X + (y - (a[1] + b[1]) / 2) * Y + (z - (a[2] + b[2]) / 2) * Z) / l); }
    // Same noise on both sides of a fracture so the pieces fit.
    return d + (i % 2 ? 1 : -1) * L * 0.05 * (noise(x * 9, y * 9, z * 9) + 0.6 * noise(x * 23, y * 23, z * 23));
  };
  const hollow: Seg = s.chunk ? { ...s, wall: s.chunk, cap: 1e-4 } : s.wall ? s : { ...s, wall: Math.min(0.03, Math.min(...size) * 0.14) };
  return finish(hollow, inter(form(hollow), cell, 0.003), s.box, h, s.chunk ? 280 : Math.max(260, Math.min(900, Math.round(s.tris * 0.7 / n))), 0.12);
}
