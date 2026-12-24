// Mother Lustre: a tall lady poured rather than built. Three coats of glaze, ochre under emerald under plum, hang on her like
// skirts and run at every hem; more of it has run down over her eyes. Inside, where nobody is to look, is the first pot she ever
// thumbed. Bone-local coordinates, faces +z, its left is +x.
import type { Brush, Paint, Seg } from './mesher.ts';
import { drips, rgb, set, tint, type RGB } from './paint.ts';
import { at, blend, clamp, cone, curve3, cut, cyl, ellipsoid, fbm, hash, lathe, mix, noise, smax, smin, smooth, sphere, torus, tube, union, type P2, type P3, type Sdf } from './sdf.ts';

export const MOTHER_SEGS: Seg[] = [];
const add = (...s: (Omit<Seg, 'group'>)[]) => { for (const q of s) MOTHER_SEGS.push({ group: 'body', ...q }); };

// ---------- Glaze ----------
interface Coat { base: RGB; deep: RGB; vein: RGB }
const coat = (a: string, b: string, c: string): Coat => ({ base: rgb(a), deep: rgb(b), vein: rgb(c) });
const PLUM = coat('#8e3f98', '#2c0e38', '#e0b4d6'), EMERALD = coat('#348a44', '#134020', '#a8d096'), OCHRE = coat('#a87a26', '#3a2208', '#e2c078'), INDIGO = coat('#4a44a0', '#1b1848', '#c4bcec'), GOLD = rgb('#e8b45a'), MILK = coat('#e9e4e4', '#a79fb4', '#ffffff');
/** Thick glaze: pale where it streaks and stretches, dark where it gathers. `hem` is the local height where the runs end. */
const glazed = (c: Coat, o: { seed?: number; streak?: number; hem?: number; /** Gold worn onto every raised edge. */ gild?: number; fire?: (b: Brush) => number } = {}): Paint => b => {
  const S = (o.seed ?? 1) * 7.3, a = Math.atan2(b.x, b.z), big = fbm(b.x * 3 + S, b.y * 1.6, b.z * 3, 3), run = noise(a * 5 + S, b.y * 0.9 + big, S) + 0.5 * noise(a * 13 + S, b.y * 1.6, 4);
  set(b, c.base); tint(b, 1 + 0.35 * big); set(b, c.vein, (o.streak ?? 0.55) * smooth(0.12, 0.62, run)); set(b, c.vein, 0.4 * smooth(0.15, 0.6, b.curv));
  set(b, c.deep, clamp(smooth(0.85, 0.3, b.ao) * 0.8 + smooth(0, -0.45, b.curv) * 0.7 + (o.hem !== undefined ? 0.5 * smooth(o.hem + 0.22, o.hem, b.y) : 0)));
  if (o.gild) set(b, GOLD, o.gild * smooth(0.1, 0.42, b.curv));
  b.rough = 0.13 + 0.08 * Math.abs(big); b.glaze = 1; b.fire = o.fire ? clamp(o.fire(b)) : 0;
};
const COPPER: Paint = b => { const g = fbm(b.x * 12, b.y * 12, b.z * 12, 3); set(b, rgb('#a5623f')); tint(b, 1 + 0.5 * g); set(b, rgb('#4a2f28'), smooth(0.85, 0.35, b.ao) * 0.8); set(b, rgb('#5c7058'), 0.7 * smooth(0.12, 0.34, g)); set(b, rgb('#e2a27c'), smooth(0.15, 0.6, b.curv) * 0.7); b.rough = 0.34; b.glaze = 0.25; };

/** Hanging folds: radius by height, creased more and more towards the hem, ending in runs. */
function drape(o: { R: (y: number) => number; top: number; hem: number; folds: number; crease: number; run: number; seed: number; k?: number }): Sdf {
  const d = drips(o.seed, Math.round(o.folds * 1.3), o.run, 0.11), S = o.seed * 3.1;
  return (x, y, z) => {
    const r = Math.hypot(x, z), a = Math.atan2(x, z), t = clamp((o.top - y) / (o.top - o.hem)), w = a * o.folds + 0.9 * Math.sin(a * 3 + S) + 0.5 * t * Math.sin(a * 2 + S * 2), fold = 1 - Math.abs(Math.sin(w / 2)) ** 1.6 * 2;
    const R = o.R(y) * (1 + 0.035 * Math.sin(a * 2 + S)) - o.crease * t ** 1.2 * fold, low = o.hem - d(a) - 0.05 * Math.sin(w), under = low + 0.55 * Math.max(0, R - r) - y;
    return smax(smax((r - R) * (o.k ?? 0.72), under * 0.7, 0.07), y - o.top, 0.05);
  };
}
const knots = (p: P2[]) => (y: number) => { let i = 0; while (i < p.length - 2 && y < p[i + 1]![0]) i++; const [a, b] = [p[i]!, p[i + 1]!]; return mix(a[1], b[1], smooth(0, 1, clamp((y - a[0]) / (b[0] - a[0]))) * 0.4 + 0.6 * clamp((y - a[0]) / (b[0] - a[0]))); };

// ---------- Skirts ----------
const GOWN = knots([[0.05, 0.25], [-0.12, 0.34], [-0.45, 0.55], [-0.85, 0.78], [-1.15, 0.96], [-1.32, 1.08]]);
{
  const bell = drape({ R: GOWN, top: 0.05, hem: -1.4, folds: 11, crease: 0.075, run: 0, seed: 2 }), puddle: Sdf = (x, y, z) => { const a = Math.atan2(x, z), R = 1.13 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7 + 2) + 0.03 * Math.sin(a * 13), r = Math.hypot(x, z); return Math.max(Math.hypot(Math.max(r - R + 0.07, 0), (y + 1.32) * 1.0) - 0.07, r - R) * 0.8; };
  add({ name: 'gown', bone: 'skirt', solid: (x, y, z) => Math.max(smin(bell(x, y, z), puddle(x, y, z), 0.12), -1.315 - y), box: [[-1.42, -1.33, -1.42], [1.42, 0.1, 1.42]], h: 0.022, tris: 3000, cap: 2.4e-6, sherds: 4, chunk: 0.14, paint: glazed(OCHRE, { seed: 1 }) });
  add({ name: 'tierB', bone: 'tierB', solid: drape({ R: y => GOWN(y - 0.03) + 0.075 - 0.02 * y, top: 0.06, hem: -0.68, folds: 9, crease: 0.075, run: 0.3, seed: 5 }), box: [[-1.05, -1.1, -1.05], [1.05, 0.12, 1.05]], h: 0.02, tris: 2300, cap: 2e-6, sherds: 4, chunk: 0.12, paint: glazed(EMERALD, { seed: 2, hem: -0.86 }) });
  add({ name: 'tierA', bone: 'tierA', solid: drape({ R: y => GOWN(y) + 0.14 - 0.12 * y, top: 0.07, hem: -0.3, folds: 8, crease: 0.06, run: 0.27, seed: 9 }), box: [[-0.85, -0.68, -0.85], [0.85, 0.13, 0.85]], h: 0.0175, tris: 1800, cap: 1.6e-6, sherds: 3, chunk: 0.12, paint: glazed(PLUM, { seed: 3, hem: -0.45, gild: 0.8 }) });
}
// ---------- Trunk ----------
{
  const trunk = lathe([[0.26, -0.06, 1], [0.245, 0.06], [0.26, 0.2], [0.33, 0.4], [0.355, 0.54], [0.31, 0.68], [0.17, 0.78], [0.105, 0.88], [0.098, 1.0], [0.12, 1.08, 1]] as P2[], 1, 0.78), caps = blend(0.09, trunk, at(sphere(0.135), [0.34, 0.62, 0]), at(sphere(0.135), [-0.34, 0.62, 0]));
  const body = glazed(OCHRE, { seed: 4 }), skin = glazed(MILK, { seed: 5, streak: 0.3 });
  add({ name: 'torso', bone: 'torso', solid: caps, box: [[-0.52, -0.08, -0.36], [0.52, 1.1, 0.36]], h: 0.0125, tris: 900, cap: 1.2e-6, sherds: 3, chunk: 0.08, paint: b => (b.y > 0.76 + 0.03 * Math.sin(Math.atan2(b.x, b.z) * 5) ? skin : body)(b) });
  const shell = (g: number, top: number, hem: number, run: number, seed: number, o: number): Sdf => { const d = drips(seed, 9, run, 0.15); return (x, y, z) => { const Y = y + o, a = Math.atan2(x, z); return smax(smax(caps(x, Y, z) - g, hem - d(a) - Y, 0.05), Y - top, 0.04); }; };
  add({ name: 'bodice', bone: 'bodice', solid: shell(0.045, 0.76, 0.42, 0.26, 21, 0.46), box: [[-0.6, -0.36, -0.42], [0.6, 0.36, 0.42]], h: 0.0125, tris: 900, cap: 1.2e-6, sherds: 3, chunk: 0.08, paint: glazed(EMERALD, { seed: 6 }) });
  // The mantle stands up behind the neck like the lip of a pitcher.
  const cape = shell(0.105, 0.8, 0.52, 0.3, 27, 0.62), collar: Sdf = (x, y, z) => { const r = Math.hypot(x, z * 1.05), a = Math.abs(Math.atan2(x, -z)), H = 0.17 + 0.27 * smooth(2.1, 0.5, a), R = 0.2 + 0.42 * Math.max(0, y - 0.1); return smax(Math.abs(r - R) - 0.036, Math.max(y - H - 0.02 * Math.sin(a * 9), 0.02 - y), 0.03) * 0.8; };
  add({ name: 'mantle', bone: 'mantle', solid: blend(0.07, cape, collar), box: [[-0.66, -0.5, -0.5], [0.66, 0.5, 0.48]], h: 0.0125, tris: 1500, cap: 1.2e-6, sherds: 3, chunk: 0.08, paint: glazed(PLUM, { seed: 7, gild: 1 }) });
}
// ---------- Head ----------
{
  const face = blend(0.06, at(ellipsoid(0.19, 0.245, 0.2), [0, 0.17, 0]), at(ellipsoid(0.115, 0.1, 0.11), [0, 0.0, 0.07]), cone([0, 0.2, 0.17], [0, 0.105, 0.222], 0.022, 0.032)), lips = blend(0.012, at(ellipsoid(0.042, 0.015, 0.02), [0, 0.034, 0.183]), at(ellipsoid(0.03, 0.013, 0.018), [0, 0.012, 0.18])), neck = cone([0, -0.12, -0.02], [0, 0.02, 0], 0.1, 0.095);
  // Glaze has run from the hair down over the eyes, and nobody has dared to mention it.
  const veil = drips(33, 9, 0.13, 0.2), skin = glazed(MILK, { seed: 8, streak: 0.25 }), ink = glazed(INDIGO, { seed: 9, streak: 0.3 }), mask: Sdf = (x, y, z) => { const d = face(x, y, z); return d > 0.1 ? d : smax(d - 0.03, 0.262 - veil(Math.atan2(x, z)) - y, 0.03); };
  add({ name: 'head', bone: 'head', solid: union(blend(0.03, face, neck), lips, mask), box: [[-0.28, -0.24, -0.27], [0.28, 0.48, 0.3]], h: 0.0085, tris: 1500, cap: 6e-7, sherds: 3, chunk: 0.08, paint: b => { if (mask(b.x, b.y, b.z) < 0.006) return ink(b); skin(b); if (lips(b.x, b.y, b.z) < 0.004) { set(b, rgb('#7c2440'), 0.9); } else set(b, rgb('#c08a92'), 0.22 * smooth(0.09, 0.02, Math.hypot(Math.abs(b.x) - 0.11, b.y - 0.07))); } });
  // Hair pulled up like clay on a wheel: one rope wound to a point, pinned with her brushes.
  const pts: P3[] = Array.from({ length: 34 }, (_, i) => { const t = i / 33, a = t * 6.28319 * 3.4, R = 0.17 * (1 - t) ** 0.8 + 0.012; return [Math.sin(a) * R + 0.03 * t, 0.02 + 0.56 * t, Math.cos(a) * R - 0.12 * t]; });
  const rope = tube(pts, t => 0.105 * (1 - 0.72 * t)), core = cone([0, -0.02, 0], [0.03, 0.46, -0.1], 0.17, 0.045);
  add({ name: 'hair', bone: 'hair', solid: blend(0.03, core, rope), box: [[-0.36, -0.2, -0.36], [0.36, 0.72, 0.36]], h: 0.0125, tris: 1500, cap: 1e-6, sherds: 2, chunk: 0.09, paint: glazed(INDIGO, { seed: 10, streak: 0.8, gild: 0.9 }) });
  const pin = (p: P3, q: P3): [Sdf, Sdf] => { const m = p.map((v, i) => mix(v, q[i]!, 0.8)) as P3; return [cone(p, m, 0.015, 0.02), cone(m, q, 0.033, 0.008)]; }, pins = [pin([-0.3, 0.02, 0.1], [0.42, 0.34, -0.16]), pin([0.34, 0.06, 0.12], [-0.4, 0.44, -0.12]), pin([0.05, 0.1, 0.25], [-0.2, 0.66, -0.36])], tips = union(...pins.map(q => q[1]));
  add({ name: 'pins', bone: 'hair', solid: union(...pins.flat()), box: [[-0.5, -0.05, -0.44], [0.5, 0.72, 0.3]], h: 0.0085, tris: 420, cap: 6e-7, paint: b => { const t = tips(b.x, b.y, b.z) < 0.004; set(b, rgb(t ? '#e0c89a' : '#b0533a')); if (t) set(b, OCHRE.base, smooth(0.0, 0.5, noise(b.x * 20, b.y * 20, b.z * 20)) * 0.8); tint(b, 1 + 0.2 * noise(b.x * 60, b.y * 60, b.z * 60)); b.rough = t ? 0.9 : 0.4; b.glaze = 0; } });
}
// ---------- Arms ----------
for (const [S, s] of [['R', -1], ['L', 1]] as const) {
  const q = s * 3 + 40, skin = glazed(MILK, { seed: q, streak: 0.3 }), dip = drips(q, 5, 0.12, 0.3);
  add({ name: 'arm' + S, bone: 'arm' + S, solid: blend(0.04, cone([0, 0, 0], [0, -0.56, 0], 0.095, 0.07), at(sphere(0.082), [0, -0.56, 0])), box: [[-0.13, -0.68, -0.13], [0.13, 0.13, 0.13]], h: 0.011, tris: 260, cap: 8e-7, paint: glazed(OCHRE, { seed: q + 1 }) });
  add({ name: 'fore' + S, bone: 'fore' + S, solid: union(blend(0.03, cone([0, 0, 0], [0, -0.5, 0], 0.074, 0.048), at(sphere(0.055), [0, -0.54, 0])), at(torus(0.062, 0.014), [0, -0.44, 0], [0.1, 0, 0.08]), at(torus(0.064, 0.011), [0, -0.405, 0], [-0.06, 0, -0.1])), box: [[-0.12, -0.62, -0.12], [0.12, 0.1, 0.12]], h: 0.0095, tris: 380, cap: 5e-7, paint: b => (Math.hypot(b.x, b.z) > 0.0605 && b.y < -0.36 && b.y > -0.48 ? COPPER : skin)(b) });
  // Bell sleeves, emerald like the coat they belong to.
  add({ name: 'sleeve' + S, bone: 'sleeve' + S, solid: cut(drape({ R: y => 0.1 + 0.32 * clamp(-y / 0.42) ** 1.3, top: 0.12, hem: -0.36, folds: 6, crease: 0.035, run: 0.2, seed: q }), at(ellipsoid(0.27, 0.2, 0.27), [0, -0.52, 0]), 0.03), box: [[-0.5, -0.66, -0.5], [0.5, 0.17, 0.5]], h: 0.0145, tris: 850, cap: 1.2e-6, sherds: 2, chunk: 0.08, paint: glazed(EMERALD, { seed: q + 2, hem: -0.46 }) });
  // Long fingers, dyed to the wrist.
  const grip = s < 0, F = [-0.036, -0.012, 0.013, 0.037], finger = (x: number, i: number): Sdf => tube(curve3(grip ? [[x, -0.09, 0.02], [x, -0.17, 0.04], [x, -0.18, -0.02], [x, -0.12, -0.03]] : [[x, -0.09, 0], [x * 1.6, -0.18 - 0.01 * (i % 2), 0.02 + 0.012 * i], [x * 2.1, -0.265 + 0.03 * Math.abs(i - 1.4), 0.0 + 0.02 * i]], 4), t => 0.0195 - 0.008 * t);
  const palm = blend(0.02, cone([0, 0, 0], [0, -0.09, 0], 0.044, 0.05), ...F.map(finger), tube(curve3([[-s * 0.03, -0.03, 0.02], [-s * 0.075, -0.09, 0.05], [grip ? 0 : -s * 0.09, -0.15, grip ? 0.075 : 0.07]], 4), t => 0.022 - 0.008 * t)), ink = glazed(INDIGO, { seed: q + 3 });
  add({ name: 'hand' + S, bone: 'hand' + S, solid: at(palm, [0, 0, 0]), box: [[-0.15, -0.32, -0.08], [0.15, 0.07, 0.14]], h: 0.0065, tris: 520, cap: 3e-7, paint: b => (b.y < 0.0 - dip(Math.atan2(b.x, b.z)) * 0.2 ? ink : skin)(b) });
}
{
  // The ladle, as long as she is wide. The bowl is never empty.
  const pole = tube(curve3([[0, 0.02, -0.75], [0, 0, 0], [0, -0.01, 0.8], [0, 0.03, 1.22]], 6), t => 0.024 + 0.006 * Math.sin(t * 9)), hook = tube(curve3([[0, 0.02, -0.75], [0, 0.0, -0.86], [0, -0.08, -0.9], [0, -0.12, -0.82]], 5), 0.02), cup = cut(at(ellipsoid(0.27, 0.235, 0.27), [0, 0, 1.45]), at(cyl(0.232, 0.3), [0, 0.32, 1.45]), 0.012), lip = at(torus(0.25, 0.02), [0, 0.05, 1.45]), wet: Sdf = at(cyl(0.24, 0.035, 0.02), [0, 0.018, 1.45]), run = union(tube([[0.25, 0.05, 1.5], [0.262, -0.1, 1.51], [0.24, -0.24, 1.5]], t => 0.03 - 0.012 * t), tube([[-0.2, 0.05, 1.6], [-0.21, -0.06, 1.61], [-0.19, -0.15, 1.6]], 0.024)), liquid = glazed(OCHRE, { seed: 60, fire: () => 0.75 });
  add({ name: 'ladle', bone: 'ladle', solid: union(blend(0.03, pole, cup), hook, lip, wet, run), box: [[-0.32, -0.3, -0.95], [0.32, 0.16, 1.77]], h: 0.0115, tris: 1100, cap: 6e-7, paint: b => (wet(b.x, b.y, b.z) < 0.008 && Math.hypot(b.x, b.z - 1.45) < 0.236 || run(b.x, b.y, b.z) < 0.006 ? liquid : COPPER)(b) });
}
// ---------- The first pot she ever made ----------
{
  const wall = lathe([[0.3, 0, 1], [0.37, 0.04], [0.5, 0.2], [0.55, 0.42], [0.51, 0.62], [0.45, 0.76], [0.46, 0.84], [0.43, 0.88, 1]] as P2[]), dab = (a: number, y: number, r: number): Sdf => at(sphere(r), [Math.sin(a) * 0.56, y, Math.cos(a) * 0.56]);
  // Rows of thumb marks all the way round, no two alike.
  const thumbs = Array.from({ length: 27 }, (_, i) => ({ a: i * 0.7 + 0.25 * hash(i), y: 0.16 + 0.22 * Math.floor(i / 9) + 0.06 * hash(i + 30), r: 0.1 + 0.03 * hash(i + 60) })), marks: Sdf = (x, y, z) => { let d = 1e9; const a = Math.atan2(x, z), r = Math.hypot(x, z); for (const m of thumbs) { if (m.y > 0.3 && Math.cos(m.a) > 0.72) continue; let q = a - m.a; q -= Math.round(q / 6.28319) * 6.28319; d = Math.min(d, Math.hypot(q * 0.52, y - m.y, (r - 0.6) * 0.75) - m.r); } return d; };
  const wob: Sdf = (x, y, z) => { const a = Math.atan2(x, z), k = 1 + 0.035 * Math.sin(a * 2 + 1) + 0.02 * Math.sin(a * 5), Y = y - (0.05 * Math.sin(a + 0.7) + 0.022 * Math.sin(a * 4)) * smooth(0.4, 0.9, y); return wall(x / k, Y, z / k) * 0.9; }, inside: Sdf = (x, y, z) => { const r = Math.hypot(x, z); return Math.max(r - (0.36 + 0.06 * Math.sin(y * 5)), 0.1 - y); };
  const eyes = union(at(ellipsoid(0.085, 0.135, 0.16), [0.17, 0.5, 0.5], [0, 0, -0.16]), at(ellipsoid(0.095, 0.122, 0.16), [-0.165, 0.485, 0.5], [0, 0, 0.2]));
  const clay: Paint = b => { const big = fbm(b.x * 5, b.y * 5, b.z * 5, 3), fine = noise(b.x * 45, b.y * 45, b.z * 45); set(b, rgb('#e6d3bb')); tint(b, 1 + 0.35 * big + 0.12 * fine); set(b, rgb('#94705a'), clamp(smooth(0.85, 0.3, b.ao) * 0.85 + smooth(0, -0.4, b.curv) * 0.4)); set(b, rgb('#fbf0de'), 0.6 * smooth(0.1, 0.5, b.curv)); b.rough = 0.92; b.glaze = 0; if (eyes(b.x, b.y, b.z) < 0.012) set(b, rgb('#1d100c'), 0.9); if (Math.hypot(b.x, b.z) < 0.35 && b.y < 0.75) tint(b, 0.35); };
  add({ name: 'pot', bone: 'pot', solid: cut(cut(cut(wob, marks, 0.05), inside, 0.03), eyes, 0.02), box: [[-0.64, -0.01, -0.64], [0.64, 1.0, 0.64]], h: 0.0125, tris: 2000, cap: 1e-6, sherds: 5, chunk: 0.07, paint: clay });
  for (const [S, s] of [['R', -1], ['L', 1]] as const) { const mitt = blend(0.05, cone([0, 0, 0], [0, -0.3, 0.02], 0.085, 0.07), at(ellipsoid(0.1, 0.12, 0.07), [0, -0.37, 0.02]), cone([0, -0.33, 0.03], [-s * 0.11, -0.4, 0.06], 0.045, 0.035)); add({ name: 'paw' + S, bone: 'paw' + S, solid: (x, y, z) => mitt(x, y, z) + 0.012 * noise(x * 12 + s, y * 12, z * 12), box: [[-0.2, -0.54, -0.14], [0.2, 0.12, 0.18]], h: 0.0115, tris: 320, cap: 7e-7, paint: clay }); }
}
