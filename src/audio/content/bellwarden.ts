// Bellwarden: a cracked bell on thin arms. One great wrong note, and everyone who hears it hurries.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, thump, strike, tick, type Mode } from '../dsp.ts';
import { creak, D } from '../craft.ts';
/** A bell's partials: hum, prime, a minor third, fifth, octave and up. The crack splits each pair and chokes the top. */
const BELL: readonly (readonly [number, number, number])[] = [[0.5, 0.5, 1], [1, 0.8, 0.75], [1.19, 0.65, 0.6], [1.5, 0.4, 0.45], [2, 0.9, 0.5], [2.66, 0.35, 0.28], [3.01, 0.3, 0.22], [4.1, 0.22, 0.14]];
const cracked = (f: number, ring: number, split: number): Mode[] => BELL.flatMap(([k, a, t], i): Mode[] => [[f * k * (1 - split), a, ring * t], [f * k * (1 + split * (1 + i * 0.2)), a * 0.7, ring * t * 0.85]]);
export const bellwarden: ContentSound = {
  sfx: {
    // Thin arms take the weight: a strain that climbs, the clapper stirring faster inside.
    'bellwarden.wind': { n: 3, db: -12, make: r => { const o = sig(0.9), f = D * 2; creak(o, r, 0.8, [0, 30, 0.8, 74], [0, 0.9, 0.8, 1.9], [0, 0.9, 0.3, 0.6, 0.76, 0.9, 0.8, 0], [340, 610, 980, 1600]); for (const t of [0, 0.25, 0.44, 0.59, 0.7]) { strike(o, t, 0.75, [[f, 0.7, 0.2], [f * 1.19, 0.5, 0.16], [f * 2.02, 0.7, 0.14], [f * 3.4, 0.4, 0.07]]); tick(o, r, t, 2900, 2, 0.4); } tone(o, 0, 0.84, [0, D * 0.75, 0.8, D * 1.5], [0, 0, 0.012, 0.35, 0.76, 0.5, 0.84, 0], 2.4); return [o]; } },
    'bellwarden.toll': { n: 2, db: -10, tail: 0.5, make: r => { const L = sig(2.6), R = sig(2.6); for (const [o, s] of [[L, 0.006], [R, 0.0085]] as const) { strike(o, 0, 0.8, cracked(D * 2, 2.5, s)); thump(o, 0, 170, 74, 0.025, 0.2, 0.9, 1.5); tick(o, r, 0, 2500, 5, 0.9); noise(o, r, 0.01, 0.5, { f: [0, 2300, 0.5, 1500], q: 4, amp: [0, 0.5, 0.5, 0], rough: 1, rate: 85 }); } return [L, R]; } },   // the buzz is the two lips of the crack
    'bellwarden.heard': { n: 2, db: -23, make: r => { const o = sig(0.4); strike(o, 0, 0.5, [[D * 4, 1, 0.22], [D * 4.76, 0.6, 0.16]]); strike(o, 0.08, 0.7, [[D * 6, 1, 0.25], [D * 7.14, 0.5, 0.16]]); tick(o, r, 0, 3600, 1.5, 0.2); return [o]; } },
    'bellwarden.clang': { n: 3, db: -13, make: r => { const o = sig(0.6); strike(o, 0, 0.9, cracked(D * 1.5 * r.range(0.98, 1.02), 0.3, 0.014)); tick(o, r, 0, 1900, 5, 1.1); thump(o, 0, 130, 62, 0.02, 0.16, 0.8, 1.6); return [o]; } },
  },
  // The two warnings share a voice; the short lift is pitched up by its own haste.
  windup: { toll: { sound: 'bellwarden.wind' }, clang: { sound: 'bellwarden.wind' } },
  on: {
    fx(k, e) {
      if (e.name === 'bellwarden.toll') { k.play('bellwarden.toll', 1, k.vary(0.008), k.WARN, e.x, e.z, 0, 0.7); k.duck(0.5, 0.25, 0.4); }
      else if (e.name === 'bellwarden.heard') { const n = k.chain('bellwarden.heard', 0.25); if (n < 3) k.play('bellwarden.heard', 1 / (1 + 0.4 * n), 1 + 0.06 * n, k.LOW, e.x, e.z, 0, 0.4); }
      else if (e.name === 'bellwarden.clang') k.play('bellwarden.clang', 1, k.vary(0.03), k.HIGH, e.x, e.z, 0, 0.4);
      return true;
    },
    shoot: () => true, impact: () => true,
  },
};
