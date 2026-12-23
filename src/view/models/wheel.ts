// The head of a potter's wheel, torn off its shaft: a thick stoneware disc, an iron tyre, a spiral worn by a thousand pots. Space: see rigs/wheel.ts.
import type { Paint, Seg } from './mesher.ts';
import { ceramic, goldPaint, HERO, iron, rgb, set, wood } from './paint.ts';
import { goldSeams, line } from './seam.ts';
import { at, blend, cone, cyl, fbm, lathe, noise, rough, smooth, sphere, torus, union, type P3, type Sdf } from './sdf.ts';

export const DISC = 0.1, RIM = 0.5;
const segs: Seg[] = [], lie = (f: Sdf): Sdf => (x, y, z) => f(y, x - DISC, z); // a lathe turns about y; the disc's axis is x
// The spiral: how deep the groove is at a point of the face.
const spiral = (y: number, z: number) => { const r = Math.hypot(y, z), a = Math.atan2(z, y) / 6.28319; if (r < 0.1 || r > 0.37) return 0; const t = (r - 0.1) / 0.054 - a; return smooth(0.17, 0.05, Math.abs(t - Math.round(t))) * smooth(0.1, 0.13, r) * smooth(0.37, 0.34, r); };
const disc = lathe([[0.02, -0.052, 1], [0.2, -0.054], [0.4, -0.05], [0.468, -0.04, 1], [0.472, 0.036, 1], [0.44, 0.052], [0.4, 0.05], [0.386, 0.036], [0.2, 0.032], [0.09, 0.036], [0.075, 0.062], [0.05, 0.074], [0.02, 0.076, 1]]);
const chip = (a: number, r: number, R = 0.47): Sdf => at(rough(sphere(r), 0.01, (x, y, z) => noise(x * 40, y * 40, z * 40)), [DISC + 0.03, Math.cos(a) * R, Math.sin(a) * R]);
const solid: Sdf = (x, y, z) => { const d = lie(disc)(x, y, z); return Math.abs(d) > 0.05 ? d : x > DISC ? d + 0.011 * spiral(y, z) : d; };
const clay = ceramic({ ...HERO, seed: 301, body: rgb('#cdb697'), speck: 0.7, dip: b => { const r = Math.hypot(b.y, b.z), a = Math.atan2(b.z, b.y); return r - 0.335 + 0.03 * Math.sin(a * 5 + 1) * Math.sin(a * 3) + 0.012 * Math.sin(a * 11); } });
const paint: Paint = b => { clay(b); if (b.skin === 'edge') return; const g = b.x > DISC ? spiral(b.y, b.z) : 0; if (g > 0.05) { set(b, rgb('#3a1a0e'), g * 0.85); b.fire = 1.5 * smooth(0.25, 0.9, g); b.rough = 0.9; } }; paint.dip = clay.dip;
const wheel: Seg = { name: 'disc', bone: 'wheel', group: 'body', solid, cuts: [chip(0.75, 0.085), chip(2.7, 0.06), chip(4.9, 0.07, 0.5)], box: [[DISC - 0.08, -0.5, -0.5], [DISC + 0.1, 0.5, 0.5]], h: 0.0064, tris: 2600, cap: 4e-6, sherds: 6, paint };
segs.push(wheel);
// The tyre, sprung open where the big chip went.
const tyre: Sdf = (x, y, z) => { const r = Math.hypot(y, z), a = Math.atan2(z, y), q = Math.max(Math.abs(r - 0.486) - 0.013, Math.abs(x - DISC + 0.004) - 0.034); const gap = 0.16 - Math.abs(a - 0.75); return Math.max(q, gap * r); };
segs.push({ name: 'tyre', bone: 'wheel', group: 'body', solid: rough(tyre, 0.002, (x, y, z) => fbm(x * 30, y * 30, z * 30, 2)), box: [[DISC - 0.06, -0.52, -0.52], [DISC + 0.05, 0.52, 0.52]], h: 0.0058, tris: 760, cap: 4e-6, paint: iron });
const post = (s: number) => cone([0, 0.125 * s, 0], [DISC - 0.045, 0.15 * s, 0], 0.018, 0.024);
segs.push({ name: 'bar', bone: 'wheel', group: 'body', solid: blend(0.012, at(cyl(0.0205, 0.15, 0.01), [0, 0, 0]), post(1), post(-1)), box: [[-0.05, -0.2, -0.05], [DISC - 0.02, 0.2, 0.05]], h: 0.0042, tris: 280, paint: b => (Math.abs(b.y) < 0.105 ? wood : iron)(b) });
const p = (a: number, r: number, face = 1): P3 => [DISC + 0.055 * face, Math.cos(a) * r, Math.sin(a) * r];
segs.push({ name: 'goldDisc', bone: 'wheel', group: 'gold', order: 0, solid, box: wheel.box, h: 0.004, tris: 0, paint: goldPaint, mesh: () => goldSeams(wheel, [line(solid, [p(0.75, 0.4), p(0.62, 0.32), p(0.8, 0.24), p(0.5, 0.15), p(0.3, 0.09)], 0.0095, 0.012, 31), line(solid, [p(2.7, 0.43), p(2.85, 0.33), p(2.55, 0.25), p(2.9, 0.16), p(3.1, 0.09)], 0.009, 0.012, 32), line(solid, [p(4.9, 0.44), p(4.75, 0.35), p(5.0, 0.25), p(4.6, 0.12)], 0.009, 0.012, 33), line(solid, [p(2.55, 0.25), p(2.0, 0.27), p(1.5, 0.35), p(1.35, 0.45)], 0.008, 0.012, 34), line(solid, [p(0.75, 0.42, -1), p(1.2, 0.2, -1), p(2.6, 0.2, -1), p(2.7, 0.43, -1)], 0.009, 0.012, 35)]) });
segs.push({ name: 'goldHub', bone: 'wheel', group: 'gold', order: 0, solid: union(lie(at(torus(0.079, 0.0085), [0, 0.046, 0]))), box: [[DISC, -0.1, -0.1], [DISC + 0.1, 0.1, 0.1]], h: 0.0036, tris: 260, paint: goldPaint });
export { segs as WHEEL_SEGS };
