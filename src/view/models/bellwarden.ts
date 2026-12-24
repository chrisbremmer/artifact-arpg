// The bellwarden: a thin watchman who lives inside a cracked bell and is also its clapper. Big glazed bell above, sticks below, so it
// reads as a lamp-post in a crowd of lumps. Bone-local coordinates, faces +z, its left is +x.
import type { Seg } from './mesher.ts';
import { drips, rgb, set, type Look } from './paint.ts';
import { at, blend, curve3, cyl, ellipsoid, lathe, noise, smooth, sphere, torus, tube, union, wrap, type P2, type P3, type Sdf } from './sdf.ts';
import { pot, shard, shardPaint, type Shard } from './fused.ts';

export const BELLWARDEN_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { BELLWARDEN_SEGS.push(...s); };
const CLAY: Look = { body: rgb('#b0785a'), recess: rgb('#54301f'), edge: rgb('#ecc394'), inside: rgb('#5a2c1a'), glaze: rgb('#59683a'), thin: rgb('#b59a58'), pool: rgb('#222c18'), fire: 1, mottle: 0.25, rough: 0.8 };
const look = (l: Partial<Look>): Look => ({ ...CLAY, ...l }), CREAM = rgb('#dccfb2'), INK = rgb('#2b2024');

// ---------- The bell. Origin in the middle of its mouth ----------
{
  const prof: P2[] = [[0.535, 0.0], [0.53, 0.045], [0.47, 0.12], [0.415, 0.28], [0.385, 0.5], [0.355, 0.68], [0.29, 0.82], [0.17, 0.9], [0.1, 0.915]], b0 = lathe([[0.515, -0.012, 1], ...prof, [0.04, 0.92, 1]] as P2[]);
  const band = (d: number, y: number, a: number, w: number, k: number) => d - k * smooth(w, w * 0.35, Math.abs(y - a)), bell: Sdf = (x, y, z) => { let d = b0(x, y, z); if (Math.abs(d) > 0.06) return d; d = band(d, y, 0.2, 0.022, 0.014); d = band(d, y, 0.25, 0.012, 0.008); d = band(d, y, 0.66, 0.018, 0.011); return d + 0.01 * noise(x * 3, y * 3 + 4, z * 3); };
  // The crack that spoiled its note runs from the lip nearly to the shoulder, and a bite is gone beside it.
  const crack = wrap([[-0.32, -0.1], [-0.2, 0.1], [-0.27, 0.2], [-0.12, 0.33], [-0.2, 0.47], [-0.06, 0.62], [-0.03, 0.6], [-0.1, 0.46], [0.0, 0.33], [-0.1, 0.21], [0.1, 0.13], [0.3, 0.17], [0.5, 0.06], [0.55, -0.1]], 0.45, 0.1, 0.8, 5, 0.008, 0.04), bite = wrap([[2.5, -0.1], [2.65, 0.09], [2.95, 0.05], [3.15, 0.14], [3.35, 0.04], [3.45, -0.1]], 0.5, 0.1, 0.8, 8, 0.01, 0.04), dg = drips(12, 10, 0.2, 0.15);
  const loop = blend(0.03, tube(curve3([[-0.1, 0.9, 0], [-0.13, 1.03, 0], [0, 1.12, 0], [0.13, 1.03, 0], [0.1, 0.9, 0]], 5), 0.042), at(sphere(0.055), [0, 1.13, 0])), studs = Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) / 8 * Math.PI * 2; return at(ellipsoid(0.035, 0.05, 0.035), [Math.sin(a) * 0.395, 0.45, Math.cos(a) * 0.395]); });
  add(pot({ name: 'bell', bone: 'bell', solid: bell, wall: 0.042, cuts: [at(cyl(0.475, 0.06), [0, -0.03, 0]), crack, bite], extra: union(loop, ...studs.filter((_, i) => i !== 0 && i !== 7)), box: [[-0.6, -0.03, -0.6], [0.6, 1.21, 0.6]], h: 0.0125, tris: 2300, sherds: 6, look: look({ seed: 1, dip: (b, a) => b.y - (0.3 - dg(a)) }),
    after: b => { if (b.skin !== 'outer') return; const w = smooth(0.012, 0.004, Math.abs(b.y - 0.105) - 0.03); set(b, CREAM, 0.85 * w); if (w > 0.5) { b.glaze = 0.2; b.rough = 0.6; } if (Math.abs(b.y - 0.66) < 0.02) set(b, CREAM, 0.7); } }));
}
// ---------- Who lives in it: a clapper with a face ----------
{
  const face = lathe([[0.05, -0.24, 1], [0.12, -0.23], [0.19, -0.14], [0.2, -0.05], [0.15, 0.06], [0.08, 0.15], [0.05, 0.28], [0.06, 0.33, 1]]), eyes = [[0.075, -0.07, 0.044], [-0.07, -0.065, 0.036]] as const;
  add(pot({ name: 'head', bone: 'head', solid: blend(0.03, face, at(ellipsoid(0.13, 0.03, 0.05), [0, -0.012, 0.155], [0.3, 0, 0.1])), cuts: [...eyes.map(([x, y, r]) => at(sphere(r), [x, y, 0.185])), at(ellipsoid(0.055, 0.016, 0.06), [0.005, -0.16, 0.18], [0, 0, 0.12])], box: [[-0.23, -0.27, -0.23], [0.23, 0.35, 0.24]], h: 0.0085, tris: 520, sherds: 2, look: look({ seed: 2, fire: 0, body: rgb('#cda57e'), glaze: rgb('#e2d6bc'), thin: rgb('#c79a6a'), pool: rgb('#9a8c70'), dip: b => b.y + 0.02 + 0.02 * Math.sin(b.x * 30) }) }));
  add({ name: 'eyes', bone: 'head', group: 'body', solid: union(...eyes.map(([x, y, r]) => at(sphere(r * 0.82), [x, y, 0.175]))), box: [[-0.14, -0.13, 0.11], [0.15, 0.0, 0.24]], h: 0.0055, tris: 90, cap: 4e-7, paint: b => { set(b, rgb('#ffc070')); b.rough = 0.2; b.glaze = 1; b.ao = 1; b.fire = 1; } });
}
// ---------- Sticks: a bottle for a body, spouts and handles for limbs, test tiles strung round the hips ----------
add(pot({ name: 'trunk', bone: 'chest', solid: lathe([[0.06, -0.12, 1], [0.12, -0.1], [0.15, 0.0], [0.13, 0.14], [0.085, 0.27], [0.09, 0.36], [0.17, 0.44], [0.16, 0.5], [0.07, 0.53, 1]]), cuts: [wrap([[-0.6, 0.02], [-0.1, 0.1], [0.4, 0.04], [0.2, -0.06], [-0.4, -0.05]], 0.14, 0.09, 0.4, 3, 0.006, 0.03)], box: [[-0.2, -0.14, -0.2], [0.2, 0.55, 0.2]], h: 0.0095, tris: 360, sherds: 2, look: look({ seed: 3, dip: b => b.y - 0.3 + 0.02 * Math.sin(b.x * 40) }) }));
const tiles: Shard[] = Array.from({ length: 7 }, (_, i) => { const a = (i + 0.3) / 7 * Math.PI * 2, L = [0.2, 0.26, 0.17, 0.24, 0.28, 0.19, 0.23][i]!; return { pos: [Math.sin(a) * 0.17, -0.02, Math.cos(a) * 0.17] as P3, rot: [-0.3 * Math.cos(a), a, 0.0] as P3, pts: [[-0.055, 0.05], [0.055, 0.05], [0.06, -L], [-0.05, -L + 0.03]] as P2[], R: 0.4, t: 0.013, face: rgb(['#dccfb2', '#4a6a9a', '#59683a', '#a8543a', '#dccfb2', '#b8862a', '#4a6a9a'][i]!), back: rgb('#a8694c'), seed: 40 + i }; });
add({ name: 'tiles', bone: 'hips', group: 'body', solid: union(at(torus(0.16, 0.02), [0, 0.02, 0]), ...tiles.map(shard)), box: [[-0.34, -0.36, -0.34], [0.34, 0.1, 0.34]], h: 0.0085, tris: 420, cap: 4e-7, paint: shardPaint(tiles, { solid: at(torus(0.16, 0.022), [0, 0.02, 0]), paint: b => { set(b, INK); b.rough = 0.8; b.glaze = 0; } }) });
const stick = (r0: number, r1: number, L: number, k: number): Sdf => blend(0.012, tube(curve3([[0, 0.0, 0], [0, -L * 0.33, k], [0, -L * 0.7, k * 0.6], [0, -L, 0]], 4), t => r0 + (r1 - r0) * t - 0.01 * Math.sin(t * Math.PI)), sphere(r0 * 1.2));
for (const s of [1, -1] as const) {
  const n = s > 0 ? 'L' : 'R', c = s > 0 ? '#b98662' : '#9a6a50';
  add(pot({ name: 'arm' + n, bone: 'arm' + n, solid: stick(0.048, 0.04, 0.4, 0.014), box: [[-0.08, -0.45, -0.08], [0.08, 0.08, 0.09]], h: 0.0068, tris: 90, look: look({ seed: 4 + s, body: rgb(c) }) }));
  add(pot({ name: 'fore' + n, bone: 'fore' + n, solid: stick(0.044, 0.034, 0.4, 0.012), box: [[-0.07, -0.45, -0.07], [0.07, 0.07, 0.08]], h: 0.0068, tris: 90, look: look({ seed: 7 + s, body: rgb('#c89a72') }) }));
  const palm = blend(0.02, at(ellipsoid(0.06, 0.045, 0.07), [0, 0, 0]), ...[-0.05, 0, 0.05].map(z => tube([[0, 0.0, z], [-0.055 * s, 0.045, z * 1.2], [-0.105 * s, 0.035, z * 1.25]], t => 0.022 - 0.006 * t)));
  add(pot({ name: 'hand' + n, bone: 'hand' + n, solid: palm, box: [[-0.15, -0.07, -0.11], [0.15, 0.1, 0.11]], h: 0.0062, tris: 170, look: look({ seed: 10 + s, body: rgb('#8a5a44') }) }));
  add(pot({ name: 'thigh' + n, bone: 'thigh' + n, solid: stick(0.06, 0.046, 0.4, 0.018), box: [[-0.09, -0.46, -0.09], [0.09, 0.09, 0.1]], h: 0.0072, tris: 90, look: look({ seed: 13 + s, body: rgb(c) }) }));
  add(pot({ name: 'shin' + n, bone: 'shin' + n, solid: stick(0.05, 0.036, 0.42, -0.014), box: [[-0.08, -0.47, -0.09], [0.08, 0.08, 0.08]], h: 0.0068, tris: 90, look: look({ seed: 16 + s, body: rgb('#c89a72'), dip: s > 0 ? b => -b.y - 0.24 : undefined }) }));
  const f0 = blend(0.03, at(lathe([[0.11, -0.06, 1], [0.105, -0.03], [0.06, 0.0], [0.04, 0.03, 1]], 1, 1.15), [0, 0, 0.03]), sphere(0.045)), foot: Sdf = (x, y, z) => Math.max(f0(x, y, z), -y - 0.058);
  add(pot({ name: 'foot' + n, bone: 'foot' + n, solid: foot, box: [[-0.14, -0.065, -0.13], [0.14, 0.07, 0.19]], h: 0.0068, tris: 110, look: look({ seed: 19 + s, body: rgb('#8a5a44') }) }));
}
