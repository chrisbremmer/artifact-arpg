// Thrown vessels. A pot is a shell over (angle, arc length): the same mapping makes the whole pot, its broken pieces
// and the loose sherds, so pieces fit the pot they came from and always have a true wall thickness.
import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import { Geo, clamp01, clipPoly, curve, fbm, hex, mix, mul, noise, smooth, tube, vec, type P2, type RGB } from './geo.ts';

const TAU = Math.PI * 2;
export interface Glaze { base: RGB; deep: RGB; edge: RGB; rough: number }
export const GLAZES: Record<string, Glaze> = {
  slate: { base: hex('#3b5570'), deep: hex('#15263c'), edge: hex('#8d7a62'), rough: 0.2 },
  cobalt: { base: hex('#28509c'), deep: hex('#0c1c4c'), edge: hex('#8496b8'), rough: 0.14 },
  celadon: { base: hex('#7fb09a'), deep: hex('#3c6e62'), edge: hex('#c8d2bc'), rough: 0.16 },
  tenmoku: { base: hex('#2c1a12'), deep: hex('#0c0808'), edge: hex('#a35a22'), rough: 0.12 },
  honey: { base: hex('#a8702a'), deep: hex('#5c300e'), edge: hex('#d8a860'), rough: 0.2 },
  bone: { base: hex('#c9bda4'), deep: hex('#8f8570'), edge: hex('#a88d6c'), rough: 0.3 },
  iron: { base: hex('#6e3420'), deep: hex('#30130c'), edge: hex('#b8713e'), rough: 0.26 },
  moss: { base: hex('#586246'), deep: hex('#262e20'), edge: hex('#a09468'), rough: 0.24 },
};
export const CLAYS: RGB[] = ['#a4512e', '#8a4229', '#b56a42', '#7a5442', '#94705a', '#6c4034'].map(hex);
const RAW_EDGE = hex('#c98d68');

export interface PotSpec {
  /** Outer profile from the centre of the base to the lip: [radius, height]. Repeat a point for a crisp corner. */
  prof: P2[]; wall: number; clay: RGB; glaze: Glaze | null;
  /** Glaze covers from the lip down to this fraction of the arc length (with drips). */
  line: number; drip: number;
  bands?: { at: number; w: number; col: RGB }[];
  ribs?: { n: number; amp: number; from: number; to: number };
  handles?: { n: number; from: number; to: number; out: number; r: number; at?: number }[];
  seed: number; squash?: number; lip?: number;
}

export class Shell {
  spec: PotSpec; len: number; R: number; H: number; private tab: Float32Array; private n = 160;
  constructor(spec: PotSpec) {
    this.spec = spec;
    const c = new THREE.CatmullRomCurve3(spec.prof.map(p => vec(p[0], p[1], 0)), false, 'centripetal'), pts = c.getSpacedPoints(this.n);
    this.len = c.getLength(); this.tab = new Float32Array((this.n + 1) * 4); let ra = 0; this.H = 0;
    for (let i = 0; i <= this.n; i++) {
      const p = pts[i]!, a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(this.n, i + 1)]!, l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      this.tab.set([Math.max(0, p.x), p.y, (b.y - a.y) / l, -(b.x - a.x) / l], i * 4); ra += p.x; this.H = Math.max(this.H, p.y);
    }
    this.R = ra / this.n;
  }
  /** Surface point. u: angle, t: 0..1 along the profile, off: distance inward. out = [x,y,z,nx,ny,nz]. */
  at(u: number, t: number, off: number, out: number[]) {
    const f = clamp01(t) * this.n, i = Math.min(this.n - 1, Math.floor(f)), k = f - i, T = this.tab, q = (o: number) => T[i * 4 + o]! * (1 - k) + T[i * 4 + 4 + o]! * k, sp = this.spec, sd = sp.seed;
    let r = q(0), y = q(1); const nr = q(2), ny = q(3); r -= nr * off; y -= ny * off;
    if (off > 0) { r = Math.max(0, r); y = Math.max(y, Math.min(off, this.H)); }
    // Hand-thrown: throwing rings, a slow wobble and a slight lean.
    r *= 1 + 0.012 * Math.sin(u * 2 + sd) + 0.007 * Math.sin(u * 3 + sd * 1.7 + y * 3);
    r += Math.sin(t * this.len * 105 + Math.sin(u + sd) * 0.8) * 0.0016 * smooth(0, 0.1, r);
    if (sp.ribs && off === 0) { const w = smooth(sp.ribs.from - 0.04, sp.ribs.from + 0.04, t) * (1 - smooth(sp.ribs.to - 0.04, sp.ribs.to + 0.04, t)); r += (Math.abs(Math.sin(u * sp.ribs.n / 2)) - 0.6) * sp.ribs.amp * w; }
    const lean = 0.02 * Math.sin(sd * 3.1), c = Math.cos(u), s = Math.sin(u);
    out[0] = c * r + y * lean; out[1] = y + 0.012 * r * Math.sin(u + sd) * (y / this.H); out[2] = s * r * (sp.squash ?? 1);
    out[3] = c * nr; out[4] = ny; out[5] = s * nr;
  }
  /** Colour and surface of the outer (side 0) or inner (side 1) face. out = [r,g,b,ao,rough,glaze]. */
  paint(u: number, t: number, side: number, out: number[]) {
    const sp = this.spec, sd = sp.seed, x = Math.cos(u) * 1.7, z = Math.sin(u) * 1.7;
    let c = mul(sp.clay, 0.92 + 0.2 * fbm(x * 2 + sd, t * 9, z * 2)), rough = 0.82, gl = 0, ao = 1;
    // Fire-flash: one side of a wood-fired pot goes dark.
    c = mix(c, mul(sp.clay, 0.42), 0.6 * smooth(0.1, 0.9, noise(x * 0.9 + sd, t * 1.6, z * 0.9) * 0.5 + 0.5) * (1 - t * 0.6));
    if (side === 0) {
      for (const b of sp.bands ?? []) if (Math.abs(t - b.at) < b.w * (1 + 0.25 * noise(u * 3, sd))) c = mix(b.col, c, 0.12 + 0.12 * noise(u * 9, t * 40, sd));
      const line = sp.line + 0.02 * Math.sin(u * 2 + sd) - sp.drip * Math.pow(Math.max(0, noise(x * 2.6 + sd, 3.3, z * 2.6)), 1.6);
      if (sp.glaze && t > line) {
        const G = sp.glaze, d = t - line, k = noise(x * 3 + sd, t * 14, z * 3) * 0.5 + 0.5;
        c = mix(G.base, G.deep, clamp01((1 - smooth(0, 0.09, d)) * 0.75 + k * 0.45)); c = mix(c, G.edge, smooth(0.955, 0.995, t) * 0.85); // glaze thins at the lip and breaks to the body colour
        for (const b of sp.bands ?? []) if (Math.abs(t - b.at) < b.w) c = mix(c, b.col, 0.55);
        rough = G.rough + 0.1 * k; gl = smooth(0, 0.012, d);
      }
      ao = 0.45 + 0.55 * smooth(0.02, 0.28, t);
    } else {
      ao = 0.1 + 0.8 * Math.pow(smooth(0.35, 1, t), 1.5);
      if (sp.glaze && t > 0.8) { c = mix(sp.glaze.base, sp.glaze.edge, smooth(0.95, 1, t)); gl = 0.8; rough = sp.glaze.rough; } else c = mul(c, 0.7);
    }
    out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; out[3] = ao; out[4] = rough; out[5] = gl;
  }
}

const A: number[] = [], C: number[] = [];
/** The whole pot. */
export function pot(g: Geo, sh: Shell, nu = 44, nt = 26, inner = true) {
  const sp = sh.spec, w = sp.wall, ni = nt > 20 ? 9 : 6, ts: number[] = [];
  for (let i = 0; i <= nt; i++) ts.push(i / nt);
  for (const b of sp.bands ?? []) ts.push(b.at - b.w - 0.002, b.at - b.w + 0.002, b.at + b.w - 0.002, b.at + b.w + 0.002);
  ts.sort((a, b) => a - b);
  const base = g.count, ib = g.idx.length, row = (t: number, off: number, side: number) => { const r: number[] = []; for (let k = 0; k < nu; k++) { const u = k / nu * TAU; sh.at(u, t, off, A); sh.paint(u, t, side, C); const s = side ? -1 : 1; r.push(g.v(A[0]!, A[1]!, A[2]!, A[3]! * s, A[4]! * s, A[5]! * s, [C[0]!, C[1]!, C[2]!], C[3]!, C[4]!, C[5]!)); } return r; };
  const rows = ts.map(t => row(t, 0, 0));
  // Rounded lip, then down the inside.
  if (inner) { rows.push(row(1, w * 0.2, 0)); const last = rows[rows.length - 1]!; for (const i of last) g.p.a[i * 3 + 1]! += w * 0.32; const l2 = row(1, w * 0.75, 1); for (const i of l2) g.p.a[i * 3 + 1]! += w * 0.3; rows.push(l2); for (let i = 0; i <= ni; i++) rows.push(row(1 - i / ni, w, 1)); }
  g.noShadow(() => { for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < nu; k++) { const j = (k + 1) % nu; g.quad(rows[i]![k]!, rows[i + 1]![k]!, rows[i + 1]![j]!, rows[i]![j]!); } });
  g.relax(base, ib);
  { // shadow: the same walls, inside included so light cannot leak through, on a coarse grid
    const n = Math.max(8, Math.min(16, Math.round(nu / 3))), out = 1 + 0.5 * (1 / Math.cos(Math.PI / n) - 1), ring = (t: number, off: number) => { const r: number[] = []; for (let k = 0; k < n; k++) { sh.at(k / n * TAU, t, off, A); r.push(g.shadowV(A[0]! * out, A[1]!, A[2]! * out)); } return r; }, lo: number[][] = [];
    for (let i = 0; i <= 6; i++) lo.push(ring(i / 6, 0)); if (inner) for (let i = 0; i <= 4; i++) lo.push(ring(1 - i / 4 * 0.95, w * 0.8));
    for (let i = 0; i < lo.length - 1; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n; g.shadowQuad(lo[i]![k]!, lo[i + 1]![k]!, lo[i + 1]![j]!, lo[i]![j]!); }
  }
  for (let h = 0; h < (sp.handles?.length ?? 0); h++) { const H = sp.handles![h]!; for (let k = 0; k < H.n; k++) handle(g, sh, H, (H.at ?? 0) + k / H.n * TAU, vec(0, 0, 0)); }
}
type HandleSpec = NonNullable<PotSpec['handles']>[number];
function handlePts(sh: Shell, H: HandleSpec, u: number) {
  const a: number[] = [], b: number[] = []; sh.at(u, H.from, H.r * 0.4, a); sh.at(u, H.to, H.r * 0.4, b); const c = Math.cos(u), s = Math.sin(u), o = H.out;
  const y0 = a[1]!, y1 = b[1]!, h = y1 - y0;
  return curve([vec(a[0]!, y0, a[2]!), vec(a[0]! + c * o * 0.75, y0 + h * 0.12, a[2]! + s * o * 0.75), vec((a[0]! + b[0]!) / 2 + c * o * 1.15, y0 + h * 0.62, (a[2]! + b[2]!) / 2 + s * o * 1.15), vec(b[0]! + c * o * 0.7, y1 + h * 0.1, b[2]! + s * o * 0.7), vec(b[0]!, y1, b[2]!)], 14);
}
function handle(g: Geo, sh: Shell, H: HandleSpec, u: number, c: THREE.Vector3) {
  const pts = handlePts(sh, H, u); for (const p of pts) p.sub(c); const sp = sh.spec, gl = sp.glaze && H.to > sp.line;
  tube(g, pts, t => H.r * (1.35 - 0.45 * Math.sin(Math.min(1, t * 1.02) * Math.PI)), 8, t => (gl && t > 0.25 ? mix(sp.glaze!.deep, sp.glaze!.base, t) : mul(sp.clay, 0.9)), { rough: gl ? 0.25 : 0.8, glaze: gl ? 0.8 : 0, flat: 0.72, ao: 0.9, thrown: true });
}

// ---------- Fracture ----------
export interface Piece { geo: Geo; c: THREE.Vector3; size: THREE.Vector3; points: Float32Array; vol: number }
export function finish(geo: Geo, c: THREE.Vector3, wall: number): Piece {
  const lo = vec(1e9, 1e9, 1e9), hi = vec(-1e9, -1e9, -1e9), p = geo.p.a, q = vec(0, 0, 0); let ar = 0;
  const seen = new Uint8Array(geo.count), pts: number[] = []; for (const i of geo.idx) if (!seen[i]) { seen[i] = 1; q.fromArray(p, i * 3); lo.min(q); hi.max(q); pts.push(q.x, q.y, q.z); }
  const a = vec(0, 0, 0), b = vec(0, 0, 0);
  for (let i = 0; i < geo.idx.length; i += 3) { q.fromArray(p, geo.idx[i]! * 3); a.fromArray(p, geo.idx[i + 1]! * 3).sub(q); b.fromArray(p, geo.idx[i + 2]! * 3).sub(q); ar += a.cross(b).length() / 2; }
  return { geo, c, size: hi.sub(lo), points: new Float32Array(pts), vol: ar / 2 * wall };
}
/** Tile the shell with Voronoi cells and thicken each into a closed piece centred on its own origin. */
export function fracture(sh: Shell, r: Rng, n: number, gu = 22, gt = 9, jag = 0.05): Piece[] {
  const sp = sh.spec, L = sh.len, R = sh.R, W = TAU * R, sites: P2[] = [];
  for (let k = 0; sites.length < n && k < 400; k++) { // spread out, in metres on the unrolled surface
    const t = Math.sqrt(r.range(0.02, 1)), p: P2 = [r.range(0, W), t * L]; let near = 1e9;
    for (const s of sites) { let dx = Math.abs(s[0] - p[0]); dx = Math.min(dx, W - dx); near = Math.min(near, Math.hypot(dx, s[1] - p[1])); }
    if (near > Math.sqrt(W * L / n) * (k < 200 ? 0.62 : 0.35)) sites.push(p);
  }
  const out: Piece[] = [], sd = sp.seed;
  const warp = (x: number, y: number): P2 => { const a = x / R; const k = smooth(0, 0.15, y / L) * (1 - smooth(0.93, 1, y / L)); return [a + jag * (Math.sin(a * 7 + y * 21 + sd) * 0.6 + Math.sin(a * 13 - y * 37) * 0.4) / R * k, clamp01(y / L + jag * (Math.sin(a * 9 - y * 17 + sd) * 0.6 + Math.sin(a * 17 + y * 41) * 0.35) / L * k)]; };
  for (const s of sites) {
    let poly: P2[] = [[s[0] - W / 2, 0], [s[0] + W / 2, 0], [s[0] + W / 2, L], [s[0] - W / 2, L]];
    for (const o of sites) for (const w of [-W, 0, W]) { if (o === s && !w) continue; const dx = o[0] + w - s[0], dy = o[1] - s[1], l = Math.hypot(dx, dy); poly = clipPoly(poly, dx / l, dy / l, (dx * (s[0] + dx / 2) + dy * (s[1] + dy / 2)) / l); if (poly.length < 3) break; }
    if (poly.length < 3) continue;
    const P = thicken(sh, poly, warp, W / gu, L / gt); if (P) out.push(P);
  }
  for (const H of sp.handles ?? []) for (let k = 0; k < H.n; k++) { const u = (H.at ?? 0) + k / H.n * TAU, pts = handlePts(sh, H, u), c = vec(0, 0, 0); for (const p of pts) c.add(p); c.divideScalar(pts.length); const g = new Geo(); handle(g, sh, H, u, c); out.push(finish(g, c, H.r * 0.5)); }
  return out;
}
/** Cut a polygon along a grid. Vertices, triangles and the outline, as pairs of vertices. */
function tessellate(poly: P2[], du: number, dt: number) {
  let polys = [poly];
  const cut = (nx: number, ny: number, step: number) => {
    let lo = 1e9, hi = -1e9; for (const p of poly) { const d = nx * p[0] + ny * p[1]; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    for (let k = Math.ceil(lo / step + 1e-4); k * step < hi - 1e-4; k++) { const nxt: P2[][] = []; for (const q of polys) { const a = clipPoly(q, nx, ny, k * step), b = clipPoly(q, -nx, -ny, -k * step); if (a.length > 2) nxt.push(a); if (b.length > 2) nxt.push(b); } polys = nxt; }
  };
  cut(1, 0, du); cut(0, 1, dt);
  const key = new Map<string, number>(), P: P2[] = [], tris: number[] = [], id = (p: P2) => { const k = Math.round(p[0] * 5e3) + ',' + Math.round(p[1] * 5e3); let i = key.get(k); if (i === undefined) { i = P.length; key.set(k, i); P.push(p); } return i; };
  const edge = new Map<string, [number, number]>();
  for (const q of polys) {
    const v = q.map(id).filter((x, i, a) => x !== a[(i + 1) % a.length]); if (v.length < 3) continue;
    for (let i = 1; i < v.length - 1; i++) tris.push(v[0]!, v[i]!, v[i + 1]!);
    for (let i = 0; i < v.length; i++) { const a = v[i]!, b = v[(i + 1) % v.length]!; if (!edge.delete(b + '_' + a)) edge.set(a + '_' + b, [a, b]); }
  }
  return { P, tris, edge };
}
function thicken(sh: Shell, poly: P2[], warp: (x: number, y: number) => P2, du: number, dt: number): Piece | null {
  const { P, tris, edge } = tessellate(poly, du, dt); if (!tris.length) return null;
  const g = new Geo(), w = sh.spec.wall, U = P.map(p => warp(p[0], p[1])), c = vec(0, 0, 0), pos = U.map(u => { sh.at(u[0], u[1], 0, A); c.add(vec(A[0]!, A[1]!, A[2]!)); return A.slice(); });
  c.divideScalar(P.length);
  const O: number[] = [], I: number[] = [];
  for (let i = 0; i < P.length; i++) {
    const u = U[i]!, a = pos[i]!; sh.paint(u[0], u[1], 0, C); O.push(g.v(a[0]! - c.x, a[1]! - c.y, a[2]! - c.z, a[3]!, a[4]!, a[5]!, [C[0]!, C[1]!, C[2]!], Math.max(0.7, C[3]!), C[4]!, C[5]!));
    sh.at(u[0], u[1], w, A); sh.paint(u[0], u[1], 1, C); I.push(g.v(A[0]! - c.x, A[1]! - c.y, A[2]! - c.z, -A[3]!, -A[4]!, -A[5]!, mul([C[0]!, C[1]!, C[2]!], 1.2), 0.75, C[4]!, C[5]!));
  }
  // (angle, up) runs clockwise seen from outside, so flip.
  g.noShadow(() => {
  for (let i = 0; i < tris.length; i += 3) { g.tri(O[tris[i]!]!, O[tris[i + 2]!]!, O[tris[i + 1]!]!); g.tri(I[tris[i]!]!, I[tris[i + 1]!]!, I[tris[i + 2]!]!); }
  const raw = mix(RAW_EDGE, sh.spec.clay, 0.45), rim = (i: number, s: number[]) => { const q = s[i]! * 3; return [g.p.a[q]!, g.p.a[q + 1]!, g.p.a[q + 2]!]; };
  for (const [a, b] of edge.values()) { // fracture faces: pale, matte, flat-shaded across the wall
    const p = rim(a, O), q = rim(b, O), s = rim(a, I), t = rim(b, I), lip = U[a]![1] > 0.995 && U[b]![1] > 0.995, col = lip && sh.spec.glaze ? sh.spec.glaze.edge : mul(raw, 1.05);
    const ex = q[0]! - p[0]!, ey = q[1]! - p[1]!, ez = q[2]! - p[2]!, fx = s[0]! - p[0]!, fy = s[1]! - p[1]!, fz = s[2]! - p[2]!, nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
    if (nx * nx + ny * ny + nz * nz < 1e-14) continue;
    const k = [p, q, t, s].map(v => g.v(v[0]!, v[1]!, v[2]!, nx, ny, nz, col, 0.95, lip ? 0.3 : 0.92, lip ? 0.7 : 0)); g.quad(k[0]!, k[1]!, k[2]!, k[3]!);
  }
  });
  // Shadow: the same slab from a grid three times as coarse.
  const lo = tessellate(poly, du * 3, dt * 3), side = (off: number) => lo.P.map(p => { const u = warp(p[0], p[1]); sh.at(u[0], u[1], off, A); return g.shadowV(A[0]! - c.x, A[1]! - c.y, A[2]! - c.z); }), so = side(0), si = side(w), T = lo.tris;
  for (let i = 0; i < T.length; i += 3) { g.shadowTri(so[T[i]!]!, so[T[i + 2]!]!, so[T[i + 1]!]!); g.shadowTri(si[T[i]!]!, si[T[i + 1]!]!, si[T[i + 2]!]!); }
  for (const [a, b] of lo.edge.values()) g.shadowQuad(so[a]!, so[b]!, si[b]!, si[a]!);
  return finish(g, c, w);
}

// ---------- Catalogue ----------
type Kind = 'jarS' | 'jarM' | 'jarL' | 'urn';
const G = GLAZES, slip = hex('#d8c8a8'), ink = hex('#1c1a20'), rust = hex('#7a2f1a');
const S = (prof: P2[], wall: number, clay: number, glaze: Glaze | null, line: number, drip: number, seed: number, x: Partial<PotSpec> = {}): PotSpec => ({ prof, wall, clay: CLAYS[clay]!, glaze, line, drip, seed, ...x });
export const CATALOGUE: Record<Kind, PotSpec[]> = {
  jarS: [
    S([[0, 0], [0.13, 0], [0.145, 0.015], [0.21, 0.12], [0.235, 0.24], [0.19, 0.36], [0.115, 0.42], [0.105, 0.45], [0.14, 0.485]], 0.016, 2, G.celadon!, 0.42, 0.16, 1.3),
    S([[0, 0], [0.12, 0], [0.13, 0.03], [0.2, 0.09], [0.24, 0.2], [0.245, 0.3], [0.22, 0.36], [0.225, 0.385]], 0.018, 0, G.cobalt!, 0.5, 0.2, 4.1, { bands: [{ at: 0.45, w: 0.012, col: slip }] }),
    S([[0, 0], [0.1, 0], [0.12, 0.02], [0.2, 0.15], [0.21, 0.25], [0.12, 0.37], [0.065, 0.44], [0.06, 0.51], [0.095, 0.55]], 0.014, 1, null, 1, 0, 7.7, { bands: [{ at: 0.52, w: 0.022, col: slip }, { at: 0.6, w: 0.008, col: ink }], handles: [{ n: 1, from: 0.62, to: 0.93, out: 0.086, r: 0.019 }] }),
    S([[0, 0], [0.14, 0], [0.15, 0.02], [0.19, 0.2], [0.2, 0.3], [0.17, 0.36], [0.175, 0.4]], 0.018, 4, G.honey!, 0.55, 0.22, 2.2, { ribs: { n: 14, amp: 0.008, from: 0.38, to: 0.8 } }),
  ],
  jarM: [
    S([[0, 0], [0.18, 0], [0.2, 0.03], [0.31, 0.24], [0.37, 0.48], [0.33, 0.68], [0.2, 0.8], [0.17, 0.85], [0.23, 0.91]], 0.024, 0, G.tenmoku!, 0.46, 0.2, 3.3, { handles: [{ n: 2, from: 0.72, to: 0.9, out: 0.069, r: 0.027 }] }),
    S([[0, 0], [0.16, 0], [0.17, 0.05], [0.24, 0.16], [0.35, 0.4], [0.36, 0.54], [0.25, 0.7], [0.12, 0.8], [0.105, 0.94], [0.15, 1.0]], 0.022, 2, null, 1, 0, 5.9, { bands: [{ at: 0.46, w: 0.03, col: ink }, { at: 0.53, w: 0.008, col: slip }, { at: 0.62, w: 0.014, col: rust }], handles: [{ n: 2, from: 0.63, to: 0.92, out: 0.138, r: 0.026, at: 0.6 }] }),
    S([[0, 0], [0.22, 0], [0.24, 0.02], [0.34, 0.14], [0.385, 0.32], [0.37, 0.48], [0.29, 0.58], [0.27, 0.62], [0.32, 0.67]], 0.026, 5, G.slate!, 0.38, 0.18, 8.8),
    S([[0, 0], [0.2, 0], [0.21, 0.04], [0.28, 0.3], [0.33, 0.56], [0.31, 0.74], [0.22, 0.84], [0.21, 0.89], [0.25, 0.93]], 0.024, 4, G.bone!, 0.5, 0.25, 12.4, { ribs: { n: 22, amp: 0.012, from: 0.3, to: 0.72 } }),
  ],
  jarL: [
    S([[0, 0], [0.25, 0], [0.28, 0.04], [0.42, 0.32], [0.54, 0.74], [0.52, 1.02], [0.34, 1.22], [0.25, 1.28], [0.24, 1.34], [0.33, 1.42]], 0.036, 0, G.iron!, 0.5, 0.2, 6.1, { bands: [{ at: 0.63, w: 0.012, col: slip }], handles: [{ n: 4, from: 0.72, to: 0.84, out: 0.063, r: 0.035, at: 0.3 }] }),
    S([[0, 0], [0.22, 0], [0.24, 0.05], [0.4, 0.3], [0.55, 0.62], [0.56, 0.86], [0.42, 1.08], [0.3, 1.16], [0.36, 1.26]], 0.038, 3, G.moss!, 0.42, 0.24, 9.5),
    S([[0, 0], [0.12, 0], [0.16, 0.05], [0.34, 0.42], [0.46, 0.86], [0.42, 1.1], [0.2, 1.3], [0.13, 1.42], [0.12, 1.6], [0.19, 1.68]], 0.032, 2, null, 1, 0, 14.2, { bands: [{ at: 0.52, w: 0.035, col: ink }, { at: 0.585, w: 0.008, col: slip }, { at: 0.455, w: 0.008, col: slip }, { at: 0.7, w: 0.01, col: rust }], handles: [{ n: 2, from: 0.7, to: 0.94, out: 0.196, r: 0.041 }] }),
  ],
  urn: [
    S([[0, 0], [0.24, 0], [0.24, 0.05], [0.13, 0.13], [0.12, 0.2], [0.3, 0.36], [0.44, 0.62], [0.45, 0.8], [0.34, 0.95], [0.3, 1.02], [0.3, 1.06], [0.42, 1.14]], 0.03, 4, G.celadon!, 0.36, 0.12, 2.9, { ribs: { n: 18, amp: 0.02, from: 0.42, to: 0.62 }, handles: [{ n: 2, from: 0.7, to: 0.92, out: 0.161, r: 0.032 }] }),
    S([[0, 0], [0.26, 0], [0.26, 0.04], [0.16, 0.12], [0.15, 0.17], [0.34, 0.32], [0.46, 0.52], [0.42, 0.74], [0.26, 0.9], [0.22, 1.0], [0.3, 1.1]], 0.03, 1, G.cobalt!, 0.34, 0.14, 11.1, { bands: [{ at: 0.6, w: 0.03, col: slip }], handles: [{ n: 2, from: 0.66, to: 0.94, out: 0.138, r: 0.035, at: 1.2 }] }),
  ],
};
