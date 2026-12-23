// Geometry builder: everything in the room is written into these growable buffers in the ceramic vertex layout
// (position, normal, color, aSurf = AO, roughness, glaze, inner fire).
import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';

export type RGB = readonly [number, number, number];
/** sRGB hex to linear rgb. */
export const hex = (h: string): RGB => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Smooth value noise, about -1..1. */
const h3 = (x: number, y: number, z: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1; };
export function noise(x: number, y: number, z = 0): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h3(i, j, k), h3(i + 1, j, k), u), l(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), l(l(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), l(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w);
}
export const fbm = (x: number, y: number, z = 0) => noise(x, y, z) * 0.6 + noise(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3 + 3, z * 4.3) * 0.12;

const M = new THREE.Matrix4(), V = new THREE.Vector3(), N = new THREE.Vector3(), NM = new THREE.Matrix3();

class F32 { a = new Float32Array(1024); n = 0; need(k: number) { if (this.n + k > this.a.length) { const b = new Float32Array(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } } }

export class Geo {
  p = new F32(); nm = new F32(); c = new F32(); s = new F32(); plain: boolean[] = []; idx: number[] = []; count = 0;
  /** Triangles for the shadow maps only. Blocks, tubes and pots write a few big ones here (inside noShadow and shadowTri);
   *  everything else casts its own triangles. Seven shadow views are drawn per frame, so this is where triangles cost most. */
  sh: number[] = []; private mute = 0;
  /** True while writing things that were not thrown on a wheel: hides the ceramic shader's throwing rings. */
  noRings = false;
  /** Current transform; applied as vertices are written. */
  m = new THREE.Matrix4(); private stack: THREE.Matrix4[] = []; private flip = false; private nmat = new THREE.Matrix3();
  push(x: THREE.Matrix4) { this.stack.push(this.m.clone()); this.m.multiply(x); this.sync(); return this; }
  pop() { this.m.copy(this.stack.pop()!); this.sync(); return this; }
  at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) { return this.push(M.compose(V.set(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)).clone()); }
  private sync() { this.nmat.getNormalMatrix(this.m); this.flip = this.m.determinant() < 0; }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, col: RGB, ao = 1, rough = 0.85, glaze = 0, fire = 0): number {
    this.p.need(3); this.nm.need(3); this.c.need(3); this.s.need(4);
    V.set(x, y, z).applyMatrix4(this.m); N.set(nx, ny, nz).applyMatrix3(this.nmat).normalize();
    const i = this.count * 3, k = this.count * 4;
    this.p.a[i] = V.x; this.p.a[i + 1] = V.y; this.p.a[i + 2] = V.z; this.nm.a[i] = N.x; this.nm.a[i + 1] = N.y; this.nm.a[i + 2] = N.z;
    this.c.a[i] = col[0]; this.c.a[i + 1] = col[1]; this.c.a[i + 2] = col[2];
    this.s.a[k] = ao; this.s.a[k + 1] = rough; this.s.a[k + 2] = glaze; this.s.a[k + 3] = fire;
    this.p.n += 3; this.nm.n += 3; this.c.n += 3; this.s.n += 4;
    this.plain.push(this.noRings); return this.count++;
  }
  tri(a: number, b: number, c: number) { if (a === b || b === c || a === c) return; if (this.flip) this.idx.push(a, c, b); else this.idx.push(a, b, c); if (!this.mute) this.shadowTri(a, b, c); }
  shadowTri(a: number, b: number, c: number) { if (a === b || b === c || a === c) return; if (this.flip) this.sh.push(a, c, b); else this.sh.push(a, b, c); }
  shadowQuad(a: number, b: number, c: number, d: number) { this.shadowTri(a, b, c); this.shadowTri(a, c, d); }
  /** A vertex that only shadow triangles use. */
  shadowV(x: number, y: number, z: number) { return this.v(x, y, z, 0, 1, 0, BLACK); }
  /** What fn writes is drawn but casts nothing. */
  noShadow(fn: () => void) { this.mute++; fn(); this.mute--; }
  quad(a: number, b: number, c: number, d: number) { this.tri(a, b, c); this.tri(a, c, d); }
  /** Recompute smooth, area-weighted normals for the vertices from `from` on (world space, shared vertices only). */
  relax(from: number, idxFrom: number) {
    const p = this.p.a, n = this.nm.a; n.fill(0, from * 3, this.count * 3);
    for (let t = idxFrom; t < this.idx.length; t += 3) {
      const a = this.idx[t]! * 3, b = this.idx[t + 1]! * 3, c = this.idx[t + 2]! * 3;
      const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const k of [a, b, c]) { n[k]! += x; n[k + 1]! += y; n[k + 2]! += z; }
    }
    for (let i = from * 3; i < this.count * 3; i += 3) { const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1; n[i]! /= l; n[i + 1]! /= l; n[i + 2]! /= l; }
  }
  /** Append another builder's contents through the current transform. */
  add(g: Geo, tint: RGB = [1, 1, 1], ao = 1) {
    const base = this.count, p = g.p.a, n = g.nm.a, c = g.c.a, s = g.s.a;
    for (let i = 0; i < g.count; i++) this.v(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!, n[i * 3]!, n[i * 3 + 1]!, n[i * 3 + 2]!, [c[i * 3]! * tint[0], c[i * 3 + 1]! * tint[1], c[i * 3 + 2]! * tint[2]], s[i * 4]! * ao, s[i * 4 + 1]!, s[i * 4 + 2]!, s[i * 4 + 3]!);
    for (let i = 0; i < g.count; i++) this.plain[base + i] = g.plain[i]!;
    this.noShadow(() => { for (let i = 0; i < g.idx.length; i += 3) this.tri(base + g.idx[i]!, base + g.idx[i + 1]!, base + g.idx[i + 2]!); });
    if (!this.mute) for (let i = 0; i < g.sh.length; i += 3) this.shadowTri(base + g.sh[i]!, base + g.sh[i + 1]!, base + g.sh[i + 2]!);
    return this;
  }
  get tris() { return this.idx.length / 3; }
  /** shadow: append the shadow triangles after the visible ones (see castLow). */
  build(shadow = false): THREE.BufferGeometry { const g = this.attributes(); index(g, this.idx, shadow ? this.sh : []); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
  /** One geometry per square of the ground plan, sharing vertex buffers, so views only draw the parts they see. */
  chunks(size: number, shadow: boolean): THREE.BufferGeometry[] {
    const all = this.attributes(), cells = new Map<number, { idx: number[]; sh: number[] }>(), p = this.p.a, v = new THREE.Vector3(), out: THREE.BufferGeometry[] = [];
    const sort = (from: number[], to: 'idx' | 'sh') => { for (let t = 0; t < from.length; t += 3) {
      const i = from[t]! * 3, k = Math.floor(p[i]! / size) * 4096 + Math.floor(p[i + 2]! / size); let c = cells.get(k); if (!c) cells.set(k, (c = { idx: [], sh: [] })); c[to].push(from[t]!, from[t + 1]!, from[t + 2]!);
    } };
    sort(this.idx, 'idx'); if (shadow) sort(this.sh, 'sh');
    for (const c of cells.values()) {
      const g = new THREE.BufferGeometry(), box = (g.boundingBox = new THREE.Box3()), s = (g.boundingSphere = new THREE.Sphere()); Object.assign(g.attributes, all.attributes); index(g, c.idx, c.sh);
      let r = 0; for (const l of [c.idx, c.sh]) for (const i of l) box.expandByPoint(v.fromArray(p, i * 3)); box.getCenter(s.center); for (const l of [c.idx, c.sh]) for (const i of l) r = Math.max(r, s.center.distanceToSquared(v.fromArray(p, i * 3))); s.radius = Math.sqrt(r); out.push(g);
    }
    return out;
  }
  private attributes(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p.a.slice(0, this.p.n), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nm.a.slice(0, this.nm.n), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.c.a.slice(0, this.c.n), 3));
    g.setAttribute('aSurf', new THREE.BufferAttribute(this.s.a.slice(0, this.s.n), 4));
    // Rest position: zero means 'use position'. The rings follow rest y, so plain parts fold y into x and z.
    const rest = new Float32Array(this.count * 3); for (let i = 0; i < this.count; i++) if (this.plain[i]) { const x = this.p.a[i * 3]!, y = this.p.a[i * 3 + 1]!, z = this.p.a[i * 3 + 2]!; rest[i * 3] = x + y * 0.8; rest[i * 3 + 1] = 0.5; rest[i * 3 + 2] = z - y * 0.6; }
    g.setAttribute('aRest', new THREE.BufferAttribute(rest, 3));
    return g;
  }
}
const BLACK: RGB = [0, 0, 0];
/** Visible triangles first, shadow triangles after them. The draw range covers the visible ones; userData.shadow is [start, count] of the rest. */
function index(g: THREE.BufferGeometry, idx: number[], sh: number[]) {
  const all = sh.length ? idx.concat(sh) : idx; g.setIndex(g.getAttribute('position').count > 65535 ? new THREE.Uint32BufferAttribute(all, 1) : new THREE.Uint16BufferAttribute(all, 1));
  g.setDrawRange(0, idx.length); g.userData.shadow = [idx.length, sh.length];
}
/** Make a mesh cast the short list of shadow triangles at the end of its index (geometry.userData.shadow = [start, count]) instead of the ones it shows. */
export function castLow<M extends THREE.Mesh>(m: M): M {
  let start = 0, count = 0; m.castShadow = true;
  m.onBeforeShadow = (_r, _o, _c, _s, g) => { const l = g.userData.shadow as [number, number] | undefined; start = g.drawRange.start; count = g.drawRange.count; if (l) g.setDrawRange(l[0], l[1]); };
  m.onAfterShadow = (_r, _o, _c, _s, g) => { g.setDrawRange(start, count); };
  return m;
}

// ---------- Worn block ----------
// A lattice shell: flat faces, a rounded bevel ring, corners knocked off at random. Shared vertices, nx columns along x
// (more for stones that are bent into rings).
interface Lat { v: [number, number, number][]; q: [number, number, number, number, number][] }
const LATS = new Map<number, Lat>();
function lattice(nx: number): Lat {
  let L = LATS.get(nx); if (L) return L; const n = [nx, 3, 3], ids = new Map<number, number>(); L = { v: [], q: [] };
  for (let i = 0; i <= nx; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) if (i % nx === 0 || j % 3 === 0 || k % 3 === 0) { ids.set(i * 16 + j * 4 + k, L.v.length); L.v.push([i, j, k]); }
  for (let f = 0; f < 6; f++) { const ax = f >> 1, hi = f & 1, ua = (ax + 1) % 3, va = (ax + 2) % 3; for (let a = 0; a < n[ua]!; a++) for (let b = 0; b < n[va]!; b++) {
    const id = (u: number, v: number) => { const q = [0, 0, 0]; q[ax] = hi * n[ax]!; q[ua] = u; q[va] = v; return ids.get(q[0]! * 16 + q[1]! * 4 + q[2]!)!; };
    L.q.push(hi ? [id(a, b), id(a + 1, b), id(a + 1, b + 1), id(a, b + 1), f] : [id(a, b), id(a, b + 1), id(a + 1, b + 1), id(a + 1, b), f]);
  } }
  LATS.set(nx, L); return L;
}
export interface BlockOpts { bevel?: number; wear?: number; rough?: number; ao?: number; aoFn?: (x: number, y: number, z: number) => number; skip?: number /* bitmask of faces -x,+x,-y,+y,-z,+z */; glaze?: number; bend?: (p: THREE.Vector3) => void; nx?: number /* columns along x */; bx?: number /* bevel along x, when x is not in metres */ }
const BP = new THREE.Vector3();
/** Box of full size w,h,d centred on the origin of the current transform, worn like real stone. */
export function block(g: Geo, r: Rng, w: number, h: number, d: number, col: RGB, o: BlockOpts = {}) {
  const b = Math.min(o.bevel ?? 0.05, w * 0.3, h * 0.3, d * 0.3), wear = o.wear ?? 1, base = g.count, ib = g.idx.length, H = [w / 2, h / 2, d / 2], nx = o.nx ?? 3, LT = lattice(nx), top = [nx, 3, 3], B = [o.bx ?? b, b, b];
  const chip: number[] = []; for (let i = 0; i < 8; i++) chip.push(r.chance(0.3 * wear) ? r.range(0.6, 2.6) * b : 0);
  for (const l of LT.v) {
    const q = [0, 0, 0]; let ext = 0; for (let a = 0; a < 3; a++) if (l[a]! % top[a]! === 0) ext++;
    const corner = (l[0] > nx / 2 ? 1 : 0) | (l[1] > 1 ? 2 : 0) | (l[2] > 1 ? 4 : 0), c = ext > 1 ? chip[corner]! * (ext === 3 ? 0.75 : 0.35) : 0;
    const pull = ext === 3 ? 0.42 : ext === 2 ? 0.29 : 0;
    for (let a = 0; a < 3; a++) {
      const k = B[a]! / b, T = top[a]!, s = l[a]! > T / 2 ? 1 : -1, h1 = H[a]!, in1 = h1 - B[a]! - (ext > 1 ? c * 0.5 * k : 0);
      q[a] = l[a]! % T === 0 ? s * (h1 - pull * B[a]! - c * k) : l[a] === 1 || l[a] === T - 1 ? s * in1 : -in1 + 2 * in1 * (l[a]! - 1) / (T - 2);
      q[a]! += (r.next() - 0.5) * B[a]! * 0.32 * wear;
    }
    BP.set(q[0]!, q[1]!, q[2]!); const ao = (o.ao ?? 1) * (o.aoFn ? o.aoFn(q[0]!, q[1]!, q[2]!) : 1) * (ext === 1 ? 1 : ext === 2 ? 0.86 : 0.8);
    o.bend?.(BP);
    // Worn edges are paler than faces, as if the crust had been knocked off.
    const k = ext === 1 ? 0.96 + r.next() * 0.08 : 1.12 + (c ? 0.25 : 0);
    g.v(BP.x, BP.y, BP.z, 0, 1, 0, mul(col, k), Math.min(1, ao), o.rough ?? 0.82, o.glaze ?? 0);
  }
  for (let i = base; i < g.count; i++) g.plain[i] = true;
  // A stone whose back is buried needs no bevel round the back either.
  const skip = o.skip ?? 0, buried = (q: Lat['q'][number]) => (skip >> 4 & 1) && q[4] < 4 && LT.v[q[0]]![2] + LT.v[q[1]]![2] + LT.v[q[2]]![2] + LT.v[q[3]]![2] === 2;
  g.noShadow(() => { for (const q of LT.q) if (!(skip >> q[4] & 1) && !buried(q)) g.quad(base + q[0], base + q[1], base + q[2], base + q[3]); });
  g.relax(base, ib);
  if (Math.max(w, h, d) < 0.16) return; // coals and rivets
  // Shadow: a plain box just inside the worn surface, with extra columns when the stone is bent into a ring.
  const cols = nx > 3 ? 4 : 2, row: number[][] = [];
  for (let i = 0; i < cols; i++) { const x = (i / (cols - 1) * 2 - 1) * (H[0]! - B[0]! * 0.3); row.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sy, sz]) => { BP.set(x, sy! * (H[1]! - b * 0.3), sz! * (H[2]! - b * 0.3)); o.bend?.(BP); return g.shadowV(BP.x, BP.y, BP.z); })); }
  for (let i = 0; i < cols - 1; i++) for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; g.shadowQuad(row[i]![k]!, row[i]![j]!, row[i + 1]![j]!, row[i + 1]![k]!); }
  const A = row[0]!, Z = row[cols - 1]!; g.shadowQuad(A[0]!, A[3]!, A[2]!, A[1]!); g.shadowQuad(Z[0]!, Z[1]!, Z[2]!, Z[3]!);
}

// ---------- Flat stone: convex polygon in xz, extruded down, bevelled top ----------
export type P2 = [number, number];
export function clipPoly(poly: P2[], nx: number, nz: number, d: number): P2[] { // keep n.p <= d
  const out: P2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!, da = nx * a[0] + nz * a[1] - d, db = nx * b[0] + nz * b[1] - d;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
export function area(p: P2[]) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
export const centroid = (p: P2[]): P2 => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; };
/** Shrink a convex polygon by moving every edge inward. */
export function inset(p: P2[], d: number): P2[] {
  let q = p; const s = area(p) > 0 ? 1 : -1;
  for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!, ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez); if (l < 1e-5) continue; const nx = ez / l * s, nz = -ex / l * s; q = clipPoly(q, nx, nz, nx * a[0] + nz * a[1] - d); if (q.length < 3) return []; }
  return q;
}
/** Break long edges and roughen the outline so no joint is ruler-straight. */
export function roughen(p: P2[], step: number, amt: number, r: Rng): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!, n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n; out.push([a[0] + (b[0] - a[0]) * t + (r.next() - 0.5) * amt, a[1] + (b[1] - a[1]) * t + (r.next() - 0.5) * amt]); } }
  return out;
}
export interface SlabOpts { top: number; depth: number; bevel: number; tiltX?: number; tiltZ?: number; rough?: number; glaze?: number; ao?: number; edge?: RGB; colFn?: (x: number, z: number) => RGB }
export function slab(g: Geo, poly: P2[], col: RGB, o: SlabOpts) {
  if (area(poly) > 0) poly = poly.slice().reverse(); // counter-clockwise seen from above (y up, z towards the viewer)
  const n = poly.length, c = centroid(poly), b = o.bevel, r = o.rough ?? 0.6, ao = o.ao ?? 1, gl = o.glaze ?? 0, edge = o.edge ?? mul(col, 1.25);
  const y = (x: number, z: number) => o.top + (x - c[0]) * (o.tiltX ?? 0) + (z - c[1]) * (o.tiltZ ?? 0), cf = (x: number, z: number) => (o.colFn ? o.colFn(x, z) : col);
  const R = Math.sqrt(Math.abs(area(poly)) / Math.PI), k1 = Math.max(0.4, 1 - b * 1.1 / R), k2 = Math.max(0.3, 1 - b * 2.6 / R);
  const mid = g.v(c[0], y(c[0], c[1]), c[1], 0, 1, 0, cf(c[0], c[1]), ao, r, gl), ring: number[][] = [[], [], [], []];
  for (let i = 0; i < n; i++) {
    const p = poly[i]!, a = poly[(i + n - 1) % n]!, e = poly[(i + 1) % n]!; let nx = -(e[1] - a[1]), nz = e[0] - a[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    if (nx * (p[0] - c[0]) + nz * (p[1] - c[1]) < 0) { nx = -nx; nz = -nz; }
    const q = (k: number): P2 => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k], i2 = q(k2), i1 = q(k1);
    ring[0]!.push(g.v(i2[0], y(i2[0], i2[1]), i2[1], 0, 1, 0, cf(i2[0], i2[1]), ao, r, gl));
    ring[1]!.push(g.v(i1[0], y(i1[0], i1[1]) - b * 0.12, i1[1], nx * 0.35, 1, nz * 0.35, mul(cf(i1[0], i1[1]), 1.06), ao * 0.95, r, gl));
    ring[2]!.push(g.v(p[0], y(p[0], p[1]) - b * 0.75, p[1], nx, 0.75, nz, edge, ao * 0.62, Math.min(1, r + 0.15), gl * 0.4));
    ring[3]!.push(g.v(p[0], y(p[0], p[1]) - o.depth, p[1], nx, 0, nz, mul(col, 0.7), ao * 0.12, 0.95, 0));
  }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri(mid, ring[0]![i]!, ring[0]![j]!); for (let k = 0; k < 3; k++) g.quad(ring[k]![i]!, ring[k + 1]![i]!, ring[k + 1]![j]!, ring[k]![j]!); }
}

// ---------- Swept tube ----------
export function tube(g: Geo, pts: THREE.Vector3[], rad: (t: number) => number, sides: number, col: RGB | ((t: number) => RGB), o: { rough?: number; glaze?: number; ao?: number; flat?: number; thrown?: boolean } = {}) {
  const keep = g.noRings; if (!o.thrown) g.noRings = true;
  const T = new THREE.Vector3(), U = new THREE.Vector3(), B = new THREE.Vector3(), prev = new THREE.Vector3(), n = pts.length, rows: number[][] = [];
  T.subVectors(pts[1]!, pts[0]!).normalize(); prev.set(0, 1, 0); if (Math.abs(T.y) > 0.9) prev.set(1, 0, 0);
  for (let i = 0; i < n; i++) {
    T.subVectors(pts[Math.min(n - 1, i + 1)]!, pts[Math.max(0, i - 1)]!).normalize(); U.copy(prev).addScaledVector(T, -prev.dot(T)).normalize(); prev.copy(U); B.crossVectors(T, U);
    const t = i / (n - 1), R = rad(t), c = typeof col === 'function' ? col(t) : col, row: number[] = [], p = pts[i]!;
    for (let k = 0; k < sides; k++) { const a = k / sides * Math.PI * 2, x = Math.cos(a), y = Math.sin(a) * (o.flat ?? 1); row.push(g.v(p.x + (U.x * x + B.x * y) * R, p.y + (U.y * x + B.y * y) * R, p.z + (U.z * x + B.z * y) * R, U.x * x + B.x * y, U.y * x + B.y * y, U.z * x + B.z * y, c, o.ao ?? 1, o.rough ?? 0.7, o.glaze ?? 0)); }
    rows.push(row);
  }
  g.noShadow(() => {
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) { const j = (k + 1) % sides; g.quad(rows[i]![k]!, rows[i]![j]!, rows[i + 1]![j]!, rows[i + 1]![k]!); }
  for (const e of [0, n - 1]) { // caps
    const p = pts[e]!, s = e ? 1 : -1; T.subVectors(pts[e ? n - 1 : 1]!, pts[e ? n - 2 : 0]!).normalize().multiplyScalar(s); const c = typeof col === 'function' ? col(e ? 1 : 0) : col, m = g.v(p.x, p.y, p.z, T.x, T.y, T.z, c, o.ao ?? 1, 0.9), rr = rows[e]!;
    for (let k = 0; k < sides; k++) { const a = rr[k]!, b = rr[(k + 1) % sides]!; if (e) g.tri(m, a, b); else g.tri(m, b, a); }
  }
  });
  // Shadow: every third ring, three or four of its sides. Wires too thin to show in the shadow map cast nothing.
  let R = 0; for (let i = 0; i < n; i++) R = Math.max(R, rad(i / (n - 1)));
  if (R > 0.008) { const m = Math.max(1, Math.round((n - 1) / 3)), q = Math.min(sides, R > 0.05 ? 4 : 3), at = (i: number, k: number) => rows[Math.round(i / m * (n - 1))]![Math.floor((k % q) * sides / q)]!; for (let i = 0; i < m; i++) for (let k = 0; k < q; k++) g.shadowQuad(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)); }
  g.noRings = keep;
}
export const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Smooth curve through points, sampled. */
export const curve = (pts: THREE.Vector3[], n: number) => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n);
