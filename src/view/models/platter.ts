// The platter: a feast dish nobody came for. A porter of leftover pots carries it like a shield, and when it is angry it tucks itself
// in behind and rolls. The dish is thrown about y and turned to face +z.
import type { Brush, Seg } from './mesher.ts';
import { drips, rgb, set, tint, type Look } from './paint.ts';
import { at, blend, cone, curve3, cyl, ellipsoid, lathe, noise, smooth, sphere, torus, tube, union, wrap, type P2, type Sdf } from './sdf.ts';
import { pot } from './fused.ts';

export const PLATTER_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { PLATTER_SEGS.push(...s); };
const CLAY: Look = { body: rgb('#8f5a44'), recess: rgb('#452318'), edge: rgb('#e2b48a'), inside: rgb('#5a2614'), glaze: rgb('#cdbf9f'), thin: rgb('#a5774c'), pool: rgb('#8a7a5e'), fire: 1, mottle: 0.22, rough: 0.78 }, PLUM = rgb('#6b2650'), GREEN = rgb('#2f6a48');

const dish0 = lathe([[0.02, -0.035, 1], [0.3, -0.035], [0.335, -0.1], [0.385, -0.1], [0.41, -0.03], [0.62, 0.02], [0.78, 0.105], [0.815, 0.135], [0.8, 0.155], [0.77, 0.15], [0.62, 0.075], [0.42, 0.018], [0.02, 0.012, 1]] as [number, number, number][]), dish: Sdf = (x, y, z) => { const d = dish0(x, y, z); return Math.abs(d) > 0.05 ? d : d + 0.009 * noise(x * 3, y * 3, z * 3); };
/** Bites out of the rim, uneven so that a turning plate can be seen to turn. */
const bites = [wrap([[0.5, -0.2], [0.62, 0.3], [0.95, 0.3], [1.0, -0.2]], 0.8, 0.66, 2, 3, 0.012, 0.05), wrap([[2.75, -0.2], [2.8, 0.3], [2.98, 0.3], [2.95, -0.2]], 0.8, 0.71, 2, 5, 0.012, 0.05), wrap([[-2.0, -0.2], [-1.95, 0.3], [-1.5, 0.3], [-1.45, -0.2]], 0.8, 0.7, 2, 8, 0.012, 0.05)];
/** The painted flower. The mesh is cut along its outline, so it stays crisp at any density. */
const flower = (x: number, z: number) => { const r = Math.hypot(x, z), a = Math.atan2(x, z); return Math.max(0.36 + 0.2 * Math.abs(Math.cos(a * 3)) ** 0.7 - r, 0.032 - Math.abs(r - 0.7)); };
const painted = (b: Brush) => {
  if (b.skin === 'edge') return; const r = Math.hypot(b.x, b.z);
  if (b.ny < 0.1) { set(b, rgb('#3a3f56')); tint(b, 0.85 + 0.3 * noise(b.x * 7, b.y * 7, b.z * 7)); b.glaze = 1; b.rough = 0.25; return; }
  const on = b.side ? b.side > 0 : flower(b.x, b.z) > 0, n = noise(b.x * 9, b.y * 9, b.z * 9); set(b, on ? PLUM : rgb('#cdbf9f')); tint(b, 0.92 + 0.22 * n); if (on && r < 0.4) set(b, rgb('#3a1730'), smooth(0.4, 0.24, r)); if (b.curv > 0.35 && r > 0.76) set(b, rgb('#a06a42'), 0.85); b.glaze = 1; b.rough = 0.18;
};
add(pot({ name: 'plate', bone: 'plate', rot: [Math.PI / 2, 0, 0], solid: dish, cuts: bites, box: [[-0.84, -0.12, -0.84], [0.84, 0.18, 0.84]], h: 0.0145, tris: 2300, cap: 8e-7, sherds: 6, look: { ...CLAY, seed: 1, dip: b => flower(b.x, b.z) }, after: painted }));
// One eye, under an upturned cup with a slot bitten out of it.
{ const lid = blend(0.02, at(ellipsoid(0.2, 0.2, 0.16), [0, 0, 0.02]), at(torus(0.18, 0.03), [0, 0, -0.02], [Math.PI / 2, 0, 0])); add(pot({ name: 'eye', bone: 'eye', solid: lid, wall: 0.03, cuts: [at(ellipsoid(0.15, 0.062, 0.2), [0, -0.015, 0.16], [0, 0, 0.12])], box: [[-0.23, -0.23, -0.07], [0.23, 0.23, 0.2]], h: 0.0085, tris: 420, cap: 6e-7, look: { ...CLAY, seed: 2, glaze: GREEN, thin: rgb('#a89a5a'), pool: rgb('#123022'), dip: b => b.y - 0.0 + 0.02 * Math.sin(b.x * 30) } }));
  add({ name: 'ember', bone: 'eye', group: 'body', solid: at(sphere(0.105), [0, -0.01, 0.045]), box: [[-0.12, -0.13, -0.07], [0.12, 0.11, 0.17]], h: 0.01, tris: 110, cap: 6e-7, paint: b => { const p = Math.hypot(b.x * 2.2, b.y + 0.01); set(b, rgb('#ffb466')); set(b, rgb('#1a0c08'), smooth(0.045, 0.03, p) * (b.z > 0.08 ? 1 : 0)); b.rough = 0.2; b.glaze = 1; b.ao = 1; b.fire = 1 - smooth(0.05, 0.03, p); } }); }
// The porter: a squat jar with its mouth against the back of the dish.
{ const jar = lathe([[0.12, -0.36, 1], [0.2, -0.34], [0.29, -0.2], [0.31, -0.06], [0.26, 0.06], [0.24, 0.1, 1]]), dk = drips(9, 7, 0.14, 0.25); add(pot({ name: 'pack', bone: 'pack', rot: [Math.PI / 2, 0, 0], solid: blend(0.03, jar, at(sphere(0.12), [0.18, -0.02, 0.28]), at(sphere(0.12), [-0.18, -0.02, 0.28])), wall: 0.035, cuts: [wrap([[-0.5, -0.16], [-0.1, -0.08], [0.4, -0.18], [0.2, -0.28], [-0.3, -0.26]], 0.3, 0.1, 0.5, 4, 0.012, 0.05), wrap([[2.6, -0.2], [3.1, -0.1], [3.6, -0.2], [3.1, -0.3]], 0.3, 0.1, 0.5, 6, 0.012, 0.05)], box: [[-0.34, -0.39, -0.34], [0.34, 0.13, 0.42]], h: 0.0115, tris: 620, cap: 1.5e-6, sherds: 3, look: { ...CLAY, seed: 3, glaze: rgb('#39405a'), thin: rgb('#a98a62'), pool: rgb('#181c30'), dip: (b, a) => -b.y - 0.16 + dk(a) } })); }
// Arms reach round the back and hook three thick fingers over the rim.
for (const s of [1, -1] as const) {
  const arm = tube(curve3([[0, 0, 0], [0.25 * s, 0.07, -0.05], [0.46 * s, 0.05, 0.02], [0.6 * s, 0.0, 0.11]], 5), t => 0.066 - 0.012 * Math.sin(t * Math.PI)), f = [-0.1, 0, 0.1].map(y => blend(0.02, cone([0.58 * s, y * 0.7, 0.13], [0.665 * s, y * 1.05, 0.2], 0.045, 0.04), cone([0.665 * s, y * 1.05, 0.2], [0.6 * s, y * 1.1, 0.285], 0.04, 0.03)));
  add(pot({ name: s > 0 ? 'armL' : 'armR', bone: s > 0 ? 'armL' : 'armR', solid: blend(0.03, arm, at(sphere(0.085), [0.59 * s, 0, 0.12]), at(sphere(0.085), [0, 0, 0]), ...f), box: [[s > 0 ? -0.1 : -0.74, -0.19, -0.13], [s > 0 ? 0.74 : 0.1, 0.19, 0.33]], h: 0.0095, tris: 430, cap: 8e-7, look: { ...CLAY, seed: 5 + s, body: rgb('#a87054') } }));
  const n = s > 0 ? 'L' : 'R';
  add(pot({ name: 'thigh' + n, bone: 'thigh' + n, solid: blend(0.02, lathe([[0.05, -0.26, 1], [0.08, -0.24], [0.115, -0.12], [0.12, -0.02], [0.08, 0.07], [0.03, 0.1, 1]])), box: [[-0.14, -0.28, -0.14], [0.14, 0.12, 0.14]], h: 0.0088, tris: 130, cap: 1.2e-6, look: { ...CLAY, seed: 7 + s } }));
  add(pot({ name: 'shin' + n, bone: 'shin' + n, solid: blend(0.02, lathe([[0.05, -0.22, 1], [0.06, -0.2], [0.058, -0.1], [0.075, 0], [0.03, 0.05, 1]])), box: [[-0.1, -0.24, -0.1], [0.1, 0.07, 0.1]], h: 0.0085, tris: 100, cap: 1.2e-6, look: { ...CLAY, seed: 9 + s, body: rgb('#7d5342') } }));
  // Teacups for shoes, one on its side.
  const cup = lathe([[0.075, -0.055, 1], [0.09, -0.05], [0.12, 0.03], [0.13, 0.09], [0.115, 0.095, 1]] as P2[], 1, 1.2); add(pot({ name: 'toe' + n, bone: 'toe' + n, pos: [0, 0.02, 0.03], solid: cup, extra: at(torus(0.05, 0.016), [s * 0.15, 0.03, 0], [Math.PI / 2, 0, 0]), box: [[-0.22, -0.07, -0.17], [0.22, 0.11, 0.17]], h: 0.0085, tris: 190, cap: 8e-7, look: { ...CLAY, seed: 11 + s, dip: b => b.y + 0.015 }, after: b => { if (b.skin === 'outer') set(b, s > 0 ? PLUM : GREEN, smooth(0.014, 0.008, Math.abs(b.y - 0.045))); } }));
}
void cyl; void union; void tint;
