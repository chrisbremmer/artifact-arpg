// A glassblower's pipe: long iron tube, wooden sleeve, a clay heat-guard, and a gather of molten glass that never quite sets. Space: see rigs/blowpipe.ts.
import type { Paint, Seg } from './mesher.ts';
import { ceramic, goldPaint, HERO, iron, rgb, set, wood } from './paint.ts';
import { goldSeams, line } from './seam.ts';
import { at, blend, cyl, ellipsoid, lathe, noise, smooth, sphere, torus, union, wrap, type Sdf } from './sdf.ts';

export const MOUTH = -0.47, GLASS = 1.13;
const segs: Seg[] = [], add = (s: Omit<Seg, 'bone' | 'group'> & { group?: Seg['group'] }) => { const q: Seg = { bone: 'pipe', group: 'body', ...s }; segs.push(q); return q; };
const tube = lathe([[0.008, MOUTH - 0.005, 1], [0.021, MOUTH], [0.023, MOUTH + 0.02], [0.0145, MOUTH + 0.06], [0.0165, -0.3], [0.0175, 0.3], [0.0185, 0.8], [0.022, 1.02], [0.031, 1.06], [0.02, 1.075, 1]]);
add({ name: 'tube', solid: tube, box: [[-0.05, MOUTH - 0.03, -0.05], [0.05, 1.1, 0.05]], h: 0.0046, tris: 420, paint: b => { iron(b); const hot = smooth(0.55, 1.05, b.y); set(b, rgb('#8c3a1c'), hot * 0.6); b.fire = 0.55 * smooth(0.72, 1.06, b.y); } });
const sleeve: Sdf = (x, y, z) => { const a = Math.atan2(x, z); return Math.max(Math.hypot(x, z) - 0.0265 - 0.0025 * Math.sin(y * 190 + a), Math.abs(y - 0.02) - 0.27); };
add({ name: 'sleeve', solid: sleeve, box: [[-0.05, -0.28, -0.05], [0.05, 0.32, 0.05]], h: 0.0042, tris: 340, paint: wood });
// The guard: a broken bowl threaded on the pipe, opening towards the heat.
const bowl = lathe([[0.02, 0.6, 1], [0.034, 0.605], [0.05, 0.635], [0.092, 0.7], [0.122, 0.785], [0.13, 0.82], [0.12, 0.828, 1]]);
const guard = add({ name: 'guard', solid: bowl, wall: 0.014, cuts: [at(cyl(0.112, 0.05), [0, 0.85, 0]), wrap([[0.5, 0.74], [0.9, 0.7], [1.5, 0.74], [1.6, 0.9], [0.4, 0.9]], 0.12, 0.03, 0.3, 4, 0.006, 0.03), wrap([[3.6, 0.78], [4.0, 0.755], [4.3, 0.79], [4.3, 0.9], [3.6, 0.9]], 0.12, 0.03, 0.3, 6, 0.006, 0.03)], box: [[-0.15, 0.58, -0.15], [0.15, 0.85, 0.15]], h: 0.0042, tris: 760, sherds: 3, paint: ceramic({ ...HERO, seed: 401, fire: 1.2, dip: (b, a) => 0.725 + 0.018 * Math.sin(a * 4) + 0.012 * Math.sin(a * 7 + 1) - b.y }) });
const L = (a: number, y: number, r: number): [number, number, number] => [Math.sin(a) * r, y, Math.cos(a) * r];
add({ name: 'goldGuard', group: 'gold', order: 0, solid: bowl, box: guard.box, h: 0.004, tris: 0, paint: goldPaint, mesh: () => goldSeams(guard, [line(bowl, [L(0.3, 0.8, 0.13), L(0.1, 0.75, 0.115), L(-0.2, 0.71, 0.1), L(-0.1, 0.65, 0.06)], 0.0075, 0.005, 41), line(bowl, [L(2.6, 0.81, 0.13), L(2.8, 0.74, 0.11), L(2.5, 0.68, 0.085)], 0.0075, 0.005, 42), line(bowl, [L(-0.2, 0.71, 0.1), L(-0.9, 0.73, 0.11), L(-1.3, 0.8, 0.13)], 0.007, 0.005, 43)]) });
add({ name: 'goldRings', group: 'gold', order: 0, solid: union(...[-0.27, 0.3, 0.325].map(y => at(torus(0.027, 0.0075), [0, y, 0])), at(torus(0.022, 0.006), [0, MOUTH + 0.012, 0])), box: [[-0.05, MOUTH - 0.02, -0.05], [0.05, 0.36, 0.05]], h: 0.0036, tris: 420, paint: goldPaint });
/** Molten glass: honey at the skin, white-hot where it is thick. */
export const glass: Paint = b => { const s = 0.5 + 0.5 * noise(b.x * 22, b.y * 13, b.z * 22); set(b, rgb('#e08a34')); set(b, rgb('#7c3212'), s * 0.55); b.rough = 0.12; b.glaze = 1; b.fire = 0.5 + 0.6 * (1 - s); };
add({ name: 'gather', solid: blend(0.05, at(ellipsoid(0.082, 0.1, 0.082), [0, GLASS, 0]), at(sphere(0.04), [0.012, GLASS + 0.09, 0.006]), at(cyl(0.024, 0.04), [0, 1.05, 0])), box: [[-0.11, 1.0, -0.11], [0.11, 1.3, 0.11]], h: 0.005, tris: 300, paint: glass });
export { segs as BLOWPIPE_SEGS };
