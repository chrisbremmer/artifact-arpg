// Surface treatment shared by all sculpts: fired body, dipped glaze, raw fracture, fire-lit inside. Colours are sRGB.
import type { Brush, Paint } from './mesher.ts';
import { clamp, fbm, hash, mix, noise, smooth } from './sdf.ts';

export type RGB = [number, number, number];
export const rgb = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
export const set = (b: Brush, c: RGB, k = 1) => { b.r = mix(b.r, c[0], k); b.g = mix(b.g, c[1], k); b.b = mix(b.b, c[2], k); };
export const tint = (b: Brush, k: number) => { b.r *= k; b.g *= k; b.b *= k; };

/** Height a poured glaze reaches at angle a: a wavy line with a few long rounded runs. Positive = lower. */
export function drips(seed: number, n: number, len: number, width = 0.16) {
  const d = Array.from({ length: n }, (_, i) => ({ a: (i + hash(seed + i) * 0.8) / n * Math.PI * 2, l: len * (0.25 + 0.75 * hash(seed + i + 50) ** 1.5), w: width * (0.7 + 0.6 * hash(seed + i + 90)) }));
  return (a: number) => {
    let m = 0.01 * Math.sin(a * 3 + seed) + 0.006 * Math.sin(a * 5 + seed * 2);
    for (const k of d) { // a run: parallel sides, round end, softly flared where it leaves the pool
      let q = a - k.a; q -= Math.round(q / 6.28319) * 6.28319; const t = Math.abs(q) / k.w; if (t > 2.4) continue;
      const run = t < 1 ? k.l * (1 - t ** 2.5) ** 0.5 : 0, foot = k.l * 0.3 * smooth(2.4, 0.4, t); m = Math.max(m, run > foot ? run : foot, m * 0.4 + foot);
    }
    return m;
  };
}
export interface Look {
  body: RGB; recess: RGB; edge: RGB; inside: RGB; glaze: RGB; thin: RGB; pool: RGB;
  /** Metres into the glazed area (positive = glazed). */
  dip?: (b: Brush, angle: number) => number;
  speck?: number; crazed?: number; fire?: number; seed?: number; rough?: number; mottle?: number;
  /** How far glaze thins to bare colour on edges. Keep it low on sparse meshes, where one edge vertex tints whole faces. */
  breaks?: number;
}
export function ceramic(l: Look): Paint {
  const S = (l.seed ?? 1) * 3.7;
  const paint: Paint = b => {
    const { x, y, z } = b, big = fbm(x * 5 + S, y * 5, z * 5, 3), fine = noise(x * 90 + S, y * 90, z * 90);
    if (b.skin === 'edge') { // raw fracture: pale, sandy, a little warm light bleeding through from inside
      set(b, l.edge); tint(b, 0.9 + 0.16 * fine + 0.1 * big); b.rough = 0.95; b.glaze = 0; b.fire = (l.fire ?? 0) * smooth(0.004, 0.03, b.depth) * 0.22; return;
    }
    if (b.skin === 'inner') {
      set(b, l.inside); tint(b, 0.8 + 0.3 * big + 0.15 * Math.sin(y * 260)); b.rough = 0.9; b.glaze = 0; b.fire = (l.fire ?? 0) * mix(0.46, 0.14, smooth(0.08, 0.6, b.ao)); return; // hot only deep inside, so a hole reads as depth and not as a pale patch
    }
    set(b, l.body); // throwing rings live in the shader only: 2 cm bands sampled at mesh vertices turn into heavy stripes
    tint(b, 1 + big * (l.mottle ?? 0.14) + fine * 0.035);
    set(b, l.recess, clamp(smooth(0.8, 0.25, b.ao) * 0.75 + smooth(0, -0.5, b.curv) * 0.4 + smooth(0.05, 0.4, big) * 0.12)); // dirt settles in recesses
    if (l.speck) { const sp = noise(x * 34 + S, y * 34, z * 34); set(b, [0.4, 0.26, 0.16], l.speck * smooth(0.32, 0.6, sp)); } // iron blooms; the shader adds the fine speckle
    b.rough = (l.rough ?? 0.72) + fine * 0.06;
    let g = l.dip ? l.dip(b, Math.atan2(x, z)) : -1; if (b.side) g = b.side > 0 ? Math.max(g, 0.0004) : Math.min(g, -0.0004);
    if (g > -0.012) {
      const m = g > 0 ? 1 : 0, bead = smooth(0.016, 0.003, Math.abs(g - 0.006)); // glaze gathers into a thick dark bead at its lower edge
      if (g <= 0) set(b, [0.45, 0.24, 0.12], 0.45 * smooth(-0.012, 0, g)); // iron flash line just below the glaze
      const c: RGB = [0, 1, 2].map(i => mix(l.glaze[i]!, l.pool[i]!, clamp(bead * 0.7 + smooth(0.75, 0.3, b.ao) * 0.8 + smooth(0, -0.4, b.curv) * 0.6))) as RGB, thin = clamp(smooth(0.12, 0.55, b.curv) * (l.breaks ?? 0.85));
      const v = 1 + big * 0.35 + noise(x * 24, y * 8 + S, z * 24) * 0.12;
      set(b, [mix(c[0], l.thin[0], thin) * v, mix(c[1], l.thin[1], thin) * v, mix(c[2], l.thin[2], thin) * v], m);
      b.rough = mix(b.rough, 0.16 + 0.1 * Math.abs(big), m); b.glaze = m;
    }
  };
  if (l.dip) { const q = {} as Brush, dip = l.dip; paint.dip = (x, y, z) => { q.x = x; q.y = y; q.z = z; return dip(q, Math.atan2(x, z)); }; }
  return paint;
}
export const HERO: Look = { body: rgb('#d3c7b4'), recess: rgb('#8a6a4a'), edge: rgb('#dcb98c'), inside: rgb('#5a2c18'), glaze: rgb('#2f5a4e'), thin: rgb('#a08a4e'), pool: rgb('#12302b'), fire: 1, breaks: 0.4 };
export const goldPaint: Paint = b => { set(b, [1, 0.74, 0.3]); tint(b, 0.92 + 0.12 * noise(b.x * 60, b.y * 60, b.z * 60)); b.rough = 0.28; };
export const wood: Paint = b => { const g = noise(b.x * 60, b.y * 9, b.z * 60) + 0.5 * noise(b.x * 160, b.y * 18, b.z * 160); set(b, rgb('#4a2d1a')); tint(b, 1 + g * 0.35); set(b, rgb('#1d120b'), smooth(0.8, 0.3, b.ao) * 0.8); set(b, rgb('#8a5c38'), smooth(0.15, 0.6, b.curv) * 0.5); b.rough = 0.62; };
export const iron: Paint = b => { const g = fbm(b.x * 18, b.y * 18, b.z * 18, 3); set(b, rgb('#34343a')); tint(b, 1 + g * 0.6); set(b, rgb('#6b3b20'), smooth(0.05, 0.35, g) * 0.6); set(b, rgb('#9a9aa2'), smooth(0.2, 0.7, b.curv) * 0.7); b.rough = 0.45 + g * 0.2; };
