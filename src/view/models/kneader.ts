// The Kneader: a hill of wet clay with a potter's hands. Its arms are coils laid one on another, its face is the best piece of a
// broken dish, and the pots it could not press smooth still stick out of its back. Bone-local coordinates, faces +z, its left is +x.
import type { Brush, Paint, Seg } from './mesher.ts';
import { drips, rgb, set, tint, type Look } from './paint.ts';
import { at, blend, clamp, cone, curve3, cut, cyl, ellipsoid, fbm, hash, lathe, noise, smin, smooth, sphere, tube, union, worley, wrap, type P2, type P3, type Sdf } from './sdf.ts';
import { pot, shard, shardPaint, type Shard } from './fused.ts';

export const KNEADER_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { KNEADER_SEGS.push(...s); };

// ---------- Clay ----------
const CLAY = rgb('#64605a'), DEEP = rgb('#201c1b'), PALE = rgb('#958a7c'), RED = rgb('#5c3a2e');
/** Live clay: two bodies badly wedged together, wet in the folds, drying pale where it stands proud. */
const clay = (o: { hot?: (b: Brush) => number; dry?: number; seed?: number } = {}): Paint => b => {
  const S = o.seed ?? 0, big = fbm(b.x * 2.6 + S, b.y * 2.6, b.z * 2.6, 3), band = noise(b.x * 2 + S + big * 2, b.y * 7 + big * 3, b.z * 2), fine = noise(b.x * 40, b.y * 40, b.z * 40);
  set(b, CLAY); set(b, RED, 0.8 * smooth(0.06, 0.26, band)); tint(b, 1 + 0.3 * big + 0.12 * fine + 0.1 * noise(b.x * 17, b.y * 13 + S, b.z * 17));
  set(b, DEEP, clamp(smooth(0.8, 0.2, b.ao) * 0.85 + smooth(0, -0.5, b.curv) * 0.45)); const dry = clamp(smooth(0.05, 0.5, b.curv) * 0.6 + smooth(0.3, 1, b.ny) * 0.3 + (o.dry ?? 0)); set(b, PALE, dry * 0.6);
  b.rough = 0.62 + 0.25 * dry - 0.2 * smooth(0.75, 0.35, b.ao); b.glaze = clamp(0.08 + 0.5 * big - 0.5 * dry + 0.75 * smooth(0.72, 0.3, b.ao)); b.fire = o.hot ? clamp(o.hot(b)) : 0; if (b.fire > 0.1) { b.glaze = 0; b.rough = 0.9; }
};
const lumpy = (f: Sdf, seed: number, amp = 1): Sdf => (x, y, z) => { const d = f(x, y, z); return d > 0.2 || d < -0.25 ? d : d + amp * (0.05 * noise(x * 2.4 + seed, y * 2.4, z * 2.4) + 0.016 * noise(x * 7, y * 5 + seed, z * 7)) + 0.034 * amp ** 0.5 * smooth(0.52, 0.2, worley(x * 3.1 + seed, y * 3.1, z * 3.1)); }; // the dabs of a thumb
/** Four parallel grooves a hand left, along a path. */
const gouge = (pts: P3[], side: P3, gap: number, r: number, n = 4): Sdf => union(...Array.from({ length: n }, (_, i) => { const o = (i - (n - 1) / 2) * gap; return tube(curve3(pts.map(p => [p[0] + side[0] * o, p[1] + side[1] * o + 0.03 * hash(i * 7), p[2] + side[2] * o] as P3), 4), t => r * Math.sin(Math.PI * clamp(t * 0.9 + 0.08)) ** 0.5); }));
const carve = (f: Sdf, k: number, ...cuts: Sdf[]): Sdf => cuts.reduce((a, c) => cut(a, c, k), f);

// ---------- Body ----------
{
  const lobes = (a: number) => 0.1 * Math.sin(a * 3 + 0.6) + 0.07 * Math.sin(a * 5 + 2) + 0.04 * Math.sin(a * 9);
  const mound = lathe([[1.18, 0, 1], [1.24, 0.05], [1.16, 0.13], [1.0, 0.24], [0.93, 0.4], [0.86, 0.6], [0.72, 0.8], [0.4, 0.92], [0, 0.95]] as P2[], 1, 0.92);
  const skirt: Sdf = (x, y, z) => { const k = 1 + lobes(Math.atan2(x, z)) * smooth(0.75, 0, y); return mound(x / k, y, z / k) * 0.85 + 0.03 * smooth(0.6, 0.1, y) * Math.sin(Math.atan2(x, z) * 14 + 5 * y); };
  add({ name: 'skirt', bone: 'base', group: 'body', solid: lumpy(skirt, 3), box: [[-1.5, -0.01, -1.4], [1.5, 1.0, 1.4]], h: 0.024, tris: 1500, cap: 3e-6, sherds: 4, chunk: 0.2, paint: clay({ seed: 1 }) });
  // Wrung like a wedged lump: thick strands that wind round the waist and pinch in at the middle.
  const belly: Sdf = (x, y, z) => { const r = Math.hypot(x / 1.08, z / 0.95), a = Math.atan2(x, z) + y * 1.5 + 0.25 * noise(x * 1.5, y * 1.5, z * 1.5), v = Math.abs(((a * 7 / 6.28319) % 1 + 1) % 1 - 0.5) * 2, R = 0.84 - 0.17 * smooth(0.7, 0.12, Math.abs(y - 0.24)) - 0.15 * v ** 3; return Math.max(r - R, Math.abs(y - 0.25) - 0.62) * 0.72; };
  add({ name: 'belly', bone: 'belly', group: 'body', solid: lumpy(belly, 9, 0.8), box: [[-1.12, -0.42, -1.0], [1.12, 0.92, 1.0]], h: 0.02, tris: 1900, cap: 2e-6, sherds: 4, chunk: 0.2, paint: clay({ seed: 2 }) });
}
{
  // Shoulders like a yoke, hollowed at the breastbone where something still burns.
  const trunk = blend(0.34, at(ellipsoid(0.82, 0.55, 0.66), [0, 0.12, -0.04]), at(ellipsoid(0.54, 0.44, 0.52), [0.68, 0.38, 0]), at(ellipsoid(0.6, 0.48, 0.55), [-0.68, 0.42, 0]), at(ellipsoid(0.62, 0.46, 0.48), [0, 0.6, -0.32]), at(ellipsoid(0.7, 0.2, 0.3), [0, 0.42, 0.34]));
  const breast = at(ellipsoid(0.15, 0.31, 0.3), [0.02, 0.06, 0.6], [0.1, 0, 0.14]), hand = gouge([[-0.95, 0.72, 0.3], [-0.72, 0.42, 0.58], [-0.42, 0.06, 0.74], [-0.2, -0.18, 0.7]], [0.62, 0.72, 0], 0.105, 0.052), rake = gouge([[1.0, 0.5, 0.36], [0.72, 0.16, 0.5], [0.4, -0.16, 0.6]], [-0.5, 0.75, 0.2], 0.105, 0.045, 3), back = gouge([[0.9, 0.68, -0.32], [0.6, 0.4, -0.62], [0.2, 0.02, -0.72]], [-0.5, 0.8, 0], 0.12, 0.045);
  add({ name: 'chest', bone: 'chest', group: 'body', solid: carve(lumpy(trunk, 5, 0.9), 0.05, breast, hand, rake, back), box: [[-1.36, -0.5, -0.92], [1.3, 1.16, 0.86]], h: 0.021, tris: 3000, cap: 1.8e-6, sherds: 5, chunk: 0.2, paint: clay({ seed: 3, hot: b => { const d = Math.hypot(b.x / 0.16, (b.y - 0.06) / 0.32), deep = smooth(0.6, 0.4, b.z); return d < 1.05 ? 1.1 * deep * smooth(1.05, 0.6, d) : 0; } }) });
}

// ---------- What it could not press smooth ----------
const JAR: Look = { body: rgb('#a8623e'), recess: rgb('#4a261a'), edge: rgb('#e0b088'), inside: rgb('#40241a'), glaze: rgb('#2c4468'), thin: rgb('#7089a0'), pool: rgb('#101c38'), fire: 0.25, mottle: 0.2, rough: 0.8 };
{
  const smear = (from: number, seed: number) => { const d = drips(seed, 7, 0.16, 0.2); return (b: Brush) => { if (b.skin === 'inner') return; const e = from + d(Math.atan2(b.x, b.z)) - 0.05 - b.y; if (e > -0.01) { set(b, CLAY, smooth(-0.01, 0.006, e) * 0.9); b.glaze = 0.5; b.rough = 0.4; } }; };
  const d1 = drips(3, 8, 0.2, 0.18), d2 = drips(8, 7, 0.14, 0.2), d3 = drips(12, 6, 0.12, 0.2);
  // The big jar: a chimney now.
  add(pot({ name: 'jar', bone: 'load', pos: [-0.3, 0.0, -0.02], rot: [-0.5, 0.2, 0.34], solid: lathe([[0.16, -0.35, 1], [0.3, -0.2], [0.42, 0.06], [0.43, 0.24], [0.33, 0.44], [0.225, 0.54], [0.21, 0.62], [0.27, 0.7], [0.28, 0.73], [0.25, 0.75, 1]] as P2[]), wall: 0.045, cuts: [at(cyl(0.2, 0.3), [0, 0.8, 0]), wrap([[-0.7, 0.8], [-0.5, 0.6], [-0.1, 0.52], [0.3, 0.62], [0.55, 0.8]], 0.27, 0.05, 0.6, 3, 0.014, 0.05), wrap([[2.2, 0.2], [2.7, 0.3], [3.1, 0.16], [2.6, 0.02]], 0.43, 0.2, 0.7, 5, 0.016, 0.06)], box: [[-0.47, -0.36, -0.47], [0.47, 0.8, 0.47]], h: 0.0135, tris: 900, cap: 1.6e-6, sherds: 3, look: { ...JAR, seed: 1, fire: 0.8, dip: (b, a) => b.y - (0.2 - d1(a)) }, after: smear(-0.02, 5) }));
  // A bowl on its side, and a bottle by the neck.
  add(pot({ name: 'bowl', bone: 'load', pos: [0.46, 0.0, 0.0], rot: [-0.35, 0.3, -0.85], solid: lathe([[0.14, -0.26, 1], [0.17, -0.2], [0.3, -0.1], [0.42, 0.1], [0.46, 0.3], [0.47, 0.34], [0.44, 0.36, 1]] as P2[]), wall: 0.04, cuts: [at(cyl(0.415, 0.2), [0, 0.42, 0]), wrap([[0.4, 0.45], [0.7, 0.2], [1.2, 0.12], [1.5, 0.28], [1.7, 0.45]], 0.46, 0.1, 0.7, 7, 0.014, 0.05)], box: [[-0.5, -0.27, -0.5], [0.5, 0.4, 0.5]], h: 0.0135, tris: 650, cap: 1.6e-6, sherds: 2, look: { ...JAR, body: rgb('#c2a486'), glaze: rgb('#c9bfa6'), thin: rgb('#b08a5e'), pool: rgb('#8f8468'), seed: 2, dip: (b, a) => b.y + 0.02 + d2(a) }, after: smear(-0.06, 9) }));
  add(pot({ name: 'bottle', bone: 'load', pos: [0.1, -0.12, -0.34], rot: [-1.0, 0, -0.16], solid: lathe([[0.1, -0.2, 1], [0.21, -0.1], [0.25, 0.08], [0.2, 0.26], [0.1, 0.38], [0.075, 0.5], [0.09, 0.6], [0.13, 0.65], [0.12, 0.67, 1]] as P2[]), wall: 0.03, cuts: [at(cyl(0.07, 0.1), [0, 0.68, 0])], box: [[-0.27, -0.21, -0.27], [0.27, 0.69, 0.27]], h: 0.012, tris: 380, cap: 1.4e-6, look: { ...JAR, body: rgb('#6d4a3c'), glaze: rgb('#4d2a1c'), thin: rgb('#b0713a'), pool: rgb('#1f100b'), seed: 3, dip: (b, a) => b.y - (0.12 - d3(a)) }, after: smear(-0.02, 14) }));
  // Snapped plates standing along the shoulders like a collar.
  const collar: Shard[] = [[-0.95, 0.52, -0.3, 0.5, 0.34], [-0.62, 0.86, -0.12, 0.2, 0.3], [0.7, 0.8, -0.16, -0.3, 0.3], [0.98, 0.48, -0.22, -0.6, 0.27], [-0.86, 0.3, 0.36, 0.9, 0.2]].map(([x, y, z, r, s], i) => ({ pos: [x!, y!, z!] as P3, rot: [-0.35 + 0.2 * (i % 2), 0.25 * (i - 2), r!] as P3, pts: ([[-0.75, -0.7], [0.7, -0.75], [0.85, 0.1], [0.3, 0.95], [-0.25, 0.6], [-0.7, 0.75]] as P2[]).map(([a, b]) => [a * s!, b * s!] as P2), R: 0.7, t: 0.026, face: rgb(['#c8bfa8', '#2f5488', '#b9643c', '#c8bfa8', '#33506e'][i]!), back: rgb('#a07a58'), band: i % 2 ? undefined : rgb('#2a4a86'), seed: 31 + i }));
  add({ name: 'collar', bone: 'chest', group: 'body', solid: union(...collar.map(shard)), box: [[-1.4, 0.0, -0.75], [1.4, 1.32, 0.65]], h: 0.013, tris: 480, cap: 1.5e-6, paint: shardPaint(collar) });
}

// ---------- Head ----------
{
  const lump = blend(0.12, at(ellipsoid(0.36, 0.34, 0.32), [0, 0, 0]), at(ellipsoid(0.26, 0.2, 0.24), [0.05, 0.26, -0.06]), cone([0, -0.14, -0.5], [0, -0.05, -0.1], 0.4, 0.33)), coal = (x: number): Sdf => at(sphere(0.05), [x, 0.08, 0.3]);
  add({ name: 'head', bone: 'head', group: 'body', solid: lumpy(lump, 13, 0.6), extra: union(coal(0.15), coal(-0.14)), box: [[-0.5, -0.6, -0.95], [0.5, 0.52, 0.4]], h: 0.0165, tris: 700, cap: 2e-6, paint: clay({ seed: 6, hot: b => b.z > 0.2 && b.y < 0.18 && b.y > -0.24 ? 0.62 * smooth(0.28, 0.33, b.z) : 0 }) });
  // Half a serving dish with two thumb holes and a crack that opens for a mouth.
  const dish = at(lathe([[0.02, -0.09, 1], [0.2, -0.085], [0.36, -0.03], [0.46, 0.05], [0.5, 0.085], [0.49, 0.115], [0.44, 0.09], [0.33, 0.01], [0.18, -0.04], [0.02, -0.045, 1]] as P2[], 0.86, 1.04), [0, 0, 0.13], [-Math.PI / 2, 0, 0]);
  const thumb = (x: number, y: number, a: number, w: number, h: number): Sdf => at(ellipsoid(w, h, 0.4), [x, y, 0.1], [0, 0, a]);
  // The mouth is a break that sags at both ends; a second crack climbs from it through the brow.
  const maw = at((x, y, z) => { const f = Math.abs(y + 1.5 * x * x + 0.035 * (Math.abs(((x * 9 + 0.3) % 1 + 1) % 1 - 0.5) * 2 - 0.5)) - 0.052 * smooth(0.27, 0.0, Math.abs(x + 0.02)) - 0.006; return Math.max(f, Math.abs(x) - 0.27, Math.abs(z) - 0.4); }, [0.0, -0.15, 0.1]);
  const split = union(...([[-0.06, -0.14, 0.02, 0.0, 0.012], [0.02, 0.0, -0.035, 0.16, 0.013], [-0.035, 0.16, 0.05, 0.3, 0.014], [0.05, 0.3, 0.02, 0.56, 0.022]] as const).map(([x, y, X, Y, r]) => at(cone([x, y, 0], [X, Y, 0], r), [0, 0, 0.1]))) as Sdf, slit: Sdf = (x, y, z) => split(x, y, 0.1) + 0 * z;
  const bite = at(wrap([[0.25, -0.3], [0.5, -0.12], [0.62, 0.1], [0.95, 0.16], [1.4, 0.05], [1.5, -0.3]], 0.6, 0.38, 0.9, 11, 0.016, 0.06), [0, 0, 0.1], [Math.PI / 2, 0, 0]);
  add({ name: 'mask', bone: 'mask', group: 'body', solid: dish, cuts: [thumb(0.165, 0.08, 0.75, 0.062, 0.125), thumb(-0.15, 0.1, -0.62, 0.085, 0.13), maw, slit, bite], box: [[-0.5, -0.58, -0.05], [0.5, 0.58, 0.32]], h: 0.0105, tris: 1100, cap: 6e-7, sherds: 3, paint: b => {
    const r = Math.hypot(b.x / 0.86, b.y / 1.04), fine = noise(b.x * 60, b.y * 60, b.z * 60), back = b.nz < -0.25; if (b.depth > 0.012 && !back) { set(b, rgb('#d9ae84')); tint(b, 0.95 + 0.12 * fine); b.rough = 0.95; b.glaze = 0; return; }
    set(b, rgb(back ? '#6a4a36' : '#b5aa94')); tint(b, 1 + 0.12 * fbm(b.x * 6, b.y * 6, b.z * 6, 3)); if (!back) { const ink = rgb('#24447e'), petal = Math.abs(((Math.atan2(b.x, b.y) * 16 / 6.2832) % 1 + 1) % 1 - 0.5); set(b, ink, Math.max(smooth(0.016, 0.008, Math.abs(r - 0.405)), smooth(0.01, 0.004, Math.abs(r - 0.37)), smooth(0.03, 0.01, petal * r) * smooth(0.42, 0.43, r) * smooth(0.485, 0.475, r)) * 0.92); }
    const muck = smooth(0.1, 0.5, noise(b.x * 5 + 3, b.y * 3, 2)) * smooth(0.0, 0.4, b.y); set(b, CLAY, muck * 0.8); tint(b, 0.5 + 0.5 * b.ao); b.rough = back ? 0.85 : 0.22 + 0.2 * muck; b.glaze = back ? 0 : 1 - muck * 0.7;
  } });
}

// ---------- Arms: coils, laid the way a pot is built ----------
for (const [S, s] of [['R', -1], ['L', 1]] as const) {
  const q = s * 5 + 20, big = s < 0 ? 1.06 : 1; // the right hand is the heavier one
  const coils = (n: number, y0: number, y1: number, R: (t: number) => number, r: number, seed: number): Sdf => { // stacked, a little askew, thumbed together on the inside
    const rings = Array.from({ length: n }, (_, i) => { const t = i / (n - 1), y = y0 + (y1 - y0) * t, ox = 0.03 * (hash(seed + i) - 0.5), oz = 0.03 * (hash(seed + i + 40) - 0.5), k = 0.12 * (hash(seed + i + 80) - 0.5), W = R(t) * (0.95 + 0.1 * hash(seed + i + 7)); return (x: number, Y: number, z: number) => { const X = x - ox, Z = z - oz, u = Math.sqrt(X * X + Z * Z), v = Y - y - k * X, a = u - W + r; return a > 0 ? Math.sqrt(a * a + v * v) - r : Math.abs(v) - r; }; });
    return (x, y, z) => { let d = 1e9; for (const f of rings) d = smin(d, f(x, y, z), 0.03); return d; };
  };
  const upper = coils(7, 0.12, -0.84, t => (0.36 - 0.07 * t) * big, 0.092, q), fore = coils(6, 0.02, -0.62, t => (0.29 + 0.1 * Math.sin(t * 2.6)) * big, 0.085, q + 100);
  add({ name: 'arm' + S, bone: 'arm' + S, group: 'body', solid: lumpy(blend(0.1, at(ellipsoid(0.44, 0.4, 0.42), [0, 0.04, 0]), upper), q, 0.35), box: [[-0.52, -1.0, -0.52], [0.52, 0.5, 0.52]], h: 0.0165, tris: 950, cap: 1.6e-6, sherds: 2, chunk: 0.14, paint: clay({ seed: q }) });
  // Smooth clay runs down over the last coils into the wrist.
  const wrist = blend(0.08, cone([0, -0.5, 0], [0, -0.86, 0], 0.33 * big, 0.23 * big), at(sphere(0.29 * big), [0, 0, 0]));
  add({ name: 'fore' + S, bone: 'fore' + S, group: 'body', solid: lumpy(blend(0.05, fore, wrist), q + 3, 0.35), box: [[-0.5, -1.12, -0.5], [0.5, 0.34, 0.5]], h: 0.016, tris: 950, cap: 1.6e-6, sherds: 2, chunk: 0.14, paint: clay({ seed: q + 1 }) });
  // Broken plates pushed into the back of the forearm.
  const guard: Shard[] = [0, 1, 2].map(i => ({ pos: [s * (0.18 + 0.1 * i), -0.2 - 0.2 * i, 0.31 - 0.07 * i] as P3, rot: [0.18, s * (0.5 + 0.28 * i), s * (0.3 - 0.35 * i)] as P3, pts: [[-0.15, -0.14], [0.13, -0.17], [0.19, 0.05], [0.04, 0.2], [-0.16, 0.12]] as P2[], R: 0.42, t: 0.024, face: rgb(['#c8bfa8', '#b9643c', '#2f5488'][(i + (s > 0 ? 1 : 0)) % 3]!), back: rgb('#a07a58'), band: i ? undefined : rgb('#2a4a86'), seed: q + i }));
  add({ name: 'guard' + S, bone: 'fore' + S, group: 'body', solid: union(...guard.map(shard)), box: [[s < 0 ? -0.72 : -0.1, -0.9, -0.1], [s < 0 ? 0.1 : 0.72, 0.1, 0.62]], h: 0.0115, tris: 220, cap: 1.2e-6, paint: shardPaint(guard) });
  // Hands: the palm faces -z when the arm hangs. Broad, short, and built for pressing.
  const K = big, X = [-0.24, -0.08, 0.08, 0.235].map(x => x * K), palm = blend(0.1, at(ellipsoid(0.33 * K, 0.31 * K, 0.19 * K), [0, -0.2, 0]), at(sphere(0.235 * K), [0, 0, 0]), at(ellipsoid(0.16 * K, 0.17 * K, 0.14 * K), [-s * 0.18, -0.14, -0.08]), ...X.map(x => at(sphere(0.108 * K), [x, -0.38, 0.045])));
  add({ name: 'hand' + S, bone: 'hand' + S, group: 'body', solid: lumpy(palm, q + 6, 0.4), box: [[-0.46, -0.58, -0.32], [0.46, 0.27, 0.32]], h: 0.0135, tris: 650, cap: 1.2e-6, paint: clay({ seed: q + 2 }) });
  const finger = (y: number, r0: number, r1: number) => (x: number, i: number): Sdf => cone([x, 0, 0], [x * 1.04, y * [0.92, 1.05, 1, 0.84][i]!, 0], r0 * K, r1 * K);
  add({ name: 'fing' + S, bone: 'fing' + S, group: 'body', solid: lumpy(blend(0.025, ...X.map(finger(-0.27, 0.1, 0.094))), q + 8, 0.25), box: [[-0.42, -0.42, -0.15], [0.42, 0.14, 0.15]], h: 0.0115, tris: 480, cap: 9e-7, paint: clay({ seed: q + 3 }) });
  add({ name: 'tip' + S, bone: 'tip' + S, group: 'body', solid: lumpy(blend(0.02, ...X.map(finger(-0.19, 0.095, 0.075))), q + 9, 0.25), box: [[-0.42, -0.32, -0.14], [0.42, 0.13, 0.14]], h: 0.0115, tris: 440, cap: 9e-7, paint: clay({ seed: q + 4 }) });
  add({ name: 'thumb' + S, bone: 'thumb' + S, group: 'body', solid: lumpy(blend(0.03, cone([0, 0, 0], [-s * 0.16, -0.17, -0.03], 0.125 * K, 0.108 * K), cone([-s * 0.16, -0.17, -0.03], [-s * 0.17, -0.36, -0.04], 0.108 * K, 0.08 * K)), q + 11, 0.25), box: [[-0.34, -0.48, -0.2], [0.34, 0.16, 0.15]], h: 0.0115, tris: 260, cap: 9e-7, paint: clay({ seed: q + 5 }) });
}
