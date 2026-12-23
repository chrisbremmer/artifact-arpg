// Cinderling: a live coal. One sound says it all: it is about to go off.
import type { ContentSound } from './index.ts';
import { sig, noise, tone } from '../dsp.ts';
import { crackles } from '../craft.ts';
export const cinderling: ContentSound = {
  set: 'longkiln',
  body: 'small',
  sfx: {
    // A fuse: spitting hiss under a whistle that climbs until it cannot.
    'cinderling.wind': { n: 3, db: -13, make: r => { const o = sig(0.84), f = r.range(480, 530); tone(o, 0, 0.81, [0, f, 0.4, f * 1.35, 0.8, f * 3], [0, 0, 0.012, 0.5, 0.4, 0.4, 0.76, 0.9, 0.81, 0], 1.3); tone(o, 0, 0.81, [0, f * 1.02, 0.4, f * 1.4, 0.8, f * 3.1], [0, 0, 0.012, 0.3, 0.76, 0.5, 0.81, 0]); noise(o, r, 0, 0.82, { f: [0, 3300, 0.8, 5600], q: 0.8, amp: [0, 0.9, 0.05, 0.45, 0.5, 0.5, 0.77, 1.1, 0.82, 0], rough: 0.8, rate: 60 }); crackles(o, r, 34, 0, 0.8, 1.1, 1500, 6000); return [o]; } },
  },
  windup: { swell: { sound: 'cinderling.wind' }, fuse: { sound: 'cinderling.wind' } },
};
