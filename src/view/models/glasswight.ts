// The glasswight: somebody blown out of glass and left on the pipe, thin as a bubble and nearly empty. It stands on a goblet's foot and
// its arms were drawn out until they were blades. All openwork, because it has to read as hollow without being see-through.
// Bone-local coordinates, faces +z, its left is +x.
import type { Brush, Seg } from './mesher.ts';
import { rgb, set, tint, type Look } from './paint.ts';
import { at, blend, clamp, curve3, ellipsoid, fbm, lathe, noise, smooth, sphere, torus, tube, union, wrap, type P2, type Sdf } from './sdf.ts';
import { pot } from './fused.ts';

export const GLASSWIGHT_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { GLASSWIGHT_SEGS.push(...s); };
const DEEP = rgb('#3a1d6a'), LILAC = rgb('#b9a4ff'), PALE = rgb('#ece4ff'), ROSE = rgb('#c04a9a');
const GLASS: Look = { body: rgb('#7a62c0'), recess: DEEP, edge: PALE, inside: rgb('#4a2050'), glaze: rgb('#7a62c0'), thin: LILAC, pool: DEEP, fire: 0.8, mottle: 0.05, rough: 0.12, breaks: 0.4 };
/** Glass is dark where you look through a lot of it and pale where it was drawn thin. */
const glass = (thin: (b: Brush) => number, rose = 0) => (b: Brush): void => {
  const t = clamp(thin(b)), swirl = smooth(0.1, 0.5, fbm(b.x * 3 + b.y * 2, b.y * 5, b.z * 3 + 7, 3)); if (b.skin === 'inner') { set(b, rgb('#2a1048'), 0.6); return; }
  set(b, DEEP); set(b, rgb('#7a62c0'), smooth(0, 0.5, t)); set(b, LILAC, smooth(0.45, 0.8, t)); set(b, PALE, smooth(0.8, 1, t)); set(b, ROSE, rose * swirl * (1 - t)); if (b.skin === 'edge') set(b, PALE, 0.8); b.rough = 0.08; b.glaze = 1; tint(b, 0.6 + 0.4 * b.ao);
};
const look = (seed: number, l: Partial<Look> = {}): Look => ({ ...GLASS, seed, ...l });

// ---------- Foot and stem: a goblet's ----------
add(pot({ name: 'base', bone: 'base', solid: lathe([[0.02, 0.0, 1], [0.29, 0.0], [0.315, 0.018], [0.27, 0.036], [0.12, 0.06], [0.05, 0.12], [0.035, 0.16, 1]]), box: [[-0.34, -0.02, -0.34], [0.34, 0.18, 0.34]], h: 0.0105, tris: 420, sherds: 4, look: look(1), after: glass(b => smooth(0.08, 0.31, Math.hypot(b.x, b.z)) * 0.9) }));
add(pot({ name: 'stem', bone: 'stem', solid: blend(0.02, tube([[0, -0.02, 0], [0, 0.2, 0], [0, 0.45, 0], [0, 0.66, 0]], t => 0.034 + 0.05 * smooth(0.55, 1, t)), at(ellipsoid(0.075, 0.055, 0.075), [0, 0.13, 0]), at(torus(0.05, 0.02), [0, 0.23, 0]), at(ellipsoid(0.055, 0.04, 0.055), [0, 0.32, 0])), box: [[-0.12, -0.05, -0.12], [0.12, 0.72, 0.12]], h: 0.0085, tris: 380, sherds: 2, look: look(2), after: glass(b => 0.35 + 0.6 * smooth(0.075, 0.03, Math.hypot(b.x, b.z))) }));
// ---------- The body: one long bubble, torn into windows while it was soft ----------
{
  const f: Sdf = (x, y, z) => blob(x, y, z) + 0.012 * noise(x * 4, y * 3, z * 4), blob = lathe([[0.05, -0.05, 1], [0.1, 0.0], [0.17, 0.14], [0.185, 0.3], [0.14, 0.42], [0.1, 0.48, 1]]);
  const holes = [wrap([[-0.3, 0.08], [0.0, 0.03], [0.3, 0.1], [0.36, 0.26], [0.1, 0.36], [-0.25, 0.3]], 0.17, 0.05, 0.4, 3, 0.004, 0.05), wrap([[2.2, 0.08], [2.8, 0.05], [3.2, 0.14], [3.1, 0.34], [2.5, 0.36]], 0.17, 0.05, 0.4, 4, 0.004, 0.05), wrap([[4.0, 0.12], [4.6, 0.08], [4.9, 0.28], [4.3, 0.33]], 0.17, 0.05, 0.4, 5, 0.004, 0.05)];
  add(pot({ name: 'waist', bone: 'waist', solid: f, wall: 0.026, cuts: holes, box: [[-0.24, -0.08, -0.24], [0.24, 0.52, 0.24]], h: 0.0095, tris: 900, sherds: 4, look: look(3), after: glass(b => 0.25 + 0.6 * smooth(0.12, 0.2, Math.hypot(b.x, b.z)) * smooth(0.45, 0.2, Math.abs(b.y - 0.25)), 0.8) }));
  const chest = blend(0.05, lathe([[0.05, -0.04, 1], [0.1, 0.0], [0.17, 0.12], [0.22, 0.27], [0.2, 0.38], [0.1, 0.46], [0.055, 0.54], [0.05, 0.62, 1]], 1.1, 0.8), at(ellipsoid(0.1, 0.075, 0.08), [0.2, 0.36, 0]), at(ellipsoid(0.1, 0.075, 0.08), [-0.2, 0.36, 0]));
  const heart = wrap([[-0.42, 0.16], [-0.05, 0.07], [0.35, 0.14], [0.5, 0.3], [0.2, 0.37], [-0.1, 0.33], [-0.45, 0.36]], 0.2, 0.05, 0.4, 6, 0.004, 0.05), back = wrap([[2.5, 0.12], [3.1, 0.06], [3.75, 0.16], [3.6, 0.34], [2.8, 0.36]], 0.2, 0.05, 0.4, 7, 0.004, 0.05);
  add(pot({ name: 'chest', bone: 'chest', solid: (x, y, z) => chest(x, y, z) + 0.01 * noise(x * 4, y * 3 + 9, z * 4), wall: 0.028, cuts: [heart, back], box: [[-0.33, -0.07, -0.24], [0.33, 0.66, 0.24]], h: 0.0105, tris: 1100, sherds: 5, look: look(4), after: glass(b => 0.2 + 0.7 * smooth(0.1, 0.24, Math.hypot(b.x, b.z)), 0.8) }));
  // What keeps it going: the last of the gather, still soft, hung in the ribs.
  add({ name: 'gather', bone: 'chest', group: 'body', solid: blend(0.03, at(ellipsoid(0.065, 0.085, 0.06), [0.0, 0.2, 0]), tube([[0, 0.24, 0], [0.01, 0.4, 0]], 0.014)), box: [[-0.1, 0.09, -0.09], [0.1, 0.44, 0.09]], h: 0.0085, tris: 130, cap: 4e-7, paint: b => { set(b, rgb('#c2502a')); b.rough = 0.2; b.glaze = 1; b.ao = 1; b.fire = 0.75; } });
}
// ---------- The head: a long drop with thumb-dents for eyes, and the pipe it was blown on ----------
{
  const drop: Sdf = blend(0.03, at(ellipsoid(0.125, 0.19, 0.14), [0, 0.06, 0], [-0.25, 0, 0]), tube(curve3([[0, 0.18, -0.05], [0.02, 0.32, -0.12], [0.03, 0.4, -0.22]], 4), t => 0.06 - 0.03 * t), at(ellipsoid(0.045, 0.09, 0.05), [0, -0.12, 0.05])), eyes = [[0.052, 0.05, 0.036, 0.055], [-0.052, 0.055, 0.03, 0.062]] as const;
  add(pot({ name: 'head', bone: 'head', solid: drop, wall: 0.026, cuts: [...eyes.map(([x, y, a, b]) => at(ellipsoid(a, b, 0.07), [x, y, 0.14], [0, 0, x * 5])), at(ellipsoid(0.02, 0.045, 0.06), [0.004, -0.085, 0.13])], box: [[-0.17, -0.24, -0.27], [0.17, 0.46, 0.2]], h: 0.0085, tris: 760, sherds: 3, look: look(5), after: glass(b => 0.35 + 0.5 * smooth(0.05, 0.3, b.y) + 0.3 * smooth(0.02, 0.12, b.z), 0.5) }));
  add({ name: 'eyes', bone: 'head', group: 'body', solid: union(...eyes.map(([x, y]) => at(sphere(0.027), [x, y, 0.075]))), box: [[-0.09, 0.01, 0.03], [0.09, 0.1, 0.12]], h: 0.0055, tris: 70, cap: 4e-7, paint: b => { set(b, rgb('#ffd0b0')); b.rough = 0.2; b.glaze = 1; b.ao = 1; b.fire = 1; } });
  add({ name: 'pipe', bone: 'head', group: 'body', solid: blend(0.012, tube([[0.03, 0.39, -0.21], [0.045, 0.52, -0.36], [0.06, 0.66, -0.52]], 0.024), at(torus(0.026, 0.012), [0.058, 0.64, -0.5], [-0.84, 0, 0])), box: [[-0.02, 0.33, -0.57], [0.12, 0.72, -0.15]], h: 0.0085, tris: 130, cap: 4e-7, paint: b => { set(b, rgb('#3a3034')); set(b, rgb('#9a5a34'), smooth(0.05, 0.35, fbm(b.x * 18, b.y * 18, b.z * 18, 3))); b.rough = 0.55; b.glaze = 0; } });
}
// ---------- Arms: a drawn rod, then a long flat edge like a broken pane ----------
for (const s of [1, -1] as const) {
  const n = s > 0 ? 'L' : 'R', L = s > 0 ? 0.92 : 0.8;
  add(pot({ name: 'arm' + n, bone: 'arm' + n, solid: blend(0.02, tube(curve3([[0, 0.02, 0], [s * 0.025, -0.18, 0], [0, -0.4, 0]], 4), t => 0.05 - 0.02 * t), at(sphere(0.045), [0, -0.4, 0])), box: [[-0.1, -0.46, -0.07], [0.1, 0.09, 0.07]], h: 0.0078, tris: 150, look: look(8 + s), after: glass(b => 0.5 + 0.4 * smooth(-0.05, -0.35, b.y)) }));
  const prof: P2[] = [[-0.03, 0.02], [-0.075, -0.1], [-0.095, -0.3], [-0.06, -L * 0.7], [0.01, -L], [0.045, -L * 0.72], [0.06, -0.35], [0.04, -0.08]], mid = (y: number) => 0.012 + 0.016 * smooth(-L, 0, y);
  const inside = (y: number, z: number) => { let d = -1e9, c = false; for (let i = 0, j = prof.length - 1; i < prof.length; j = i++) { const [ax, ay] = prof[i]!, [bx, by] = prof[j]!; if ((ay > y) !== (by > y) && z < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; const t = clamp(((z - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)), e = Math.hypot(z - ax - t * (bx - ax), y - ay - t * (by - ay)); d = Math.max(d, -e); } return c ? d : -d; };
  // Flat like a pane, thick in the middle, and ground away to nothing at the rim.
  const pane: Sdf = (x, y, z) => { const a = inside(y, -z), t = mid(y) * smooth(0, -0.05, a) + 0.004; return Math.max(a, (Math.abs(x + s * 0.03 * Math.sin(y * 3)) - t) * 0.7); };
  add(pot({ name: 'fore' + n, bone: 'fore' + n, solid: blend(0.012, pane, at(sphere(0.043), [0, 0, 0])), box: [[-0.09, -L - 0.03, -0.09], [0.09, 0.07, 0.13]], h: 0.0078, tris: 420, sherds: 3, look: look(11 + s), after: glass(b => 0.35 + 0.65 * smooth(-0.045, -0.008, inside(b.y, -b.z))) }));
}
