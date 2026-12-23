// Ladler: a tilting ladle on a tripod. Heavy liquid in a metal cup, hot enough to spit.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, bubble, strike, tick, at, atLog, type Mode } from '../dsp.ts';
import type { Rng } from '../../core/rng.ts';
import { creak, crackles } from '../craft.ts';
const cup = (r: Rng, f: number, t: number): Mode[] => [[1, 1, 1], [1.62, 0.6, 0.8], [2.41, 0.7, 0.6], [3.9, 0.35, 0.35], [5.8, 0.2, 0.2]].map(([k, a, d]): Mode => [f * k! * r.range(0.99, 1.01), a!, t * d!]);
export const ladler: ContentSound = {
  set: 'glazeworks',
  sfx: {
    // Rocks back: a pivot squeals and the load slops, filling higher in the cup.
    'ladler.wind': { n: 3, db: -12, make: r => { const o = sig(0.9); creak(o, r, 0.8, [0, 58, 0.4, 40, 0.8, 96], [0, 1.1, 0.8, 2], [0, 0.8, 0.3, 0.5, 0.76, 0.9, 0.8, 0], [720, 1240, 2050], 0.3); for (let t = 0.005; t < 0.76; t += r.range(0.025, 0.07)) bubble(o, t, atLog([0, 170, 0.78, 520], t) * r.range(0.8, 1.25), 0.7, 0.11, at([0, 1, 0.3, 0.6, 0.78, 1], t)); strike(o, 0, 0.8, cup(r, 330, 0.25)); tone(o, 0, 0.82, [0, 96, 0.8, 205], [0, 0, 0.012, 0.3, 0.76, 0.5, 0.82, 0], 2.2); return [o]; } },
    // The ladle drawn round: short scrapes, metal on metal, quicker each time.
    'ladler.whirl': { n: 2, db: -12.5, make: r => { const o = sig(0.88); for (const [t, d] of [[0, 0.26], [0.28, 0.2], [0.5, 0.15], [0.66, 0.13]] as const) { noise(o, r, t, d, { f: [0, 1100 + t * 900, d, 2500 + t * 1500], q: 3, amp: [0, 0, 0.012, 1.1, d * 0.7, 0.9, d, 0], rough: 0.8, rate: 120 }); strike(o, t, 0.6, cup(r, 420 * (1 + t * 0.7), 0.12)); tick(o, r, t, 3000, 2, 0.4); } return [o]; } },
    'ladler.pour': { n: 3, db: -13, make: r => { const o = sig(0.85); noise(o, r, 0, 0.6, { f: [0, 700, 0.08, 1700, 0.6, 600], q: 0.9, amp: [0, 0, 0.03, 1.1, 0.35, 0.8, 0.6, 0], rough: 0.7, rate: 45 }); noise(o, r, 0.08, 0.7, { type: 'hp', f: [0, 4200], amp: [0, 0, 0.1, 0.35, 0.7, 0], rough: 0.9, rate: 70 }); for (let i = 0; i < 22; i++) bubble(o, r.range(0, 0.45), r.range(200, 760), -0.25, 0.1, r.range(0.15, 0.5)); strike(o, 0, 0.6, cup(r, 270, 0.4)); crackles(o, r, 18, 0.1, 0.8, 0.6, 2500, 7000); return [o]; } },
    'ladler.swing': { n: 2, db: -14, make: r => { const o = sig(0.6); noise(o, r, 0, 0.45, { f: [0, 380, 0.14, 1500, 0.45, 420], q: 1.4, amp: [0, 0, 0.1, 1, 0.45, 0], rough: 0.4, rate: 24 }); strike(o, 0.02, 0.5, cup(r, 360, 0.45)); for (let i = 0; i < 12; i++) bubble(o, r.range(0.1, 0.45), r.range(500, 1500), 0.4, 0.05, r.range(0.15, 0.45)); return [o]; } },
  },
  windup: { pour: { sound: 'ladler.wind' }, swing: { sound: 'ladler.whirl' } },
  on: {
    fx(k, e) {
      if (e.name === 'ladler.pour') k.play('ladler.pour', 1 / (1 + 0.5 * k.chain('ladler.pour', 0.1)), k.vary(0.05), k.HIGH, e.x, e.z, 0, 0.35);
      else if (e.name === 'ladler.swing') k.play('ladler.swing', 1, k.vary(0.05), k.HIGH, e.x, e.z, 0, 0.35);
      return true;
    },
    shoot: () => true, impact: () => true,   // the pour carries the front, and the hot floor speaks for itself
  },
};
