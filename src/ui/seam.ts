// Kintsugi seams: a jagged wandering crack with branches, as segments (for the kiln shader) or as SVG path data.
import { Rng } from '../core/rng.ts';
export interface Seg { x0: number; y0: number; x1: number; y1: number; w0: number; w1: number; s0: number; s1: number }
export type Pt = [number, number];

export const rand = (seed: number): (() => number) => { const g = new Rng(seed); return () => g.next(); };

/** Break each span of a polyline: midpoints are pushed sideways, less each time, so the line kinks like fired clay. */
export function crack(pts: Pt[], seed: number, rough = 0.16, depth = 3): Pt[] {
  const r = rand(seed); let p = pts;
  for (let d = 0, k = rough; d < depth; d++, k *= 0.72) {
    const q: Pt[] = [p[0]];
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1], [bx, by] = p[i], t = 0.35 + r() * 0.3, o = (r() - 0.5) * 2 * k;
      q.push([ax + (bx - ax) * t - (by - ay) * o, ay + (by - ay) * t + (bx - ax) * o], p[i]);
    }
    p = q;
  }
  return p;
}

/** Trunk plus tapering branches. s runs 0..1 over the time the gold takes to flow, branches starting when it reaches them. */
export function seam(pts: Pt[], seed: number, o: { width: number; rough?: number; depth?: number; branches?: number; reach?: number; taper?: number }): Seg[] {
  const r = rand(seed + 7), out: Seg[] = [], { width: w, branches = 5, reach = 0.2, taper = 0.35 } = o;
  const line = crack(pts, seed, o.rough, o.depth);
  const len = (l: Pt[]) => l.reduce((n, p, i) => i ? n + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0);
  const total = len(line);
  const lay = (l: Pt[], wa: number, wb: number, s0: number) => {
    const n = len(l); let run = 0, pw = wa;
    for (let i = 1; i < l.length; i++) {
      const [x0, y0] = l[i - 1], [x1, y1] = l[i], a = run; run += Math.hypot(x1 - x0, y1 - y0);
      const nw = (wa + (wb - wa) * run / n) * (0.6 + r() * 0.8);   // gold pools unevenly
      out.push({ x0, y0, x1, y1, w0: pw, w1: nw, s0: s0 + a / total * 0.86, s1: s0 + run / total * 0.86 }); pw = nw;
    }
  };
  lay(line, w * (0.4 + taper), w * taper, 0);
  let run = 0; const every = Math.max(1, Math.floor((line.length - 2) / Math.max(1, branches)));
  for (let i = 1, k = 0; i < line.length - 1; i++) {
    run += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    if (branches < 1 || (i + 1) % every || k >= branches) continue;
    k++;
    const [x, y] = line[i], [nx, ny] = line[i + 1], a = Math.atan2(ny - y, nx - x) + (k & 1 ? 1 : -1) * (0.5 + r() * 0.7), l = total * reach * (0.35 + r() * 0.65);
    out.push({ x0: x, y0: y, x1: x + 0.01, y1: y, w0: w * 0.95, w1: w * 0.95, s0: run / total * 0.86, s1: run / total * 0.86 });   // bead where they meet
    lay(crack([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], seed + i * 13, 0.2, 2), w * 0.6, w * 0.08, run / total * 0.86);
  }
  for (const s of out) { s.s0 = Math.min(0.99, s.s0); s.s1 = Math.min(1, s.s1); }
  return out;
}

export const toPath = (pts: Pt[]): string => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
