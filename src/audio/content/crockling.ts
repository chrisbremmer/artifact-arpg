// Crockling: a cup on crab legs. Small, dry and quick, high above everything else in the fight.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, strike, clay, tick, atLog } from '../dsp.ts';
export const crockling: ContentSound = {
  body: 'small',
  sfx: {
    // Legs drumming on the floor, faster and faster, then the spring.
    'crockling.wind': { n: 4, db: -14.5, make: r => { const o = sig(0.86), f = r.range(1500, 1800); for (let t = 0; t < 0.62; t += r.range(0.85, 1.15) / atLog([0, 17, 0.6, 46], t)) strike(o, t, r.range(0.6, 1), clay(r, { f: f * (1 + t * 0.7), n: 4, ring: 0.035, damp: 0.7, hard: 8000 })); tone(o, 0.42, 0.42, [0, 620, 0.1, 1250, 0.38, 780], [0, 0, 0.04, 0.7, 0.34, 0.5, 0.42, 0], 1.2); return [o]; } },
    'crockling.land': { n: 3, db: -18, make: r => { const o = sig(0.4); strike(o, 0, 1, clay(r, { f: r.range(980, 1250), n: 6, ring: 0.13, damp: 0.6, hard: 7000 })); tick(o, r, 0, 3600, 2, 0.6); for (let i = 0; i < 5; i++) strike(o, r.range(0.03, 0.2), 0.35, clay(r, { f: r.range(1800, 3200), n: 3, ring: 0.04, hard: 9000 })); noise(o, r, 0, 0.06, { f: [0, 900], q: 1, amp: [0, 0.5, 0.06, 0] }); return [o]; } },
  },
  windup: { leap: { sound: 'crockling.wind' } },
  moves: { stagger(k, a) { k.play('crockling.land', 0.8, 1.35 * k.vary(0.08), k.MID, a.x, a.z, 0.12); } },
  on: { impact(k, e) { k.play('crockling.land', 1, k.vary(0.1), k.MID, e.x, e.z); return true; } },
};
