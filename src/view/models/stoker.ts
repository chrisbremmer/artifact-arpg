// The stoker: a kiln bellows that got tired of being worked. Two slab boards hinged behind an iron nozzle, clay folds between them
// with the fire showing through, a pot belly underneath and two short legs. It opens like a jaw to breathe in.
// The boards lie along -z from the hinge, so in bone space the hinge is the origin.
import type { Brush, Seg } from './mesher.ts';
import { drips, iron, rgb, set, tint, type Look } from './paint.ts';
import { at, blend, box, cone, curve3, cyl, ellipsoid, inter, lathe, noise, plane, poly, smooth, sphere, spline, table, tube, union, wrap, type P2, type P3, type Sdf } from './sdf.ts';
import { pot } from './fused.ts';

export const STOKER_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { STOKER_SEGS.push(...s); };
const CLAY: Look = { body: rgb('#9c6148'), recess: rgb('#4c2418'), edge: rgb('#e4ad7e'), inside: rgb('#5a2614'), glaze: rgb('#3d5a78'), thin: rgb('#c2a274'), pool: rgb('#15283e'), fire: 1, mottle: 0.26, rough: 0.8 };
const BONE = rgb('#cdbb97'), PLUM = rgb('#4a2838');

/** The board seen from above: narrow at the hinge, broad and round behind. x, z in metres. */
const half: P2[] = [[0.1, 0.1], [0.16, 0.0], [0.33, -0.22], [0.47, -0.52], [0.485, -0.78], [0.4, -0.98], [0.2, -1.08]];
const outline = spline([...half, ...half.map(([x, z]) => [-x, z] as P2).reverse()], 6, true), flat = table(poly(outline), -0.55, -1.15, 0.55, 0.2, 0.006);
/** A slab with the outline above, shrunk by `inset`, half-thickness h, crowned by `dome`. */
const slab = (inset: number, h: number, round: number, dome: number): Sdf => (x, y, z) => { const a = flat(x, z) + inset + round, q = Math.min(1, Math.max(0, -flat(x, z) / 0.4)), b = Math.abs(y - dome * q * (2 - q)) - h + round; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - round; };
const handle = (up: number): Sdf => blend(0.03, tube(curve3([[0, 0.01, -1.0], [0, up * 0.5, -1.18], [0, up, -1.33]], 5), t => 0.075 - 0.02 * t), at(sphere(0.085), [0, up * 1.05, -1.36]));

// ---------- Top board: slate glaze, bone bands, two hooded eyes ----------
{
  const dome = 0.075, top = slab(0, 0.036, 0.026, dome), rim: Sdf = (x, y, z) => { const f = flat(x, z) + 0.035; return Math.hypot(f, y - 0.034) - 0.03; }, spine = tube(curve3([[0, 0.06, -0.04], [0, 0.115, -0.35], [0, 0.135, -0.7], [0, 0.06, -1.02]], 5), t => 0.05 - 0.012 * t);
  const hood = (s: number): Sdf => at(ellipsoid(0.1, 0.085, 0.12), [0.165 * s, 0.1, -0.27], [-0.1, 0.25 * s, -0.3 * s]), hole = (s: number): Sdf => at(ellipsoid(0.062, 0.042, 0.11), [0.178 * s, 0.098, -0.165], [0.05, 0.25 * s, -0.45 * s]);
  const solid = blend(0.022, top, rim, spine, hood(1), hood(-1), handle(0.13)), dk = drips(5, 9, 0.12, 0.2);
  const band = (b: Brush) => { const r = Math.hypot(b.x, b.z + 0.1); return smooth(0.03, 0.024, Math.abs(r - 0.55)) + smooth(0.012, 0.007, Math.abs(r - 0.61)) + smooth(0.03, 0.024, Math.abs(r - 0.83)); };
  add(pot({ name: 'lid', bone: 'lid', solid, cuts: [hole(1), hole(-1), at(box(0.1, 0.2, 0.09), [0.47, 0, -0.93], [0, 0.6, 0.3])], box: [[-0.55, -0.08, -1.48], [0.55, 0.27, 0.16]], h: 0.0125, tris: 2000, cap: 1.5e-6, sherds: 5,
    look: { ...CLAY, seed: 1, dip: (b, a) => Math.min(b.y - 0.012, -flat(b.x, b.z) - 0.01 - 0.15 * dk(a)) }, after: b => { if (b.skin === 'inner') return; if (b.y > 0.02 && b.glaze > 0.5) { const k = Math.min(1, band(b)); set(b, BONE, k * 0.92); if (b.curv > 0.4) set(b, rgb('#c89a68'), 0.5); } if (b.ny < -0.5) { b.fire = 0.5 * smooth(-0.02, -0.16, flat(b.x, b.z)); b.glaze = 0; } } }));
  add({ name: 'eyes', bone: 'lid', group: 'body', solid: union(...[1, -1].map(s => at(sphere(0.046), [0.172 * s, 0.1, -0.235]))), box: [[-0.24, 0.03, -0.3], [0.24, 0.17, -0.17]], h: 0.0075, tris: 120, cap: 6e-7, paint: b => { set(b, rgb('#ffb060')); b.rough = 0.3; b.glaze = 1; b.ao = 1; b.fire = 1; } });
}

// ---------- Folds ----------
for (let i = 0; i < 3; i++) {
  const inset = [0.045, 0.02, 0.045][i]!, f: Sdf = (x, y, z) => { const e = flat(x, z) + inset, t = 0.008 + 0.036 * smooth(0, 0.14, -e); return Math.max(e, (Math.abs(y) - t) * 0.94); };
  add({ name: 'fold' + i, bone: 'fold' + i, group: 'body', solid: (x, y, z) => { const d = f(x, y, z); return d > 0.03 ? d : d + 0.006 * noise(x * 9 + i * 5, y * 9, z * 9); }, cuts: [[at(sphere(0.09), [0.46, 0, -0.62])], [at(sphere(0.07), [-0.3, 0, -1.04])], [at(sphere(0.08), [-0.5, 0, -0.75])]][i]!, box: [[-0.52, -0.065, -1.12], [0.52, 0.065, 0.12]], h: 0.011, tris: 520, cap: 1.5e-6, sherds: i === 1 ? 3 : 0,
    paint: b => { const e = -(flat(b.x, b.z) + inset), n = noise(b.x * 12, b.y * 40, b.z * 12 + i); set(b, i === 1 ? rgb('#8c4630') : rgb('#a25a3c')); tint(b, 0.95 + 0.25 * n); set(b, rgb('#dda274'), smooth(0.022, 0.004, e) * 0.75); set(b, rgb('#2a130e'), smooth(0.06, 0.14, e) * 0.8); b.rough = 0.8; b.glaze = 0; b.fire = smooth(0.05, 0.22, e) * (0.65 + 0.35 * n); } });
}

// ---------- Bottom board and the pot belly under it ----------
{
  const board = at(slab(0.0, 0.034, 0.026, 0), [0, 0.01, 0.5]), bowl0 = lathe([[0.1, -0.33, 1], [0.17, -0.32], [0.3, -0.24], [0.4, -0.1], [0.43, 0.02], [0.41, 0.05, 1]], 1, 1.12), bowl = at(bowl0, [0, 0, -0.1]), dk = drips(12, 9, 0.16, 0.18);
  const grate = [-0.42, 0, 0.42].map(a => at(ellipsoid(0.05, 0.09, 0.14), [Math.sin(a) * 0.4, -0.12, -0.1 + Math.cos(a) * 0.44], [0.3, a, 0]));
  const hips = union(at(sphere(0.13), [0.33, -0.05, -0.1]), at(sphere(0.13), [-0.33, -0.05, -0.1]));
  add(pot({ name: 'base', bone: 'base', solid: blend(0.03, board, bowl, at(handle(-0.05), [0, 0, 0.5]), hips), wall: 0.045, cuts: [...grate, at(box(0.12, 0.2, 0.08), [-0.44, 0, -0.42], [0, -0.7, 0.3])], box: [[-0.55, -0.37, -0.98], [0.55, 0.09, 0.66]], h: 0.0135, tris: 1100, cap: 1.5e-6, sherds: 4,
    look: { ...CLAY, seed: 3, body: rgb('#8d5440'), glaze: PLUM, thin: rgb('#a87858'), pool: rgb('#1d0e16'), dip: (b, a) => b.y - (-0.12 - dk(a)) } }));
}

// ---------- Nozzle: a flared iron pipe, burnt at the lip ----------
{
  const pipe = lathe([[0.15, -0.12, 1], [0.165, -0.04], [0.14, 0.06], [0.095, 0.2], [0.085, 0.36], [0.11, 0.48], [0.165, 0.57], [0.185, 0.6], [0.17, 0.615, 1]]), ring = (y: number, r: number): Sdf => at(cyl(r, 0.022, 0.014), [0, y, 0]);
  add(pot({ name: 'nozzle', bone: 'nozzle', rot: [Math.PI / 2 + 0.06, 0, 0], solid: blend(0.012, pipe, ring(0.09, 0.15), ring(0.31, 0.112)), wall: 0.03, cuts: [at(cyl(0.135, 0.06), [0, 0.63, 0]), wrap([[0.9, 0.57], [1.3, 0.5], [1.7, 0.56], [1.6, 0.7], [0.9, 0.7]], 0.17, 0.05, 0.4, 6, 0.008, 0.04)], box: [[-0.21, -0.14, -0.21], [0.21, 0.64, 0.21]], h: 0.0095, tris: 760, cap: 1e-6, sherds: 2, look: { ...CLAY, seed: 4 },
    after: b => { if (b.skin !== 'outer') return; const ao = b.ao; iron(b); tint(b, 0.6 + 0.5 * ao); set(b, rgb('#b0522a'), 0.75 * smooth(0.44, 0.6, b.y)); b.glaze = 0.25; b.fire = 0.35 * smooth(0.5, 0.62, b.y); } }));
}

// ---------- Legs: a jug for the thigh, a pipe for the shin, a fire-brick shoe ----------
for (const s of [1, -1] as const) {
  const n = s > 0 ? 'L' : 'R', dt = drips(20 + s, 5, 0.1, 0.3);
  add(pot({ name: 'thigh' + n, bone: 'thigh' + n, solid: blend(0.03, lathe([[0.05, -0.38, 1], [0.09, -0.36], [0.1, -0.31], [0.15, -0.2], [0.18, -0.07], [0.15, 0.05], [0.07, 0.11, 1]]), at(sphere(0.095), [0, -0.36, 0.01])), box: [[-0.21, -0.48, -0.21], [0.21, 0.13, 0.21]], h: 0.011, tris: 260, cap: 1.5e-6, look: { ...CLAY, seed: 6 + s, dip: (b, a) => b.y - (-0.08 - dt(a)) } }));
  add(pot({ name: 'shin' + n, bone: 'shin' + n, solid: blend(0.025, lathe([[0.075, -0.33, 1], [0.085, -0.3], [0.075, -0.2], [0.09, -0.08], [0.08, 0.02], [0.04, 0.05, 1]])), box: [[-0.12, -0.36, -0.12], [0.12, 0.07, 0.12]], h: 0.009, tris: 130, cap: 1.5e-6, look: { ...CLAY, seed: 9 + s, body: rgb('#7d5342') } }));
  const shoe = blend(0.05, at(ellipsoid(0.15, 0.085, 0.2), [0, -0.01, 0.0]), at(cyl(0.09, 0.08, 0.03), [0, 0.06, -0.05]), at(sphere(0.06), [0.07, -0.02, 0.15]), at(sphere(0.06), [-0.07, -0.02, 0.15])), P: P3 = [0, 0.045, 0.05];
  add(pot({ name: 'toe' + n, bone: 'toe' + n, pos: P, solid: inter(shoe, plane([0, -1, 0], 0.058)), cuts: [at(sphere(0.06), [s * 0.17, 0.05, 0.1])], box: [[-0.18, -0.08, -0.23], [0.18, 0.16, 0.24]], h: 0.0095, tris: 200, cap: 1.5e-6, look: { ...CLAY, seed: 12 + s, body: rgb('#c08a5c'), dip: b => b.y - 0.02 + 0.012 * Math.sin(b.x * 40), glaze: PLUM, thin: rgb('#a87858'), pool: rgb('#1d0e16') } }));
}
void cone;
