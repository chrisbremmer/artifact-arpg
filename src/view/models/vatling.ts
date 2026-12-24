// The vatling: the dregs of a glaze vat that learned to hop, still wearing the pot they were left in. Break the pot and there are two of
// it, each with a sherd for a hat. Bone-local coordinates, faces +z, its left is +x.
import type { Brush, Seg } from './mesher.ts';
import { drips, rgb, set, tint, type Look } from './paint.ts';
import { at, blend, clamp, curve3, cyl, ellipsoid, fbm, lathe, noise, smooth, sphere, tube, union, wrap, type P2, type Sdf } from './sdf.ts';
import { pot, shard, shardPaint, type Shard } from './fused.ts';

export const VATLING_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { VATLING_SEGS.push(...s); };
const JAR: Look = { body: rgb('#b8763c'), recess: rgb('#4a2418'), edge: rgb('#f0c088'), inside: rgb('#3a1c18'), glaze: rgb('#b8862a'), thin: rgb('#d9b060'), pool: rgb('#5a3410'), fire: 0.15, mottle: 0.28, rough: 0.8 };
const DEEP = rgb('#0c4a2e'), GREEN = rgb('#1f9f5e'), LIGHT = rgb('#a8e08a'), PLUM = rgb('#8a2f7a');
/** Two glazes that never quite mixed: green with plum pulled through it. */
const goo = (b: Brush) => { const n = fbm(b.x * 3.2 + 1.5 * noise(b.x * 2, b.y * 2, b.z * 2), b.y * 6, b.z * 3.2, 3); set(b, DEEP); set(b, GREEN, clamp(0.35 + 0.65 * smooth(-0.35, 0.35, n) + 0.3 * b.ny)); set(b, PLUM, 0.85 * smooth(0.16, 0.26, n) * smooth(0.42, 0.3, n)); set(b, LIGHT, 0.5 * smooth(0.55, 1, b.ny)); tint(b, 0.5 + 0.5 * b.ao); b.rough = 0.1; b.glaze = 1; b.fire = 0; };

// ---------- The pot, cracked right down the front ----------
{
  const body = lathe([[0.02, 0.0, 1], [0.26, 0.0], [0.34, 0.06], [0.455, 0.2], [0.47, 0.32], [0.41, 0.42], [0.43, 0.47], [0.4, 0.49], [0.02, 0.5, 1]] as P2[]), dg = drips(9, 9, 0.2, 0.17);
  const crack = wrap([[-0.05, 0.6], [0.06, 0.4], [-0.02, 0.3], [0.09, 0.2], [0.03, 0.09], [0.1, 0.12], [0.16, 0.22], [0.07, 0.31], [0.17, 0.4], [0.24, 0.6]], 0.45, 0.2, 0.8, 5, 0.006, 0.04), bite = wrap([[2.1, 0.6], [2.2, 0.36], [2.5, 0.4], [2.75, 0.3], [3.0, 0.42], [3.2, 0.6]], 0.45, 0.2, 0.8, 6, 0.01, 0.04), nick = wrap([[-1.5, 0.6], [-1.35, 0.41], [-1.1, 0.44], [-0.95, 0.6]], 0.45, 0.2, 0.8, 7, 0.01, 0.04);
  const lugs = [1, -1].map(s => tube(curve3([[s * 0.42, 0.39, -0.04], [s * 0.54, 0.4, -0.04], [s * 0.56, 0.29, -0.04], [s * 0.45, 0.24, -0.04]], 5), 0.028));
  add(pot({ name: 'pot', bone: 'pot', solid: (x, y, z) => { const d = body(x, y, z); return Math.abs(d) > 0.06 ? d : d + 0.008 * noise(x * 4, y * 4, z * 4); }, wall: 0.045, cuts: [at(cyl(0.37, 0.1), [0, 0.52, 0]), crack, bite, nick], extra: union(...lugs), box: [[-0.62, -0.03, -0.52], [0.62, 0.52, 0.52]], h: 0.0125, tris: 1700, sherds: 6, look: look({ seed: 1, dip: (b, a) => b.y - (0.36 - dg(a)) }), after: b => { if (b.skin === 'outer') set(b, rgb('#ece0c4'), 0.8 * smooth(0.016, 0.006, Math.abs(b.y - 0.13))); } }));
}
function look(l: Partial<Look>): Look { return { ...JAR, ...l }; }
// ---------- What lives in it ----------
{
  const rnd: Sdf = blend(0.12, at(ellipsoid(0.4, 0.34, 0.39), [0, 0.2, 0]), at(ellipsoid(0.27, 0.2, 0.26), [0, 0.44, 0])), lobes = [0.5, 1.7, 2.9, 4.1, 5.3].map((a, i) => at(ellipsoid(0.12, 0.1 + 0.03 * (i % 2), 0.12), [Math.sin(a) * 0.36, 0.12 - 0.03 * (i % 3), Math.cos(a) * 0.36])), brow = blend(0.05, at(ellipsoid(0.1, 0.04, 0.06), [0.13, 0.45, 0.27], [0.2, 0, -0.35]), at(ellipsoid(0.1, 0.04, 0.06), [-0.13, 0.44, 0.27], [0.2, 0, 0.35]));
  const all = blend(0.07, rnd, ...lobes, brow), mouth = blend(0.02, at(ellipsoid(0.17, 0.045, 0.12), [0, 0.215, 0.4], [0.1, 0, 0.05]), at(ellipsoid(0.08, 0.05, 0.1), [0.05, 0.19, 0.4])), eyes = [[0.125, 0.35, 0.056], [-0.12, 0.34, 0.046]] as const;
  add(pot({ name: 'blob', bone: 'blob', solid: (x, y, z) => all(x, y, z) + 0.012 * noise(x * 5, y * 5, z * 5), cuts: [mouth, ...eyes.map(([x, y, r]) => at(sphere(r * 1.12), [x, y, 0.35]))], box: [[-0.52, -0.18, -0.52], [0.52, 0.68, 0.52]], h: 0.0135, tris: 1800, sherds: 4, look: look({ seed: 2 }), after: b => { goo(b); const m = mouth(b.x, b.y, b.z); set(b, rgb('#1c0a20'), smooth(0.012, -0.004, m)); } }));
  add({ name: 'eyes', bone: 'blob', group: 'body', solid: union(...eyes.map(([x, y, r]) => at(sphere(r), [x, y, 0.345]))), box: [[-0.19, 0.27, 0.27], [0.2, 0.42, 0.42]], h: 0.0065, tris: 100, cap: 4e-7, paint: b => { set(b, rgb('#fff0c8')); b.rough = 0.15; b.glaze = 1; b.ao = 1; b.fire = 0.9; } });
  add(pot({ name: 'knob', bone: 'knob', solid: blend(0.05, at(ellipsoid(0.17, 0.12, 0.17), [0, 0.02, 0]), tube(curve3([[0, 0.05, 0], [0.02, 0.17, -0.02], [0.08, 0.24, -0.04], [0.13, 0.21, -0.05]], 5), t => 0.07 - 0.045 * t)), box: [[-0.2, -0.13, -0.2], [0.2, 0.3, 0.2]], h: 0.0105, tris: 330, look: look({ seed: 3 }), after: goo }));
  for (const s of [1, -1] as const) add(pot({ name: s > 0 ? 'armL' : 'armR', bone: s > 0 ? 'armL' : 'armR', solid: blend(0.03, tube(curve3([[-s * 0.06, 0, 0], [s * 0.08, 0.02, 0.03], [s * 0.17, -0.06, 0.07]], 4), t => 0.075 - 0.02 * t), at(ellipsoid(0.07, 0.065, 0.07), [s * 0.18, -0.08, 0.08])), box: [[-0.28, -0.18, -0.1], [0.28, 0.12, 0.18]], h: 0.0095, tris: 200, look: look({ seed: 4 + s }), after: goo }));
}
// ---------- A hat, for later ----------
{
  const hat: Shard = { pos: [0, 0.05, 0], rot: [Math.PI / 2 + 0.12, 0, 0.1], pts: [[-0.27, -0.12], [-0.08, -0.24], [0.2, -0.2], [0.29, 0.02], [0.13, 0.22], [-0.16, 0.2]], R: 0.4, t: 0.022, face: rgb('#b8862a'), back: rgb('#b8763c'), band: rgb('#ece0c4'), seed: 21 };
  add({ name: 'cap', bone: 'cap', group: 'body', solid: shard(hat), box: [[-0.34, -0.12, -0.32], [0.34, 0.2, 0.32]], h: 0.0095, tris: 200, cap: 4e-7, paint: shardPaint([hat]) });
}
