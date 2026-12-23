// The conewarden: three pyrometric cones still standing in their pat of clay, grown into a watchman. Cones are how a potter knows a kiln
// has had enough: they bend. This one knows it too.
import type { Seg } from './mesher.ts';
import { drips, rgb, set, tint, type Look, type RGB } from './paint.ts';
import { at, blend, clamp, cone, curve3, ellipsoid, fbm, mix, smooth, sphere, torus, tube, union, wrap, type P3, type Sdf } from './sdf.ts';
import { pot } from './fused.ts';

export const CONEWARDEN_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { CONEWARDEN_SEGS.push(...s); };
const CLAY: Look = { body: rgb('#8f6f5c'), recess: rgb('#3d2a26'), edge: rgb('#e0bc94'), inside: rgb('#5a2614'), glaze: rgb('#57525e'), thin: rgb('#a58f7e'), pool: rgb('#26222e'), fire: 1, mottle: 0.25, rough: 0.8 };

// ---------- Robe: a thrown bell with folds pulled into it ----------
{
  const R = (y: number) => { const t = clamp((0.44 - y) / 0.92); return 0.2 + 0.36 * t ** 1.5 + 0.05 * smooth(0.85, 1, t); }, fold = (a: number, t: number) => 1 + t * (0.085 * Math.cos(a * 7 + 0.5) + 0.03 * Math.cos(a * 13 + 2));
  const bell: Sdf = (x, y, z) => { const a = Math.atan2(x, z), t = clamp((0.44 - y) / 0.92), r = Math.hypot(x, z * 1.12); return Math.max((r - R(clamp(y, -0.48, 0.44)) * fold(a, t)) * 0.8, y - 0.47, -y - 0.47); }, dk = drips(21, 9, 0.24, 0.17);
  add(pot({ name: 'robe', bone: 'robe', solid: blend(0.04, bell, at(torus(0.215, 0.045), [0, 0.42, 0])), wall: 0.04, cuts: [at(ellipsoid(0.5, 0.02, 0.5), [0, -0.49, 0]), wrap([[0.25, -0.6], [0.35, -0.2], [0.5, -0.05], [0.62, -0.22], [0.75, -0.6]], 0.5, 0.2, 1, 3, 0.014, 0.05), wrap([[-1.3, -0.6], [-1.2, -0.3], [-0.95, -0.33], [-0.85, -0.6]], 0.5, 0.2, 1, 6, 0.014, 0.05), wrap([[2.7, -0.6], [2.9, -0.24], [3.2, -0.3], [3.4, -0.6]], 0.5, 0.2, 1, 9, 0.014, 0.05)], box: [[-0.7, -0.5, -0.66], [0.7, 0.5, 0.66]], h: 0.0165, tris: 2300, cap: 1.6e-6, sherds: 5, look: { ...CLAY, seed: 1, dip: (b, a) => b.y + 0.02 + dk(a) } }));
}
// ---------- The pat: a slab across the shoulders with thumb prints along its edge ----------
{ const slab: Sdf = blend(0.05, at(ellipsoid(0.46, 0.14, 0.22), [0, 0, 0]), at(ellipsoid(0.17, 0.12, 0.17), [0.27, 0.02, -0.01]), at(ellipsoid(0.17, 0.12, 0.17), [-0.27, 0.02, -0.01])), thumbs = union(...[-0.33, -0.2, -0.07, 0.07, 0.2, 0.33].map(x => at(sphere(0.055), [x, 0.0, 0.235 - x * x * 0.55])));
  add(pot({ name: 'chest', bone: 'chest', solid: (x, y, z) => -blend(0.02, (a, b, c) => -slab(a, b, c), thumbs)(x, y, z), box: [[-0.52, -0.2, -0.27], [0.52, 0.2, 0.27]], h: 0.0125, tris: 1000, cap: 1.4e-6, sherds: 3, look: { ...CLAY, seed: 2, body: rgb('#7c5a48') } })); }

// ---------- Cones: three-sided, straight as soldiers ----------
/** One length of a cone from y = 0 to `len`; radii at both ends. The front is a flat face. Ends are domed so a bent joint stays closed. */
const bar = (len: number, r0: number, r1: number): Sdf => (x, y, z) => { const t = clamp(y / len), r = mix(r0, r1, t), k = 0.35 * r, q = r - k, a = z, b = -0.5 * z + 0.866 * x, c = -0.5 * z - 0.866 * x, m = Math.max(a, b, c) - q * 0.62, o = y < 0 ? -y : y > len ? y - len : 0; return Math.hypot(Math.max(m, 0), o) + Math.min(m, 0) - k; };
const TONES: RGB[] = [rgb('#cdb795'), rgb('#b98472'), rgb('#a8a08e')];
const length = (name: string, len: number, r0: number, r1: number, tone: number, tris: number, extra: Partial<Parameters<typeof pot>[0]> = {}, seam = true) => {
  const f = bar(len, r0, r1), solid: Sdf = seam ? blend(0.018, f, at(torus(r0 * 0.72, r0 * 0.17), [0, 0.005, 0])) : f;
  add(pot({ name, bone: name, solid, box: [[-r0 * 1.35, -r0 * 0.75, -r0 * 1.35], [r0 * 1.35, len + r1 * 0.75 + 0.01, r0 * 1.35]], h: 0.0098, tris, cap: 1e-6, look: { ...CLAY, seed: 5 + tone, fire: 0, body: TONES[tone]!, recess: rgb('#5a4336'), mottle: 0.16 }, after: b => { const n = fbm(b.x * 9, b.y * 9 + tone, b.z * 9, 3); tint(b, 0.95 + 0.25 * n); if (seam) set(b, rgb('#4b3646'), smooth(0.055, 0.02, Math.abs(b.y)) * 0.75); }, ...extra }));
};
{ // The middle cone has the face: two slots and a stamped number for a mouth.
  const slot = (s: number) => at(ellipsoid(0.034, 0.06, 0.09), [0.062 * s, 0.25, 0.13], [0, 0, 0.42 * s]), stamp = union(...[-0.045, 0, 0.045].map(x => cone([x, 0.07, 0.135], [x * 0.9, 0.13, 0.13], 0.011)));
  length('mA', 0.4, 0.2, 0.155, 0, 900, { wall: 0.035, cuts: [slot(1), slot(-1), stamp], look: { ...CLAY, seed: 5, fire: 1, body: TONES[0]!, recess: rgb('#5a4336'), mottle: 0.16 }, sherds: 2 }, false);
  add({ name: 'gaze', bone: 'mA', group: 'body', solid: union(...[1, -1].map(s => at(sphere(0.043), [0.06 * s, 0.25, 0.085]))), box: [[-0.12, 0.19, 0.03], [0.12, 0.31, 0.14]], h: 0.0085, tris: 90, cap: 6e-7, paint: b => { set(b, rgb('#ffc070')); b.rough = 0.3; b.ao = 1; b.fire = 1; } });
  length('mB', 0.36, 0.153, 0.1, 0, 420); length('mC', 0.36, 0.1, 0.035, 0, 300);
  length('lA', 0.32, 0.135, 0.09, 1, 360, {}, false); length('lB', 0.33, 0.09, 0.03, 1, 280); length('rA', 0.32, 0.135, 0.09, 2, 360, {}, false); length('rB', 0.33, 0.09, 0.03, 2, 280);
}
// ---------- Arms: thin, with sleeves like funnels ----------
for (const s of [1, -1] as const) {
  const n = s > 0 ? 'L' : 'R'; add(pot({ name: 'up' + n, bone: 'up' + n, solid: cone([0, 0.02, 0], [0, -0.28, 0], 0.085, 0.06), box: [[-0.11, -0.36, -0.11], [0.11, 0.12, 0.11]], h: 0.0105, tris: 110, cap: 1.5e-6, look: { ...CLAY, seed: 12 + s, dip: () => 1 } }));
  const funnel: Sdf = (x, y, z) => { const t = clamp(-y / 0.27), r = Math.hypot(x, z), R0 = 0.062 + 0.115 * t ** 1.6; return Math.max((r - R0 * (1 + 0.08 * t * Math.cos(Math.atan2(x, z) * 5))) * 0.85, y - 0.05, -y - 0.27); };
  add(pot({ name: 'fore' + n, bone: 'fore' + n, solid: funnel, cuts: [at(ellipsoid(0.13, 0.12, 0.13), [0, -0.32, 0])], extra: cone([0, -0.1, 0], [0, -0.3, 0], 0.036, 0.03), box: [[-0.21, -0.34, -0.21], [0.21, 0.07, 0.21]], h: 0.0098, tris: 420, cap: 1.2e-6, sherds: 2, look: { ...CLAY, seed: 14 + s, dip: b => b.y + 0.16 + 0.02 * Math.sin(Math.atan2(b.x, b.z) * 4) } }));
  const finger = (x: number, z: number, l: number) => tube(curve3([[x * 0.5, -0.04, z * 0.5], [x, -0.1, z], [x * 1.15, -0.1 - l * 0.55, z + 0.03], [x * 0.9, -0.1 - l, z + 0.06]] as P3[], 3), t => 0.024 - 0.009 * t);
  add(pot({ name: 'hand' + n, bone: 'hand' + n, solid: blend(0.02, at(ellipsoid(0.05, 0.075, 0.036), [0, -0.05, 0]), finger(-0.045, 0, 0.14), finger(0.0, 0.01, 0.17), finger(0.045, 0, 0.14), finger(0.05 * -s, 0.05, 0.07)), box: [[-0.11, -0.31, -0.06], [0.11, 0.05, 0.16]], h: 0.0085, tris: 260, cap: 8e-7, look: { ...CLAY, seed: 16 + s, body: rgb('#a98468') } }));
}
