// The firedog: half of a pair. Andirons, called firedogs, stand guard either side of a hearth and hold the logs up; this one kept
// its post, took a poker for a sword, and carries its lost twin as a shield.
import type { Paint, Seg } from './mesher.ts';
import { drips, rgb, set, tint, type Look } from './paint.ts';
import { at, blend, box, cone, curve3, cyl, ellipsoid, fbm, lathe, noise, smooth, sphere, torus, tube, union, wrap, type P3, type Sdf } from './sdf.ts';
import { pot } from './fused.ts';

export const FIREDOG_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { FIREDOG_SEGS.push(...s); };
const CLAY: Look = { body: rgb('#9a5f47'), recess: rgb('#44241a'), edge: rgb('#e6b286'), inside: rgb('#5a2614'), glaze: rgb('#2c3a34'), thin: rgb('#8a7a4e'), pool: rgb('#121c1a'), fire: 1, mottle: 0.25, rough: 0.78 };
/** Old hearth iron: near black, worn bright where hands and logs rubbed it, rust in the corners. */
const iron = (hot?: (b: { x: number; y: number; z: number }) => number): Paint => b => {
  const g = fbm(b.x * 14, b.y * 14, b.z * 14, 3), k = hot ? hot(b) : 0; set(b, rgb('#3d3e48')); tint(b, 1 + 0.45 * g); set(b, rgb('#7a4326'), smooth(0.08, 0.4, g) * 0.55 + smooth(0.75, 0.3, b.ao) * 0.35); set(b, rgb('#b9bac4'), smooth(0.2, 0.75, b.curv) * 0.45); b.rough = 0.4 + 0.2 * g; b.glaze = 0.35;
  if (k > 0) { set(b, rgb('#ff9a48'), k); b.fire = k; }
};
const metal = (name: string, bone: string, solid: Sdf, bx: [P3, P3], h: number, tris: number, more: Partial<Seg> = {}, hot?: Parameters<typeof iron>[0]) => add({ name, bone, group: 'body', solid, box: bx, h, tris, cap: 1.4e-6, paint: iron(hot), ...more });

// ---------- Body: a barrel of a pot behind a fire basket ----------
{
  const barrel = lathe([[0.2, -0.12, 1], [0.27, -0.06], [0.335, 0.12], [0.36, 0.3], [0.33, 0.44], [0.2, 0.53], [0.14, 0.56, 1]], 1.08, 0.86), dk = drips(5, 8, 0.16, 0.2), door = at(box(0.15, 0.13, 0.2, 0.02), [0, 0.16, 0.3]);
  add(pot({ name: 'chest', bone: 'chest', solid: barrel, wall: 0.04, cuts: [door, wrap([[2.4, 0.1], [2.7, 0.24], [3.1, 0.18], [3.3, 0.02], [2.8, -0.03]], 0.32, 0.12, 0.6, 4, 0.012, 0.05)], box: [[-0.42, -0.15, -0.36], [0.42, 0.6, 0.36]], h: 0.0135, tris: 1250, cap: 1.5e-6, sherds: 5, look: { ...CLAY, seed: 1, dip: (b, a) => b.y - 0.3 + dk(a) } }));
  const bars = union(...[-0.1, -0.035, 0.035, 0.1].map(x => cone([x, 0.01, 0.305 - x * x * 1.2], [x, 0.31, 0.325 - x * x * 1.2], 0.014)), ...[0.015, 0.305].map(y => at(box(0.175, 0.02, 0.022, 0.01), [0, y, 0.305])), ...[1, -1].map(s => at(box(0.02, 0.16, 0.024, 0.01), [0.165 * s, 0.16, 0.285], [0, 0.35 * s, 0])));
  metal('grate', 'chest', bars, [[-0.23, -0.04, 0.2], [0.23, 0.36, 0.38]], 0.0085, 420);
  add({ name: 'coals', bone: 'chest', group: 'body', solid: (x, y, z) => at(ellipsoid(0.17, 0.09, 0.1), [0, 0.08, 0.17])(x, y, z) + 0.016 * noise(x * 24, y * 24, z * 24), box: [[-0.2, -0.05, 0.03], [0.2, 0.2, 0.3]], h: 0.0115, tris: 130, cap: 2e-6, paint: b => { set(b, rgb('#ff9a4a')); set(b, rgb('#2a1410'), smooth(0.0, 0.35, b.curv) * 0.6); b.ao = 1; b.fire = 1 - 0.6 * smooth(0.0, 0.35, b.curv); b.rough = 0.9; } });
  const band = (y: number, r: number) => (x: number, Y: number, z: number) => { const q = Math.hypot(x / 1.08, z / 0.86) - r, d = Math.abs(Y - y); return Math.hypot(Math.max(Math.abs(q) * 0.88 - 0.012, 0), Math.max(d - 0.018, 0)) - 0.007; };
  metal('band', 'chest', union(band(0.385, 0.358)), [[-0.43, 0.33, -0.36], [0.43, 0.44, 0.36]], 0.0105, 380);
}
metal('hips', 'hips', blend(0.03, at(ellipsoid(0.24, 0.13, 0.19), [0, 0, 0]), at(torus(0.215, 0.032), [0, 0.07, 0])), [[-0.29, -0.17, -0.27], [0.29, 0.14, 0.27]], 0.0125, 330);
for (const [i, a] of [-0.75, 0, 0.75].entries()) { const s = Math.sin(a), c = Math.cos(a); add(pot({ name: 'tasset' + i, bone: 'hips', solid: at(ellipsoid(0.115, 0.17, 0.035), [s * 0.23, -0.12, c * 0.2], [0.12, a, 0]), box: [[-0.4, -0.32, 0.03], [0.4, 0.08, 0.3]], h: 0.0115, tris: 150, cap: 1.5e-6, look: { ...CLAY, seed: 30 + i, dip: b => -b.y - 0.17 + 0.02 * Math.sin(b.x * 30) } })); }
metal('tail', 'tail', tube(curve3([[0, 0, 0.04], [0, 0.03, -0.13], [0, 0.16, -0.23], [0, 0.31, -0.2], [0, 0.35, -0.1], [0, 0.28, -0.06], [0, 0.24, -0.11]], 5), t => 0.036 - 0.014 * t), [[-0.06, -0.06, -0.3], [0.06, 0.41, 0.1]], 0.0085, 240);

// ---------- Head: a hound's helm ----------
{
  const skull: Sdf = blend(0.05, at(ellipsoid(0.165, 0.17, 0.18), [0, 0.08, 0]), at(box(0.085, 0.07, 0.15, 0.045), [0, 0.055, 0.22], [0.1, 0, 0])), brow = blend(0.02, ...[1, -1].map(s => cone([0.03 * s, 0.165, 0.17], [0.15 * s, 0.2, 0.06], 0.034, 0.026))), ear = (s: number) => at(cone([0, 0, 0], [0.05 * s, 0.25, -0.09], 0.062, 0.014), [0.105 * s, 0.17, -0.03]), slit = (s: number) => at(ellipsoid(0.06, 0.018, 0.07), [0.1 * s, 0.13, 0.15], [0, 0.6 * s, 0.28 * s]), hollow = (s: number) => at(cone([0, 0.03, 0.035], [0.035 * s, 0.17, -0.02], 0.026, 0.01), [0.108 * s, 0.17, -0.015]);
  const f = blend(0.022, skull, brow, ear(1), ear(-1), at(sphere(0.042), [0, 0.085, 0.36]), tube([[0, 0.17, 0.22], [0, 0.265, 0.06], [0, 0.25, -0.12], [0, 0.1, -0.19]], 0.018)), cut = union(slit(1), slit(-1), hollow(1), hollow(-1), at(box(0.2, 0.05, 0.4), [0, -0.055, 0.2]));
  metal('head', 'head', (x, y, z) => Math.max(f(x, y, z), -cut(x, y, z)), [[-0.24, -0.12, -0.24], [0.24, 0.48, 0.44]], 0.0105, 1250, { sherds: 2 });
  add({ name: 'eyes', bone: 'head', group: 'body', solid: union(...[1, -1].map(s => at(ellipsoid(0.045, 0.014, 0.03), [0.093 * s, 0.129, 0.13], [0, 0.6 * s, 0.28 * s]))), box: [[-0.16, 0.09, 0.07], [0.16, 0.17, 0.19]], h: 0.0055, tris: 90, cap: 6e-7, paint: b => { set(b, rgb('#ffb45a')); b.ao = 1; b.fire = 1; b.rough = 0.3; } });
  const teeth = union(...[1, -1].flatMap(s => [0.12, 0.19, 0.255].map((z, i) => cone([0.058 * s, -0.02, z], [0.056 * s, 0.035 + (i === 2 ? 0.03 : 0), z + 0.01], 0.017, 0.005))));
  metal('jaw', 'jaw', blend(0.012, at(box(0.075, 0.032, 0.15, 0.025), [0, -0.045, 0.14], [0.08, 0, 0]), at(ellipsoid(0.11, 0.05, 0.08), [0, -0.04, 0]), teeth), [[-0.14, -0.12, -0.1], [0.14, 0.09, 0.33]], 0.0075, 360);
}
// ---------- Limbs: iron rods in clay pipes ----------
for (const s of [1, -1] as const) {
  const n = s > 0 ? 'L' : 'R', dome = at(ellipsoid(0.17, 0.15, 0.17), [0.03 * s, 0.03, 0]), dk = drips(12 + s, 5, 0.06, 0.3);
  add(pot({ name: 'pauldron' + n, bone: 'up' + n, solid: dome, wall: 0.03, cuts: [at(box(0.3, 0.1, 0.3), [0, -0.13, 0])], extra: at(sphere(0.045), [0.04 * s, 0.18, 0]), box: [[-0.24, -0.14, -0.22], [0.24, 0.25, 0.22]], h: 0.0115, tris: 430, cap: 1.3e-6, sherds: 2, look: { ...CLAY, seed: 6 + s, dip: (b, a) => b.y - 0.03 + dk(a) } }));
  metal('up' + n, 'up' + n, cone([0, 0, 0], [0, -0.32, 0], 0.068, 0.055), [[-0.1, -0.41, -0.1], [0.1, 0.09, 0.1]], 0.0125, 90);
  add(pot({ name: 'fore' + n, bone: 'fore' + n, solid: lathe([[0.05, -0.27, 1], [0.075, -0.25], [0.085, -0.12], [0.1, 0.0], [0.08, 0.05], [0.04, 0.07, 1]]), extra: at(torus(0.078, 0.016), [0, -0.23, 0]), box: [[-0.13, -0.3, -0.13], [0.13, 0.09, 0.13]], h: 0.0098, tris: 220, cap: 1.2e-6, look: { ...CLAY, seed: 8 + s, dip: b => b.y + 0.09 + 0.012 * Math.sin(Math.atan2(b.x, b.z) * 4) } }));
  const fist = blend(0.022, at(ellipsoid(0.075, 0.07, 0.065), [0, -0.01, 0]), ...[-0.045, 0, 0.045].map(y => at(ellipsoid(0.035, 0.026, 0.045), [0.02 * s, y, 0.05])));
  metal('hand' + n, 'hand' + n, fist, [[-0.11, -0.11, -0.1], [0.11, 0.1, 0.13]], 0.0095, 160);
  add(pot({ name: 'thigh' + n, bone: 'thigh' + n, solid: lathe([[0.06, -0.4, 1], [0.085, -0.36], [0.125, -0.18], [0.12, -0.03], [0.07, 0.06, 1]]), box: [[-0.15, -0.43, -0.15], [0.15, 0.09, 0.15]], h: 0.0115, tris: 200, cap: 1.3e-6, look: { ...CLAY, seed: 10 + s } }));
  metal('shin' + n, 'shin' + n, blend(0.015, cone([0, -0.02, 0], [0, -0.38, 0], 0.07, 0.05), at(sphere(0.09), [0, 0, 0.03]), at(ellipsoid(0.035, 0.17, 0.04), [0, -0.17, 0.06])), [[-0.12, -0.46, -0.11], [0.12, 0.12, 0.15]], 0.0115, 210);
  // Feet end in a scroll, as every andiron's do.
  metal('toe' + n, 'toe' + n, blend(0.012, at(ellipsoid(0.075, 0.05, 0.1), [0, 0.0, 0.0]), tube(curve3([[0, -0.01, 0.05], [0, -0.025, 0.17], [0, 0.015, 0.245], [0, 0.075, 0.23], [0, 0.085, 0.18], [0, 0.055, 0.17]], 4), t => 0.04 - 0.012 * t)), [[-0.1, -0.08, -0.13], [0.1, 0.14, 0.31]], 0.0088, 250);
}
// ---------- Poker: gripped a third of the way up, hot at the point ----------
{
  const L = 1.12, rod: Sdf = (x, y, z) => { const a = y * 34, c = Math.cos(a), s = Math.sin(a), X = Math.abs(x * c - z * s), Z = Math.abs(x * s + z * c), tw = smooth(0.12, 0.2, y) * (1 - smooth(0.62, 0.7, y)), sq = Math.max(X, Z) - 0.021, ro = Math.hypot(x, z) - 0.023; return Math.max(tw > 0 ? sq * 0.75 * tw + ro * (1 - tw) : ro, y - L + 0.06, -y - 0.32); };
  const point = cone([0, L - 0.12, 0], [0, L + 0.12, 0], 0.036, 0.006), hook = tube(curve3([[0, L - 0.2, 0], [0, L - 0.09, 0.085], [0, L - 0.02, 0.18], [0, L - 0.09, 0.245]], 5), t => 0.031 - 0.02 * t), ring = at(torus(0.055, 0.016), [0, -0.37, 0], [Math.PI / 2, 0, 0]);
  metal('poker', 'poker', blend(0.012, rod, point, hook, ring, at(cyl(0.05, 0.014, 0.008), [0, 0.1, 0])), [[-0.09, -0.46, -0.08], [0.09, L + 0.15, 0.29]], 0.0088, 760, {}, b => smooth(L - 0.42, L - 0.08, b.y));
}
// ---------- The twin: an andiron's front, held by the shaft ----------
{
  const shaft = lathe([[0.03, -0.42, 1], [0.05, -0.38], [0.04, -0.2], [0.075, -0.1], [0.045, 0.0], [0.05, 0.12], [0.09, 0.24], [0.055, 0.36], [0.075, 0.4], [0.04, 0.44], [0.09, 0.53], [0.085, 0.6], [0.02, 0.67, 1]]), leg = (s: number) => tube(curve3([[0, -0.34, 0], [0.13 * s, -0.36, 0.02], [0.25 * s, -0.48, 0.03], [0.29 * s, -0.63, 0.03], [0.37 * s, -0.66, 0.03], [0.4 * s, -0.59, 0.03]], 4), t => 0.044 - 0.014 * t), scroll = (s: number) => tube(curve3([[0, 0.03, 0], [0.16 * s, -0.02, 0.01], [0.3 * s, 0.06, 0.01], [0.31 * s, 0.21, 0.01], [0.2 * s, 0.25, 0.01], [0.17 * s, 0.17, 0.01], [0.22 * s, 0.14, 0.01]], 5), t => 0.034 - 0.012 * t);
  metal('dog', 'dog', at(blend(0.014, shaft, leg(1), leg(-1), scroll(1), scroll(-1)), [0, 0, 0.12]), [[-0.47, -0.73, 0.0], [0.47, 0.71, 0.25]], 0.0115, 1300, { sherds: 3 });
}

