// Firedog: an iron swordsman. Its warnings stretch with its changing pause, so the length of the draw tells when the cut lands.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, thump, strike, tick, type Mode } from '../dsp.ts';
import type { Rng } from '../../core/rng.ts';
const bar = (r: Rng, f: number, t: number): Mode[] => [[1, 0.9, 1], [2.756, 0.8, 0.9], [2.78, 0.4, 0.8], [5.404, 0.6, 0.6], [8.933, 0.35, 0.35], [13.3, 0.2, 0.2]].map(([k, a, d]): Mode => [f * k! * r.range(0.995, 1.005), a!, t * d!]);
export const firedog: ContentSound = {
  set: 'longkiln',
  sfx: {
    // Iron drawn along stone, up and up, and it stops where the blade falls.
    'firedog.draw': { n: 3, db: -12, make: r => { const o = sig(0.88); noise(o, r, 0, 0.81, { f: [0, 1500, 0.8, 4300], q: 5, amp: [0, 0, 0.012, 1.2, 0.3, 0.8, 0.77, 1.4, 0.81, 0], rough: 0.8, rate: 75 }); noise(o, r, 0, 0.81, { f: [0, 620, 0.8, 1500], q: 2.5, amp: [0, 0, 0.012, 0.8, 0.77, 0.7, 0.81, 0], rough: 0.9, rate: 50 }); strike(o, 0, 0.45, bar(r, 390, 0.3)); tone(o, 0, 0.82, [0, 118, 0.8, 236], [0, 0, 0.015, 0.4, 0.76, 0.5, 0.82, 0], 2.4); return [o]; } },
    // Both hands, overhead: the same iron, an octave of weight lower.
    'firedog.heave': { n: 2, db: -11.5, make: r => { const o = sig(0.9); noise(o, r, 0, 0.81, { f: [0, 520, 0.8, 1900], q: 3.5, amp: [0, 0, 0.012, 1.3, 0.77, 1.4, 0.81, 0], rough: 0.95, rate: 34 }); for (const t of [0, 0.36, 0.62]) { strike(o, t, 0.6, bar(r, 205 * (1 + t * 0.3), 0.28)); tick(o, r, t, 1800, 3, 0.5); } tone(o, 0, 0.82, [0, 59, 0.8, 118], [0, 0, 0.012, 0.6, 0.76, 0.7, 0.82, 0], 3); return [o]; } },
    // The parry. Bright, long and unmistakable: the answer is coming.
    'firedog.clang': { n: 3, db: -10.5, make: r => { const L = sig(1.4), R = sig(1.4); for (const [o, k] of [[L, 1], [R, 1.004]] as const) { strike(o, 0, 0.9, bar(r, 523 * k, 1.1)); strike(o, 0.004, 0.6, bar(r, 698 * k, 0.8)); tick(o, r, 0, 5200, 2.5, 1.3); thump(o, 0, 260, 120, 0.012, 0.09, 0.7); } return [L, R]; } },
    'firedog.cut': { n: 3, db: -16, make: r => { const o = sig(0.4); noise(o, r, 0, 0.3, { f: [0, 700, 0.07, 3400, 0.3, 900], q: 1.5, amp: [0, 0, 0.06, 1.2, 0.3, 0], rough: 0.3, rate: 30 }); strike(o, 0.05, 0.25, bar(r, r.range(480, 540), 0.25)); return [o]; } },
  },
  windup: { cutA: { sound: 'firedog.draw' }, cutB: { sound: 'firedog.draw' }, cutC: { sound: 'firedog.heave' }, answer: { sound: 'firedog.draw' } },
  on: { fx(k, e) { if (e.name === 'firedog.clang') { k.play('firedog.clang', 1, k.vary(0.02), k.WARN, e.x, e.z, 0, 0.5); k.duck(0.5, 0.15, 0.2); } else if (e.name === 'firedog.cut') k.play('firedog.cut', 1, (e.r > 0 ? 1 : 1.12) * k.vary(0.04), k.HIGH, e.x, e.z); else if (e.name === 'firedog.thrust') k.play('firedog.cut', 1.2, 0.8, k.HIGH, e.x, e.z); return true; } },
};
