// Signed-distance sculpting kit. Everything is a function (x,y,z) -> metres, negative inside. Bake-time only.
export type Sdf = (x: number, y: number, z: number) => number;
export type P2 = [number, number];
export type P3 = [number, number, number];

export const clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

// ---------- Noise ----------
const PERM = new Uint8Array(512);
{ let s = 1234567; const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 | 0; const j = (s >>> 0) % (i + 1); [p[i], p[j]] = [p[j]!, p[i]!]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]!; }
const grad = (h: number, x: number, y: number, z: number) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Gradient noise, about -1..1. */
export function noise(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); x -= xi; y -= yi; z -= zi;
  const X = xi & 255, Y = yi & 255, Z = zi & 255, u = fade(x), v = fade(y), w = fade(z);
  const A = PERM[X]! + Y, B = PERM[X + 1]! + Y, AA = PERM[A & 511]! + Z, AB = PERM[(A + 1) & 511]! + Z, BA = PERM[B & 511]! + Z, BB = PERM[(B + 1) & 511]! + Z;
  return mix(mix(mix(grad(PERM[AA]!, x, y, z), grad(PERM[BA]!, x - 1, y, z), u), mix(grad(PERM[AB]!, x, y - 1, z), grad(PERM[BB]!, x - 1, y - 1, z), u), v),
    mix(mix(grad(PERM[AA + 1]!, x, y, z - 1), grad(PERM[BA + 1]!, x - 1, y, z - 1), u), mix(grad(PERM[AB + 1]!, x, y - 1, z - 1), grad(PERM[BB + 1]!, x - 1, y - 1, z - 1), u), v), w);
}
export const fbm = (x: number, y: number, z: number, oct = 4) => { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * noise(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; a *= 0.5; } return s; };
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Distance to the nearest of the scattered points (cell size 1). */
export function worley(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let m = 9;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
    const a = xi + i, b = yi + j, c = zi + k, h = PERM[(PERM[(PERM[a & 255]! + b) & 255]! + c) & 255]!;
    const dx = a + PERM[h]! / 255 - x, dy = b + PERM[h + 37]! / 255 - y, dz = c + PERM[h + 91]! / 255 - z; m = Math.min(m, dx * dx + dy * dy + dz * dz);
  }
  return Math.sqrt(m);
}

// ---------- 2D shapes ----------
/** Catmull-Rom through points (centripetal enough for our spacing). A point marked with a third value 1 is a hard corner. */
export function spline(pts: (P2 | [number, number, number])[], n = 8, closed = false): P2[] {
  const out: P2[] = [], N = pts.length, segs = closed ? N : N - 1;
  const g = (i: number) => closed ? pts[(i + N) % N]! : pts[clamp(i, 0, N - 1)]!;
  for (let i = 0; i < segs; i++) {
    const p1 = g(i), p2 = g(i + 1), p0 = p1[2] ? p1 : g(i - 1), p3 = p2[2] ? p2 : g(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(c => 0.5 * (2 * p1[c]! + (p2[c]! - p0[c]!) * t + (2 * p0[c]! - 5 * p1[c]! + 4 * p2[c]! - p3[c]!) * t2 + (3 * p1[c]! - p0[c]! - 3 * p2[c]! + p3[c]!) * t3)) as P2);
    }
  }
  if (!closed) { const l = pts[N - 1]!; out.push([l[0], l[1]]); }
  return out;
}
/** Smooth 3D curve through points. */
export function curve3(p: P3[], n = 6): P3[] {
  const out: P3[] = [], g = (i: number) => p[clamp(i, 0, p.length - 1)]!;
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n + (i === p.length - 2 ? 1 : 0); k++) { const t = k / n; out.push([0, 1, 2].map(c => { const a = g(i - 1)[c]!, b = g(i)[c]!, d = g(i + 1)[c]!, e = g(i + 2)[c]!; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }) as P3); }
  return out;
}
/** Signed distance to a closed polygon. */
export function poly(p: P2[]): (x: number, y: number) => number {
  const n = p.length, X = Float64Array.from(p, q => q[0]), Y = Float64Array.from(p, q => q[1]);
  return (x, y) => {
    let d = Infinity, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ex = X[j]! - X[i]!, ey = Y[j]! - Y[i]!, wx = x - X[i]!, wy = y - Y[i]!, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12));
      const bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by);
      const a = y >= Y[i]!, b = y < Y[j]!, c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
    }
    return s * Math.sqrt(d);
  };
}
/** Break a polygon's edges into irregular fracture facets, like real snapped ceramic. */
export function jag(p: P2[], amp: number, step: number, seed = 1, open = false): P2[] {
  const out: P2[] = []; let k = seed * 17;
  for (let i = 0; i < p.length - (open ? 1 : 0); i++) {
    const a = p[i]!, b = p[(i + 1) % p.length]!, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, n = Math.max(1, Math.round(l / step));
    for (let j = 0; j < n; j++) {
      const t = clamp((j + (j ? (hash(k++) - 0.5) * 0.7 : 0)) / n), o = (hash(k++) - 0.5) * 2 * amp * (j ? 1 : 0.4);
      out.push([a[0] + dx * t - dy / l * o, a[1] + dy * t + dx / l * o]);
    }
  }
  if (open) out.push(p[p.length - 1]!); return out;
}
/** Bake a slow 2D function into a bilinear table. Outside the box it adds the distance to the box. */
export function table(f: (x: number, y: number) => number, x0: number, y0: number, x1: number, y1: number, h = 0.002): (x: number, y: number) => number {
  const w = Math.ceil((x1 - x0) / h) + 2, H = Math.ceil((y1 - y0) / h) + 2, g = new Float32Array(w * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < w; i++) g[j * w + i] = f(x0 + i * h, y0 + j * h);
  return (x, y) => {
    const cx = clamp(x, x0, x1), cy = clamp(y, y0, y1), u = (cx - x0) / h, v = (cy - y0) / h, i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * w + i;
    const d = (g[o]! * (1 - a) + g[o + 1]! * a) * (1 - b) + (g[o + w]! * (1 - a) + g[o + w + 1]! * a) * b;
    return cx === x && cy === y ? d : d + Math.hypot(x - cx, y - cy);
  };
}

// ---------- 3D primitives ----------
export const sphere = (r: number): Sdf => (x, y, z) => Math.sqrt(x * x + y * y + z * z) - r;
export const ellipsoid = (a: number, b: number, c: number): Sdf => (x, y, z) => {
  const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c)); return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
};
export const box = (a: number, b: number, c: number, r = 0): Sdf => (x, y, z) => {
  const X = Math.abs(x) - a + r, Y = Math.abs(y) - b + r, Z = Math.abs(z) - c + r;
  return Math.sqrt(Math.max(X, 0) ** 2 + Math.max(Y, 0) ** 2 + Math.max(Z, 0) ** 2) + Math.min(Math.max(X, Y, Z), 0) - r;
};
/** Capsule with a radius at each end. */
export function cone(a: P3, b: P3, ra: number, rb = ra): Sdf {
  const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, l2 = bx * bx + by * by + bz * bz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az, Y = px * bx + py * by + pz * bz, Z = Y - l2;
    const cx = px * l2 - bx * Y, cy = py * l2 - by * Y, cz = pz * l2 - bz * Y, x2 = cx * cx + cy * cy + cz * cz, y2 = Y * Y * l2, z2 = Z * Z * l2, k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(Z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(Y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + Y * rr) * il2 - ra;
  };
}
export const torus = (R: number, r: number): Sdf => (x, y, z) => { const q = Math.sqrt(x * x + z * z) - R; return Math.sqrt(q * q + y * y) - r; };
export const cyl = (r: number, h: number, round = 0): Sdf => (x, y, z) => { const a = Math.sqrt(x * x + z * z) - r + round, b = Math.abs(y) - h + round; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - round; };
/** Half space: inside is where dot(p,n) < d. */
export const plane = (n: P3, d = 0): Sdf => { const l = Math.hypot(...n), a = n[0] / l, b = n[1] / l, c = n[2] / l; return (x, y, z) => a * x + b * y + c * z - d; };
/** Solid of revolution around y from [radius, y] points, bottom to top. sx/sz squash the section. */
export function lathe(pts: (P2 | [number, number, number])[], sx = 1, sz = 1, n = 8): Sdf {
  const c = spline(pts, n), first = c[0]!, last = c[c.length - 1]!, p: P2[] = [...c, [-0.05, last[1]], [-0.05, first[1]]];
  let R = 0, y0 = 1e9, y1 = -1e9; for (const q of c) { R = Math.max(R, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  const f = poly(p), t = table(f, 0, y0 - 0.05, R + 0.05, y1 + 0.05, Math.max(0.0015, (y1 - y0) / 400)), k = Math.min(sx, sz);
  return sx === 1 && sz === 1 ? (x, y, z) => t(Math.sqrt(x * x + z * z), y) : (x, y, z) => t(Math.sqrt((x / sx) ** 2 + (z / sz) ** 2), y) * k;
}
/** A flat outline in x/y pushed out along z. */
export const extrude = (f: (x: number, y: number) => number, h: number, round = 0): Sdf => (x, y, z) => { const a = f(x, y) + round, b = Math.abs(z) - h + round; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - round; };
export function tube(pts: P3[], r: number | ((t: number) => number)): Sdf {
  const n = pts.length - 1, f = typeof r === 'number' ? () => r : r;
  return (x, y, z) => {
    let d = Infinity;
    for (let i = 0; i < n; i++) {
      const a = pts[i]!, b = pts[i + 1]!, ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez + 1e-12));
      d = Math.min(d, Math.sqrt((px - ex * t) ** 2 + (py - ey * t) ** 2 + (pz - ez * t) ** 2) - f((i + t) / n));
    }
    return d;
  };
}

// ---------- Operators ----------
export const union = (...s: Sdf[]): Sdf => s.reduce((a, b) => (x, y, z) => Math.min(a(x, y, z), b(x, y, z)));
export const blend = (k: number, ...s: Sdf[]): Sdf => s.reduce((a, b) => (x, y, z) => smin(a(x, y, z), b(x, y, z), k));
export const cut = (a: Sdf, b: Sdf, k = 0.004): Sdf => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);
export const inter = (a: Sdf, b: Sdf, k = 0.004): Sdf => (x, y, z) => smax(a(x, y, z), b(x, y, z), k);
export const grow = (a: Sdf, r: number): Sdf => (x, y, z) => a(x, y, z) - r;
export const neg = (a: Sdf): Sdf => (x, y, z) => -a(x, y, z);
/** Hollow it out, leaving a wall of thickness t measured inwards. */
export const shell = (a: Sdf, t: number, k = 0.004): Sdf => (x, y, z) => { const d = a(x, y, z); return smax(d, -(d + t), k); };
export const displace = (a: Sdf, f: Sdf): Sdf => (x, y, z) => a(x, y, z) + f(x, y, z);
/** Narrow-band displacement: skips the (slow) function away from the surface. */
export const rough = (a: Sdf, amp: number, f: Sdf): Sdf => (x, y, z) => { const d = a(x, y, z); return d > amp * 4 || d < -amp * 4 - 0.03 ? d : d + amp * f(x, y, z); };
export const scale = (a: Sdf, s: number): Sdf => (x, y, z) => a(x / s, y / s, z / s) * s;
export const stretch = (a: Sdf, sx: number, sy: number, sz: number): Sdf => { const k = Math.min(sx, sy, sz); return (x, y, z) => a(x / sx, y / sy, z / sz) * k; };
export const mirror = (a: Sdf): Sdf => (x, y, z) => a(-x, y, z);
export const symX = (a: Sdf): Sdf => (x, y, z) => a(Math.abs(x), y, z);
/** Place a shape: rotate by Euler XYZ (radians), then move. */
export function at(a: Sdf, p: P3, r: P3 = [0, 0, 0]): Sdf {
  const [px, py, pz] = p; if (!r[0] && !r[1] && !r[2]) return (x, y, z) => a(x - px, y - py, z - pz);
  const m = euler(r);
  return (x, y, z) => { x -= px; y -= py; z -= pz; return a(m[0]! * x + m[3]! * y + m[6]! * z, m[1]! * x + m[4]! * y + m[7]! * z, m[2]! * x + m[5]! * y + m[8]! * z); };
}
/** Row-major rotation matrix, same convention as THREE.Euler 'XYZ'. */
export function euler([rx, ry, rz]: P3): number[] {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  return [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c];
}
/** Bend along y: the axis curves towards +z (k = 1/radius) as y grows. */
export const bend = (a: Sdf, k: number, y0 = 0): Sdf => (x, y, z) => { const t = (y - y0) * k, c = Math.cos(t * 0.5), s = Math.sin(t * 0.5), Y = y - y0; const off = Y * Y * k * 0.5; const Z = z - off; return a(x, y0 + Y * c + Z * s, Z * c - 0 * Y); };
export const twist = (a: Sdf, k: number): Sdf => (x, y, z) => { const c = Math.cos(k * y), s = Math.sin(k * y); return a(c * x - s * z, y, s * x + c * z); };
/** Cutter in wrapped coordinates: a jagged outline of [angle from +z towards +x, y] at nominal radius R, for r in [r0, r1]. */
export function wrap(outline: P2[], R: number, r0 = 0, r1 = 9, seed = 1, amp = 0.006, step = 0.035, cx = 0, cz = 0): Sdf {
  const pts = jag(outline.map(([a, y]) => [a * R, y] as P2), amp, step, seed); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const q of pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  const f = table(poly(pts), x0 - 0.04, y0 - 0.04, x1 + 0.04, y1 + 0.04, 0.0025), mid = (x0 + x1) / 2 / R;
  return (x, y, z) => {
    x -= cx; z -= cz; const r = Math.sqrt(x * x + z * z); let a = Math.atan2(x, z) - mid; a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
    // The fracture surface leans a little so the broken wall catches light.
    return Math.max(f((a + mid) * R + (r - R) * 0.25, y + (r - R) * 0.2), r0 - r, r - r1);
  };
}
/** Drop a polyline onto a surface and lay a bead of gold along it. */
export function bead(on: Sdf, pts: P3[], r: number, sub = 6, wob = 0.004, seed = 1): Sdf {
  const out: P3[] = [], S = seed * 31.7;
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sub + (i === pts.length - 2 ? 1 : 0); k++) {
    const t = k / sub, a = pts[i]!, b = pts[i + 1]!, h = (i + t) * 2.3; let p = a.map((v, c) => mix(v, b[c]!, t) + 2.2 * wob * noise(h + S, c * 5.3, S)) as P3;
    for (let it = 0; it < 8; it++) { const d = on(...p), g = gradient(on, ...p, 0.002); p = p.map((v, c) => v - g[c]! * d) as P3; }
    out.push(p);
  }
  const line = tube(out, t => 1.35 * r * (1 + 0.35 * noise(t * out.length * 0.35 + S, 1.5, 0)) * Math.min(1, 0.3 + 9 * Math.min(t, 1 - t)));
  // Flattened into the surface, and never bridging a hole.
  return (x, y, z) => { const d = line(x, y, z); if (d > 0.02) return d; const s = on(x, y, z); return smax(d, Math.abs(s) - r * 0.42, r * 0.6); };
}
export function gradient(f: Sdf, x: number, y: number, z: number, e: number): P3 {
  // Tetrahedral differences: four samples instead of six.
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  const X = a - b - c + d, Y = -a - b + c + d, Z = -a + b - c + d, l = Math.hypot(X, Y, Z) || 1; return [X / l, Y / l, Z / l];
}
