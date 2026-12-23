// The score's instruments, each sampled at a few pitches and repitched in between (never more than two semitones).
import { Rng } from '../core/rng.ts';
import { BANDS } from './bands.ts';
import { SR, sig, noise, tone, thump, strike, clay, tick, finish, saw, mtof, at, panL, panR, reverse, Svf, type Sig, type Mode } from './dsp.ts';

export interface Inst { /** Baked only when a run nears this biome. Absent: at load. */ set?: string; /** sampled MIDI pitches; one entry (60) for drums */ keys: number[]; n: number; db: number; sr?: number; make(r: Rng, f: number, v: number): Sig[]; tail?: number }
const span = (a: number, b: number, s: number) => { const o: number[] = []; for (let m = a; m <= b; m += s) o.push(m); return o; };
const LO = 24000;   // pads carry nothing above 9 kHz

/** Several detuned bows on one note, through a wooden body. Slow bow pressure keeps it alive. */
function bowed(r: Rng, f: number, dur: number, voices: number, bright: number, short: boolean): Sig[] {
  const sr = LO, out = [sig(dur, sr), sig(dur, sr)];
  for (let v = 0; v < voices; v++) {
    const x = sig(dur, sr), det = 1 + (v - (voices - 1) / 2) * 0.0022 + r.range(-0.0006, 0.0006), vib = r.range(4.4, 5.6), vp = r.next() * 6, p1 = r.range(0.11, 0.3), pp = r.next() * 6;
    let ph = r.next(), g = 0, dt = 0; const lp = new Svf(900, 0.8, sr);
    for (let i = 0; i < x.length; i++) {
      const t = i / sr;
      if (!(i & 15)) { dt = f * det * (1 + 0.0022 * Math.sin(vib * 6.283 * t + vp) * Math.min(1, t / 1.2) + 0.0009 * Math.sin(t * 2.1 + pp)) / sr; g = 0.75 + 0.25 * Math.sin(6.283 * p1 * t + pp); lp.set((short ? at([0, 5600, 0.08, 2600, dur, 700], t) : 420 + 700 * g * g) * bright, 0.8); }
      ph += dt; if (ph >= 1) ph -= 1; lp.run(saw(ph, dt)); x[i] = lp.lp * g;
    }
    noise(x, r, 0, dur, { f: [0, 1900], q: 0.7, amp: short ? [0, 0.5, 0.05, 0.08, dur, 0] : [0, 0.035], rough: 0.8, rate: 14 }, sr);   // rosin
    const p = voices > 1 ? (v / (voices - 1) * 2 - 1) * 0.65 : 0; for (let i = 0; i < x.length; i++) { out[0]![i]! += x[i]! * panL(p); out[1]![i]! += x[i]! * panR(p); }
  }
  for (const x of out) { const b = [[118, 6, 0.8], [232, 7, 0.7], [430, 5, 0.6], [780, 4, 0.45], [1350, 3, 0.3]].map(([ff, q, a]) => ({ s: new Svf(ff!, q!, sr), a: a! })); for (let i = 0; i < x.length; i++) { let y = x[i]! * 0.5; for (const k of b) { k.s.run(x[i]!); y += k.s.bp * k.a; } x[i] = y; } }
  return out;
}
const VOW = { u: [330, 780, 2350, 3200], o: [430, 860, 2450, 3300], a: [690, 1130, 2650, 3450] } as const, FA = [1, 0.55, 0.2, 0.13], FQ = [6, 9, 14, 16];
/** Eight breathy singers. The vowel opens slowly from "oo" towards "ah" and closes again. */
function choir(r: Rng, f: number, open: number): Sig[] {
  const sr = LO, dur = 7.5, out = [sig(dur, sr), sig(dur, sr)];
  for (let v = 0; v < 8; v++) {
    const det = 1 + r.range(-0.0055, 0.0055), rate = r.range(4.6, 5.9), vp = r.next() * 6, dep = r.range(0.004, 0.0085), pan = r.range(-0.85, 0.85), dr = r.range(0.2, 0.5), gl = panL(pan), gr = panR(pan), late = r.next() * 0.25;
    let ph = r.next(), dt = 0, y1 = 0; const k = 1 - Math.exp(-6.283 * 900 / sr);
    for (let i = 0; i < out[0]!.length; i++) {
      const t = i / sr; if (!(i & 15)) dt = f * det * (1 + dep * Math.sin(6.283 * rate * t + vp) * Math.min(1, t / 1.6) + 0.002 * Math.sin(6.283 * dr * t + vp) - 0.012 * Math.exp(-(t + late) * 9)) / sr;
      ph += dt; if (ph >= 1) ph -= 1; y1 += (saw(ph, dt) - y1) * k; out[0]![i]! += y1 * gl; out[1]![i]! += y1 * gr;   // one-pole tilt: soft glottis
    }
  }
  for (const x of out) {
    noise(x, r, 0, dur, { type: 'lp', f: [0, 5000], amp: [0, 0.5, 1, 0.24, dur, 0.24], rough: 0.4, rate: 6 }, sr);
    const F = VOW.u.map((q, i) => new Svf(q, FQ[i]!, sr));
    for (let i = 0; i < x.length; i++) {
      if (!(i & 63)) { const m = at([0, 0, 2.2, open, 5, open, 7.5, 0.1], i / sr); for (let j = 0; j < 4; j++) { const a = VOW.u[j]!, b = VOW.o[j]!, c = VOW.a[j]!; F[j]!.set(m < 0.5 ? a + (b - a) * m * 2 : b + (c - b) * (m * 2 - 1), FQ[j]!); } }
      let y = 0; for (let j = 0; j < 4; j++) { F[j]!.run(x[i]!); y += F[j]!.bp * FA[j]!; } x[i] = y;
    }
  }
  return out;
}
/** Clay flute: few harmonics, a lot of breath tuned to the note, a scoop into pitch and late vibrato. */
function flute(r: Rng, f: number): Sig[] {
  const dur = 5, o = sig(dur), h = [1, 0.42, 0.26, 0.075, 0.05, 0.022], ph = new Float64Array(6); let w = 0, g = 0, tr = 1;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR; if (!(i & 15)) { const vd = Math.min(1, Math.max(0, (t - 0.45) / 0.9)), s = Math.sin(6.283 * (4.7 * t + 0.25 * Math.sin(t * 1.3))); w = f * (1 + 0.0062 * vd * s - 0.022 * Math.exp(-t * 17) + 0.0011 * Math.sin(t * 7.3)) / SR; tr = 1 + 0.17 * vd * s; g = at([0, 0, 0.07, 0.9, 0.2, 0.8, 1, 1, dur, 0.85], t); }
    let y = 0; for (let k = 0; k < 6; k++) { let p = ph[k]! + w * (k + 1); p -= Math.floor(p); ph[k] = p; y += Math.sin(6.2832 * p) * h[k]! * (k ? tr * (0.55 + 0.45 * g) : 1); } o[i] = y * g * tr * 0.8;
  }
  noise(o, r, 0, dur, { f: [0, f], q: 7, amp: [0, 0, 0.03, 1.1, 0.16, 0.42, dur, 0.36], rough: 0.5, rate: 24 }); noise(o, r, 0, dur, { f: [0, f * 2.02], q: 6, amp: [0, 0, 0.03, 0.6, 0.16, 0.24, dur, 0.2], rough: 0.5, rate: 31 });
  noise(o, r, 0, dur, { f: [0, 3600], q: 0.6, amp: [0, 0, 0.012, 0.34, 0.09, 0.06, dur, 0.045], rough: 0.5, rate: 18 }); return [o];
}
/** Low clay horn for the climax: brightness follows loudness. */
function horn(r: Rng, f: number): Sig[] {
  const sr = LO, dur = 4.5, out = [sig(dur, sr), sig(dur, sr)];
  for (let v = 0; v < 4; v++) { let ph = r.next(), dt = 0; const det = 1 + r.range(-0.004, 0.004), s = new Svf(300, 0.9, sr), p = v / 1.5 - 1, d = r.next() * 0.05, vp = r.next() * 6;
    for (let i = 0; i < out[0]!.length; i++) { const t = i / sr; if (!(i & 31)) { dt = f * det * (1 - 0.03 * Math.exp(-t * 14) + 0.0025 * Math.sin(30 * t + vp)) / sr; s.set(f * at([0, 1.2, 0.12 + d, 5.5, 0.6, 3.4, 2.4, 6, dur, 2], t), 0.9); } ph += dt; if (ph >= 1) ph -= 1; s.run(saw(ph, dt)); const y = Math.tanh(s.lp * 1.5) * at([0, 0, 0.07 + d, 1, dur, 0.8], t); out[0]![i]! += y * panL(p * 0.5); out[1]![i]! += y * panR(p * 0.5); } }
  return out;
}
/** A membrane: tension makes the pitch sag after the stroke, skin noise on top. */
function drum(r: Rng, f: number, t60: number, slap: number, skin: number): Sig[] {
  const o = sig(t60 * 1.2 + 0.1); thump(o, 0, f * 1.55, f, 0.035, t60, 1, 1.7);
  strike(o, 0, 0.55, [[f * 1.59, 0.8, t60 * 0.45], [f * 2.14, 0.6, t60 * 0.34], [f * 2.65, 0.4, t60 * 0.25], [f * 2.92, 0.35, t60 * 0.2], [f * 3.5, 0.28, t60 * 0.16], [f * 4.6, 0.2, t60 * 0.1]].map(([a, b, c]): Mode => [a! * r.range(0.985, 1.015), b!, c!]));
  noise(o, r, 0, 0.09, { type: 'lp', f: [0, skin, 0.09, 260], amp: [0, slap, 0.012, slap * 0.5, 0.09, 0] }); tick(o, r, 0, skin, 3, slap * 0.5); return [o];
}
const one = [60];
export const INST: Record<string, Inst> = {
  bow: { keys: span(30, 58, 4), n: 1, db: -20, sr: LO, tail: 0.2, make: (r, f) => bowed(r, f, 8.5, 5, 1, false) },
  spic: { keys: span(38, 66, 4), n: 2, db: -20, sr: LO, make: (r, f) => bowed(r, f, 0.42, 3, 1.5, true).map(x => { for (let i = 0; i < x.length; i++) x[i]! *= at([0, 0, 0.008, 1, 0.1, 0.7, 0.42, 0], i / LO); return x; }) },
  choir: { keys: span(46, 74, 4), n: 1, db: -22, sr: LO, tail: 0.2, make: (r, f) => choir(r, f, f < 200 ? 0.45 : 0.85) },
  flute: { keys: span(57, 84, 3), n: 1, db: -20, tail: 0.2, make: (r, f) => flute(r, f) },
  horn: { keys: span(38, 70, 4), n: 1, db: -18, sr: LO, tail: 0.2, make: (r, f) => horn(r, f) },
  // Struck fired clay: a thrown bowl with split modes, tuned by its lowest pair.
  bowl: { keys: span(50, 86, 3), n: 2, db: -20, tail: 0.3, make: (r, f) => { const o = sig(2.6), t = 2.4 * (220 / f) ** 0.35; strike(o, 0, 1, [[f * 0.9985, 0.9, t], [f * 1.0015, 0.5, t * 0.9], [f * 2.0, 0.3, t * 0.4], [f * 2.71, 0.42, t * 0.4], [f * 2.73, 0.24, t * 0.36], [f * 4.96, 0.34, t * 0.24], [f * 7.7, 0.24, t * 0.14], [f * 10.9, 0.14, t * 0.09]].map(([a, b, c]): Mode => [a!, b! * r.range(0.8, 1.2), c!])); tick(o, r, 0, Math.min(6000, f * 9), 2, 0.12); thump(o, 0, f * 0.8, f * 0.5, 0.01, 0.06, 0.25); return [o]; } },
  // Rubbed and struck glass: slower, purer, longer.
  glass: { keys: span(62, 95, 3), n: 1, db: -22, tail: 0.6, make: (r, f) => { const o = sig(3.8), t = 3.6 * (440 / f) ** 0.3; strike(o, 0, 1, [[f, 0.9, t], [f * 1.0025, 0.5, t], [f * 2.32, 0.36, t * 0.55], [f * 4.25, 0.24, t * 0.32], [f * 6.63, 0.15, t * 0.18]]); tick(o, r, 0, 7000, 1, 0.08); for (let i = 0; i < SR * 0.004; i++) o[i]! *= i / (SR * 0.004); return [o]; } },
  // Dry plucked shard, for ostinati.
  pluck: { keys: span(50, 83, 3), n: 2, db: -20, make: (r, f) => { const o = sig(0.8), t = 0.62 * (220 / f) ** 0.4; strike(o, 0, 1, [[f, 1, t], [f * 2.0, 0.42, t * 0.6], [f * 3.01, 0.3, t * 0.4], [f * 5.4, 0.24 * r.range(0.7, 1.3), t * 0.18], [f * 8.2, 0.14, t * 0.1]]); tick(o, r, 0, r.range(3000, 4500), 2, 0.3); return [o]; } },
  gong: { keys: [38], n: 1, db: -18, tail: 1.5, make: (r, f) => { const o = sig(7); strike(o, 0, 1, clay(r, { f, n: 7, ring: 6.5, damp: 0.5, hard: 1300, split: 0.006 })); for (const [k, a, t] of [[2, 0.5, 4], [2.99, 0.25, 3], [4.02, 0.12, 2]] as const) strike(o, 0, a, [[f * k, 1, t]]); for (let i = 0; i < SR * 0.01; i++) o[i]! *= i / (SR * 0.01); return [o]; } },
  boom: { keys: one, n: 2, db: -13, tail: 0.3, make: r => { const [o] = drum(r, 41, 1.5, 1.5, 1300); strike(o!, 0, 0.6, clay(r, { f: 148, n: 5, ring: 0.3, damp: 1.4, hard: 900 })); return [o!]; } },
  dum: { keys: one, n: 4, db: -14, make: r => drum(r, r.range(70, 73.4), 0.62, 1.8, 2400) },
  tom: { keys: one, n: 3, db: -15, make: r => drum(r, r.range(108, 112), 0.4, 1.8, 2800) },
  tak: { keys: one, n: 5, db: -18, make: r => { const o = sig(0.24); strike(o, 0, 1, [[r.range(420, 450), 0.7, 0.07], [690, 0.55, 0.06], [1130, 0.5, 0.045], [1720, 0.4, 0.035], [2600, 0.3, 0.025]]); noise(o, r, 0, 0.09, { f: [0, 3400, 0.09, 1700], q: 0.7, amp: [0, 1.1, 0.01, 0.4, 0.09, 0] }); return [o]; } },
  ghost: { keys: one, n: 4, db: -22, make: r => { const o = sig(0.16); noise(o, r, 0, 0.05, { f: [0, 1500, 0.05, 800], q: 0.8, amp: [0, 1, 0.05, 0] }); strike(o, 0, 0.6, [[r.range(230, 260), 1, 0.06], [520, 0.4, 0.04]]); return [o]; } },
  // Side-hole clay pot: the air inside swoops up when the palm leaves.
  udu: { keys: one, n: 3, db: -16, make: r => { const o = sig(0.5), f = r.range(82, 96); tone(o, 0, 0.45, [0, f, 0.09, f * 1.25, 0.3, f * 2, 0.45, f * 2.05], [0, 0, 0.006, 1, 0.12, 0.6, 0.45, 0], 1.4); strike(o, 0, 0.5, clay(r, { f: 520, n: 4, ring: 0.09, hard: 2600 })); return [o]; } },
  shake: { keys: one, n: 5, db: -25, make: r => { const o = sig(0.16); for (let i = 0; i < 26; i++) { const u = (r.next() + r.next()) / 2; strike(o, u * 0.1, r.range(0.2, 1), clay(r, { f: r.range(3200, 7500), n: 2, ring: 0.018, shell: 0, hard: 20000 })); } return [o]; } },
  clack: { keys: one, n: 4, db: -20, make: r => { const o = sig(0.3); strike(o, 0, 1, clay(r, { f: r.range(840, 1000), n: 6, ring: 0.14, damp: 0.8, hard: 7000, shell: 0 })); tick(o, r, 0, 3800, 2, 0.6); return [o]; } },
  // Backwards shards: leads into a bar line. Lasts 1.5 s and peaks at its end.
  rise: { keys: one, n: 2, db: -22, make: r => [0, 1].map(() => { const o = sig(1.5); for (let i = 0; i < 40; i++) { const u = r.next() ** 1.8; strike(o, u * 1.3, 0.4 * (1 - u), clay(r, { f: r.range(500, 3200), n: 4, ring: 0.35, damp: 0.6, shell: 0 })); } noise(o, r, 0, 1.4, { type: 'lp', f: [0, 4200, 1.4, 300], amp: [0, 0.4, 1.4, 0] }); reverse(o); return o; }) },
  ...BANDS,
};
export function renderInst(name: string, key: number, v: number): Sig[] {
  const s = INST[name]!, sr = s.sr ?? SR, ch = s.make(new Rng(key * 131 + v * 7919 + name.length * 65537 + name.charCodeAt(0)), mtof(key), v);
  return finish(ch, s.db, { sr, tail: s.tail ?? 0.03 });
}
