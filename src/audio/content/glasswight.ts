// Glasswight: a half-blown glass figure. Everything it does is a glass tone, thin and high; its ring is a clock you can hear.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, strike, clay, tick, at, type Mode } from '../dsp.ts';
import type { Rng } from '../../core/rng.ts';
import { D, st } from '../craft.ts';
const goblet = (r: Rng, f: number, t: number): Mode[] => [[1, 1, 1], [2.32, 0.6, 0.7], [4.25, 0.35, 0.45], [6.63, 0.2, 0.3]].map(([k, a, d]): Mode => [f * k! * r.range(0.997, 1.003), a!, t * d!]);
const WIND = 0.55, CUT = 0.32;
export const glasswight: ContentSound = {
  set: 'glazeworks', body: 'glass',
  sfx: {
    // Heard where it is about to stand: a small knock, then glass drawn thin, up and up, and gone.
    'glasswight.mark': { n: 2, db: -12, make: r => { const o = sig(0.42); strike(o, 0, 0.8, goblet(r, D * 8, 0.14)); tick(o, r, 0, 5200, 2, 0.6); for (const [m, a] of [[1, 1], [1.5, 0.45]] as const) tone(o, 0, 0.33, [0, D * 6 * m, 0.3, D * 15 * m], [0, 0, 0.012, a * 0.45, 0.26, a, 0.33, 0]); noise(o, r, 0, 0.32, { f: [0, 2600, 0.3, 7600], q: 2.5, amp: [0, 0.2, 0.27, 0.9, 0.32, 0] }); return [o]; } },
    // It unfolds: three thin panes clicking open.
    'glasswight.here': { n: 2, db: -14, make: r => { const o = sig(0.6); for (const [i, t] of [0, 0.035, 0.08].entries()) { strike(o, t, 0.8 - i * 0.12, goblet(r, D * [9, 7.5, 6][i]!, 0.3)); tick(o, r, t, 4600, 2, 0.6); } noise(o, r, 0, 0.16, { f: [0, 5200, 0.16, 1500], q: 1.2, amp: [0, 0.9, 0.16, 0] }); return [o]; } },
    // Arms drawn back over each other: a wet finger on a rim, two notes pulling apart.
    'glasswight.wind': { n: 2, db: -11.5, make: r => { const o = sig(0.88); for (const [m, a, end] of [[1, 1, 1.5], [1.006, 0.7, 1.68], [2.32, 0.3, 1.6]] as const) tone(o, 0, 0.82, [0, D * 4 * m, 0.35, D * 4 * m * 1.08, 0.8, D * 4 * m * end], [0, 0, 0.015, a * 0.55, 0.76, a, 0.82, 0], 1.3); for (let t = 0; t < 0.78;) { const d = r.range(0.018, 0.03); noise(o, r, t, d, { f: [0, 2300 + t * 2600], q: 3, amp: [0, 0, d * 0.3, at([0, 0.7, 0.8, 1.3], t), d, 0] }); t += d; } strike(o, 0, 0.5, goblet(r, D * 5, 0.2)); return [o]; } },
    'glasswight.cut': { n: 3, db: -12.5, make: r => { const o = sig(0.45); noise(o, r, 0, 0.17, { f: [0, 2400, 0.05, 6800, 0.17, 3000], q: 1.3, amp: [0, 0, 0.018, 1.2, 0.17, 0] }); strike(o, 0.02, 0.6, goblet(r, D * r.pick([10, 10.6, 9.5]), 0.22)); strike(o, 0.02, 0.35, clay(r, { f: 3100, n: 4, ring: 0.08, damp: 0.4, hard: 12000 })); return [o]; } },
    // Struck once, and dying for exactly as long as it stands open: the beating slows, then the note is gone. Played at about half speed, so written an octave up.
    'glasswight.ring': { n: 1, db: -12, make: r => { const o = sig(0.84); strike(o, 0, 0.5, goblet(r, D * 16, 0.12)); tick(o, r, 0, 7000, 2, 0.6); const e = [0, 0, 0.004, 1, 0.3, 0.66, 0.6, 0.4, 0.74, 0.22, 0.8, 0]; for (const [m, a] of [[1, 1], [2.32, 0.3], [st(12), 0.18]] as const) tone(o, 0, 0.8, [0, D * 11.25 * m], e.map((v, i) => i & 1 ? v * a : v)); const beat = sig(0.84); tone(beat, 0, 0.8, [0, D * 11.25 * 1.013, 0.8, D * 11.25 * 1.003], e.map((v, i) => i & 1 ? v * 0.55 : v)); for (let i = 0; i < o.length; i++) o[i]! += beat[i]!; return [o]; } },
  },
  windup: { cuts: { sound: 'glasswight.wind' } },
  on: {
    windup(k, e) { if (e.move !== 'blink') return false; k.duck(0.75, 0.3, 0.25); return true; },   // the mark speaks for the fold
    status(_k, e, w) { if (e.status === 'staggered') for (const a of w.actors) if (a.id === e.id) return a.move.name === 'cuts' || a.move.name === 'ring'; return false; },   // its own ring says it is open
    fx(k, e, w) {
      switch (e.name) {
        case 'glasswight.mark': k.play('glasswight.mark', 1, k.vary(0.03), k.WARN, e.x, e.z, 0, 0.3); break;
        case 'glasswight.here': k.play('glasswight.here', 1, k.vary(0.04), k.HIGH, e.x, e.z, 0, 0.4); break;
        case 'glasswight.cut': {
          k.play('glasswight.cut', 1, (e.r < 0 ? 1.12 : 1) * k.vary(0.03), k.HIGH, e.x, e.z, 0, 0.3); k.play('whooshE', 0.7, e.r < 0 ? 1.6 : 1.4, k.MID, e.x, e.z);
          for (const a of w.actors) if (a.id === e.id && a.move.name === 'cuts' && a.move.t < WIND + CUT * (a.move.hitAt.length - 1.5)) k.warn('glasswight.wind', e.id, 'cuts', CUT, e.x, e.z, 0.7);
          break;
        }
        case 'glasswight.ring': for (const a of w.actors) if (a.id === e.id) k.warn('glasswight.ring', e.id, 'ring', a.move.dur, e.x, e.z); break;
      }
      return true;
    },
  },
};
