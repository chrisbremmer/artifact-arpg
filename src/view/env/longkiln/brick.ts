// Two ways to lay a brick. brick() is ten triangles on a curved wall, for the thousands seen from the front; block() in geo.ts is for those that show their sides.
import type { Rng } from '../../../core/rng.ts';
import { Geo, mul, type RGB } from '../geo.ts';
import { SET } from '../layout.ts';

/** The wall rises straight to SPRING, then leans over the room as the start of a barrel vault. */
export const SPRING = 2.5, RADIUS = 4.4;
export interface Point { y: number; n: number; /** lean, radians */ a: number }
/** Where the wall's face is after t metres of wall, in the frame of a layout Run (n towards the room). */
export function face(t: number, out: Point): Point { const a = (t - SPRING) / RADIUS; if (a <= 0) { out.y = t; out.n = -SET; out.a = 0; } else { out.y = SPRING + RADIUS * Math.sin(a); out.n = -SET + RADIUS * (1 - Math.cos(a)); out.a = a; } return out; }
/** Length of wall up to height y. */
export const along = (y: number) => (y <= SPRING ? y : SPRING + RADIUS * Math.asin(Math.min(1, (y - SPRING) / RADIUS)));

/** Position of (s, t) pushed `d` out of the surface, its normal, the direction of growing t, and 1 or -1 for which way s runs along x. */
export type Surface = (s: number, t: number, d: number, out: number[]) => void;
const F: Point = { y: 0, n: 0, a: 0 };
export const wall: Surface = (s, t, d, o) => { face(t, F); const c = Math.cos(F.a), k = Math.sin(F.a); o[0] = s; o[1] = F.y - k * d; o[2] = F.n + c * d; o[3] = 0; o[4] = -k; o[5] = c; o[6] = 0; o[7] = c; o[8] = k; o[9] = 1; };

const Q: number[] = [], SS = [-1, 1, 1, -1], ST = [-1, -1, 1, 1], inner = [0, 0, 0, 0], outer = [0, 0, 0, 0];
/** Front and bevels of one brick covering [s0,s1] x [t0,t1] of a surface. Its back and sides do not exist, and it casts no shadow. */
export function brick(g: Geo, r: Rng, f: Surface, s0: number, s1: number, t0: number, t1: number, out: number, col: RGB, rough: number, ao = 1, fire = 0) {
  const gap = 0.011, b = 0.034, tip = (r.next() - 0.5) * 0.03, sm = (s0 + s1) / 2, tm = (t0 + t1) / 2, hs = (s1 - s0) / 2 - gap, ht = (t1 - t0) / 2 - gap, was = g.noRings; g.noRings = true;
  const edge = mul(col, 1.16);
  for (let i = 0; i < 4; i++) {
    const x = SS[i]!, y = ST[i]!, wear = r.next() * 0.02;
    f(sm + x * (hs - b - wear), tm + y * (ht - b - wear), out + tip * x + r.next() * 0.008, Q); inner[i] = g.v(Q[0]!, Q[1]!, Q[2]!, Q[3]! + x * Q[9]! * 0.22, Q[4]! + Q[7]! * y * 0.22, Q[5]! + Q[8]! * y * 0.22, col, ao, rough, 0, fire);
    f(sm + x * hs, tm + y * ht, out - 0.055, Q); outer[i] = g.v(Q[0]!, Q[1]!, Q[2]!, Q[3]! * 0.5 + x * Q[9]! * 0.7, Q[4]! * 0.5 + Q[7]! * y * 0.7, Q[5]! * 0.5 + Q[8]! * y * 0.7, edge, ao * 0.5, 0.92, 0, fire * 0.5);
  }
  g.noShadow(() => { g.quad(inner[0]!, inner[1]!, inner[2]!, inner[3]!); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(outer[i]!, outer[j]!, inner[j]!, inner[i]!); } });
  g.noRings = was;
}
