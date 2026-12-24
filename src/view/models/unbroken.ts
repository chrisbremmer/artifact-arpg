// The Unbroken: white porcelain without a flaw. Everything on it is round, even and finished, which is what is wrong with it. A
// painted face with its eyes shut, a great blue-ringed plate behind the head, a long drop where the legs would be, and a blade as
// clean as a brush stroke. The fire of the kiln is behind the face. Bone-local coordinates, faces +z, its left is +x.
import type { Brush, Paint, Seg } from './mesher.ts';
import { rgb, set, tint } from './paint.ts';
import { at, blend, clamp, cone, curve3, cut, ellipsoid, fbm, inter, lathe, noise, poly, smooth, sphere, spline, torus, tube, union, type P2, type P3, type Sdf } from './sdf.ts';

export const UNBROKEN_SEGS: Seg[] = [];
const add = (...s: (Omit<Seg, 'group'>)[]) => { for (const q of s) UNBROKEN_SEGS.push({ group: 'body', ...q }); };

// ---------- Porcelain ----------
const WHITE = rgb('#dfe2e6'), SHADE = rgb('#7d8aa4'), COBALT = rgb('#233f94'), WASH = rgb('#7f95cc');
/** `ink` is the painter's brush: how many metres inside a stroke this is. The mesh is cut along its edge, so lines stay crisp. */
const china = (ink?: Sdf, o: { hot?: (b: Brush) => number } = {}): Paint => {
  const paint: Paint = b => {
    set(b, WHITE); tint(b, 1 + 0.05 * fbm(b.x * 3, b.y * 3, b.z * 3, 2)); set(b, SHADE, clamp(smooth(0.85, 0.25, b.ao) * 0.75 + smooth(0, -0.5, b.curv) * 0.35));
    let k = ink ? ink(b.x, b.y, b.z) : -1; if (b.side) k = b.side > 0 ? Math.max(k, 1e-4) : Math.min(k, -1e-4); if (k > 0) { set(b, COBALT); set(b, WASH, 0.35 * smooth(0.004, 0, k) + 0.25 * smooth(0, 0.4, noise(b.x * 9, b.y * 9, b.z * 9))); }
    b.rough = 0.1; b.glaze = 1; b.fire = o.hot ? clamp(o.hot(b)) : 0;
  };
  if (ink) paint.dip = ink; return paint;
};
const NO = -0.05;
/** Inside a stroke of half-width w. */
const line = (v: number, w: number) => w - Math.abs(v);
const any = (...v: number[]) => Math.max(NO, ...v);
/** Fluted like a column: n shallow scoops round the axis. */
const flute = (f: Sdf, n: number, amp: (y: number) => number): Sdf => (x, y, z) => { const d = f(x, y, z); return d > 0.12 ? d : d + amp(y) * (1 - Math.abs(Math.sin(Math.atan2(x, z) * n / 2))) ** 1.5; };

// ---------- Trunk ----------
{
  const drop = lathe([[0.012, -1.04, 1], [0.035, -0.96], [0.1, -0.78], [0.235, -0.5], [0.375, -0.24], [0.4, -0.06], [0.3, 0.08], [0.2, 0.16], [0.19, 0.2, 1]] as P2[], 1, 0.86), petals: Sdf = (x, y, z) => { // eight tassets laid over the hip like the calyx of a flower
    const a = Math.atan2(x, z / 0.86), r = Math.hypot(x, z / 0.86), u = Math.abs(((a * 8 / 6.28319) % 1 + 1) % 1 - 0.5) * 2, len = 0.46 * (1 - u ** 2.6), R = 0.27 + 0.34 * smooth(0.12, -0.42, y); return Math.max(Math.abs(r - R - 0.02 * (1 - u)) - 0.02, y - 0.1, 0.08 - len - y) * 0.7; };
  add({ name: 'tail', bone: 'tail', solid: union(flute(drop, 16, y => 0.022 * smooth(-1, -0.6, y) * smooth(0.12, -0.05, y)), petals), box: [[-0.72, -1.08, -0.62], [0.72, 0.22, 0.62]], h: 0.0135, tris: 2700, cap: 7e-7, sherds: 6, chunk: 0.06, paint: china((x, y, z) => { const a = Math.atan2(x, z / 0.86), r = Math.hypot(x, z / 0.86), u = Math.abs(((a * 8 / 6.28319) % 1 + 1) % 1 - 0.5) * 2, edge = 0.08 - 0.46 * (1 - u ** 2.6); return r > 0.255 + 0.34 * smooth(0.12, -0.42, y) ? any(Math.min(line(y - edge - 0.05, 0.011) * 0.6, 0.3 - u)) : any(line(y + 0.62, 0.012), line(y + 0.67, 0.006)); }) });
  const bust = lathe([[0.19, -0.1, 1], [0.185, -0.02], [0.24, 0.14], [0.335, 0.34], [0.36, 0.48], [0.29, 0.6], [0.14, 0.67], [0.1, 0.74], [0.115, 0.8, 1]] as P2[], 1, 0.78), gorget = at(torus(0.17, 0.03), [0, 0.665, 0], [0.12, 0, 0]), heart: Sdf = at(ellipsoid(0.055, 0.075, 0.2), [0, 0.36, 0.28]);
  add({ name: 'chest', bone: 'chest', solid: cut(blend(0.03, flute(bust, 18, y => 0.014 * smooth(0, 0.1, y) * smooth(0.5, 0.36, y)), gorget), heart, 0.02), extra: at(sphere(0.06), [0, 0.36, 0.2]), box: [[-0.42, -0.12, -0.34], [0.42, 0.84, 0.36]], h: 0.011, tris: 1500, cap: 6e-7, sherds: 4, chunk: 0.05, paint: china((x, y, z) => Math.hypot(x, z) > 0.2 ? any(line(y - 0.525, 0.012), line(y - 0.557, 0.005), z > 0 ? line(Math.hypot(x, y - 0.36) - 0.115, 0.009) : NO) : NO, { hot: b => b.nz > -0.5 && Math.hypot(b.x, b.y - 0.36) < 0.062 && b.z < 0.265 ? 1 : 0 }) });
}
// ---------- The plate ----------
const RP = 0.8;
{
  const dish = lathe([[0.02, -0.035, 1], [0.3, -0.03], [0.5, -0.005], [0.66, 0.035], [0.8, 0.052], [0.805, 0.072], [0.78, 0.075], [0.64, 0.058], [0.5, 0.02], [0.3, -0.006], [0.02, -0.01, 1]] as P2[]), round: Sdf = at((x, y, z) => { const a = Math.atan2(x, z), k = 1 + 0.022 * Math.abs(Math.sin(a * 12)) * smooth(0.6, 0.8, Math.hypot(x, z)); return dish(x / k, y, z / k); }, [0, 0, 0], [Math.PI / 2, 0, 0]);
  // A ring of waves, a ring of petals, and plain white in the middle, where nobody has ever put anything.
  const ink: Sdf = (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(x, y), u = (((a * 16 / 6.28319) % 1) + 1) % 1 - 0.5, q = (r - 0.655) / 0.07; return any(line(r - 0.765, 0.012), line(r - 0.55, 0.013), line(r - 0.515, 0.005), Math.abs(q) < 1 ? (0.36 * Math.sqrt(1 - q * q) - Math.abs(u - 0.1 * q)) * 0.25 : NO, line(r - 0.3, 0.007)); }, paint = china(ink);
  add({ name: 'halo', bone: 'halo', solid: round, box: [[-0.86, -0.86, -0.1], [0.86, 0.86, 0.1]], h: 0.0125, tris: 2200, cap: 1.5e-7, paint });
  for (let i = 0; i < 6; i++) { // the same plate in pieces, each about its own middle
    const f = (i + 0.5) / 6 * 6.28319, cx = Math.sin(f) * 0.5, cy = Math.cos(f) * 0.5, w0 = -0.5 + 0.09 * Math.sin(i * 7.1), w1 = 0.5 + 0.08 * Math.sin(i * 4.3 + 1), wedge: Sdf = (x, y) => { let a = Math.atan2(x, y) - f; a -= Math.round(a / 6.28319) * 6.28319; const r = Math.hypot(x, y); return Math.max(a - w1 * 1.0472, w0 * 1.0472 - a) * Math.min(r, 0.8) + 0.018 * Math.sin(r * 23 + i) + 0.012 * noise(x * 14, y * 14, i); }, c = Math.cos(f), s = Math.sin(f);
    // Turned so that its point runs along +z when it flies: local z is outward from the plate's middle.
    const toPlate = (x: number, y: number, z: number): P3 => [cx + s * z + c * x, cy + c * z - s * x, y];
    const sh: Sdf = (x, y, z) => { const p = toPlate(x, y, z); return Math.max(round(...p), wedge(...p), 0.13 - Math.hypot(p[0], p[1])); };
    add({ name: 'p' + i, bone: 'p' + i, solid: sh, box: [[-0.5, -0.12, -0.42], [0.5, 0.12, 0.4]], h: 0.0105, tris: 300, cap: 3e-7, paint: Object.assign((b: Brush) => { const p = toPlate(b.x, b.y, b.z), q = { ...b, x: p[0], y: p[1], z: p[2] }; paint(q); Object.assign(b, { r: q.r, g: q.g, b: q.b, rough: q.rough, glaze: q.glaze, fire: 0 }); if (Math.abs(b.ny) < 0.5 && Math.hypot(p[0], p[1]) < 0.76) { set(b, rgb('#e8d8c4')); b.rough = 0.95; b.glaze = 0; } }, { dip: ((x, y, z) => ink(...toPlate(x, y, z))) as Sdf }) });
  }
}
// ---------- Head ----------
{
  const egg = blend(0.05, at(ellipsoid(0.178, 0.25, 0.195), [0, 0.2, 0]), at(ellipsoid(0.1, 0.1, 0.1), [0, 0.03, 0.05])), front: Sdf = (x, y, z) => 0.045 - z + 0.12 * (y - 0.2) ** 2, neck = cone([0, -0.1, -0.02], [0, 0.03, -0.01], 0.075, 0.085), hollow = at(ellipsoid(0.142, 0.205, 0.16), [0, 0.2, 0.0]);
  // A tall comb of petals from brow to nape, like the lip of a vase.
  const crest: Sdf = (x, y, z) => { const a = Math.atan2(x, z), r = Math.hypot(x, z), R = 0.155 + 0.16 * Math.max(0, y - 0.33), u = Math.abs(((a * 12 / 6.28319) % 1 + 1) % 1 - 0.5) * 2; return Math.max(Math.abs(r - R - 0.008 * (1 - u)) - 0.014, 0.31 - y, y - 0.44 - 0.09 * (1 - u ** 2) - 0.1 * smooth(1.2, 3, Math.abs(a))) * 0.75; };
  add({ name: 'head', bone: 'head', solid: union(cut(cut(blend(0.02, egg, neck), (x, y, z) => -Math.max(front(x, y, z), -9) , 0.006), hollow, 0.006), crest), extra: at(ellipsoid(0.1, 0.135, 0.1), [0, 0.2, 0.0]), box: [[-0.3, -0.18, -0.32], [0.3, 0.72, 0.3]], h: 0.0085, tris: 1500, cap: 4e-7, sherds: 3, chunk: 0.05, paint: china((x, y, z) => Math.hypot(x, z) > 0.12 ? any(line(y - 0.325, 0.01)) : NO, { hot: b => Math.hypot(b.x / 0.112, (b.y - 0.2) / 0.148, b.z / 0.112) < 1.03 ? 1 : 0 }) });
  // The face, in the space of its own bone. Eyes shut, brows even, a mouth like one small brush stroke.
  const o: P3 = [0, -0.2, -0.06], ridge = blend(0.02, cone([0, 0.24, 0.185], [0, 0.135, 0.215], 0.014, 0.024), at(ellipsoid(0.035, 0.012, 0.015), [0, 0.078, 0.178]), at(ellipsoid(0.028, 0.012, 0.015), [0, 0.056, 0.174])), lids = union(at(ellipsoid(0.042, 0.02, 0.02), [0.068, 0.212, 0.168]), at(ellipsoid(0.042, 0.02, 0.02), [-0.068, 0.212, 0.168]));
  const face = inter(cut(blend(0.022, egg, ridge, lids), at(ellipsoid(0.15, 0.222, 0.165), [0, 0.2, 0.0]), 0.004), front, 0.004);
  add({ name: 'face', bone: 'face', solid: at(face, o), box: [[-0.22, -0.32, -0.08], [0.22, 0.3, 0.2]], h: 0.006, tris: 1100, cap: 2e-7, sherds: 3, paint: china((X, Y, z) => { const x = Math.abs(X), y = Y + 0.2; if (z < 0.02) return NO; return any(Math.min(line(y - 0.2 - 6 * (x - 0.068) ** 2 + 0.004, 0.0055), 0.045 - Math.abs(x - 0.068)), Math.min(line(y - 0.268 + 4 * (x - 0.066) ** 2, 0.006), 0.055 - Math.abs(x - 0.066)), Math.min(line(y - 0.067, 0.0065), 0.032 - x), 0.016 - Math.hypot(X, y - 0.315)); }) });
}
// ---------- Arms ----------
for (const [S, s] of [['R', -1], ['L', 1]] as const) {
  // Each shoulder is a lidded jar, knob and all.
  const jar = lathe([[0.02, -0.2, 1], [0.14, -0.17], [0.215, -0.04], [0.205, 0.07], [0.17, 0.12], [0.18, 0.135], [0.13, 0.19], [0.045, 0.215], [0.04, 0.24], [0.05, 0.265], [0.02, 0.29, 1]] as P2[]), arm = cone([0, -0.05, 0], [0, -0.47, 0], 0.072, 0.058);
  add({ name: 'arm' + S, bone: 'arm' + S, solid: union(at(jar, [s * 0.05, 0.03, 0], [0, 0, -s * 0.42]), arm, at(sphere(0.074), [0, -0.5, 0])), box: [[-0.34, -0.59, -0.26], [0.34, 0.4, 0.26]], h: 0.0115, tris: 1000, cap: 6e-7, sherds: 3, chunk: 0.05, paint: china((x, y, z) => { const X = x - s * 0.05, Y = y - 0.03, c = Math.cos(0.42), q = -s * Math.sin(0.42), v = -q * X + c * Y; return Math.hypot(X, Y, z) > 0.13 && y > -0.22 ? any(line(v - 0.02, 0.011), line(v + 0.018, 0.005)) : any(line(y + 0.4, 0.01)); }) });
  add({ name: 'fore' + S, bone: 'fore' + S, solid: blend(0.015, lathe([[0.04, -0.47, 1], [0.05, -0.42], [0.078, -0.26], [0.088, -0.14], [0.06, -0.03], [0.045, 0.01, 1]] as P2[]), at(torus(0.062, 0.014), [0, -0.425, 0])), box: [[-0.12, -0.5, -0.12], [0.12, 0.05, 0.12]], h: 0.0085, tris: 420, cap: 3e-7, sherds: 2, chunk: 0.04, paint: china((_x, y) => any(line(y + 0.36, 0.01), line(y + 0.335, 0.004), line(y + 0.08, 0.008))) });
  const grip = s < 0, F = [-0.036, -0.012, 0.013, 0.037], finger = (x: number, i: number): Sdf => tube(curve3(grip ? [[x, -0.075, 0.03], [x, -0.14, 0.05], [x, -0.155, -0.015], [x, -0.1, -0.03]] : [[x, -0.08, 0], [x * 1.4, -0.16, 0.025], [x * 1.7, -0.225 + 0.02 * Math.abs(i - 1.4), 0.045]], 4), t => 0.021 - 0.006 * t);
  add({ name: 'hand' + S, bone: 'hand' + S, solid: blend(0.015, cone([0, 0.01, 0], [0, -0.075, 0], 0.044, 0.052), ...F.map(finger), tube(curve3([[-s * 0.03, -0.03, 0.02], [-s * 0.07, -0.08, 0.05], [grip ? 0 : -s * 0.08, -0.13, 0.07]], 4), t => 0.023 - 0.007 * t)), box: [[-0.14, -0.28, -0.08], [0.14, 0.07, 0.13]], h: 0.0065, tris: 480, cap: 3e-7, paint: china() });
}
{
  // One long leaf of porcelain, thin enough to see the fire through, with a line of blue down the middle.
  const leaf = spline([[-0.035, 0.16, 1], [-0.075, 0.34], [-0.1, 0.75], [-0.085, 1.25], [-0.045, 1.68], [0, 1.95, 1], [0.05, 1.66], [0.082, 1.25], [0.092, 0.75], [0.07, 0.34], [0.035, 0.16, 1]], 8, false), flat = poly(leaf), blade: Sdf = (x, y, z) => { const d = flat(y, z); return Math.max(d, Math.abs(x) - 0.006 - 0.024 * smooth(0, 0.085, -d)) * 0.8; };
  const hilt = blend(0.012, cone([0, 0, -0.3], [0, 0, 0.17], 0.024, 0.027), at(sphere(0.042), [0, 0, -0.32])), guard = at(lathe([[0.02, -0.02, 1], [0.09, -0.012], [0.13, 0.012], [0.12, 0.024], [0.02, 0.02, 1]] as P2[]), [0, 0, 0.15], [Math.PI / 2, 0, 0]);
  add({ name: 'blade', bone: 'blade', solid: union(blade, hilt, guard), box: [[-0.16, -0.16, -0.38], [0.16, 0.16, 1.98]], h: 0.0095, tris: 900, cap: 3e-7, sherds: 4, chunk: 0.03, paint: china((x, y, z) => z > 0.2 ? any(Math.min(line(y, 0.013 * smooth(1.85, 1.2, z) + 0.002), 1.8 - z)) : any(line(Math.hypot(x, y) - 0.1, 0.01))) });
}
