// Gestures that several sounds are built from: breaking, creaking, crackling, ringing. sfx.ts and the content files share them.
import type { Rng } from '../core/rng.ts';
import { SR, sig, noise, tone, thump, strike, clay, tick, panL, panR, at, atLog, type Sig, type Mode } from './dsp.ts';

/** A cluster of tiny shard contacts: crunch. */
export function crunch(o: Sig, r: Rng, t0: number, n: number, span: number, lo: number, hi: number, g: number) {
  for (let i = 0; i < n; i++) { const u = r.next(); strike(o, t0 + span * u * u, g * r.range(0.3, 1) * (1 - u * 0.7), clay(r, { f: lo * (hi / lo) ** r.next(), n: 4, ring: r.range(0.015, 0.05), damp: 1, hard: 8000, shell: 0 })); }
}
export interface Break { n: number; dur: number; lo: number; hi: number; ring: number; damp: number; sub?: number; crack?: number; land?: number; wide?: number }
/**
 * Something fired breaking apart: the crack, then every shard flies, lands and bounces on its own clock.
 * Bounce gaps shrink geometrically, which is what the ear reads as "pieces settling".
 */
export function shatter(r: Rng, b: Break): [Sig, Sig] {
  const L = sig(b.dur), R = sig(b.dur), m = sig(0.5), wide = b.wide ?? 0.8, land = b.land ?? 0.3;
  tick(m, r, 0, 3200, 7, 1.5 * (b.crack ?? 1));
  noise(m, r, 0, 0.16, { type: 'bp', f: [0, 2600, 0.16, 700], q: 0.6, amp: [0, 0.9, 0.012, 0.5, 0.16, 0], rough: 0.7, rate: 220 });
  if (b.sub) thump(m, 0, b.sub * 2.4, b.sub, 0.03, 0.34, 1.1, 2);
  crunch(m, r, 0.002, 26, 0.09, b.lo, b.hi, 0.75);
  for (let i = 0; i < m.length; i++) { L[i]! += m[i]! * 0.71; R[i]! += m[i]! * 0.71; }
  const tmp: Mode[][] = [[], []];
  for (let k = 0; k < b.n; k++) {
    const size = r.next() ** 1.7, f = b.hi * (b.lo / b.hi) ** size, p = r.range(-wide, wide), gl = panL(p), gr = panR(p);
    const base = clay(r, { f, n: 5, ring: b.ring * r.range(0.4, 1.3) * (0.4 + size), damp: b.damp, hard: 9000, shell: 0 });
    let t = r.chance(0.35) ? r.range(0.004, 0.09) : land * r.range(0.45, 1.5) + r.next() ** 3 * land * 1.6, a = (0.16 + 0.5 * size) * r.range(0.4, 1.1), gap = r.range(0.09, 0.26) * (0.6 + 0.6 * size);
    const keep = r.range(0.42, 0.66);
    for (let j = 0; j < 9 && t < b.dur - 0.05 && a > 0.004; j++) {
      const c = tmp[0]!, d = tmp[1]!; c.length = d.length = 0;
      for (const [mf, ma, mt] of base) { const q = ma * r.range(0.5, 1.2); c.push([mf, q * gl, mt]); d.push([mf, q * gr, mt]); }   // each bounce lands on another edge
      strike(L, t, a, c); strike(R, t, a, d);
      t += gap; gap *= keep; a *= keep * r.range(0.75, 1.05); if (gap < 0.006) break;
    }
  }
  return [L, R];
}
/** Mono whoosh moved across the stereo field. */
export function sweepPan(m: Sig, from: number, to: number, g = 1): Sig[] {
  const L = new Float32Array(m.length), R = new Float32Array(m.length);
  for (let i = 0; i < m.length; i++) { const p = from + (to - from) * i / m.length; L[i] = m[i]! * panL(p) * g; R[i] = m[i]! * panR(p) * g; }
  return [L, R];
}
export const crackles = (o: Sig, r: Rng, n: number, t0: number, t1: number, g: number, lo = 1800, hi = 7000) => { for (let i = 0; i < n; i++) tick(o, r, t0 + (t1 - t0) * r.next(), r.range(lo, hi), r.range(0.6, 2), g * r.next() ** 2); };
/** Stick-slip: a heavy body dragged on stone lets go in jerks. Rate and pitch follow the breakpoints. */
export function creak(o: Sig, r: Rng, dur: number, rate: readonly number[], pitch: readonly number[], amp: readonly number[], body: readonly number[], tilt = 0.45) {
  for (let t = 0.004; t < dur;) {
    const p = atLog(pitch, t), a = at(amp, t) * r.range(0.45, 1.1);
    strike(o, t, a, body.map((f, i): Mode => [f * p * r.range(0.985, 1.015), 1 / (1 + i * tilt), 0.07 / (1 + i * 0.25)]));
    t += r.range(0.72, 1.3) / atLog(rate, t);
  }
}
/** Tuned pot or glass struck softly. Shared by rewards and UI so they agree with the music (D as home). */
export const bell = (o: Sig, t: number, f: number, g: number, ring: number, bright = 1) => strike(o, t, g, [[f, 1, ring], [f * 1.003, 0.35, ring * 0.9], [f * 2.01, 0.42 * bright, ring * 0.55], [f * 2.76, 0.26 * bright, ring * 0.36], [f * 4.09, 0.13 * bright, ring * 0.22], [f * 5.43, 0.08 * bright, ring * 0.14]]);
export const D = 146.832, st = (n: number) => 2 ** (n / 12);   // D3
/** Bowed-glass swell: soft attack, slow beating. */
export function glow(o: Sig, t0: number, dur: number, f: number, g: number, atk: number) {
  for (const [k, a] of [[1, 1], [1.0035, 0.6], [2, 0.28], [3.003, 0.1]] as const) tone(o, t0, dur, [0, f * k], [0, 0, atk, g * a, dur * 0.55, g * a * 0.6, dur, 0]);
}
