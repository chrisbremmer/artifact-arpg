// The slipjar: a storage jar that something wet moved into. Shut, it is one more pot in the room. Open, the lid is an upper jaw, the
// chipped rim a lower one, and a lump of live clay looks out from between them. Bone-local coordinates, faces +z, its left is +x.
import type { Paint, Seg } from './mesher.ts';
import { drips, rgb, set, tint, type Look } from './paint.ts';
import { at, blend, cone, curve3, cyl, ellipsoid, fbm, inter, lathe, noise, plane, smooth, sphere, tube, union, wrap, type P2, type P3, type Sdf } from './sdf.ts';
import { pot, shard, shardPaint, type Shard } from './fused.ts';

export const SLIPJAR_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { SLIPJAR_SEGS.push(...s); };
const JAR: Look = { body: rgb('#a87a5c'), recess: rgb('#55352a'), edge: rgb('#dfb48a'), inside: rgb('#4a2c22'), glaze: rgb('#2f5f9a'), thin: rgb('#6d8ea6'), pool: rgb('#122a55'), fire: 0, mottle: 0.22, rough: 0.78 };
const SLIP = rgb('#8d7766'), WET = rgb('#75604f');

/** Wet clay: glossy, streaked, darker where it folds. */
const wet: Paint = b => { const big = fbm(b.x * 7, b.y * 7, b.z * 7, 3), run = noise(b.x * 26, b.y * 6, b.z * 26); set(b, WET); tint(b, 1 + 0.3 * big + 0.18 * run); set(b, rgb('#3a2c26'), smooth(0.75, 0.25, b.ao) * 0.7 + smooth(0, -0.5, b.curv) * 0.3); set(b, rgb('#a8917c'), smooth(0.15, 0.6, b.curv) * 0.45); b.rough = 0.24; b.glaze = 1; b.fire = 0; };

// ---------- The jar ----------
const prof: P2[] = [[0.21, 0.02], [0.245, 0.05], [0.36, 0.25], [0.435, 0.48], [0.43, 0.66], [0.35, 0.83], [0.295, 0.9], [0.29, 0.925], [0.315, 0.955], [0.34, 0.98]];
const jar0 = lathe([[0.18, 0, 1], ...prof, [0.32, 1.0, 1]] as P2[]), jar: Sdf = (x, y, z) => { const d = jar0(x, y, z); if (Math.abs(d) > 0.05) return d; return d + 0.008 * smooth(0.012, 0.004, Math.abs(y - 0.735)) + 0.008 * smooth(0.012, 0.004, Math.abs(y - 0.7)) - 0.008 * smooth(0.018, 0.006, Math.abs(y - 0.1)) + 0.012 * noise(x * 3.3, y * 3.3, z * 3.3 + 2); };
const dj = drips(5, 9, 0.24, 0.16), slipRun = drips(17, 7, 0.42, 0.13);
const loop = (s: number, r: number) => tube(curve3([[0.33 * s, 0.84, -0.03], [0.45 * s, 0.87, -0.04], [0.53 * s, 0.77, -0.05], [0.52 * s, 0.65, -0.05], [0.42 * s, 0.58, -0.04]], 5), t => r * (1.25 - 0.4 * Math.sin(t * Math.PI)));
add(pot({
  name: 'jar', bone: 'body', solid: jar, wall: 0.036, extra: union(loop(1, 0.034), inter(loop(-1, 0.034), at(plane([1, 0.15, 0], 0), [-0.475, 0.7, 0]) as Sdf, 0.004)),
  // A bitten rim: what is left standing are teeth.
  cuts: [at(cyl(0.262, 0.3), [0, 0.99, 0]), wrap([[-1.15, 1.1], [-1.05, 0.95], [-0.86, 0.92], [-0.74, 1.0], [-0.62, 0.925], [-0.42, 0.9], [-0.3, 0.985], [-0.14, 0.92], [0.1, 0.895], [0.22, 0.99], [0.42, 0.915], [0.58, 0.93], [0.68, 1.0], [0.84, 0.925], [1.0, 0.95], [1.1, 1.1]], 0.32, 0.1, 0.6, 4, 0.004, 0.03), wrap([[2.3, 0.42], [2.7, 0.36], [3.1, 0.44], [2.95, 0.58], [2.5, 0.6]], 0.42, 0.2, 0.7, 6, 0.012, 0.05)],
  box: [[-0.6, -0.02, -0.48], [0.6, 1.03, 0.48]], h: 0.0095, tris: 8200, sherds: 7, look: { ...JAR, seed: 1, dip: (b, a) => b.y - (0.46 - dj(a)) },
  // Slip that has run down the front, dried pale at the edges.
  after: b => { if (b.skin !== 'outer') return; const a = Math.atan2(b.x, b.z), d = b.y - (0.93 - slipRun(a) * smooth(2.2, 0.9, Math.abs(a))); if (d < -0.012) return; const k = smooth(-0.012, 0.002, d); set(b, SLIP, k * 0.92); tint(b, 1 + 0.2 * k * noise(b.x * 30, b.y * 8, b.z * 30)); b.glaze = Math.max(b.glaze, k * 0.8); b.rough = 0.32; },
}));

// ---------- The lid: hinged at the back, fangs along the front ----------
{
  const L: P3 = [0, 0.01, 0.3], lid = lathe([[0.355, -0.005, 1], [0.365, 0.008], [0.35, 0.03], [0.26, 0.085], [0.14, 0.12], [0.06, 0.13], [0.045, 0.155], [0.07, 0.185], [0.062, 0.215], [0.02, 0.225, 1]] as P2[]), dl = drips(23, 8, 0.09, 0.25);
  const fangs: Shard[] = [[-0.85, 0.075], [-0.45, 0.11], [-0.02, 0.08], [0.38, 0.12], [0.8, 0.07]].map(([a, l], i) => ({ pos: [Math.sin(a!) * 0.3, 0.0, 0.3 + Math.cos(a!) * 0.3] as P3, rot: [0.1, a!, 0] as P3, pts: [[-0.045, 0.03], [0.045, 0.03], [0.03, -l! * 0.5], [0.004, -l!], [-0.03, -l! * 0.45]] as P2[], R: 0.3, t: 0.014, face: rgb('#e2d3b8'), back: rgb('#b99a7c'), seed: 60 + i }));
  const lidP = pot({ name: 'lid', bone: 'lid', pos: L, solid: lid, wall: 0.026, cuts: [at(cyl(0.325, 0.03), [0, -0.022, 0]), wrap([[1.7, -0.04], [2.0, 0.045], [2.4, 0.02], [2.5, -0.04]], 0.35, 0.2, 0.6, 8, 0.008, 0.035)], box: [[-0.39, -0.03, -0.39], [0.39, 0.24, 0.39]], tris: 3000, sherds: 3, look: { ...JAR, seed: 2, dip: (b, a) => 0.27 + dl(a) - Math.hypot(b.x, b.z) } });
  add(lidP, { name: 'fangs', bone: 'lid', group: 'body', solid: union(...fangs.map(shard)), box: [[-0.36, -0.16, 0.2], [0.36, 0.06, 0.68]], h: 0.006, tris: 420, cap: 3e-8, paint: shardPaint(fangs) });
}

// ---------- What lives inside ----------
{
  const lump: Sdf = (x, y, z) => 0.016 * noise(x * 8, y * 8, z * 8) + 0.006 * noise(x * 21, y * 14, z * 21);
  const head = blend(0.07, at(ellipsoid(0.245, 0.17, 0.235), [0, 0.06, -0.01]), at(ellipsoid(0.17, 0.13, 0.16), [0.01, 0.17, -0.02]), at(sphere(0.082), [0.105, 0.2, 0.12]), at(sphere(0.066), [-0.1, 0.215, 0.12]), cone([0, -0.3, 0], [0, 0.0, 0], 0.2, 0.22));
  const eyes = [[0.112, 0.21, 0.185, 0.05], [-0.105, 0.222, 0.172, 0.038]] as const, socket = union(...eyes.map(([x, y, z, r]) => at(sphere(r), [x, y, z]))), maw = at(ellipsoid(0.15, 0.035, 0.12), [0, 0.085, 0.24], [0.15, 0, 0]);
  add({ name: 'clay', bone: 'clay', group: 'body', solid: (x, y, z) => { const d = head(x, y, z); return d > 0.08 ? d : d + lump(x, y, z); }, cuts: [socket, maw], box: [[-0.29, -0.4, -0.28], [0.29, 0.36, 0.28]], h: 0.0085, tris: 1900, sherds: 2, cap: 3e-8, paint: wet });
  add({ name: 'eyes', bone: 'clay', group: 'body', solid: union(...eyes.map(([x, y, z, r]) => at(sphere(r * 0.86), [x, y, z - 0.014]))), box: [[-0.17, 0.14, 0.1], [0.19, 0.29, 0.26]], h: 0.005, tris: 260, cap: 3e-8, paint: b => { set(b, rgb('#ffb070')); b.rough = 0.2; b.glaze = 1; b.ao = 1; b.fire = 1; } });
  const glob = blend(0.05, sphere(0.17), at(sphere(0.09), [0.09, 0.09, 0.03]), at(sphere(0.08), [-0.1, 0.03, 0.08]), at(sphere(0.07), [0.02, -0.11, 0.08]));
  add({ name: 'glob', bone: 'glob', group: 'body', solid: (x, y, z) => { const d = glob(x, y, z); return d > 0.06 ? d : d + lump(x + 3, y, z); }, box: [[-0.25, -0.24, -0.24], [0.25, 0.24, 0.24]], h: 0.0095, tris: 420, cap: 3e-8, paint: b => { wet(b); tint(b, 1.45); } });
  for (let i = 0; i < 4; i++) add({ name: 'strand' + i, bone: 'strand' + i, group: 'body', solid: tube([[0, -0.02, 0], [0.006, 0.05, 0], [-0.004, 0.13, 0.003], [0, 0.22, 0]], t => 0.013 + 0.024 * Math.abs(t * 2 - 1) ** 2.2 + 0.004 * Math.sin(t * 9 + i)), box: [[-0.05, -0.07, -0.05], [0.05, 0.27, 0.05]], h: 0.0055, tris: 130, cap: 3e-8, paint: wet });
}

// ---------- Legs: jar handles for thighs, snapped spouts for shins ----------
for (let i = 0; i < 4; i++) {
  const glazed = i % 2 === 0, k = [1, 0.92, 1.06, 0.96][i]!;
  add(pot({ name: 'leg' + i, bone: 'leg' + i, solid: blend(0.02, tube(curve3([[0, 0.02, 0], [0.012, -0.08, 0.035], [0.0, -0.2, 0.045], [0, -0.32, 0]], 5), t => 0.056 * k - 0.014 * Math.sin(t * Math.PI)), sphere(0.066 * k), at(sphere(0.052), [0, -0.32, 0])), box: [[-0.09, -0.4, -0.09], [0.09, 0.09, 0.13]], h: 0.0062, tris: 620, look: { ...JAR, seed: 5 + i, body: rgb(['#9c6a50', '#7f6a5c', '#a87a5c', '#8a5c48'][i]!), dip: glazed ? b => b.y + 0.2 + 0.02 * Math.sin(b.x * 60) : undefined } }));
  const spout = blend(0.012, tube(curve3([[0, -0.01, 0], [0, -0.12, 0.03], [0, -0.27, 0.025], [0, -0.425, -0.012]], 5), t => 0.052 * k * (1 - t) ** 0.7 + 0.014), at(sphere(0.05), [0, 0, 0])), ringed: Sdf = (x, y, z) => spout(x, y, z) - 0.01 * smooth(0.016, 0.005, Math.abs(y + 0.09));
  add(pot({ name: 'tib' + i, bone: 'tib' + i, solid: ringed, box: [[-0.08, -0.46, -0.07], [0.08, 0.07, 0.1]], h: 0.0058, tris: 560, look: { ...JAR, seed: 9 + i, body: rgb('#c4a184'), dip: glazed ? undefined : b => b.y + 0.13 + 0.015 * Math.sin(b.z * 90) }, after: b => { set(b, SLIP, 0.75 * smooth(-0.26, -0.36, b.y)); } }));
}
