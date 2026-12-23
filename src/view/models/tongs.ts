// A pair of potter's tongs per hand: black iron arms, jaws made from the two halves of a broken dish. Space: see rigs/tongs.ts.
import type { Seg } from './mesher.ts';
import { ceramic, goldPaint, HERO, iron, rgb } from './paint.ts';
import { RIVET } from './rigs/tongs.ts';
import { goldSeams, line } from './seam.ts';
import { at, blend, cyl, inter, jag, noise, plane, poly, rough, smax, smooth, spline, torus, tube, union, type P2, type P3, type Sdf } from './sdf.ts';

const segs: Seg[] = [];
/** The jaw's middle line, seen from the side, as [z, y]. */
const MID = spline([[0.05, 0.4], [0.115, 0.5], [0.142, 0.64], [0.125, 0.78], [0.075, 0.9], [0.012, 0.985]] as [number, number][], 6);
const thick = (y: number) => 0.017 - 0.009 * smooth(0.8, 0.98, y);
const side = (s: number): P2[] => MID.map((p, i) => { const a = MID[Math.max(0, i - 1)]!, b = MID[Math.min(MID.length - 1, i + 1)]!, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [p[0] + dy / l * thick(p[1]) * s, p[1] - dx / l * thick(p[1]) * s]; });
const section = poly([...side(1), ...side(-1).reverse()]);
const width = (y: number) => 0.042 + 0.036 * smooth(0.42, 0.62, y) - 0.045 * smooth(0.76, 1.0, y);

for (const [hand, n] of [['R', 0], ['L', 1]] as const) for (const [half, s] of [['a', 1], ['b', -1]] as const) {
  const bone = hand + half, seed = 200 + n * 10 + (s > 0 ? 0 : 5), flip = (f: Sdf): Sdf => s > 0 ? f : (x, y, z) => f(-x, y, -z), P = (p: P3): P3 => s > 0 ? p : [-p[0], p[1], -p[2]];
  // Iron: a handle on one side, crossing at the rivet to the jaw on the other.
  const arm = tube([[0.013, -0.24, -0.052], [0.013, -0.15, -0.026], [0.013, 0.02, -0.02], [0.013, 0.12, -0.012], [0.011, RIVET, 0], [0.011, 0.25, 0.026], [0.006, 0.36, 0.036], [0, 0.46, 0.082], [0, 0.56, 0.116]], t => 0.0165 + 0.004 * Math.sin(t * 9)), knob = at(cyl(0.024, 0.02, 0.008), [0.013, -0.245, -0.054], [0.5, 0, 0]);
  const metal = flip(blend(0.012, arm, knob, at(cyl(0.034, 0.012, 0.006), [0.012, RIVET, 0], [0, 0, Math.PI / 2])));
  segs.push({ name: 'iron' + bone, bone, group: 'body', solid: metal, box: s > 0 ? [[-0.05, -0.3, -0.1], [0.06, 0.62, 0.16]] : [[-0.06, -0.3, -0.16], [0.05, 0.62, 0.1]], h: 0.0042, tris: 420, paint: iron });
  // Clay: a curved shard with a chewed edge, glaze from the tip back.
  const edge = poly(jag([[-0.105, 0.37], [-0.105, 1.02], [0.105, 1.02], [0.105, 0.37]], 0.004, 0.04, seed)), bite = noise(seed * 3.1, 0.5, 0.5) * 0.03;
  const jaw: Sdf = (x, y, z) => Math.max(smax(section(z, y), Math.abs(x) - width(y) + 0.012 * noise(y * 26, seed, x > 0 ? 3 : 9), 0.007), edge(x, y));
  const shard = flip(rough(inter(jaw, at(plane([0.35, -1, 0], 0), [0, 0.405 + bite, 0])), 0.0015, (x, y, z) => noise(x * 70, y * 70, z * 70)));
  const seg: Seg = { name: 'jaw' + bone, bone, group: 'body', solid: shard, box: s > 0 ? [[-0.12, 0.34, -0.03], [0.12, 1.02, 0.18]] : [[-0.12, 0.34, -0.18], [0.12, 1.02, 0.03]], h: 0.0046, tris: 620, sherds: 2, paint: ceramic({ ...HERO, seed, body: rgb('#e0cfb2'), dip: b => b.y - 0.6 - 0.035 * Math.sin(b.x * 38 + seed) }) };
  segs.push(seg);
  const w = 0.055, o: P3[] = [P([-w, 0.55, 0.16]), P([-0.01, 0.62, 0.165]), P([0.02, 0.7, 0.155]), P([w, 0.76, 0.14])], o2: P3[] = [P([0.02, 0.7, 0.155]), P([-0.02, 0.8, 0.125]), P([-0.012, 0.9, 0.08])];
  segs.push({ name: 'gold' + bone, bone, group: 'gold', order: 0, solid: shard, box: seg.box, h: 0.004, tris: 0, paint: goldPaint, mesh: () => goldSeams(seg, [line(shard, o, 0.0085, 0.006, seed), line(shard, o2, 0.0075, 0.006, seed + 1)]) });
  const rings = union(...[0.42, 0.445, 0.47].map((y, i) => at(torus(0.03, 0.0085), [0, y, 0.062 + i * 0.012], [0.45, 0, 0.12 * (i - 1)])));
  segs.push({ name: 'lash' + bone, bone, group: 'gold', order: 0, solid: flip(rings), box: s > 0 ? [[-0.06, 0.37, 0], [0.06, 0.52, 0.14]] : [[-0.06, 0.37, -0.14], [0.06, 0.52, 0]], h: 0.0036, tris: 240, paint: goldPaint });
}
export { segs as TONGS_SEGS };
