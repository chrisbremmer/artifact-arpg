// The cinderling: a potter's hand, broken off at the wrist, that would not let go of a live coal. It runs on two fingers and keeps
// the other digits shut over the fire. Swarm size, so every triangle sits where the camera looks: knuckles, tips and the coal.
import type { Paint, Seg } from './mesher.ts';
import { rgb, set, tint, type Look } from './paint.ts';
import { at, blend, cone, cyl, ellipsoid, fbm, noise, smooth, sphere, worley, wrap, type Sdf } from './sdf.ts';
import { pot } from './fused.ts';

export const CINDERLING_SEGS: Seg[] = [];
const CLAY: Look = { body: rgb('#96604c'), recess: rgb('#4a2018'), edge: rgb('#e6b48a'), inside: rgb('#5a2414'), glaze: rgb('#2e2226'), thin: rgb('#7a4a38'), pool: rgb('#140e12'), fire: 1, mottle: 0.25, rough: 0.8 };
/** Fingers scorched black from the tip down. */
const soot = (len: number, up: boolean) => (b: { y: number; x: number; z: number }) => (up ? b.y - len * 0.42 : -b.y - len * 0.5) + 0.012 * noise(b.x * 40, b.y * 20, b.z * 40);

const cup: Sdf = blend(0.05, ellipsoid(0.185, 0.14, 0.175), at(ellipsoid(0.1, 0.08, 0.09), [0, 0.02, -0.11]), at(sphere(0.06), [0.1, -0.06, 0.03]), at(sphere(0.06), [-0.1, -0.06, 0.03]));
CINDERLING_SEGS.push(pot({
  name: 'palm', bone: 'palm', solid: cup, cuts: [at(ellipsoid(0.145, 0.15, 0.14), [0, 0.13, 0.015]), wrap([[-0.5, 0.06], [-0.1, 0.0], [0.25, 0.05], [0.3, 0.2], [-0.6, 0.2]], 0.17, 0.06, 0.4, 3, 0.006, 0.03)],
  box: [[-0.21, -0.17, -0.22], [0.21, 0.16, 0.2]], h: 0.0085, tris: 520, sherds: 2, cap: 6e-7, look: { ...CLAY, seed: 1 },
  after: b => { const d = Math.hypot(b.x / 0.145, (b.y - 0.13) / 0.15, (b.z - 0.015) / 0.14); const k = smooth(1.14, 1.0, d); if (k > 0) { set(b, rgb('#7a2a12'), k); b.glaze = 0; b.fire = 0.75 * k * smooth(0.12, -0.02, b.y); } },
}));
// The wrist: thrown like a vase neck, with a glazed cuff and a snapped end.
{ const neck = blend(0.02, cone([0, 0, 0], [0, 0.17, 0], 0.085, 0.066), at(cyl(0.092, 0.022, 0.02), [0, 0.09, 0])); CINDERLING_SEGS.push(pot({
  name: 'stump', bone: 'stump', rot: [-1.15, 0, 0], solid: neck, wall: 0.02, cuts: [wrap([[-3.2, 0.15], [-2.2, 0.19], [-1.3, 0.12], [-0.4, 0.2], [0.5, 0.13], [1.6, 0.17], [2.5, 0.1], [3.2, 0.15], [3.2, 0.4], [-3.2, 0.4]], 0.07, 0, 0.3, 4, 0.006, 0.03)],
  box: [[-0.11, -0.1, -0.11], [0.11, 0.25, 0.11]], h: 0.0075, tris: 200, cap: 6e-7, look: { ...CLAY, seed: 2, glaze: rgb('#55707e'), thin: rgb('#b9a070'), pool: rgb('#1c2e3a'), dip: b => 0.034 - Math.abs(b.y - 0.092) } })); }
// Curled digits. Bones run up; the pad side faces +z.
for (const [n, m, a, c, r] of [['f0', 'g0', 0.16, 0.15, 0.047], ['f1', 'g1', 0.18, 0.165, 0.052], ['f2', 'g2', 0.155, 0.14, 0.045], ['th', 'ti', 0.12, 0.13, 0.054]] as const) {
  const box = (l: number): [[number, number, number], [number, number, number]] => [[-r * 1.5, -r * 1.5, -r * 1.6], [r * 1.5, l + r * 1.4, r * 1.6]];
  CINDERLING_SEGS.push(pot({ name: n, bone: n, solid: blend(0.02, cone([0, 0, 0], [0, a, 0], r * 1.05, r * 0.88), at(sphere(r * 1.1), [0, a, -r * 0.15])), box: box(a), h: 0.0065, tris: 100, cap: 6e-7, look: { ...CLAY, seed: 3 + r * 100 } }));
  CINDERLING_SEGS.push(pot({ name: m, bone: m, solid: blend(0.015, cone([0, 0, 0], [0, c - r * 0.6, 0.012], r * 0.92, r * 0.7)), box: box(c), h: 0.0065, tris: 90, cap: 6e-7, look: { ...CLAY, seed: 4 + r * 100, dip: soot(c, true) } }));
}
for (const s of ['L', 'R'] as const) {
  CINDERLING_SEGS.push(pot({ name: 'leg' + s, bone: 'leg' + s, solid: blend(0.02, cone([0, 0, 0], [0, -0.17, 0], 0.06, 0.046), at(sphere(0.054), [0, -0.17, 0.008])), box: [[-0.08, -0.24, -0.08], [0.08, 0.08, 0.08]], h: 0.0068, tris: 100, cap: 6e-7, look: { ...CLAY, seed: 6 } }));
  CINDERLING_SEGS.push(pot({ name: 'shin' + s, bone: 'shin' + s, solid: blend(0.02, cone([0, 0, 0], [0, -0.15, 0], 0.047, 0.036), at(ellipsoid(0.042, 0.03, 0.05), [0, -0.158, 0.012])), box: [[-0.07, -0.21, -0.07], [0.07, 0.07, 0.09]], h: 0.0065, tris: 100, cap: 6e-7, look: { ...CLAY, seed: 7, dip: soot(0.17, false) } }));
}
// The coal: black crust over something white hot.
const crust: Paint = b => { const c = worley(b.x * 15, b.y * 15, b.z * 15), n = fbm(b.x * 20, b.y * 20, b.z * 20, 3), hot = smooth(0.52, 0.8, c + n * 0.35); set(b, rgb('#1b1210')); tint(b, 1 + n); set(b, rgb('#ff9a4a'), hot); b.rough = 0.8; b.glaze = 0; b.ao = 1; b.fire = 0.25 + 0.75 * hot; };
CINDERLING_SEGS.push({ name: 'coal', bone: 'coal', group: 'body', solid: (x, y, z) => { const d = Math.hypot(x, y, z) - 0.118; return d > 0.05 ? d : d + 0.016 * noise(x * 14, y * 14, z * 14) + 0.012 * smooth(0.45, 0.8, worley(x * 15, y * 15, z * 15)); }, box: [[-0.15, -0.15, -0.15], [0.15, 0.15, 0.15]], h: 0.0065, tris: 420, cap: 6e-7, paint: crust });
