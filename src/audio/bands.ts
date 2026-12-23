// Instruments that only one place's music uses. Baked when a run gets near that place (see Bank.want), so the title and the first biome never wait for them.
import type { Rng } from '../core/rng.ts';
import type { Inst } from './instruments.ts';
import { sig, noise, tone, thump, bubble, strike, clay, tick, saw, at, panL, panR, Svf, type Sig, type Mode } from './dsp.ts';
const LO = 24000, one = [60];
const span = (a: number, b: number, s: number) => { const o: number[] = []; for (let m = a; m <= b; m += s) o.push(m); return o; };

/** Wet fingers on turning glass bowls: near-pure tones that swell, beat and never quite settle. */
function harmonica(r: Rng, f: number): Sig[] {
  const dur = 7.5, out = [sig(dur, LO), sig(dur, LO)];
  for (let v = 0; v < 5; v++) {
    const h = [1, 1, 1, 2, 3.01][v]!, a = [1, 0.7, 0.7, 0.3, 0.09][v]!, det = v < 3 ? 1 + (v - 1) * 0.0034 + r.range(-0.0007, 0.0007) : h, p = r.next() * 6.28, rate = r.range(0.35, 0.8), pan = [0, -0.7, 0.7, 0.35, -0.35][v]!, gl = panL(pan), gr = panR(pan); let ph = r.next() * 6.28, w = 0, g = 0;
    for (let i = 0; i < out[0]!.length; i++) { const t = i / LO; if (!(i & 15)) { w = 6.2832 * f * det * (1 + 0.0016 * Math.sin(4.1 * t + p) - 0.006 * Math.exp(-t * 6)) / LO; g = a * (0.72 + 0.28 * Math.sin(6.283 * rate * t + p)); } ph += w; const y = Math.sin(ph) * g; out[0]![i]! += y * gl; out[1]![i]! += y * gr; }
  }
  for (const x of out) { noise(x, r, 0, dur, { f: [0, f * 2], q: 9, amp: [0, 0.12], rough: 0.9, rate: 17 }, LO); noise(x, r, 0, dur, { f: [0, 3300], q: 1, amp: [0, 0.012], rough: 1, rate: 9 }, LO); }   // the skin catches
  return out;
}
/** Breath across the neck of a big bottle: a chuff, then a hollow note with more air than tone. */
function bottle(r: Rng, f: number): Sig[] {
  const dur = 4.6, o = sig(dur, LO), h = [1, 0.1, 0.17, 0.02]; let ph = 0, w = 0, g = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / LO; if (!(i & 15)) { const vd = Math.min(1, Math.max(0, (t - 0.6) / 1.1)), s = Math.sin(6.283 * 5.1 * t); w = f * (1 + 0.004 * vd * s + 0.03 * Math.exp(-t * 26) + 0.0014 * Math.sin(t * 5.7)) / LO; g = at([0, 0, 0.05, 0.7, 0.14, 1, 0.7, 0.86, dur, 0.8], t) * (1 + 0.1 * vd * s); }
    ph += w; let y = 0; for (let k = 0; k < 4; k++) y += Math.sin(6.2832 * ph * (k + 1)) * h[k]!; o[i] = y * g * 0.8;
  }
  noise(o, r, 0, dur, { f: [0, f], q: 9, amp: [0, 0, 0.02, 1.5, 0.12, 0.6, dur, 0.5], rough: 0.6, rate: 28 }, LO); noise(o, r, 0, dur, { f: [0, f * 3.02], q: 7, amp: [0, 0, 0.02, 0.7, 0.12, 0.2, dur, 0.16], rough: 0.6, rate: 33 }, LO);
  noise(o, r, 0, dur, { f: [0, 2600, 0.1, 4200], q: 0.6, amp: [0, 0, 0.008, 0.5, 0.08, 0.08, dur, 0.06], rough: 0.5, rate: 21 }, LO); return [o];
}
/** Low men's voices, throat half closed, the overtones buzzing like a chimney. */
function throat(r: Rng, f: number): Sig[] {
  const dur = 7.5, out = [sig(dur, LO), sig(dur, LO)];
  for (let v = 0; v < 6; v++) {
    const det = 1 + r.range(-0.004, 0.004), rate = r.range(3.6, 4.8), p = r.next() * 6, pan = r.range(-0.8, 0.8), gl = panL(pan), gr = panR(pan), sub = v < 2 && f > 170 ? 0.5 : 1; let ph = r.next(), dt = 0;
    for (let i = 0; i < out[0]!.length; i++) { const t = i / LO; if (!(i & 15)) dt = f * sub * det * (1 + 0.0035 * Math.sin(6.283 * rate * t + p) - 0.015 * Math.exp(-t * 7)) / LO; ph += dt; if (ph >= 1) ph -= 1; const y = Math.tanh(saw(ph, dt) * 1.4) * (sub < 1 ? 0.6 : 1); out[0]![i]! += y * gl; out[1]![i]! += y * gr; }
  }
  for (const x of out) {
    const F = [[340, 5, 1], [620, 7, 0.7], [1150, 12, 0.34], [2500, 12, 0.1]].map(([a, q, g]) => ({ s: new Svf(a!, q!, LO), a: a!, q: q!, g: g! }));
    for (let i = 0; i < x.length; i++) { if (!(i & 63)) { const t = i / LO; F[1]!.s.set(620 + 90 * Math.sin(t * 0.9), 7); F[2]!.s.set(1000 + 420 * (0.5 - 0.5 * Math.cos(t * 1.05)), 12); } let y = 0; for (const k of F) { k.s.run(x[i]!); y += k.s.bp * k.g; } x[i] = y; }
    noise(x, r, 0, dur, { type: 'lp', f: [0, 900], amp: [0, 0.12], rough: 0.7, rate: 8 }, LO);
  }
  return out;
}
/** A double reed cut from a kiln vent: nasal, pinched, bending up into every note. */
function reed(r: Rng, f: number): Sig[] {
  const dur = 4.6, o = sig(dur, LO), a = new Svf(1050, 3.2, LO), b = new Svf(2300, 4, LO), l = new Svf(5200, 0.7, LO); let ph = 0, dt = 0, g = 0, wid = 0.2;
  for (let i = 0; i < o.length; i++) {
    const t = i / LO; if (!(i & 15)) { const vd = Math.min(1, Math.max(0, (t - 0.35) / 0.7)), s = Math.sin(6.283 * (5.4 * t + 0.2 * Math.sin(t * 1.7))); dt = f * (1 + 0.009 * vd * s - 0.055 * Math.exp(-t * 15) + 0.0015 * Math.sin(t * 8.1)) / LO; g = at([0, 0, 0.045, 1, 0.2, 0.82, 1, 0.95, dur, 0.8], t) * (1 + 0.12 * vd * s); wid = 0.17 + 0.05 * vd * s; }
    ph += dt; if (ph >= 1) ph -= 1; let q = ph + wid; if (q >= 1) q -= 1; const x = saw(ph, dt) - saw(q, dt); a.run(x); b.run(x); l.run(x * 0.28 + a.bp * 0.9 + b.bp * 0.4); o[i] = l.lp * g;
  }
  noise(o, r, 0, dur, { f: [0, 1900], q: 1, amp: [0, 0.25, 0.05, 0.06, dur, 0.04], rough: 0.6, rate: 25 }, LO); return [o];
}
const modes = (r: Rng, f: number, t: number, m: readonly (readonly [number, number, number])[]): Mode[] => m.map(([k, a, d]) => [f * k * r.range(0.997, 1.003), a * r.range(0.85, 1.15), t * d]);
export const BANDS: Record<string, Inst> = {
  // ---- the Glazeworks
  harm: { set: 'glazeworks', keys: span(46, 74, 4), n: 1, db: -23, sr: LO, tail: 0.2, make: (r, f) => harmonica(r, f) },
  bottle: { set: 'glazeworks', keys: span(61, 85, 4), n: 1, db: -20, sr: LO, tail: 0.2, make: (r, f) => bottle(r, f) },
  /** Copper pipe, struck: a free bar's crooked overtones, tuned by its first. */
  pipe: { set: 'glazeworks', keys: span(50, 90, 4), n: 1, db: -21, tail: 0.4, make: (r, f) => { const o = sig(2.4), t = 2.3 * (300 / f) ** 0.35; strike(o, 0, 1, modes(r, f, t, [[1, 1, 1], [1.004, 0.4, 0.9], [2.756, 0.5, 0.5], [5.404, 0.3, 0.26], [8.933, 0.16, 0.13]])); tick(o, r, 0, 5000, 1.5, 0.16); return [o]; } },
  /** A drop falling into a glazed jar that happens to be in tune. */
  drop: { set: 'glazeworks', keys: span(50, 90, 4), n: 2, db: -20, make: (r, f) => { const o = sig(0.7); tone(o, 0, 0.6, [0, f * 0.8, 0.028, f, 0.6, f * 1.004], [0, 0, 0.004, 1, 0.09, 0.42, 0.3, 0.1, 0.6, 0]); tone(o, 0, 0.16, [0, f * 1.7, 0.03, f * 2], [0, 0, 0.004, 0.3, 0.16, 0]); tick(o, r, 0, 4200, 1.5, 0.22); if (r.chance(0.5)) bubble(o, 0.07, f * 2, 0.12, 0.08, 0.12); return [o]; } },
  /** The side of a copper vat. */
  copper: { set: 'glazeworks', keys: one, n: 4, db: -20, make: r => { const o = sig(0.7), f = r.range(400, 430); strike(o, 0, 1, modes(r, f, 0.5, [[1, 0.8, 1], [1.52, 0.6, 0.8], [2.37, 0.7, 0.7], [3.61, 0.5, 0.45], [5.2, 0.4, 0.3], [7.9, 0.3, 0.18]])); thump(o, 0, 240, 130, 0.012, 0.1, 0.8); tick(o, r, 0, 3400, 2, 0.5); return [o]; } },
  /** Air turning over at the bottom of a vat. */
  glug: { set: 'glazeworks', keys: one, n: 4, db: -18, make: r => { const o = sig(0.5), f = r.range(120, 150); bubble(o, 0, f, 0.9, 0.3, 1); bubble(o, r.range(0.07, 0.11), f * 1.5, 0.8, 0.2, 0.6); bubble(o, r.range(0.14, 0.2), f * 2.6, 0.5, 0.12, 0.3); noise(o, r, 0, 0.12, { f: [0, 700, 0.12, 1500], q: 1.4, amp: [0, 0, 0.01, 0.35, 0.12, 0] }); return [o]; } },
  // ---- the Long Kiln
  throat: { set: 'longkiln', keys: span(46, 74, 4), n: 1, db: -22, sr: LO, tail: 0.2, make: (r, f) => throat(r, f) },
  reed: { set: 'longkiln', keys: span(57, 85, 4), n: 1, db: -20, sr: LO, tail: 0.2, make: (r, f) => reed(r, f) },
  /** An iron rod, hung and struck: tuned, with a dull edge. */
  rod: { set: 'longkiln', keys: span(50, 90, 4), n: 1, db: -22, tail: 0.5, make: (r, f) => { const o = sig(3), t = 2.8 * (300 / f) ** 0.3; strike(o, 0, 1, modes(r, f, t, [[1, 1, 1], [1.007, 0.6, 0.95], [2.0, 0.2, 0.5], [2.91, 0.34, 0.45], [4.13, 0.2, 0.3], [6.4, 0.1, 0.15]])); tick(o, r, 0, 2600, 2, 0.14); return [o]; } },
  anvil: { set: 'longkiln', keys: one, n: 4, db: -20, make: r => { const o = sig(0.9), f = r.range(610, 640); strike(o, 0, 1, modes(r, f, 0.75, [[1, 0.6, 1], [1.47, 0.7, 0.8], [2.09, 0.8, 0.9], [2.56, 0.4, 0.5], [3.4, 0.5, 0.45], [4.9, 0.35, 0.3], [7.1, 0.2, 0.2]])); thump(o, 0, 310, 120, 0.01, 0.09, 1.1); tick(o, r, 0, 4300, 2, 0.8); return [o]; } },
  brick: { set: 'longkiln', keys: one, n: 5, db: -23, make: r => { const o = sig(0.14); strike(o, 0, 1, clay(r, { f: r.range(560, 660), n: 5, ring: 0.05, damp: 0.9, hard: 3500, shell: 0 })); noise(o, r, 0, 0.05, { f: [0, 1900, 0.05, 900], q: 0.8, amp: [0, 0.7, 0.05, 0] }); return [o]; } },
  /** One push on a man-sized bellows: leather, then a chest of air, then the fire answering. */
  bellows: { set: 'longkiln', keys: one, n: 3, db: -20, make: r => { const o = sig(0.75); noise(o, r, 0, 0.72, { f: [0, 260, 0.2, r.range(620, 760), 0.72, 240], q: 1.1, amp: [0, 0, 0.09, 0.8, 0.2, 1, 0.45, 0.35, 0.72, 0], rough: 0.4, rate: 22 }); noise(o, r, 0.08, 0.6, { type: 'lp', f: [0, 120, 0.2, 210, 0.6, 90], amp: [0, 0, 0.12, 2.2, 0.6, 0], rough: 0.6, rate: 14 }); strike(o, 0.01, 0.12, clay(r, { f: 190, n: 4, ring: 0.09, hard: 1200 })); return [o]; } },
};
