// The ashmoth: soot that gathered in a cold flue until it had a body, and took the broken best plates for wings. The dark, furry
// middle is nothing much to look at; the four painted wings are all of it anyone remembers.
import type { Paint, Seg } from './mesher.ts';
import { rgb, set, tint, type RGB } from './paint.ts';
import { at, blend, clamp, cone, ellipsoid, fbm, noise, smooth, sphere, torus, tube, union, type P2, type Sdf } from './sdf.ts';
import { shard, shardPaint, type Shard } from './fused.ts';

export const ASHMOTH_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { ASHMOTH_SEGS.push(...s); };
/** Fur of soot: clumped, matt, with embers down in it. */
const fur = (f: Sdf, k = 1): Sdf => (x, y, z) => { const d = f(x, y, z); return Math.abs(d) > 0.07 ? d : d + 0.02 * k * noise(x * 13, y * 13, z * 9) + 0.01 * k * noise(x * 31, y * 31, z * 20); };
const soot: Paint = b => { const n = fbm(b.x * 11, b.y * 11, b.z * 8, 3), deep = smooth(0.0, -0.4, b.curv) * 0.6 + smooth(0.7, 0.3, b.ao) * 0.5, hot = clamp(deep * smooth(-0.05, 0.25, noise(b.x * 7 + 4, b.y * 7, b.z * 7))); set(b, rgb('#3c3539')); tint(b, 1 + 0.8 * n); set(b, rgb('#7d7274'), smooth(0.1, 0.5, b.curv) * 0.7); set(b, rgb('#ff8a3c'), hot * 0.8); b.rough = 0.95; b.glaze = 0; b.fire = hot * 0.9; };

add({ name: 'body', bone: 'body', group: 'body', solid: fur(blend(0.06, at(ellipsoid(0.17, 0.16, 0.21), [0, 0, 0]), at(ellipsoid(0.19, 0.12, 0.12), [0, 0.05, 0.1]))), box: [[-0.25, -0.23, -0.27], [0.25, 0.23, 0.27]], h: 0.0115, tris: 620, cap: 2e-6, paint: soot });
// A ruff of pale ash behind the head.
add({ name: 'ruff', bone: 'body', group: 'body', solid: fur(at(torus(0.115, 0.055), [0, 0.04, 0.17], [Math.PI / 2 - 0.25, 0, 0]), 1.2), box: [[-0.22, -0.18, 0.05], [0.22, 0.26, 0.3]], h: 0.0105, tris: 420, cap: 2e-6, paint: b => { soot(b); set(b, rgb('#b9aea2'), 0.8 * smooth(-0.5, 0.2, b.curv + 0.2)); b.fire = 0; } });
const ring = (z: number, r: number) => at(ellipsoid(r, r * 0.92, 0.085), [0, 0, z]);
add({ name: 'tailA', bone: 'tailA', group: 'body', solid: fur(union(ring(0, 0.145), ring(-0.12, 0.14)), 0.6), box: [[-0.2, -0.2, -0.24], [0.2, 0.2, 0.12]], h: 0.0115, tris: 330, cap: 2e-6, paint: soot });
add({ name: 'tailB', bone: 'tailB', group: 'body', solid: fur(union(ring(0, 0.125), ring(-0.11, 0.1), cone([0, 0, -0.16], [0, -0.02, -0.29], 0.075, 0.025)), 0.6), box: [[-0.18, -0.18, -0.35], [0.18, 0.18, 0.11]], h: 0.0115, tris: 330, cap: 2e-6, paint: soot });
{ const eyes = union(...[1, -1].map(s => at(sphere(0.052), [0.078 * s, 0.02, 0.07])));
  add({ name: 'head', bone: 'head', group: 'body', solid: blend(0.03, fur(at(ellipsoid(0.105, 0.095, 0.1), [0, 0, 0.02]), 0.5), cone([0, -0.05, 0.08], [0, -0.13, 0.1], 0.03, 0.016)), box: [[-0.16, -0.18, -0.13], [0.16, 0.14, 0.18]], h: 0.0085, tris: 260, cap: 1.5e-6, paint: soot });
  add({ name: 'eyes', bone: 'head', group: 'body', solid: eyes, box: [[-0.15, -0.05, 0.0], [0.15, 0.09, 0.14]], h: 0.0075, tris: 150, cap: 6e-7, paint: b => { set(b, rgb('#ffb45a')); b.rough = 0.15; b.glaze = 1; b.ao = 1; b.fire = 1; } }); }
for (const s of [1, -1] as const) { // antennae: two feathers of burnt twig
  const comb = Array.from({ length: 6 }, (_, i) => { const t = 0.18 + i * 0.14, x = s * (0.03 + 0.16 * t), y = 0.3 * t, z = 0.06 + 0.12 * t * t, l = 0.075 * Math.sin(Math.PI * (0.25 + t * 0.7)); return cone([x, y, z], [x + s * l, y + l * 0.5, z + l * 0.5], 0.011, 0.006); });
  add({ name: s > 0 ? 'antL' : 'antR', bone: s > 0 ? 'antL' : 'antR', group: 'body', solid: union(tube([[0, 0, 0], [0.05 * s, 0.1, 0.07], [0.11 * s, 0.2, 0.11], [0.2 * s, 0.31, 0.19]], t => 0.015 - 0.006 * t), ...comb), box: [[s > 0 ? -0.03 : -0.31, -0.03, -0.03], [s > 0 ? 0.31 : 0.03, 0.38, 0.28]], h: 0.0065, tris: 170, cap: 1e-6, paint: b => { set(b, rgb('#5a4c4a')); set(b, rgb('#c9b9a4'), smooth(0.18, 0.32, b.y) * 0.8); b.rough = 0.9; } });
}
add({ name: 'legs', bone: 'legs', group: 'body', solid: union(...[1, -1].flatMap(s => [0.09, 0, -0.09].map(z => tube([[0.05 * s, 0.03, z], [0.13 * s, -0.04, z * 1.4], [0.1 * s, -0.17, z * 1.6 + 0.02]], t => 0.016 - 0.007 * t)))), box: [[-0.18, -0.21, -0.2], [0.18, 0.06, 0.22]], h: 0.0075, tris: 260, cap: 1e-6, paint: b => { set(b, rgb('#3a3032')); b.rough = 0.9; } });

// ---------- Wings: four sherds of the good service, face up ----------
const CREAM = rgb('#e6dcc6'), PLUM = rgb('#7a2a50'), OCHRE = rgb('#c98a34'), INK = rgb('#2a2036');
const wing = (name: string, s: 1 | -1, pts: P2[], eye: [number, number, number], seed: number, tris: number) => {
  // Outline in the plate's own plane: x outwards, y towards the tail.
  const piece: Shard = { pos: [0, 0, 0], rot: [-Math.PI / 2, 0, 0], pts: s > 0 ? pts : pts.map(([x, y]) => [-x, y] as P2).reverse(), R: 1.5, t: 0.017, face: CREAM, back: rgb('#8e6f74'), seed }, solid = shard(piece), base = shardPaint([piece]), [ex, ey, er] = eye;
  const xs = pts.map(p => p[0] * s), ys = pts.map(p => -p[1]), spot = (x: number, z: number) => Math.hypot(x * s - ex, (-z - ey) * 1.15), mark = (x: number, z: number) => Math.max(er - spot(x, z), 0.02 - Math.abs(spot(x, z) - er * 1.55), 0.017 - Math.abs(Math.hypot(x, z) - 0.24));
  const paint: Paint = b => { base(b); if (Math.abs(b.ny) < 0.6) return; if (b.ny < 0) { b.fire = 0.0; return; } const d = spot(b.x, b.z), on = b.side ? b.side > 0 : mark(b.x, b.z) > 0, n: RGB = d < er * 0.45 ? INK : d < er * 1.05 ? OCHRE : PLUM; if (on) set(b, n); else tint(b, 0.9 + 0.2 * smooth(0, 0.5, Math.abs(b.x))); };
  paint.dip = (x, _y, z) => mark(x, z);
  add({ name, bone: name, group: 'body', solid, box: [[Math.min(...xs) - 0.03, -0.42, Math.min(...ys) - 0.03], [Math.max(...xs) + 0.03, 0.05, Math.max(...ys) + 0.03]], h: 0.0105, tris, cap: 8e-7, sherds: 3, paint });
};
const FORE: P2[] = [[0.0, 0.05], [0.1, -0.12], [0.45, -0.38], [0.86, -0.5], [1.02, -0.4], [0.93, -0.06], [0.72, 0.14], [0.36, 0.17], [0.06, 0.12]], HIND: P2[] = [[0, -0.04], [0.3, -0.04], [0.66, 0.06], [0.74, 0.28], [0.58, 0.56], [0.4, 0.62], [0.3, 0.44], [0.08, 0.2]];
wing('foreL', 1, FORE, [0.68, -0.2, 0.13], 11, 620); wing('foreR', -1, FORE, [0.68, -0.2, 0.13], 12, 620); wing('hindL', 1, HIND, [0.46, 0.27, 0.105], 13, 480); wing('hindR', -1, HIND, [0.46, 0.27, 0.105], 14, 480);
