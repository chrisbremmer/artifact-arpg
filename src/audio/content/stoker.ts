// Stoker: a bellows on legs. In, then fire.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, strike, clay, bubble } from '../dsp.ts';
import { crackles, creak } from '../craft.ts';
export const stoker: ContentSound = {
  set: 'longkiln',
  sfx: {
    // Leather filling: a long rasping breath in, higher and tighter, then nothing.
    'stoker.wind': { n: 3, db: -11.5, make: r => { const o = sig(0.86); noise(o, r, 0, 0.82, { f: [0, 380, 0.75, 1900, 0.82, 2300], q: 2.2, amp: [0, 0, 0.015, 1.3, 0.3, 0.9, 0.74, 1.3, 0.8, 0], rough: 0.75, rate: 34 }); noise(o, r, 0, 0.8, { f: [0, 900, 0.75, 3600], q: 3, amp: [0, 0, 0.02, 0.5, 0.74, 0.6, 0.8, 0], rough: 0.5, rate: 60 }); creak(o, r, 0.76, [0, 26, 0.76, 52], [0, 0.8, 0.76, 1.5], [0, 0.6, 0.7, 0.8, 0.76, 0], [310, 560, 930, 1500]); tone(o, 0, 0.8, [0, 92, 0.78, 176], [0, 0, 0.015, 0.4, 0.74, 0.4, 0.8, 0], 2); return [o]; } },
    'stoker.jet': { n: 1, db: -11, loop: 0.3, make: r => [0, 1].map(() => { const o = sig(1.7); noise(o, r, 0, 1.7, { type: 'lp', f: [0, 900], amp: [0, 1.4], rough: 0.7, rate: 31 }); noise(o, r, 0, 1.7, { f: [0, 2100], q: 0.7, amp: [0, 0.6], rough: 0.8, rate: 57 }); crackles(o, r, 30, 0.02, 1.6, 0.9); return o; }) },
    // Its lungs let go.
    'stoker.sag': { n: 2, db: -15, make: r => { const o = sig(1.3); noise(o, r, 0, 1.25, { f: [0, 1700, 1.2, 260], q: 2.4, amp: [0, 0, 0.02, 1.2, 0.5, 0.6, 1.25, 0], rough: 0.7, rate: 26 }); tone(o, 0, 1.15, [0, 330, 1.1, 92], [0, 0, 0.03, 0.5, 0.7, 0.35, 1.15, 0], 2.4); strike(o, 0, 0.5, clay(r, { f: 240, n: 5, ring: 0.12, hard: 2000 })); bubble(o, 1, 130, -0.3, 0.14, 0.3); return [o]; } },
  },
  windup: { breathe: { sound: 'stoker.wind' } },
  moves: { sag(k, a) { k.play('stoker.sag', 1, k.vary(0.05), k.HIGH, a.x, a.z, 0, 0.35); }, blow(k, a) { k.play('ignite', 1.2, 0.7, k.HIGH, a.x, a.z, 0, 0.35); } },
  held: { sound: 'stoker.jet', level(w) { let v = 0; for (const a of w.actors) if (a.def === 'stoker' && a.move.name === 'blow' && a.move.t < 0.95 && !a.dead) v = Math.max(v, 1 / (1 + (Math.hypot(a.x - w.hero.x, a.z - w.hero.z) / 12) ** 2)); return v; } },
  on: { fx: () => true },
};
