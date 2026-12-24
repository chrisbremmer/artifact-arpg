// Lustre: gold. Coins, seams and luck. Warm and struck, tuned to the reward sounds, never shrill.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, thump, strike, tick } from '../dsp.ts';
import { bell, glow, crackles, D, st } from '../craft.ts';
const HOP = [0, 4, 7, 12];
export const lustre: ContentSound = {
  sfx: {
    'lustre.seam': { n: 2, db: -20, make: r => { const o = sig(0.5); noise(o, r, 0, 0.24, { f: [0, 1700, 0.22, 4200], q: 3, amp: [0, 0, 0.02, 0.8, 0.24, 0], rough: 0.9, rate: 110 }); bell(o, 0.05, D * 6, 0.45, 0.35); return [o]; } },
    // The seam rips: metal foil, then a handful of gold.
    'lustre.tear': { n: 3, db: -14, make: (r, v) => { const o = sig(1); tick(o, r, 0, 2900, 4, 1); noise(o, r, 0, 0.2, { f: [0, 1100, 0.18, 4600], q: 1.4, amp: [0, 0.5, 0.15, 1.2, 0.2, 0], rough: 0.95, rate: 130 }); thump(o, 0, 220, 110, 0.02, 0.13, 0.7); bell(o, 0.05, D * 4 * st([0, 5, 7][v]!), 0.7, 0.8, 1.3); bell(o, 0.09, D * 6, 0.35, 0.6); crackles(o, r, 10, 0.08, 0.5, 0.5, 3000, 7000); return [o]; } },
    'lustre.ping': { n: 2, db: -18, make: r => { const o = sig(0.55); strike(o, 0, 1, [[D * 5, 1, 0.45], [D * 5 * 1.004, 0.4, 0.4], [D * 13.8, 0.45, 0.2], [D * 27, 0.2, 0.08]]); tick(o, r, 0, 4800, 2, 0.4); return [o]; } },
    // Gold fills every crack at once. Big, rare, and it means you are still alive.
    'lustre.paid': { n: 1, db: -11.5, make: r => { const L = sig(3), R = sig(3); for (const [o, d] of [[L, 0], [R, 0.012]] as const) { thump(o, 0, 130, 73, 0.03, 0.4, 1, 1.6); tick(o, r, 0, 2600, 5, 0.9); [1, 1.5, 2, 2.52, 3, 4].forEach((k, i) => bell(o, 0.03 + d + i * 0.055, D * 2 * k, 0.6 - i * 0.05, 2.2, 1.2)); glow(o, 0.1, 2.7, D * 2, 0.3, 0.5); glow(o, 0.1, 2.7, D * 3, 0.2, 0.6); crackles(o, r, 26, 0.1, 1.6, 0.35, 3000, 8000); } return [L, R]; } },
    'lustre.clean': { n: 1, db: -19, make: () => { const o = sig(1); bell(o, 0, D * 6, 0.5, 0.7); bell(o, 0.09, D * 9, 0.4, 0.7); tone(o, 0, 0.5, [0, D * 3], [0, 0, 0.1, 0.12, 0.5, 0]); return [o]; } },
  },
  on: {
    fx(k, e) {
      if (e.name === 'lustre.seam') k.play('lustre.seam', 1, k.vary(0.05), k.MID, e.x, e.z);
      else if (e.name === 'lustre.tear') k.play('lustre.tear', 1 / (1 + 0.3 * k.chain('lustre.tear', 0.3)), k.vary(0.02), k.HIGH, e.x, e.z, 0, 0.45);
      else if (e.name === 'lustre.call') { if (k.chain('lustre.call', 0.2) === 0) { k.play('lustre.ping', 0.8, 0.75, k.HIGH, NaN, NaN, 0, 0.5); k.play('lustre.ping', 0.8, 1, k.HIGH, NaN, NaN, 0.08, 0.5); } }
      else if (e.name === 'lustre.clean') k.play('lustre.clean', 1, 1, k.HIGH, NaN, NaN, 0, 0.4);
      else if (e.name === 'lustre.lost') k.play('lustre.ping', 0.6, 0.5, k.MID, NaN, NaN, 0, 0.3);
      else if (e.name === 'lustre.paid') { k.play('lustre.paid', 1, 1, k.HURT, NaN, NaN, 0, 0.7); k.duck(0.2, 0.9, 0.6); }
      return true;
    },
    shoot(k, e) { k.play('lustre.ping', 0.9, 2 ** (HOP[Math.min(3, k.chain('lustre.disc', 0.35))]! / 12), k.HIGH, e.x, e.z, 0, 0.4); return true; },
    zone(k, e) { if (e.def === 'lustre.pool' && k.chain('lustre.pool', 0.2) === 0) { k.play('flare', 0.8, 0.8, k.LOW, e.x, e.z); k.play('lustre.seam', 0.7, 0.6, k.LOW, e.x, e.z); } return true; }, impact: () => true,
  },
};
