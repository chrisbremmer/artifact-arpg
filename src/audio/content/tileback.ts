// Tileback: a low beast under a roof. Slate on top, a wet throat below.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, thump, strike, clay, tick, atLog } from '../dsp.ts';
import { crunch, creak } from '../craft.ts';
export const tileback: ContentSound = {
  set: 'late',
  sfx: {
    // The jaw winds open: a gravelly growl, teeth of tile ticking.
    'tileback.wind': { n: 3, db: -11.5, make: r => { const o = sig(0.88); creak(o, r, 0.8, [0, 44, 0.8, 70], [0, 0.55, 0.8, 1.05], [0, 1.6, 0.3, 1.1, 0.76, 1.6, 0.8, 0], [260, 430, 690, 1150, 1900], 0.2); tone(o, 0, 0.82, [0, 66, 0.8, 104], [0, 0, 0.012, 0.6, 0.76, 0.6, 0.82, 0], 3); noise(o, r, 0, 0.82, { f: [0, 480, 0.8, 1200], q: 1.4, amp: [0, 0, 0.02, 0.6, 0.76, 0.8, 0.82, 0], rough: 1, rate: 46 }); return [o]; } },
    // Tiles lift along its back, front to tail, before they fly.
    'tileback.rattle': { n: 2, db: -12.5, make: r => { const o = sig(0.86); for (let t = 0; t < 0.76; t += r.range(0.8, 1.2) / atLog([0, 14, 0.78, 40], t)) strike(o, t, r.range(0.6, 1), clay(r, { f: r.range(560, 900) * (1 + t * 0.5), n: 5, ring: 0.05, damp: 0.6, hard: 6000, shell: 0 })); noise(o, r, 0, 0.8, { f: [0, 700, 0.78, 2200], q: 1.6, amp: [0, 0.3, 0.76, 0.8, 0.8, 0], rough: 0.9, rate: 60 }); return [o]; } },
    'tileback.snap': { n: 2, db: -14, make: r => { const o = sig(0.4); strike(o, 0, 1, clay(r, { f: 215, n: 7, ring: 0.1, damp: 1.1, hard: 2600, shell: 0 })); strike(o, 0.07, 0.6, clay(r, { f: 290, n: 6, ring: 0.07, damp: 1, hard: 3000, shell: 0 })); noise(o, r, 0.08, 0.2, { f: [0, 420, 0.2, 900], q: 3, amp: [0, 0.7, 0.2, 0], rough: 0.9, rate: 50 }); tick(o, r, 0, 2500, 4, 1.2); thump(o, 0, 180, 85, 0.015, 0.1, 0.8); return [o]; } },
    'tileback.shed': { n: 4, db: -15, make: r => { const o = sig(0.7); tick(o, r, 0, 2800, 3, 0.8); crunch(o, r, 0, 9, 0.06, 600, 2600, 0.7); for (let i = 0; i < 4; i++) strike(o, r.range(0.16, 0.5), r.range(0.25, 0.6), clay(r, { f: r.range(700, 1500), n: 5, ring: 0.07, damp: 0.6, hard: 6000, shell: 0 })); return [o]; } },
  },
  windup: { bite: { sound: 'tileback.wind' }, lob: { sound: 'tileback.rattle' } },
  moves: { over(k, a) { k.play('tileback.shed', 1.2, 0.6, k.HIGH, a.x, a.z, 0.1, 0.4); k.play('stepHeavy', 1.6, 0.6, k.MID, a.x, a.z, 0.1); } },
  on: {
    fx(k, e) { if (e.name === 'tileback.shed') k.play('tileback.shed', 0.7 + 0.15 * e.r, k.vary(0.08), k.HIGH, e.x, e.z, 0, 0.35); else if (e.name === 'tileback.snap') k.play('tileback.snap', 1, k.vary(0.05), k.HIGH, e.x, e.z); return true; },
    shoot(k, e) { if (k.chain('tileback.tile', 0.15) === 0) k.play('whooshE', 1.2, 1.25 * k.vary(0.05), k.MID, e.x, e.z); return true; },
    impact(k, e) { const n = k.chain('tileback.land', 0.12); if (n < 3) k.play('tileback.shed', 0.9 / (1 + 0.4 * n), 1.2 * k.vary(0.08), k.MID, e.x, e.z, 0, 0.35); return true; },
  },
};
