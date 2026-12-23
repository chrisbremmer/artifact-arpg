// Saggar: a firing-box that walks. Hollow, square, and it knocks before it shoves.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, thump, strike, clay, tick } from '../dsp.ts';
import { creak } from '../craft.ts';
export const saggar: ContentSound = {
  sfx: {
    // Three hollow knocks, each closer to the next, over a slab being dragged back.
    'saggar.wind': { n: 3, db: -11, make: r => { const o = sig(0.9), f = r.range(150, 165); for (const [t, g] of [[0, 1], [0.32, 0.9], [0.56, 1], [0.7, 1.15]] as const) { strike(o, t, g, clay(r, { f: f * (1 + t * 0.5), n: 6, ring: 0.16, damp: 0.7, hard: 2600 })); tick(o, r, t, 1900, 3, 0.7 * g); } noise(o, r, 0, 0.82, { f: [0, 520, 0.8, 1300], q: 1.6, amp: [0, 0.5, 0.4, 0.45, 0.78, 1, 0.82, 0], rough: 1, rate: 70 }); tone(o, 0, 0.82, [0, 70, 0.8, 128], [0, 0.3, 0.78, 0.45, 0.82, 0], 2.8); return [o]; } },
    // The door falls open: this is the moment to hit it.
    'saggar.open': { n: 2, db: -14, make: r => { const o = sig(1); creak(o, r, 0.26, [0, 60, 0.26, 28], [0, 1.6, 0.26, 0.9], [0, 0.8, 0.22, 0.6, 0.26, 0], [520, 870, 1500, 2300]); strike(o, 0.27, 1, clay(r, { f: 205, n: 7, ring: 0.4, damp: 0.6, hard: 3800 })); tick(o, r, 0.27, 2600, 4, 1); strike(o, 0.4, 0.4, clay(r, { f: 230, n: 6, ring: 0.25, damp: 0.7, hard: 3000 })); thump(o, 0.27, 150, 80, 0.02, 0.14, 0.7); return [o]; } },
  },
  windup: { shove: { sound: 'saggar.wind' } },
  moves: { open(k, a) { k.play('saggar.open', 1, k.vary(0.05), k.HIGH, a.x, a.z, 0.05, 0.35); } },
};
