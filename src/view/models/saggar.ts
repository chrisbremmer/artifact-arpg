// The saggar: a firing-box that keeps one good bottle safe, and would rather nobody touched it. Coarse fire-brick outside, a door for
// a shield, a lid for a visor. Its back is broken out, so from behind you see the fire. Bone-local coordinates, faces +z, its left is +x.
import type { Brush, Seg } from './mesher.ts';
import { drips, rgb, set, tint, type Look } from './paint.ts';
import { at, blend, box, cyl, ellipsoid, extrude, fbm, jag, lathe, noise, poly, smooth, sphere, torus, union, type P2, type Sdf } from './sdf.ts';
import { pot } from './fused.ts';

export const SAGGAR_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { SAGGAR_SEGS.push(...s); };
const BRICK: Look = { body: rgb('#7c3a2a'), recess: rgb('#341614'), edge: rgb('#e0925e'), inside: rgb('#7a3a1e'), glaze: rgb('#3a2a26'), thin: rgb('#8a5a3a'), pool: rgb('#1c1210'), fire: 1, mottle: 0.34, rough: 0.92, speck: 0.75 };
const look = (l: Partial<Look>): Look => ({ ...BRICK, ...l });
const WASH = rgb('#c6b797'), SOOT = rgb('#2a1d1a'), COBALT = rgb('#4373b5');
/** Flame marks: the fire licked round every edge from below. */
const flashed = (b: Brush, y0: number, y1: number, k = 0.75) => { const n = fbm(b.x * 4, b.y * 2.2, b.z * 4 + 5, 3); set(b, SOOT, k * smooth(y1, y0, b.y + n * 0.34)); set(b, rgb('#c4643a'), 0.4 * smooth(0.12, 0.0, Math.abs(b.y + n * 0.34 - y1 + 0.05))); };
/** A jagged hole through a wall that faces along z. */
const hole = (pts: P2[], z: number, deep: number, seed: number): Sdf => at(extrude(poly(jag(pts, 0.014, 0.06, seed)), deep), [0, 0, z]);
const lumpy = (f: Sdf, k: number, s: number): Sdf => (x, y, z) => { const d = f(x, y, z); return Math.abs(d) > 0.06 ? d : d + k * noise(x * 3.4 + s, y * 3.4, z * 3.4) + k * 0.4 * noise(x * 11, y * 11 + s, z * 11); };

// ---------- The box: two rings of coarse clay, one set on the other a little off true ----------
{
  const low = at(box(0.555, 0.33, 0.455, 0.075), [0, 0.3, 0]), high = at(box(0.575, 0.3, 0.47, 0.075), [0.018, 0.86, -0.006], [0, 0.035, 0.022]), shape = lumpy(blend(0.03, low, high), 0.014, 2);
  const mouth = at(box(0.43, 0.47, 0.2, 0.05), [0, 0.6, 0.5]), top = at(box(0.45, 0.2, 0.35, 0.05), [0.01, 1.2, 0]);
  const back = hole([[-0.36, 0.86], [-0.12, 0.98], [0.1, 0.9], [0.31, 0.97], [0.38, 0.62], [0.24, 0.42], [0.3, 0.2], [0.02, 0.27], [-0.22, 0.17], [-0.3, 0.45]], -0.46, 0.2, 4);
  add(pot({ name: 'box', bone: 'box', solid: shape, wall: 0.085, cuts: [mouth, top, back, at(sphere(0.12), [0.62, 0.03, 0.46]), at(sphere(0.1), [-0.63, 1.13, -0.5])], box: [[-0.66, -0.06, -0.55], [0.67, 1.2, 0.55]], h: 0.0135, tris: 1500, sherds: 5, look: look({ seed: 1 }), after: b => { if (b.skin === 'outer') { flashed(b, 0.0, 0.42); set(b, SOOT, 0.7 * smooth(0.02, 0.0, Math.abs(b.y - 0.595))); } } }));
  // Rope handles pressed into the sides, and wads of clay that have squeezed out of the joint.
  const wads = [[0.3, 1], [-0.2, 1], [0.05, -1], [-0.33, -1]].map(([z, s]) => at(ellipsoid(0.05, 0.034, 0.08), [0.57 * s!, 0.595, z!]));
  add(pot({ name: 'wads', bone: 'box', solid: union(...wads), box: [[-0.66, 0.53, -0.45], [0.66, 0.66, 0.42]], h: 0.011, tris: 200, look: look({ seed: 2, body: rgb('#d9cdb8') }) }));
}
// ---------- The door it hides behind ----------
{
  const slab = at(box(0.52, 0.5, 0.062, 0.04), [0, 0.5, 0.03]), frame: Sdf = (x, y, z) => { const e = Math.max(Math.abs(x) - 0.52, Math.abs(y - 0.5) - 0.5); return slab(x, y, z - 0.028 * smooth(-0.13, -0.09, e) * smooth(-0.02, -0.05, e) - 0.05 * Math.exp(-(((x) / 0.3) ** 2) - ((y - 0.42) / 0.3) ** 2)); };
  const boss = union(at(lathe([[0.15, -0.02, 1], [0.15, 0.01], [0.1, 0.04], [0.065, 0.06], [0.075, 0.1], [0.05, 0.125], [0.01, 0.13, 1]]), [0, 0.42, 0.13], [Math.PI / 2, 0, 0]), at(torus(0.19, 0.022), [0, 0.42, 0.125], [Math.PI / 2, 0, 0]));
  const slit = union(at(box(0.13, 0.045, 0.3, 0.03), [0.19, 0.755, 0], [0, 0, -0.1]), at(box(0.13, 0.04, 0.3, 0.03), [-0.18, 0.76, 0], [0, 0, 0.16])), chip = hole([[0.38, 1.08], [0.42, 0.93], [0.5, 0.86], [0.62, 0.82], [0.62, 1.08]], 0, 0.3, 7);
  add(pot({ name: 'door', bone: 'door', solid: lumpy(frame, 0.008, 6), extra: boss, cuts: [slit, chip], box: [[-0.56, -0.04, -0.07], [0.56, 1.04, 0.3]], h: 0.0105, tris: 1050, sherds: 3, look: look({ seed: 3, body: rgb('#8a4a34') }), after: b => {
    if (b.skin !== 'outer' || b.nz < 0.2) { if (b.nz < -0.4) { set(b, SOOT, 0.55); } return; }
    // Kiln wash brushed on in broad strokes, and one good cobalt knob.
    const s = noise(b.x * 26, b.y * 2.4, 3) * 0.16 + fbm(b.x * 5, b.y * 5, 2, 3) * 0.3, e = Math.max(Math.abs(b.x) - 0.5, Math.abs(b.y - 0.5) - 0.48); set(b, WASH, 0.92 * smooth(-0.03, -0.075, e + s * 0.14)); tint(b, 0.86 + 0.22 * b.ao);
    const r = Math.hypot(b.x, b.y - 0.42); if (r < 0.17) set(b, COBALT, 0.92);
    flashed(b, -0.05, 0.13, 0.7); b.rough = r < 0.17 ? 0.25 : 0.85; b.glaze = r < 0.17 ? 1 : 0;
  } }));
}
// ---------- The lid: a slab that overhangs like a brow, with whatever was left on it ----------
{
  const slab: Sdf = (x, y, z) => at(box(0.62, 0.066, 0.53, 0.045), [0, 0.06, 0.47])(x + 0.0, y + 0.1 * smooth(0.68, 1.02, z) + 0.05 * x * x, z), knob = at(lathe([[0.1, 0, 1], [0.09, 0.05], [0.06, 0.08], [0.09, 0.13], [0.075, 0.17], [0.02, 0.185, 1]]), [-0.14, 0.1, 0.42]);
  // Two vents in the brow. The camera looks down on this creature, so these are the eyes a player sees: they mark it as alive and show where it faces.
  const vents = [1, -1].map(s => [[s * 0.25, 0.06, 0.74], [0, s * 0.42, 0]] as const);
  add({ name: 'vents', bone: 'lid', group: 'body', solid: union(...vents.map(([q, r]) => at(box(0.135, 0.022, 0.05, 0.015), [q[0], 0.07, q[2]], [...r]))), box: [[-0.42, 0.03, 0.6], [0.42, 0.11, 0.88]], h: 0.0085, tris: 120, cap: 4e-7, paint: b => { set(b, rgb('#b8380c')); b.rough = 0.9; b.glaze = 0; b.ao = 1; b.fire = 0.8; } });
  add(pot({ name: 'lid', bone: 'lid', solid: lumpy(slab, 0.012, 9), extra: knob, cuts: [...vents.map(([q, r]) => at(box(0.15, 0.3, 0.062, 0.03), [...q], [...r])), hole([[0.4, 0.3], [0.44, 0.02], [0.55, -0.1], [0.8, -0.1], [0.8, 0.3]], 0.96, 0.16, 11), at(sphere(0.13), [-0.7, 0.1, 0.02])], box: [[-0.7, -0.13, -0.1], [0.7, 0.31, 1.13]], h: 0.0125, tris: 860, sherds: 3, look: look({ seed: 4, body: rgb('#5e2a24') }), after: b => { if (b.skin === 'outer') { const n = fbm(b.x * 3, 1, b.z * 3, 3); set(b, SOOT, 0.85 * smooth(0.52, 0.2, b.z + n * 0.4)); set(b, WASH, 0.8 * smooth(0.9, 0.98, b.z + n * 0.1) * (b.ny > -0.3 ? 1 : 0)); } } })); // one pale edge to the brow, sooty back
  // A brick and a forgotten cup.
  add(pot({ name: 'brick', bone: 'lid', pos: [0.24, 0.17, 0.36], rot: [0, 0.5, 0.04], solid: lumpy(box(0.2, 0.065, 0.105, 0.022), 0.006, 12), cuts: [at(sphere(0.07), [0.22, 0.05, 0.1])], box: [[-0.23, -0.09, -0.13], [0.23, 0.09, 0.13]], h: 0.01, tris: 160, look: look({ seed: 5, body: rgb('#c06a42') }) }));
  add(pot({ name: 'cup', bone: 'lid', pos: [0.27, 0.235, 0.36], rot: [0, 0, 0.05], solid: lathe([[0.05, 0, 1], [0.065, 0.01], [0.1, 0.07], [0.11, 0.15], [0.115, 0.17, 1]]), wall: 0.018, cuts: [at(cyl(0.09, 0.05), [0, 0.18, 0])], extra: at(torus(0.05, 0.014), [0.12, 0.09, 0], [Math.PI / 2, 0, 0]), box: [[-0.13, -0.01, -0.13], [0.2, 0.19, 0.13]], h: 0.008, tris: 240, look: look({ seed: 6, fire: 0, body: rgb('#cbb89a'), glaze: rgb('#7a3a24'), thin: rgb('#c48a5a'), pool: rgb('#3a170e'), dip: b => b.y - 0.07 + 0.02 * Math.sin(b.x * 40) }) }));
}
// ---------- What it is keeping: a porcelain bottle, the only good thing in the room ----------
{
  const bottle = lathe([[0.1, 0, 1], [0.13, 0.012], [0.12, 0.04], [0.22, 0.17], [0.285, 0.36], [0.27, 0.52], [0.17, 0.67], [0.085, 0.75], [0.07, 0.84], [0.1, 0.9], [0.085, 0.915, 1]]), eyes = [[0.105, 0.6, 0.048], [-0.1, 0.605, 0.042]] as const, dw = drips(8, 7, 0.1, 0.2);
  add(pot({ name: 'ware', bone: 'ware', solid: bottle, cuts: [at(cyl(0.05, 0.1), [0, 0.95, 0]), ...eyes.map(([x, y, r]) => at(sphere(r), [x, y, 0.205]))], box: [[-0.3, -0.01, -0.3], [0.3, 0.93, 0.3]], h: 0.0095, tris: 620, sherds: 3, look: { body: rgb('#efe9dc'), recess: rgb('#9a8c84'), edge: rgb('#fff6e6'), inside: rgb('#7a3a1e'), glaze: rgb('#f2efe6'), thin: rgb('#fffaf0'), pool: rgb('#b9c4cc'), fire: 0.4, mottle: 0.05, rough: 0.3, seed: 9, dip: (b, a) => b.y - 0.07 - dw(a) * 0.4 },
    after: b => { if (b.skin !== 'outer') return; const a = Math.atan2(b.x, b.z), y = b.y - 0.36; set(b, COBALT, 0.9 * (smooth(0.012, 0.005, Math.abs(y - 0.075)) + smooth(0.012, 0.005, Math.abs(y + 0.1)) + smooth(0.02, 0.01, Math.abs(y + 0.012 - 0.05 * Math.sin(a * 6))))); } }));
  add({ name: 'eyes', bone: 'ware', group: 'body', solid: union(...eyes.map(([x, y, r]) => at(sphere(r * 0.8), [x, y, 0.2]))), box: [[-0.17, 0.53, 0.14], [0.18, 0.67, 0.27]], h: 0.006, tris: 100, cap: 4e-7, paint: b => { set(b, rgb('#ffc890')); b.rough = 0.2; b.glaze = 1; b.ao = 1; b.fire = 1; } });
}
// ---------- Arms: kiln props with bricks for fists. Legs: more props, on feet cut from shelf ----------
const prop = (r0: number, r1: number, L: number): Sdf => { const f = lathe([[r0 * 0.7, 0.07, 1], [r0, 0.05], [r0, 0.0], [r0 * 0.82, -0.05], [r1 * 0.8, -L * 0.6], [r1, -L + 0.03], [r1, -L - 0.02], [r1 * 0.7, -L - 0.04, 1]].reverse() as P2[]); return (x, y, z) => f(x, y, z); };
for (const s of [1, -1] as const) {
  const n = s > 0 ? 'L' : 'R', tone = s > 0 ? '#7c4030' : '#6a382c';
  add(pot({ name: 'arm' + n, bone: 'arm' + n, solid: blend(0.02, prop(0.125, 0.1, 0.34), sphere(0.13)), box: [[-0.15, -0.4, -0.15], [0.15, 0.14, 0.15]], tris: 170, look: look({ seed: 10 + s, body: rgb(tone) }) }));
  add(pot({ name: 'fore' + n, bone: 'fore' + n, solid: blend(0.02, prop(0.1, 0.085, 0.3), sphere(0.1)), box: [[-0.12, -0.36, -0.12], [0.12, 0.11, 0.12]], tris: 140, look: look({ seed: 13 + s, body: rgb('#a8603e') }) }));
  const fist = lumpy(at(box(0.115, 0.15, 0.17, 0.035), [0, -0.05, 0.01], [0, 0, 0.06 * s]), 0.01, 14 + s), groove = [-0.06, 0.03].map(y => at(box(0.2, 0.012, 0.2), [0.1 * -s, y - 0.05, 0.13]));
  add(pot({ name: 'hand' + n, bone: 'hand' + n, solid: fist, cuts: groove, box: [[-0.16, -0.24, -0.2], [0.16, 0.14, 0.22]], h: 0.0085, tris: 260, look: look({ seed: 16 + s, body: rgb('#c4553a') }), after: b => flashed(b, -0.22, -0.08, 0.5) }));
  add(pot({ name: 'thigh' + n, bone: 'thigh' + n, solid: blend(0.02, prop(0.15, 0.13, 0.26), sphere(0.13)), box: [[-0.18, -0.33, -0.18], [0.18, 0.15, 0.18]], tris: 130, look: look({ seed: 19 + s, body: rgb(tone) }) }));
  const slab = lumpy(blend(0.03, at(box(0.18, 0.075, 0.24, 0.03), [0, -0.1, 0.05]), at(cyl(0.15, 0.06, 0.03), [0, -0.02, 0])), 0.01, 22 + s), foot: Sdf = (x, y, z) => Math.max(slab(x, y, z), -y - 0.172);
  add(pot({ name: 'foot' + n, bone: 'foot' + n, solid: foot, cuts: [at(sphere(0.09), [0.2 * s, -0.05, 0.28])], box: [[-0.22, -0.18, -0.23], [0.22, 0.07, 0.33]], h: 0.0095, tris: 200, look: look({ seed: 24 + s, body: rgb('#5e3428') }), after: b => flashed(b, -0.2, -0.05, 0.6) }));
}

