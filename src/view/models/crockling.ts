// The crockling: a chipped cup that grew crab legs. Six of them make a tea set with opinions. A swarm body, so few triangles, spent on
// the rim, the handle (its tail) and the pincers. Bone-local coordinates, faces +z, its left is +x.
import type { Seg } from './mesher.ts';
import { drips, rgb, set, type Look } from './paint.ts';
import { at, blend, curve3, cyl, inter, lathe, plane, smooth, sphere, tube, union, wrap, type P2, type P3 } from './sdf.ts';
import { pot } from './fused.ts';

export const CROCKLING_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { CROCKLING_SEGS.push(...s); };
const CUP: Look = { body: rgb('#c08a62'), recess: rgb('#6a4030'), edge: rgb('#f0c79a'), inside: rgb('#6a3420'), glaze: rgb('#e6dcc6'), thin: rgb('#c99a68'), pool: rgb('#a8a490'), fire: 1, mottle: 0.2, rough: 0.7 }, INK = rgb('#33598f');
const dc = drips(4, 6, 0.09, 0.22);
// Tipped forward a little, so the hollow is a mouth.
add(pot({
  name: 'cup', bone: 'cup', rot: [0.3, 0, 0], solid: lathe([[0.11, -0.1, 1], [0.135, -0.09], [0.13, -0.06], [0.18, 0.0], [0.225, 0.1], [0.236, 0.2], [0.25, 0.262], [0.238, 0.278, 1]] as P2[]), wall: 0.028,
  cuts: [at(cyl(0.2, 0.06), [0, 0.3, 0]), wrap([[-0.95, 0.33], [-0.75, 0.2], [-0.5, 0.25], [-0.3, 0.17], [-0.02, 0.23], [0.22, 0.16], [0.42, 0.24], [0.7, 0.19], [0.9, 0.33]], 0.24, 0.1, 0.4, 3, 0.006, 0.03)],
  extra: tube(curve3([[0, 0.19, -0.22], [0, 0.23, -0.34], [0, 0.12, -0.4], [0, 0.0, -0.33], [0, -0.0, -0.19]], 4), 0.029), box: [[-0.28, -0.12, -0.45], [0.28, 0.3, 0.28]], h: 0.0085, tris: 760, sherds: 4, cap: 1e-7,
  look: { ...CUP, seed: 1, dip: (b, a) => b.y + 0.02 + dc(a) * 0.5 }, after: b => { if (b.skin === 'outer' && Math.hypot(b.x, b.z) > 0.12 && b.z > -0.24) set(b, INK, 0.9 * smooth(0.017, 0.009, Math.abs(b.y - 0.12))); },
}));
// Two beads of glaze that never dried: eyes on short stalks.
add({ name: 'eyes', bone: 'cup', group: 'body', solid: union(at(sphere(0.038), [0.085, 0.335, 0.165]), at(sphere(0.03), [-0.075, 0.325, 0.175])), box: [[-0.13, 0.28, 0.11], [0.14, 0.39, 0.23]], h: 0.0055, tris: 90, cap: 4e-7, paint: b => { set(b, rgb('#ffb469')); b.rough = 0.15; b.glaze = 1; b.ao = 1; b.fire = 1; } });
add(pot({ name: 'stalks', bone: 'cup', solid: union(tube([[0.08, 0.2, 0.14], [0.085, 0.31, 0.16]], 0.022), tube([[-0.07, 0.2, 0.15], [-0.075, 0.3, 0.17]], 0.019)), box: [[-0.12, 0.16, 0.1], [0.12, 0.35, 0.21]], h: 0.006, tris: 70, look: { ...CUP, seed: 2, fire: 0 } }));
// Pincers: the two halves of a handle that came off something bigger.
for (const s of [1, -1] as const) {
  const n = s > 0 ? 'L' : 'R', k = s > 0 ? 1.25 : 0.95, hook = tube(curve3([[0, 0, 0], [0.07 * s * k, 0.0, 0.07 * k], [0.09 * s * k, 0.0, 0.17 * k], [0.02 * s * k, 0.0, 0.25 * k], [-0.045 * s * k, 0, 0.25 * k]] as P3[], 4), t => (0.045 - 0.026 * t) * k), thumb = tube(curve3([[0.06 * s * k, 0, 0.08 * k], [-0.0 * s, 0.01, 0.13 * k], [-0.05 * s * k, 0.01, 0.17 * k]] as P3[], 3), t => (0.03 - 0.018 * t) * k);
  add(pot({ name: 'claw' + n, bone: 'claw' + n, solid: blend(0.02, hook, thumb), box: [[-0.12, -0.07, -0.07], [0.12, 0.07, 0.36]].map(p => p.map((v, i) => i === 0 ? v * 1.4 : v)) as [P3, P3], h: 0.0075, tris: 170, look: { ...CUP, seed: 3 + s, body: rgb(s > 0 ? '#b5563a' : '#c98f62'), glaze: rgb('#7a2f20'), thin: rgb('#c87a4a'), pool: rgb('#34120c'), dip: b => b.z - 0.1 * k } }));
}
// Legs: slivers of rim, sharp at the end.
for (let i = 0; i < 6; i++) {
  const c = ['#b98058', '#a06a4c', '#c79468'][i % 3]!;
  add(pot({ name: 'leg' + i, bone: 'leg' + i, solid: blend(0.012, tube([[0, 0.0, 0], [0, -0.09, 0.012], [0, -0.17, 0]], t => 0.028 - 0.006 * t), sphere(0.032)), box: [[-0.05, -0.21, -0.05], [0.05, 0.05, 0.06]], h: 0.0062, tris: 44, look: { ...CUP, seed: 6 + i, fire: 0, body: rgb(c) } }));
  add(pot({ name: 'tib' + i, bone: 'tib' + i, solid: inter(blend(0.01, tube([[0, 0.0, 0], [0, -0.12, 0.012], [0, -0.24, 0]], t => 0.029 - 0.021 * t), sphere(0.03)), plane([0, -1, 0], 0.245), 0.004), box: [[-0.05, -0.27, -0.05], [0.05, 0.05, 0.06]], h: 0.006, tris: 44, look: { ...CUP, seed: 12 + i, fire: 0, body: rgb('#d9b088') } }));
}
