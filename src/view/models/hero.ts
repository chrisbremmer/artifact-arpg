// The vessel: a tall ceramic warrior thrown on a wheel, broken and mended. Bone-local coordinates, faces +z, hero's left is +x.
import type { Paint, Seg } from './mesher.ts';
import { ceramic, drips, goldPaint, HERO, iron, rgb, set, tint, wood, type Look } from './paint.ts';
import { at, bead, bend, blend, box, clamp, cone, curve3, cut, cyl, displace, ellipsoid, extrude, fbm, grow, inter, jag, lathe, mirror, noise, plane, poly, rough, smax, smin, smooth, sphere, spline, table, torus, tube, union, wrap, type P2, type P3, type Sdf } from './sdf.ts';

const segs: Seg[] = [], add = (s: Partial<Seg> & Pick<Seg, 'name' | 'solid' | 'box' | 'tris'>) => segs.push({ bone: s.name, group: 'body', h: 0.0042, paint: ceramic(HERO), ...s });
const groove = (y: number, r: number): Sdf => at(torus(r, 0.0045), [0, y, 0]);
const look = (l: Partial<Look>) => ceramic({ ...HERO, ...l });

// ---------- Head: an amphora worn as a helm ----------
{
  const pot = lathe([[0.046, -0.012, 1], [0.056, 0.004], [0.062, 0.02], [0.088, 0.06], [0.114, 0.125], [0.122, 0.19], [0.11, 0.255], [0.08, 0.302], [0.066, 0.33], [0.072, 0.356], [0.094, 0.385], [0.098, 0.394], [0.088, 0.4, 1]], 0.92, 1.08);
  // A keel down the face and cheek planes turn a pot into a helm.
  const keel = cone([0, 0.07, 0.085], [0, 0.265, 0.103], 0.026, 0.02), jaw = at(ellipsoid(0.062, 0.05, 0.07), [0, 0.055, 0.055]);
  const slit2 = table(poly(spline([[0, 0.052, 1], [0.017, 0.09], [0.021, 0.15], [0.032, 0.205], [0.026, 0.238], [0, 0.272, 1], [-0.026, 0.238], [-0.032, 0.205], [-0.021, 0.15], [-0.017, 0.09]] as [number, number, number][], 6, true)), -0.13, 0, 0.13, 0.33, 0.0015);
  const slit: Sdf = (x, y, z) => Math.max(slit2(x, y), -z);
  const brow: Sdf = (x, y, z) => { if (z < 0) return 1; const d = Math.abs(slit2(x, y) - 0.012) - 0.005; return d; };
  const base = blend(0.035, pot, keel, jaw), solid: Sdf = (x, y, z) => { const d = base(x, y, z); return d > 0.05 ? d : d - 0.009 * smooth(0.012, 0, brow(x, y, z)) * smooth(0.05, 0.09, z) + 0.005 * smooth(0.013, 0, Math.abs(y - 0.292)); };
  const handle = (s: number): Sdf => tube(curve3([[0.068, 0.365, -0.01], [0.108, 0.392, -0.02], [0.15, 0.378, -0.032], [0.168, 0.33, -0.04], [0.162, 0.27, -0.042], [0.142, 0.215, -0.036], [0.108, 0.18, -0.022]], 5).map(p => [p[0] * s, p[1], p[2]] as P3), t => 0.0195 - 0.0045 * Math.sin(t * Math.PI));
    const stubLow = inter(handle(-1), at(plane([0.1, 1, 0.25], 0), [-0.15, 0.235, 0]), 0.003);
  const topStub = inter(handle(-1), at(plane([-1, 0.15, 0.2], 0), [-0.112, 0.38, 0]), 0.003);
  const dr = drips(3, 7, 0.115, 0.2);
  add({
    name: 'head', solid, wall: 0.015, cuts: [slit, at(cyl(0.05, 0.2), [0, 0.42, 0]), wrap([[2.5, 0.33], [2.9, 0.352], [3.5, 0.318], [4.05, 0.345], [4.2, 0.46], [2.4, 0.46]], 0.08, 0.02, 0.2, 5, 0.007, 0.022)],
    extra: union(handle(1), topStub, stubLow), box: [[-0.2, -0.03, -0.16], [0.2, 0.42, 0.17]], h: 0.0036, tris: 3300, sherds: 3,
    paint: look({ seed: 1, fire: 1.9, dip: (b, a) => b.y - (0.262 - dr(a) + 0.035 * Math.cos(a)) }),
  });
  add({ name: 'neck', solid: blend(0.012, lathe([[0.05, -0.035, 1], [0.056, -0.02], [0.044, 0.0], [0.043, 0.02], [0.05, 0.036], [0.042, 0.05, 1]]), at(torus(0.047, 0.009), [0, 0.008, 0])), box: [[-0.08, -0.05, -0.08], [0.08, 0.07, 0.08]], h: 0.004, tris: 350, paint: look({ seed: 2, dip: () => 0.05 }) });
  add({ name: 'goldHead', bone: 'head', group: 'gold', order: 1, solid: union(bead(solid, [[-0.085, 0.36, -0.03], [-0.09, 0.31, 0.02], [-0.11, 0.25, 0.05], [-0.1, 0.19, 0.075], [-0.108, 0.13, 0.05]], 0.0052, 6, 0.005, 1), bead(solid, [[-0.1, 0.19, 0.075], [-0.12, 0.18, 0.0], [-0.11, 0.2, -0.06]], 0.0045, 5, 0.005, 2)), box: [[-0.15, 0.08, -0.12], [0.02, 0.42, 0.14]], h: 0.0028, tris: 430, paint: goldPaint });
}

// The scarf's wrap: a few turns of cloth round the neck. Its tails are simulated at runtime.
{
  const turn = (y: number, R: number, r: number, k: number, ph: number): Sdf => (x, yy, z) => { const a = Math.atan2(x, z), q = Math.hypot(x, z * 1.08) - R - 0.006 * Math.sin(a * 2 + ph), h = yy - y - k * Math.sin(a + ph); return Math.hypot(q, h * 0.8) - r * (1 + 0.18 * Math.sin(a * 3 + ph * 2)); };
  const wrapS = blend(0.008, turn(-0.012, 0.082, 0.026, 0.014, 0.4), turn(0.018, 0.07, 0.023, 0.016, 2.2), turn(-0.03, 0.1, 0.021, 0.02, 3.9), at(ellipsoid(0.034, 0.04, 0.03), [-0.05, -0.012, -0.085]));
  add({ name: 'scarf', bone: 'neck', group: 'cloth', solid: rough(wrapS, 0.004, (x, y, z) => Math.sin(y * 420 + 5 * noise(x * 14, y * 14, z * 14)) * 0.5 + noise(x * 60, y * 40, z * 60) * 0.5), box: [[-0.17, -0.1, -0.16], [0.17, 0.09, 0.15]], h: 0.0036, tris: 1100, paint: b => { set(b, rgb('#8e2f20')); tint(b, (0.8 + 0.35 * fbm(b.x * 20, b.y * 20, b.z * 20, 3)) * (0.35 + 0.65 * b.ao)); b.rough = 0.95; } });
}

// ---------- Torso ----------
{
  const pot = lathe([[0.07, -0.018, 1], [0.088, -0.012], [0.1, 0.004], [0.099, 0.02], [0.107, 0.05], [0.138, 0.115], [0.166, 0.18], [0.17, 0.225], [0.145, 0.268], [0.1, 0.293], [0.074, 0.303], [0.072, 0.316], [0.062, 0.326, 1]], 1.17, 0.83);
  const pec = (s: number) => at(ellipsoid(0.088, 0.066, 0.05), [0.078 * s, 0.19, 0.088], [-0.12, 0.3 * s, 0.12 * s]), blade = (s: number) => at(ellipsoid(0.075, 0.085, 0.04), [0.082 * s, 0.185, -0.092], [0.15, -0.3 * s, 0]);
  const body = blend(0.05, pot, pec(1), pec(-1), blade(1), blade(-1), cone([0, 0.06, 0.07], [0, 0.17, 0.115], 0.03, 0.03));
  const seat = (s: number) => at(sphere(0.066), [0.222 * s, 0.226, 0]);
  const solid: Sdf = (x, y, z) => {
    let d = body(x, y, z); if (d > 0.04 || d < -0.05) return d;
    d += 0.0045 * smooth(0.004, 0.0015, Math.abs(y - 0.036 - 0.03 * Math.abs(x))) + 0.0035 * smooth(0.006, 0.0015, Math.abs(y - 0.05 - 0.03 * Math.abs(x))); // incised double line
    const v = Math.abs(Math.hypot(x, (y - 0.335) * 1.05) - 0.118); return d - 0.005 * smooth(0.009, 0.003, v) * smooth(0.2, 0.24, y); // raised collar band
  };
  const dr = drips(11, 8, 0.12, 0.17);
  add({
    name: 'chest', solid, wall: 0.017, cuts: [seat(1), seat(-1),
      wrap([[0.32, 0.07], [0.62, 0.052], [1.0, 0.085], [1.12, 0.15], [0.86, 0.178], [0.62, 0.15], [0.4, 0.142]], 0.16, 0.03, 0.4, 3, 0.007, 0.03),
      wrap([[3.35, 0.12], [3.7, 0.09], [4.1, 0.13], [3.95, 0.2], [3.55, 0.215]], 0.15, 0.03, 0.4, 7, 0.007, 0.028), at(cyl(0.05, 0.05), [0, 0.33, 0])],
    box: [[-0.23, -0.04, -0.18], [0.23, 0.35, 0.18]], h: 0.0044, tris: 3300, sherds: 4,
    paint: look({ seed: 3, fire: 1.4, dip: (b, a) => b.y - (0.262 - dr(a)) }),
  });
  add({ name: 'goldChest', bone: 'chest', group: 'gold', order: 0, solid: union(bead(solid, [[0.062, 0.142, 0.13], [0.03, 0.17, 0.14], [0.005, 0.215, 0.13], [-0.045, 0.25, 0.09], [-0.09, 0.275, 0.03]], 0.0058, 6, 0.005, 3), bead(solid, [[0.005, 0.215, 0.13], [0.035, 0.26, 0.09], [0.06, 0.295, 0.03]], 0.005, 5, 0.005, 4)), box: [[-0.13, 0.1, -0.02], [0.12, 0.33, 0.18]], h: 0.0028, tris: 520, paint: goldPaint });
  add({ name: 'goldChest2', bone: 'chest', group: 'gold', order: 3, solid: union(bead(solid, [[0.05, 0.057, 0.11], [0.0, 0.08, 0.13], [-0.06, 0.07, 0.12], [-0.12, 0.1, 0.08], [-0.17, 0.12, 0.0]], 0.0055, 6, 0.005, 5), bead(solid, [[-0.06, 0.07, 0.12], [-0.08, 0.02, 0.09], [-0.07, -0.01, 0.07]], 0.0045, 4, 0.004, 6), bead(solid, [[-0.09, 0.09, -0.11], [-0.03, 0.06, -0.12], [0.05, 0.1, -0.12], [0.11, 0.17, -0.1], [0.1, 0.24, -0.07]], 0.0055, 6, 0.005, 8)), box: [[-0.22, -0.03, -0.18], [0.16, 0.28, 0.18]], h: 0.0042, tris: 850, paint: goldPaint });

  const waist = blend(0.008, lathe([[0.05, -0.03, 1], [0.078, -0.022], [0.083, -0.004], [0.068, 0.012]], 1.1, 0.9), at(lathe([[0.05, 0.02, 1], [0.071, 0.028], [0.074, 0.045], [0.061, 0.06]], 1.1, 0.9), [0, 0, 0]), at(lathe([[0.05, 0.068, 1], [0.068, 0.075], [0.071, 0.092], [0.058, 0.106]], 1.1, 0.9), [0, 0, 0]), at(sphere(0.062), [0, 0.132, 0]), at(cyl(0.052, 0.07), [0, 0.03, 0]));
  add({ name: 'spine', solid: waist, box: [[-0.11, -0.05, -0.1], [0.11, 0.21, 0.1]], h: 0.0042, tris: 850, paint: look({ seed: 4, body: rgb('#b9a68c'), dip: undefined }) });

  // Hips: an upturned bowl, its rim broken into tassets.
  const bowl = lathe([[0.066, 0.062, 1], [0.092, 0.05], [0.104, 0.03], [0.124, -0.012], [0.148, -0.075], [0.17, -0.142], [0.177, -0.165], [0.168, -0.172, 1]].reverse() as P2[], 1.02, 0.86);
  const gap = (a: number, w: number, y: number, s: number) => wrap([[a - w * 0.35, y], [a + w * 0.35, y - 0.01], [a + w, -0.22], [a - w, -0.22]], 0.15, 0.05, 0.4, s, 0.004, 0.03);
  const rim: Sdf = (x, y, z) => { const d = bowl(x, y, z); return Math.abs(d) > 0.05 ? d : d - 0.006 * smooth(0.012, 0.006, Math.abs(y + 0.156)) - 0.005 * smooth(0.01, 0.004, Math.abs(y - 0.026)); };
  const dh = drips(21, 9, 0.07, 0.15);
  add({
    name: 'hips', solid: rim, wall: 0.015, cuts: [at(box(0.3, 0.06, 0.3), [0, -0.232, 0]), gap(0, 0.3, -0.03, 1), gap(0.95, 0.13, -0.05, 2), gap(-0.95, 0.13, -0.06, 3), gap(2.15, 0.16, -0.04, 4), gap(-2.2, 0.14, -0.05, 5), wrap([[1.35, -0.1], [1.75, -0.07], [2.1, -0.11], [2.1, -0.25], [1.35, -0.25]], 0.15, 0.05, 0.4, 6, 0.008, 0.03)],
    extra: blend(0.02, at(sphere(0.056), [0.095, -0.045, 0]), at(sphere(0.056), [-0.095, -0.045, 0]), at(ellipsoid(0.1, 0.04, 0.07), [0, -0.01, 0])),
    box: [[-0.2, -0.19, -0.18], [0.2, 0.08, 0.18]], tris: 2300, sherds: 3, paint: look({ seed: 5, dip: (b, a) => b.y - (-0.01 - dh(a)) }),
  });
  add({ name: 'goldHips', bone: 'hips', group: 'gold', order: 4, solid: bead(rim, [[-0.09, 0.0, 0.08], [-0.11, -0.05, 0.09], [-0.08, -0.1, 0.13], [-0.1, -0.15, 0.13]], 0.005, 6, 0.005, 9), box: [[-0.17, -0.18, 0.02], [0, 0.03, 0.18]], h: 0.003, tris: 290, paint: goldPaint });
}

// ---------- Shoulders ----------
{
  // Left: a great shard of a storage jar, lip and all, strapped on as a pauldron.
  const R = 0.25, jar = lathe([[0.1, -0.3, 1], [0.175, -0.22], [0.235, -0.09], [0.25, 0.02], [0.222, 0.12], [0.165, 0.185], [0.142, 0.215], [0.15, 0.24], [0.172, 0.256], [0.17, 0.274], [0.15, 0.28, 1]], 1, 1);
  const ribbed: Sdf = (x, y, z) => { const d = jar(x, y, z); return Math.abs(d) > 0.05 ? d : d + 0.0045 * smooth(0.009, 0.002, Math.abs(y - 0.103)) + 0.0045 * smooth(0.009, 0.002, Math.abs(y - 0.077)) - 0.007 * smooth(0.012, 0.004, Math.abs(y + 0.03)); };
  const outline: P2[] = [[-1.18, 0.3], [-0.62, 0.3], [0.05, 0.3], [0.62, 0.22], [0.95, 0.09], [1.28, -0.02], [1.02, -0.13], [0.52, -0.16], [0.18, -0.25], [-0.3, -0.19], [-0.72, -0.21], [-1.02, -0.06], [-1.3, 0.1]];
  const keep = wrap(outline, R, 0.04, 0.6, 12, 0.011, 0.045), tilt: P3 = [0, Math.PI / 2, 0.0];
  const place = (f: Sdf) => at(at(f, [0, 0, 0], tilt), [-0.135, -0.062, -0.004], [0.06, -0.12, 0.62]);
  const solid = place(ribbed), dp = drips(5, 9, 0.09, 0.17);
  // Local jar height drives the glaze line; recover it through the inverse of place().
  const jarY: Sdf = (x, y, z) => { const a = 0.62; return -Math.sin(a) * (x + 0.135) + Math.cos(a) * (y + 0.062); };
  add({
    name: 'pauldron', solid, wall: 0.024, cuts: [place((x, y, z) => -keep(x, y, z)), place(wrap([[0.3, -0.09], [0.52, -0.06], [0.6, -0.12], [0.42, -0.2], [0.24, -0.16]], R, 0.04, 0.6, 9, 0.006, 0.03))],
    box: [[-0.2, -0.3, -0.27], [0.28, 0.3, 0.27]], h: 0.0046, tris: 2700, sherds: 3,
    paint: look({ seed: 6, speck: 0.3, glaze: rgb('#2b6152'), dip: b => jarY(b.x, b.y, b.z) + 0.065 + dp(Math.atan2(b.z, b.x + 0.1) + 2) }),
  });
  const g = (a: number, y: number): P3 => { const r = 0.24, X = Math.sin(a) * r, Z = Math.cos(a) * r, c = Math.cos(0.62), s = Math.sin(0.62); return [c * Z - s * y - 0.135, s * Z + c * y - 0.062, -X - 0.004]; };
  add({ name: 'goldPauldron', bone: 'pauldron', group: 'gold', order: 0, solid: inter(union(bead(solid, [g(-1.0, 0.0), g(-0.62, 0.05), g(-0.3, -0.02), g(0.1, 0.04), g(0.35, 0.12), g(0.42, 0.22)], 0.0068, 6, 0.008, 10), bead(solid, [g(-0.3, -0.02), g(-0.16, -0.1), g(-0.22, -0.18)], 0.0056, 5, 0.007, 11), bead(solid, [g(0.1, 0.04), g(0.3, -0.03), g(0.4, -0.08)], 0.0056, 5, 0.007, 12)), place(grow(keep, 0.004)), 0.002), box: [[-0.2, -0.3, -0.27], [0.28, 0.3, 0.27]], h: 0.0046, tris: 900, paint: goldPaint });
  // Right: a pot lid, knob outward.
  const lid = lathe([[0.02, 0.105, 1], [0.03, 0.1], [0.031, 0.086], [0.018, 0.074], [0.02, 0.064], [0.052, 0.054], [0.086, 0.026], [0.098, -0.012], [0.102, -0.024], [0.096, -0.03, 1]].reverse() as P2[]), pl = (f: Sdf) => at(f, [-0.012, 0.012, 0], [0, 0, 0.72]);
  add({ name: 'cap', solid: pl(lid), wall: 0.014, cuts: [pl(at(cyl(0.0905, 0.034), [0, -0.05, 0])), pl(wrap([[2.7, -0.005], [3.3, 0.012], [3.7, -0.01], [3.8, -0.08], [2.6, -0.08]], 0.095, 0.02, 0.3, 4, 0.005, 0.02))], box: [[-0.15, -0.12, -0.13], [0.12, 0.13, 0.13]], tris: 950, paint: look({ seed: 7, dip: b => -0.64 * b.x + 0.75 * b.y - 0.02 + 0.012 * Math.sin(Math.atan2(b.z, b.x) * 5) }) });
}

// ---------- Limbs ----------
for (const s of [1, -1] as const) {
  const L = s > 0, n = L ? 'L' : 'R', m = (f: Sdf) => L ? f : mirror(f), seed = L ? 30 : 40;
  // Upper arm: a slim bottle between two sockets.
  const arm = blend(0.012, sphere(0.05), lathe([[0.03, -0.262, 1], [0.043, -0.25], [0.046, -0.236], [0.038, -0.222], [0.045, -0.18], [0.0545, -0.12], [0.05, -0.075], [0.036, -0.044]], 1, 1.05)), da = drips(seed, 4, 0.08, 0.4);
  add({ name: 'arm' + n, solid: arm, wall: L ? undefined : 0.013, cuts: [at(sphere(0.043), [0, -0.275, 0]), ...(L ? [] : [wrap([[0.1, -0.1], [0.7, -0.085], [1.1, -0.13], [0.8, -0.19], [0.2, -0.175]], 0.05, 0.01, 0.2, 15, 0.005, 0.02)])], box: [[-0.075, -0.28, -0.075], [0.075, 0.065, 0.075]], h: 0.004, tris: 950, sherds: 2, paint: look({ seed, dip: L ? (b, a) => b.y + 0.07 + da(a) : undefined }) });
  // Forearm: flared like a jug, its lip rising to a spout over the elbow.
  const fore0 = lathe([[0.026, -0.252, 1], [0.04, -0.246], [0.043, -0.232], [0.033, -0.214], [0.036, -0.18], [0.052, -0.115], [0.066, -0.062], [0.073, -0.038], [0.066, -0.03, 1]], 0.96, 1.08);
  const spout = m(cone([0.028, -0.09, -0.032], [0.052, 0.046, -0.062], 0.034, 0.009)), fore: Sdf = (x, y, z) => { const d = smin(fore0(x, y, z), spout(x, y, z), 0.03); return Math.abs(d) > 0.04 ? d : d - 0.0045 * smooth(0.007, 0.002, Math.abs(y + 0.196)) + 0.004 * smooth(0.004, 0.0015, Math.abs(y + 0.098 - 0.15 * z)); }, df = drips(seed + 3, 5, 0.06, 0.3);
  const elbow = blend(0.01, sphere(0.04), cone([0, 0, 0], [0, -0.08, 0], 0.026, 0.03));
  add({
    name: 'fore' + n, solid: fore, wall: 0.0125, extra: elbow, cuts: [grow(sphere(0.044), 0.003), at(cyl(0.05, 0.045), [0, 0.012, 0.01]), at(sphere(0.026), [0, -0.27, 0]),
      ...(L ? [wrap([[0.0, -0.16], [0.5, -0.185], [1.1, -0.15], [1.3, -0.1], [0.75, -0.075], [0.2, -0.09]], 0.052, 0.012, 0.2, 21, 0.005, 0.02), wrap([[-2.6, -0.02], [-2.2, -0.07], [-1.6, -0.055], [-1.4, 0.02]], 0.065, 0.02, 0.2, 22, 0.005, 0.018)] : [wrap([[0.6, 0.03], [1.0, -0.055], [1.5, -0.045], [1.7, 0.03]], 0.065, 0.02, 0.2, 23, 0.005, 0.018)])],
    box: [[-0.11, -0.27, -0.12], [0.11, 0.07, 0.11]], h: 0.0038, tris: 1600, sherds: 2, paint: look({ seed: seed + 3, dip: (b, a) => b.y + (L ? 0.13 : 0.1) + df(a) }),
  });
  add({ name: 'goldFore' + n, bone: 'fore' + n, group: 'gold', order: L ? 2 : 5, solid: bead(fore, L ? [[0.02, -0.16, 0.05], [-0.01, -0.19, 0.04], [-0.035, -0.14, 0.03], [-0.05, -0.1, 0.0], [-0.06, -0.06, -0.02]] : [[-0.06, -0.05, 0.03], [-0.03, -0.1, 0.05], [0.01, -0.13, 0.05], [0.035, -0.18, 0.02]], 0.0045, 6, 0.004, 33 + s), box: [[-0.1, -0.24, -0.08], [0.09, 0.0, 0.1]], h: 0.0026, tris: 340, paint: goldPaint });
  // Hand: a fist around a grip that runs along z.
  const c: P3 = [-0.004, -0.092, 0], fingers: Sdf[] = [];
  for (let i = 0; i < 4; i++) {
    const z = 0.036 - i * 0.0235, r = 0.0118 - (i === 3 ? 0.0015 : 0), R = 0.032 + (i === 1 || i === 2 ? 0.002 : 0), pts: P3[] = [];
    for (let k = 0; k <= 6; k++) { const a = -0.15 + k / 6 * 3.7; pts.push([c[0] + Math.cos(a) * R * 1.05, c[1] - Math.sin(a) * R, z + (k > 4 ? 0.002 : 0)]); }
    fingers.push(tube(pts, t => r * (1 - 0.18 * t) * (1 + 0.1 * Math.cos(t * 6.283 * 2.5))));
  }
  const palm = blend(0.02, at(box(0.0145, 0.035, 0.042, 0.013), [0.031, -0.068, -0.001], [0, 0, 0.08]), cone([0.004, -0.018, 0], [0.024, -0.055, 0], 0.025, 0.024), sphere(0.027));
  const thumb = blend(0.008, cone([0.018, -0.045, 0.036], [-0.014, -0.062, 0.056], 0.0145, 0.0125), cone([-0.014, -0.062, 0.056], [-0.036, -0.083, 0.05], 0.0125, 0.0105));
  add({ name: 'hand' + n, solid: m(blend(0.005, blend(0.009, palm, thumb), union(...fingers))), box: [[-0.07, -0.15, -0.07], [0.07, 0.04, 0.09]], h: 0.0028, tris: 1100, paint: look({ seed: seed + 6, body: rgb('#d9c7ac'), speck: 0.8 }) });

  // Thigh: a tall storage bottle; the right one has lost a piece.
  const th0 = bend(lathe([[0.03, -0.412, 1], [0.05, -0.402], [0.054, -0.386], [0.046, -0.368], [0.056, -0.31], [0.074, -0.21], [0.083, -0.13], [0.074, -0.07], [0.05, -0.036]], 0.98, 1.1), -0.35, -0.2), thigh: Sdf = (x, y, z) => { const d = smin(th0(x, y, z), Math.sqrt(x * x + y * y + z * z) - 0.054, 0.012); return Math.abs(d) > 0.04 ? d : d + 0.004 * smooth(0.008, 0.002, Math.abs(y + 0.335)) + 0.004 * smooth(0.008, 0.002, Math.abs(y + 0.322)); }, dt = drips(seed + 8, 6, 0.11, 0.26);
  add({
    name: 'thigh' + n, solid: thigh, wall: L ? undefined : 0.015, cuts: [at(sphere(0.052), [0, -0.43, 0]), ...(L ? [wrap([[-0.3, -0.3], [0.1, -0.33], [0.6, -0.31], [0.4, -0.44], [-0.4, -0.44]], 0.05, 0.03, 0.2, 31, 0.005, 0.02)] : [wrap([[-0.9, -0.16], [-0.3, -0.135], [0.35, -0.17], [0.5, -0.25], [0.1, -0.31], [-0.5, -0.28], [-0.95, -0.23]], 0.075, 0.02, 0.3, 32, 0.007, 0.028)])],
    box: [[-0.11, -0.43, -0.12], [0.11, 0.07, 0.12]], tris: 1450, sherds: 2, paint: look({ seed: seed + 8, dip: (b, a) => b.y + 0.12 + dt(a) }),
  });
  if (!L) add({ name: 'goldThigh', bone: 'thighR', group: 'gold', order: 6, solid: union(bead(thigh, [[-0.03, -0.3, 0.06], [0.0, -0.34, 0.05], [0.04, -0.31, 0.03], [0.06, -0.25, 0.01]], 0.0048, 6, 0.004, 51), bead(thigh, [[0.03, -0.17, 0.08], [0.06, -0.14, 0.04], [0.075, -0.1, 0.0]], 0.0048, 5, 0.004, 52)), box: [[-0.09, -0.38, -0.05], [0.1, -0.05, 0.12]], h: 0.0028, tris: 360, paint: goldPaint });
  // Shin: a greave with a keel, calf behind, a spout-like knee guard.
  const sh0 = lathe([[0.026, -0.4, 1], [0.042, -0.392], [0.046, -0.376], [0.036, -0.352], [0.037, -0.3], [0.05, -0.21], [0.064, -0.125], [0.066, -0.07], [0.062, -0.04], [0.05, -0.034, 1]], 0.95, 1.04), calf = at(ellipsoid(0.044, 0.105, 0.05), [0, -0.15, -0.026]), keel = cone([0, -0.035, 0.052], [0, -0.33, 0.028], 0.018, 0.012), knee = blend(0.02, at(ellipsoid(0.05, 0.06, 0.034), [0, 0.0, 0.034]), cone([0, 0.02, 0.05], [0, 0.082, 0.066], 0.024, 0.006));
  const shin0 = blend(0.022, sh0, calf, keel, knee), shin: Sdf = (x, y, z) => { const d = shin0(x, y, z); return Math.abs(d) > 0.04 ? d : d + 0.0045 * smooth(0.008, 0.002, Math.abs(y + 0.052 + 1.2 * Math.max(0, z - 0.03) - 0.02)) - 0.0045 * smooth(0.008, 0.003, Math.abs(y + 0.325)); }, ds = drips(seed + 12, 6, 0.1, 0.24);
  add({
    name: 'shin' + n, solid: shin, wall: L ? 0.0135 : undefined, extra: blend(0.01, sphere(0.047), cone([0, 0, 0], [0, -0.07, 0], 0.034, 0.036)), cuts: [inter(grow(sphere(0.047), 0.005), plane([0, 0, 1], 0.012)), inter(at(cyl(0.056, 0.05), [0, 0.03, -0.03]), plane([0, 0, 1], 0.018)), ...(L ? [wrap([[1.0, -0.13], [1.6, -0.11], [2.3, -0.15], [2.2, -0.23], [1.7, -0.27], [1.1, -0.2]], 0.056, 0.02, 0.3, 41, 0.006, 0.024)] : [wrap([[-2.2, -0.0], [-1.7, -0.1], [-1.2, -0.08], [-0.9, 0.02]], 0.06, 0.025, 0.3, 42, 0.006, 0.02)])],
    box: [[-0.1, -0.41, -0.11], [0.1, 0.1, 0.11]], h: 0.0042, tris: 1650, sherds: 2, paint: look({ seed: seed + 12, dip: (b, a) => b.y + 0.15 + ds(a) + 0.03 * Math.cos(a) }),
  });
  add({ name: 'goldShin' + n, bone: 'shin' + n, group: 'gold', order: L ? 7 : 8, solid: bead(shin, L ? [[0.05, -0.13, 0.01], [0.03, -0.1, 0.05], [-0.01, -0.14, 0.065], [-0.04, -0.19, 0.03], [-0.045, -0.24, -0.01]] : [[-0.045, -0.08, 0.03], [-0.01, -0.13, 0.06], [0.03, -0.2, 0.04], [0.02, -0.27, 0.035]], 0.0045, 6, 0.004, 60 + s), box: [[-0.09, -0.3, -0.08], [0.09, -0.03, 0.1]], h: 0.0027, tris: 340, paint: goldPaint });
  // Foot: a pointed ceramic slipper on a turned foot-ring.
  const foot0 = blend(0.035, at(ellipsoid(0.04, 0.05, 0.052), [0, -0.036, -0.022]), cone([0, -0.046, 0.0], [0.004 * s, -0.062, 0.12], 0.044, 0.026), cone([0.004 * s, -0.062, 0.11], [0.0, -0.058, 0.178], 0.026, 0.009), at(ellipsoid(0.045, 0.02, 0.09), [0.002 * s, -0.066, 0.05]));
  const foot: Sdf = (x, y, z) => { let d = smax(foot0(x, y, z), -y - 0.081, 0.012); if (Math.abs(d) < 0.03) d += 0.004 * smooth(0.008, 0.002, Math.abs(z - 0.075 + 0.6 * (y + 0.06))) - 0.004 * smooth(0.006, 0.002, Math.abs(y + 0.068)); return smin(d, Math.sqrt(x * x + y * y + z * z) - 0.034, 0.01); };
  add({ name: 'foot' + n, solid: foot, box: [[-0.07, -0.095, -0.1], [0.07, 0.045, 0.2]], h: 0.0038, tris: 850, paint: look({ seed: seed + 15, body: rgb('#c9a884'), speck: 0.9, recess: rgb('#5a3a26') }) });
}

// ---------- Sherdblade: a crescent of a plate that was once two metres wide ----------
{
  // Weapon space: +y to the tip, +z the cutting edge, x through the thickness. Plate centre sits behind the edge.
  const R = 0.98, cy = 0.83, cz = -0.76, arc = (a: number, r = R): P2 => [cz + Math.cos(a) * r, cy + Math.sin(a) * r];
  const outer: P2[] = Array.from({ length: 26 }, (_, i) => arc(-0.735 + i / 25 * 1.515)), broken: P2[] = [[-0.085, 1.45], [-0.105, 1.36], [-0.07, 1.27], [-0.115, 1.16], [-0.135, 1.03], [-0.085, 0.95], [-0.13, 0.84], [-0.16, 0.7], [-0.122, 0.6], [-0.145, 0.48], [-0.11, 0.37], [-0.078, 0.3], [-0.062, 0.22], [-0.045, 0.165]];
  const f = poly([...outer, ...jag(broken, 0.009, 0.035, 8, true)]), rad = (y: number, z: number) => Math.hypot(z - cz, y - cy);
  const blade: Sdf = (x, y, z) => {
    const r = rad(y, z), dish = 0.05 * ((r - 0.72) / 0.26) ** 2 - 0.012, X = x - dish + 0.012;
    let half = 0.0205 - 0.004 * smooth(0.7, 0.9, r); half += 0.006 * smooth(0.018, 0.008, Math.abs(r - 0.93)); // the plate's rolled rim, then a ground edge
    half = Math.min(half, 0.0025 + (R - r) * 0.42) - 0.003 * smooth(0.008, 0.002, Math.abs(r - 0.885)) - 0.003 * smooth(0.008, 0.002, Math.abs(r - 0.76));
    const ring = X < 0 ? 0.013 * smooth(0.02, 0.011, Math.abs(r - 0.7)) : 0; // foot ring on the back
    return smax(f(z, y), (Math.abs(X) - half - ring) * 0.85, 0.006);
  };
  const chips = [[0.215, 0.98, 0.026], [0.155, 1.19, 0.018], [0.2, 0.62, 0.02], [0.12, 0.36, 0.017]].map(([z, y, r]) => at(rough(sphere(r!), 0.006, (a, b, c) => noise(a * 60, b * 60, c * 60)), [0.012, y!, z! + 0.008]));
  const glazed: Sdf = (x, y, z) => Math.min(-f(z, y) - 0.006, 0.958 - rad(y, z)); // the painted face; ground edge and breaks stay raw
  const facePaint: Paint = b => {
    const fine = noise(b.x * 80, b.y * 80, b.z * 80), big = fbm(b.x * 6, b.y * 6, b.z * 6, 3), in_ = b.side ? b.side > 0 : glazed(b.x, b.y, b.z) > 0; b.ao = Math.max(b.ao, 0.45);
    if (in_) { set(b, rgb('#ece2cd')); tint(b, 1 + big * 0.1); set(b, rgb('#8a6a44'), smooth(0.85, 0.4, b.ao) * 0.5); b.glaze = 1; b.rough = 0.16; }
    else if (rad(b.y, b.z) > 0.95) { set(b, rgb('#f6ead2')); b.rough = 0.42; }
    else { set(b, rgb('#d9b184')); tint(b, 0.92 + 0.15 * fine + 0.15 * big); b.rough = 0.95; }
  }; facePaint.dip = glazed;
  add({ name: 'blade', bone: 'weapon', group: 'blade', solid: chips.reduce((a, c) => cut(a, c, 0.004), blade), box: [[-0.085, 0.12, -0.2], [0.085, 1.6, 0.26]], h: 0.0045, tris: 3100, sherds: 4, paint: facePaint });
  const on = (y: number, z: number, side = 1): P3 => [side * 0.03, y, z];
  add({ name: 'goldBlade', bone: 'weapon', group: 'gold', order: 0, solid: union(
    bead(blade, [on(1.3, -0.02), on(1.22, 0.03), on(1.13, 0.02), on(1.04, 0.08), on(0.97, 0.13), on(0.9, 0.2)], 0.0075, 6, 0.007, 71), bead(blade, [on(1.13, 0.02), on(1.05, -0.03), on(1.02, -0.09)], 0.006, 5, 0.006, 72), bead(blade, [on(0.72, -0.13), on(0.66, -0.05), on(0.7, 0.03), on(0.62, 0.09), on(0.56, 0.17)], 0.0075, 6, 0.007, 73), bead(blade, [on(0.66, -0.05), on(0.55, -0.02), on(0.47, 0.03), on(0.42, 0.1)], 0.0062, 5, 0.006, 74),
    bead(blade, [on(1.3, -0.02, -1), on(1.2, 0.04, -1), on(1.1, 0.03, -1), on(0.99, 0.11, -1), on(0.9, 0.2, -1)], 0.0072, 6, 0.007, 75), bead(blade, [on(0.72, -0.13, -1), on(0.64, -0.04, -1), on(0.6, 0.07, -1), on(0.55, 0.17, -1)], 0.0072, 6, 0.007, 76)), box: [[-0.06, 0.35, -0.18], [0.08, 1.4, 0.26]], h: 0.0036, tris: 1400, paint: goldPaint });
  // Lashings: gold wire wound round blade and tang.
  const wind: Sdf[] = [[0.2, 0], [0.222, 0.1], [0.246, -0.06], [0.27, 0.05], [0.33, 0.16], [0.35, 0.1]].map(([y, t], i) => at((x, yy, z) => { const q = Math.hypot(Math.max(Math.abs(z) - (i > 3 ? 0.078 : 0.045), 0), Math.abs(x)) - (i > 3 ? 0.034 : 0.036); return Math.hypot(q, yy) - 0.0085; }, [0.004, y!, i > 3 ? 0.022 : 0.012], [t!, 0, 0.1 * (i % 2 ? 1 : -1)]));
  add({ name: 'goldLash', bone: 'weapon', group: 'gold', order: 0, solid: union(...wind, at(torus(0.026, 0.008), [0, -0.255, 0]), at(torus(0.023, 0.006), [0, 0.118, 0])), box: [[-0.06, -0.28, -0.14], [0.06, 0.4, 0.17]], h: 0.0034, tris: 1150, paint: goldPaint });
  const grip = (x: number, y: number, z: number) => { const a = Math.atan2(x, z); return Math.hypot(x, z) - 0.0195 - 0.0022 * Math.sin(y * 210 + a) + 0.0; };
  const tang = blend(0.014, (x, y, z) => smax(grip(x, y, z), Math.abs(y + 0.07) - 0.185, 0.006), at(box(0.0215, 0.125, 0.03, 0.01), [0, 0.235, 0.004]), at(sphere(0.029), [0, -0.268, 0]));
  add({ name: 'tang', bone: 'weapon', group: 'body', solid: tang, box: [[-0.05, -0.31, -0.06], [0.05, 0.38, 0.06]], h: 0.0036, tris: 850, paint: b => (b.y < 0.11 && b.y > -0.245 ? wood : iron)(b) });
}
export { segs as HERO_SEGS }; void clamp; void extrude; void displace;
