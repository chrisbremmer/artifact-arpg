// The waster: a heap of misfired pots that slumped, stuck and got up. Every part is a recognisable vessel, so it falls back into pots
// when it breaks. Bone-local coordinates, faces +z, its left is +x. The right arm ends in a storage jar it swings like a maul; the
// left shoulder carries a stack of fused plates it rams with; the pot on its back holds the fire, under a loose lid.
import type { Seg } from './mesher.ts';
import { drips, rgb, set, type Look } from './paint.ts';
import { at, bend, blend, box, cone, curve3, cyl, ellipsoid, inter, lathe, plane, rough, noise, smooth, sphere, tube, union, wrap, type P2, type P3, type Sdf } from './sdf.ts';
import { pot, shard, shardPaint, slag, slagPaint, type Shard } from './fused.ts';

const CLAY: Look = { body: rgb('#a8694c'), recess: rgb('#5c2c1c'), edge: rgb('#e0a473'), inside: rgb('#6a2f1a'), glaze: rgb('#3f6a74'), thin: rgb('#b08a58'), pool: rgb('#16323e'), fire: 1, mottle: 0.3, rough: 0.8 };
const look = (l: Partial<Look>): Look => ({ ...CLAY, ...l });
const SLATE = { glaze: rgb('#41708a'), thin: rgb('#b9a070'), pool: rgb('#17324a') }, MOSS = { glaze: rgb('#6d7c4c'), thin: rgb('#c0a468'), pool: rgb('#2c3a24') }, HONEY = { glaze: rgb('#b87c30'), thin: rgb('#dcae6a'), pool: rgb('#5a2f10') }, BONE = { glaze: rgb('#a08c6c'), thin: rgb('#b88a60'), pool: rgb('#8d8168') };
/** Which way it faces has to read from above and behind: everything on its back is dark tenmoku, the horned head and the front of the lid are bone. */
const DARK = { glaze: rgb('#2b2029'), thin: rgb('#6b4636'), pool: rgb('#150f16') };
const groove = (d: number, y: number, at0: number, w = 0.012, k = 0.007) => d + k * smooth(w, w * 0.3, Math.abs(y - at0)), ridge = (d: number, y: number, at0: number, w = 0.02, k = 0.009) => d - k * smooth(w, w * 0.3, Math.abs(y - at0));

export const WASTER_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { WASTER_SEGS.push(...s); };

// ---------- Trunk ----------
const bellyPos: P3 = [0, 0, 0], bellyRot: P3 = [0.24, 0, 0.05];
const belly0 = lathe([[0.17, -0.25, 1], [0.24, -0.2], [0.34, -0.06], [0.44, 0.14], [0.455, 0.3], [0.38, 0.45], [0.27, 0.52], [0.24, 0.55], [0.265, 0.575], [0.25, 0.59, 1]], 1.1, 0.92), belly: Sdf = (x, y, z) => { let d = belly0(x, y, z); if (Math.abs(d) > 0.06) return d; d = groove(d, y, 0.4 + 0.05 * x); d = groove(d, y, 0.365 + 0.05 * x); d = ridge(d, y, 0.02); return d + 0.018 * noise(x * 3.1, y * 3.1, z * 3.1); };
const sidePos: P3 = [0.33, 0.12, 0.16], sideRot: P3 = [0.35, 0, -0.85], side0 = lathe([[0.1, -0.24, 1], [0.15, -0.22], [0.22, -0.08], [0.235, 0.04], [0.18, 0.16], [0.125, 0.2], [0.13, 0.24], [0.165, 0.265], [0.15, 0.28, 1]]);
const bowlPos: P3 = [-0.3, 0.0, 0.13], bowlRot: P3 = [0.5, 0, 1.0], bowl0 = lathe([[0.09, -0.17, 1], [0.12, -0.165], [0.125, -0.13], [0.2, -0.05], [0.24, 0.05], [0.25, 0.075], [0.235, 0.085, 1]]);
const bellyB = at(belly, bellyPos, bellyRot), sideB = at(side0, sidePos, sideRot), bowlB = at(bowl0, bowlPos, bowlRot), db = drips(3, 9, 0.24, 0.13), ds = drips(9, 6, 0.16, 0.3);
add(pot({
  name: 'belly', bone: 'chest', pos: bellyPos, rot: bellyRot, solid: belly, wall: 0.05, open: [sideB, bowlB],
  cuts: [wrap([[-0.72, 0.2], [-0.5, 0.33], [-0.22, 0.29], [0.06, 0.38], [0.3, 0.3], [0.2, 0.16], [0.34, 0.03], [0.02, -0.06], [-0.2, 0.04], [-0.46, 0.01], [-0.6, 0.1]], 0.45, 0.1, 0.9, 5, 0.014, 0.06), wrap([[2.6, 0.24], [3.0, 0.32], [3.5, 0.2], [3.3, 0.06], [2.8, 0.09]], 0.45, 0.1, 0.9, 8, 0.012, 0.06)],
  box: [[-0.54, -0.28, -0.47], [0.54, 0.64, 0.47]], h: 0.012, tris: 720, cap: 1.5e-6, sherds: 4, look: look({ seed: 1, ...DARK, dip: (b, a) => b.y - (0.44 - db(a)) + 0.9 * smooth(0.05, -0.6, Math.cos(a)) }),
}), pot({
  name: 'side', bone: 'chest', pos: sidePos, rot: sideRot, solid: (x, y, z) => ridge(side0(x, y, z), y, 0.1, 0.012, 0.006), wall: 0.026, open: [bellyB],
  cuts: [at(cyl(0.11, 0.1), [0, 0.3, 0]), wrap([[-0.2, 0.2], [0.3, 0.16], [0.7, 0.22], [0.6, 0.34], [-0.3, 0.34]], 0.16, 0.05, 0.4, 3, 0.008, 0.04)], box: [[-0.26, -0.26, -0.26], [0.26, 0.31, 0.26]], tris: 260, cap: 2e-6, look: look({ ...SLATE, seed: 2, dip: (b, a) => b.y - (0.0 - ds(a)) }),
}), pot({
  name: 'bowl', bone: 'chest', pos: bowlPos, rot: bowlRot, solid: bowl0, wall: 0.024, open: [bellyB], cuts: [at(ellipsoid(0.205, 0.2, 0.205), [0, 0.09, 0]), wrap([[1.2, 0.03], [1.7, -0.02], [2.3, 0.04], [2.3, 0.16], [1.2, 0.16]], 0.24, 0.1, 0.5, 6, 0.01, 0.04)], box: [[-0.28, -0.2, -0.28], [0.28, 0.12, 0.28]], tris: 150, cap: 2e-6, look: look({ ...BONE, seed: 3, body: rgb('#8a6350'), dip: (b, a) => b.y + 0.06 + 0.02 * Math.sin(a * 5) }),
}));
add({ name: 'slagA', bone: 'chest', group: 'body', cap: 4e-6, solid: slag([bellyB, sideB, bowlB], 0.17, 2), box: [[-0.56, -0.25, -0.2], [0.58, 0.5, 0.52]], h: 0.02, tris: 230, paint: slagPaint });

// ---------- The pot on its back ----------
const crockPos: P3 = [0, 0.13, 0], crockRot: P3 = [-0.2, 0, 0.1], crock0 = lathe([[0.14, -0.3, 1], [0.2, -0.27], [0.32, -0.1], [0.35, 0.04], [0.31, 0.17], [0.262, 0.215], [0.262, 0.24], [0.3, 0.275], [0.285, 0.295, 1]], 1.06, 0.98), crock: Sdf = (x, y, z) => { const d = crock0(x, y, z); return Math.abs(d) > 0.05 ? d : ridge(groove(d, y, 0.13), y, 0.03, 0.018, 0.008) + 0.012 * noise(x * 4, y * 4 + 3, z * 4); }, crockB = at(crock, crockPos, crockRot);
const vasePos: P3 = [0.27, 0.1, -0.04], vaseRot: P3 = [-0.3, 0, -0.42], vase0 = bend(lathe([[0.08, -0.2, 1], [0.12, -0.16], [0.155, -0.02], [0.13, 0.12], [0.075, 0.24], [0.066, 0.36], [0.085, 0.46], [0.11, 0.5], [0.1, 0.51, 1]]), 0.35, 0), vaseB = at(vase0, vasePos, vaseRot), dc = drips(15, 8, 0.2, 0.18);
add(pot({
  name: 'crock', bone: 'hump', pos: crockPos, rot: crockRot, solid: crock, wall: 0.046, open: [vaseB], cuts: [at(cyl(0.238, 0.1), [0, 0.3, 0]), wrap([[2.2, 0.16], [2.6, 0.08], [3.2, 0.12], [3.5, 0.24], [3.4, 0.4], [2.2, 0.4]], 0.32, 0.08, 0.6, 9, 0.012, 0.05)],
  extra: tube(curve3([[-0.31, 0.16, 0.06], [-0.41, 0.17, 0.07], [-0.45, 0.08, 0.075], [-0.41, -0.03, 0.07], [-0.33, -0.06, 0.06]], 5), 0.031), box: [[-0.5, -0.33, -0.4], [0.4, 0.33, 0.4]], h: 0.0105, tris: 600, cap: 1.5e-6, sherds: 3, look: look({ ...DARK, seed: 4, body: rgb('#94644c'), dip: (b, a) => b.y - (-0.1 - dc(a)) }),
}), pot({
  name: 'vase', bone: 'hump', pos: vasePos, rot: vaseRot, solid: vase0, wall: 0.02, open: [crockB], cuts: [at(cyl(0.056, 0.2), [0, 0.5, 0.05]), at(plane([0.5, -1, 0.35], -0.36), [0, 0, 0])], box: [[-0.19, -0.22, -0.18], [0.19, 0.53, 0.24]], tris: 220, cap: 2e-6, look: look({ ...HONEY, seed: 5, body: rgb('#b08560'), dip: (b, a) => b.y - 0.13 + 0.03 * Math.sin(a * 3) }),
}));
const JADE = rgb('#6fa08c'), COBALT = rgb('#35609c'), CREAM = rgb('#a5936f'), RUST = rgb('#9a4a2a'), INK = rgb('#3a1c14');
const spines: Shard[] = [
  { pos: [-0.2, 0.2, -0.27], rot: [-0.75, 0.35, 0.45], pts: [[-0.13, -0.1], [0.12, -0.12], [0.15, 0.1], [0.05, 0.3], [-0.03, 0.36], [-0.11, 0.17]], R: 0.4, t: 0.017, face: CREAM, back: RUST, band: INK, seed: 3 },
  { pos: [0.08, 0.12, -0.35], rot: [-1.05, -0.1, -0.12], pts: [[-0.14, -0.12], [0.13, -0.12], [0.18, 0.12], [0.07, 0.24], [-0.05, 0.4], [-0.12, 0.2]], R: 0.5, t: 0.018, face: COBALT, back: CREAM, band: CREAM, seed: 5 },
  { pos: [-0.08, -0.08, -0.36], rot: [-1.35, 0.3, 0.2], pts: [[-0.12, -0.1], [0.12, -0.1], [0.14, 0.12], [0.02, 0.3], [-0.1, 0.16]], R: 0.4, t: 0.016, face: JADE, back: RUST, seed: 8 },
  { pos: [0.26, -0.05, -0.27], rot: [-1.2, -0.5, -0.6], pts: [[-0.1, -0.1], [0.1, -0.1], [0.12, 0.1], [0.03, 0.27], [-0.08, 0.14]], R: 0.35, t: 0.015, face: CREAM, back: JADE, seed: 12 },
];
add({ name: 'spines', bone: 'hump', group: 'body', cap: 4e-7, solid: union(...spines.map(shard)), cuts: [(x, y, z) => crockB(x, y, z) + 0.03], box: [[-0.55, -0.35, -0.85], [0.55, 0.6, 0.0]], h: 0.0085, tris: 400, paint: shardPaint(spines, undefined, [crockB, vaseB]) });
add({ name: 'slagB', bone: 'hump', group: 'body', cap: 4e-6, solid: slag([crockB, vaseB, ...spines.map(shard), at(bellyB, [0.03, -0.52, 0.2])], 0.14, 7), box: [[-0.5, -0.42, -0.5], [0.52, 0.34, 0.42]], h: 0.026, tris: 320, paint: slagPaint });
// The lid: a shallow dish and a knob, chipped, sitting askew in the mouth. Pivot at its centre.
const lid = lathe([[0.02, 0.15, 1], [0.045, 0.145], [0.052, 0.12], [0.032, 0.095], [0.04, 0.078], [0.12, 0.06], [0.21, 0.025], [0.272, -0.005], [0.285, -0.02], [0.27, -0.032, 1]].reverse() as P2[]);
add(pot({ name: 'lid', bone: 'crown', pos: [0, 0, 0], rot: [0, 0, 0], solid: lid, wall: 0.022, cuts: [at(cyl(0.25, 0.034), [0, -0.05, 0]), wrap([[0.5, 0.01], [0.8, 0.04], [1.2, 0.0], [1.25, -0.1], [0.4, -0.1]], 0.27, 0.12, 0.5, 4, 0.008, 0.04)], box: [[-0.31, -0.06, -0.31], [0.31, 0.17, 0.31]], tris: 340, look: look({ ...DARK, seed: 6, body: rgb('#a98f68'), recess: rgb('#6f5a42'), dip: (b, a) => -b.z - 0.05 + 0.03 * Math.sin(b.x * 22 + 1) + 0.02 * Math.cos(a * 5) }) }));

// ---------- Head: a jar on its side, its broken mouth for a mouth ----------
{
  const R: P3 = [Math.PI / 2 + 0.12, 0, 0.12], shape = lathe([[0.05, -0.25, 1], [0.12, -0.235], [0.19, -0.14], [0.222, -0.01], [0.21, 0.1], [0.175, 0.17], [0.175, 0.205], [0.205, 0.245], [0.19, 0.262, 1]], 1.08, 0.95);
  // Own space after the turn: +y forwards, -z up. A slumped brow hangs over both eyes.
  const browL = cone([0.02, 0.13, -0.17], [0.19, 0.07, -0.13], 0.032, 0.045), browR = cone([-0.02, 0.13, -0.17], [-0.17, 0.1, -0.12], 0.036, 0.028), solid = blend(0.05, shape, browL, browR);
  const eyeL = at(ellipsoid(0.05, 0.036, 0.12), [0.092, 0.135, -0.17], [0.55, 0.42, 0.3]), eyeR = at(ellipsoid(0.034, 0.03, 0.12), [-0.085, 0.142, -0.17], [0.55, -0.4, -0.35]);
  const upper = at(plane([0, 0.32, 1], 0.05), [0, 0, 0]), lower: Sdf = (x, y, z) => -upper(x, y, z) + 0.006, teeth = (s: number, n: number): Sdf => (x, y, z) => { const a0 = Math.atan2(x, -z * s), a = a0 + 0.16 * Math.sin(a0 * 3 + n), w = Math.abs(((a * n / 3.1416) % 1 + 1) % 1 - 0.5) * 2; return Math.max((0.25 - 0.1 * w * (0.55 + 0.45 * Math.sin(a0 * 4.3 + n * 2)) - y) * 0.6, Math.hypot(x, z) - 0.4); };
  const horn = tube(curve3([[0.15, -0.02, -0.13], [0.25, -0.02, -0.2], [0.31, -0.07, -0.29], [0.3, -0.16, -0.36], [0.24, -0.23, -0.37]], 5), t => 0.042 - 0.016 * t), stub = inter(tube(curve3([[-0.15, -0.02, -0.13], [-0.25, -0.02, -0.2], [-0.32, -0.08, -0.28]], 5), 0.038), at(plane([-0.6, 0.2, -0.75], 0.335), [0, 0, 0]), 0.004);
  const dh = drips(31, 7, 0.14, 0.25), hl = look({ glaze: rgb('#b59b72'), thin: rgb('#a57a50'), pool: rgb('#7a6448'), seed: 7, body: rgb('#a88c64'), dip: (b, a) => -b.y - 0.02 + dh(a) * 0.9 });
  const pos: P3 = [0, 0.02, 0.06], bx: [P3, P3] = [[-0.36, -0.28, -0.42], [0.36, 0.29, 0.26]];
  add(pot({ name: 'head', bone: 'head', pos, rot: R, solid, wall: 0.026, extra: union(horn, stub), cuts: [lower, eyeL, eyeR, teeth(1, 5), at(cyl(0.15, 0.1), [0, 0.28, 0])], box: bx, h: 0.0062, tris: 940, sherds: 2, look: hl }));
  add(pot({ name: 'jaw', bone: 'jaw', pos: [pos[0], pos[1] + 0.05, pos[2] + 0.04], rot: R, solid: shape, wall: 0.026, cuts: [upper, teeth(-1, 4), at(cyl(0.15, 0.1), [0, 0.28, 0]), at(plane([0, 1, 0], -0.12), [0, 0, 0])], box: bx, h: 0.0065, tris: 270, look: { ...hl, dip: undefined, seed: 8 } }));
}

// ---------- Left shoulder: a stack of plates that fused in the kiln ----------
{
  const plate = (r: number, y: number, x: number, z: number, tilt: number): Sdf => at(lathe([[0.02, -0.012, 1], [r * 0.45, -0.014], [r * 0.52, 0], [r * 0.85, 0.022], [r, 0.05], [r * 0.985, 0.068, 1], [r * 0.8, 0.045], [r * 0.45, 0.02], [0.02, 0.018, 1]] as [number, number, number][]), [x, y, z], [tilt, 0, tilt * 0.6]);
  const stack: [number, number, number, number, number][] = [[0.27, -0.05, 0, 0, 0.05], [0.3, 0.015, 0.02, 0.015, -0.05], [0.285, 0.1, 0.015, -0.02, -0.03], [0.225, 0.155, -0.01, 0.0, 0.1]], P = stack.map(s => plate(...s)), C = [RUST, CREAM, JADE, CREAM], rot: P3 = [0.08, 0, -0.62];
  /* Fills the gaps nobody can see into; the rims stay apart. */ const hub = at(ellipsoid(0.23, 0.12, 0.23), [0.005, 0.03, 0]), solid = union(...P, hub);
  add(pot({ name: 'plates', bone: 'plates', rot, solid, cuts: [wrap([[-0.6, 0.06], [-0.2, 0.0], [0.3, 0.05], [0.4, 0.3], [-0.7, 0.3]], 0.28, 0.17, 0.5, 5, 0.012, 0.045), wrap([[1.5, -0.12], [2.0, -0.1], [2.1, 0.03], [1.7, 0.06], [1.4, 0.0]], 0.28, 0.2, 0.5, 7, 0.01, 0.045)], box: [[-0.34, -0.13, -0.34], [0.34, 0.25, 0.34]], h: 0.014, tris: 760, cap: 7e-7, sherds: 2, look: look({ seed: 9 }),
    after: b => { let k = 0, m = 9; P.forEach((f, i) => { const d = Math.abs(f(b.x, b.y, b.z)); if (d < m) { m = d; k = i; } }); if (m > 0.02) return; const r = Math.hypot(b.x, b.z); set(b, C[k]!); if (k === 1 || k === 3) set(b, INK, smooth(0.01, 0.005, Math.abs(r - 0.2)) + smooth(0.006, 0.003, Math.abs(r - 0.178))); if (b.curv > 0.35) set(b, rgb('#c08a5c'), 0.7); b.r *= 0.35 + 0.65 * b.ao; b.g *= 0.35 + 0.65 * b.ao; b.b *= 0.35 + 0.65 * b.ao; b.glaze = b.curv > 0.35 ? 0 : 1; b.rough = 0.2; } }));
}

// ---------- Right arm: the maul ----------
{
  add(pot({ name: 'armR', bone: 'armR', solid: blend(0.03, lathe([[0.06, -0.42, 1], [0.095, -0.4], [0.1, -0.35], [0.13, -0.26], [0.175, -0.12], [0.18, -0.02], [0.13, 0.08], [0.07, 0.12, 1]]), sphere(0.12)), box: [[-0.21, -0.44, -0.21], [0.21, 0.14, 0.21]], tris: 170, look: look({ seed: 10, body: rgb('#7d5342') }) }));
  const cap = lathe([[0.02, 0.2, 1], [0.07, 0.195], [0.075, 0.165], [0.15, 0.14], [0.225, 0.06], [0.25, -0.04], [0.262, -0.08], [0.25, -0.095, 1]].reverse() as P2[]), dk = drips(41, 7, 0.1, 0.25);
  add(pot({ name: 'capR', bone: 'armR', rot: [0.1, 0, 0.5], pos: [-0.02, 0.0, 0], solid: cap, wall: 0.024, cuts: [at(cyl(0.225, 0.05), [0, -0.12, 0]), wrap([[-0.9, -0.03], [-0.4, 0.05], [0.1, -0.02], [0.2, -0.2], [-1.0, -0.2]], 0.25, 0.1, 0.5, 3, 0.01, 0.04)], box: [[-0.29, -0.13, -0.29], [0.29, 0.23, 0.29]], tris: 220, cap: 1.5e-6, look: look({ ...SLATE, seed: 11, dip: (b, a) => b.y - (0.05 - dk(a)) }) }));
  const jar0 = lathe([[0.15, -0.86, 1], [0.215, -0.845], [0.225, -0.8], [0.205, -0.765], [0.25, -0.67], [0.292, -0.52], [0.285, -0.38], [0.21, -0.24], [0.125, -0.15], [0.105, -0.09], [0.12, -0.02], [0.155, 0.02], [0.14, 0.04, 1]], 1, 1.02), jar: Sdf = (x, y, z) => { let d = jar0(x, y, z); if (Math.abs(d) > 0.06) return d; d = ridge(d, y, -0.36, 0.018, 0.01); d = ridge(d, y, -0.405, 0.014, 0.007); return d + 0.014 * noise(x * 4 + 9, y * 4, z * 4); };
  const studs: Shard[] = [0.2, 1.35, 2.5, 3.7, 5.0].map((a, i) => { const y = [-0.62, -0.54, -0.66, -0.55, -0.6][i]!, r = 0.27; return { pos: [Math.sin(a) * r, y, Math.cos(a) * r] as P3, rot: [1.15 + 0.2 * (i % 2), 0, 0] as P3, pts: [[-0.075, -0.06], [0.07, -0.07], [0.085, 0.06], [0.01, 0.17], [-0.06, 0.08]] as P2[], R: 0.3, t: 0.02, face: [CREAM, COBALT, JADE, CREAM, RUST][i]!, back: RUST, seed: 20 + i }; });
  // Each shard leans outwards from the jar: spin it about the jar's axis after tilting.
  const spun = studs.map((s, i) => { const a = [0.2, 1.35, 2.5, 3.7, 5.0][i]!, e: P3 = [Math.atan2(Math.sin(s.rot[0]) * Math.cos(a), Math.cos(s.rot[0])), Math.asin(Math.sin(a) * Math.sin(s.rot[0]) * 0.0 + Math.sin(a) * 0.85), -Math.sin(a) * s.rot[0] * 0.8]; return { ...s, rot: e }; }), S = spun.map(shard), dj = drips(51, 8, 0.2, 0.16);
  add(pot({ name: 'maul', bone: 'foreR', solid: jar, wall: 0.045, cuts: [at(cyl(0.085, 0.1), [0, 0.08, 0]), wrap([[-0.5, -0.4], [-0.1, -0.33], [0.35, -0.43], [0.25, -0.56], [0.0, -0.5], [-0.3, -0.58]], 0.29, 0.1, 0.6, 7, 0.012, 0.05), wrap([[2.6, -0.5], [3.1, -0.42], [3.6, -0.52], [3.2, -0.66]], 0.29, 0.1, 0.6, 9, 0.012, 0.05)], extra: union(sphere(0.1), tube(curve3([[-0.13, -0.17, 0], [-0.26, -0.13, 0], [-0.33, -0.22, 0], [-0.27, -0.33, 0]], 5), 0.032)), box: [[-0.4, -0.89, -0.34], [0.34, 0.12, 0.34]], h: 0.0105, tris: 620, cap: 6e-7, sherds: 3, near: S, look: look({ seed: 12, body: rgb('#b57a54'), glaze: rgb('#5b2a1c'), thin: rgb('#c4824a'), pool: rgb('#2c110c'), dip: (b, a) => b.y + 0.42 + dj(a) }) }));
  add({ name: 'studs', bone: 'foreR', group: 'body', cap: 4e-7, solid: union(...S), cuts: [(x, y, z) => jar(x, y, z) + 0.03], box: [[-0.52, -0.9, -0.52], [0.52, -0.35, 0.52]], h: 0.0085, tris: 280, paint: shardPaint(spun, undefined, [jar]) });
}

// ---------- Left arm: two jugs and a claw of shards ----------
{
  add(pot({ name: 'armL', bone: 'armL', solid: blend(0.025, lathe([[0.05, -0.33, 1], [0.08, -0.315], [0.085, -0.27], [0.12, -0.17], [0.14, -0.07], [0.12, 0.03], [0.06, 0.08, 1]]), sphere(0.095)), box: [[-0.17, -0.35, -0.17], [0.17, 0.11, 0.17]], tris: 130, look: look({ seed: 13, body: rgb('#8a6452') }) }));
  const fore = lathe([[0.07, -0.33, 1], [0.105, -0.32], [0.115, -0.29], [0.095, -0.265], [0.115, -0.2], [0.14, -0.11], [0.125, -0.03], [0.09, 0.03], [0.105, 0.065], [0.095, 0.075, 1]]), df = drips(61, 5, 0.12, 0.3);
  add(pot({ name: 'foreL', bone: 'foreL', solid: fore, wall: 0.022, extra: sphere(0.08), cuts: [wrap([[0.1, -0.08], [0.6, -0.04], [1.1, -0.1], [0.8, -0.2], [0.3, -0.18]], 0.13, 0.04, 0.4, 5, 0.008, 0.035)], box: [[-0.17, -0.35, -0.17], [0.17, 0.1, 0.17]], tris: 200, cap: 2e-6, look: look({ ...HONEY, seed: 14, dip: (b, a) => b.y + 0.1 + df(a) }) }));
  const claw: Shard[] = [[-0.07, 0.07, 0.45, 0], [0.0, 0.085, 0.3, 1], [0.075, 0.06, 0.4, 2], [-0.02, -0.085, -0.55, 3]].map(([x, z, t, i]) => ({ pos: [x!, -0.13, z!] as P3, rot: [t! + (z! > 0 ? Math.PI : Math.PI), x! * 2.5, x! * 3] as P3, pts: [[-0.045, -0.06], [0.045, -0.06], [0.05, 0.05], [0.015, 0.19], [-0.02, 0.15], [-0.045, 0.05]] as P2[], R: 0.16, t: 0.015, face: [CREAM, JADE, CREAM, RUST][i!]!, back: RUST, seed: 30 + i! }));
  const palm = blend(0.03, lathe([[0.04, -0.13, 1], [0.09, -0.12], [0.115, -0.06], [0.1, 0.01], [0.06, 0.03, 1]]), sphere(0.06));
  add({ name: 'claw', bone: 'handL', group: 'body', cap: 4e-7, solid: union(palm, ...claw.map(shard)), box: [[-0.24, -0.42, -0.3], [0.24, 0.07, 0.3]], h: 0.0065, tris: 330, paint: shardPaint(claw, { solid: palm, paint: slagPaint }) });
}

// ---------- Hips and stumps ----------
{
  const tub = lathe([[0.2, 0.16, 1], [0.27, 0.14], [0.33, 0.05], [0.37, -0.09], [0.4, -0.19], [0.415, -0.225], [0.4, -0.24, 1]].reverse() as P2[], 1, 0.86), dt = drips(71, 9, 0.12, 0.2);
  add(pot({ name: 'tub', bone: 'hips', solid: (x, y, z) => ridge(tub(x, y, z), y, -0.05, 0.016, 0.008), wall: 0.032, cuts: [at(box(0.6, 0.05, 0.6), [0, -0.28, 0]), ...[[0.2, 0.34, -0.1, 1], [1.35, 0.25, -0.14, 2], [2.5, 0.36, -0.08, 3], [3.7, 0.22, -0.15, 4], [5.1, 0.35, -0.1, 5]].map(([a, w, y, s]) => wrap([[a! - w! * 0.4, y!], [a! + w! * 0.3, y! - 0.02], [a! + w!, -0.32], [a! - w!, -0.32]], 0.38, 0.1, 0.7, s!, 0.01, 0.045))], extra: at(ellipsoid(0.27, 0.13, 0.19), [0, 0, 0]), box: [[-0.44, -0.25, -0.38], [0.44, 0.18, 0.38]], h: 0.011, tris: 360, cap: 1.5e-6, sherds: 2, look: look({ seed: 15, body: rgb('#86705e'), ...DARK, dip: (b, a) => b.y - (0.02 - dt(a)) + 0.5 * smooth(-0.1, -0.7, Math.cos(a)) }) }));
  for (const s of [1, -1] as const) {
    const n = s > 0 ? 'L' : 'R', clay = s > 0 ? '#92705a' : '#776258';
    add(pot({ name: 'thigh' + n, bone: 'thigh' + n, solid: blend(0.03, lathe([[0.07, -0.33, 1], [0.12, -0.32], [0.13, -0.28], [0.155, -0.18], [0.165, -0.06], [0.12, 0.04], [0.05, 0.07, 1]]), sphere(0.1)), box: [[-0.19, -0.35, -0.19], [0.19, 0.12, 0.19]], tris: 100, look: look({ seed: 16 + s, body: rgb(clay) }) }));
    // An upturned flowerpot with a broken toe.
    const f0 = lathe([[0.18, -0.215, 1], [0.225, -0.21], [0.23, -0.15], [0.205, -0.135], [0.19, -0.06], [0.155, 0.06], [0.135, 0.08], [0.06, 0.085, 1]], 1, 1.06), toe = cone([-0.05, -0.14, 0.17], [0.05, -0.15, 0.2], 0.07, 0.08), foot: Sdf = (x, y, z) => Math.max(blend(0.04, f0, toe)(x, y, z), -y - 0.213);
    add(pot({ name: 'foot' + n, bone: 'foot' + n, solid: rough(foot, 0.006, (x, y, z) => noise(x * 9, y * 9, z * 9 + s)), cuts: [wrap(s > 0 ? [[0.7, -0.08], [1.2, -0.03], [1.6, -0.1], [1.5, -0.16], [0.9, -0.17]] : [[-0.4, -0.2], [-0.1, -0.12], [0.3, -0.2], [0.2, -0.3], [-0.3, -0.3]], 0.2, 0.15, 0.4, 5 + s, 0.008, 0.04)], box: [[-0.27, -0.225, -0.27], [0.27, 0.11, 0.32]], tris: 190, look: look({ ...(s > 0 ? MOSS : SLATE), seed: 18 + s, body: rgb(clay), dip: s > 0 ? undefined : (b, a) => b.y + 0.02 + 0.03 * Math.sin(a * 3) }) }));
  }
}
