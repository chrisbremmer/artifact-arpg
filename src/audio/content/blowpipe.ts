// The blowpipe: breath, and hot glass that breaks all at once.
import type { ContentSound } from './index.ts';
import { glaze } from './shared.ts';
import { sig, noise, tone, strike, clay, tick, panL, panR } from '../dsp.ts';
import { bell, D } from '../craft.ts';
export const blowpipe: ContentSound = {
  sfx: {
    'blowpipe.puff': { n: 4, db: -19, make: r => { const o = sig(0.4), f = r.range(285, 315); noise(o, r, 0, 0.3, { f: [0, 900, 0.04, 2200, 0.3, 800], q: 0.9, amp: [0, 0, 0.02, 1, 0.1, 0.45, 0.3, 0], rough: 0.4, rate: 40 }); tone(o, 0, 0.3, [0, f * 0.8, 0.06, f, 0.3, f * 1.12], [0, 0, 0.03, 0.55, 0.12, 0.3, 0.3, 0], 1.2); tone(o, 0.05, 0.3, [0, f * 2, 0.3, f * 2.9], [0, 0, 0.05, 0.16, 0.3, 0]); return [o]; } },
    // Thin hot glass: a wet pop, then a pinch of bright splinters.
    'blowpipe.pop': { n: 4, db: -15.5, make: r => { const L = sig(0.8), R = sig(0.8), m = sig(0.12); tick(m, r, 0, 4200, 3, 1.1); tone(m, 0, 0.09, [0, 900, 0.07, 240], [0, 0.9, 0.09, 0]); for (let i = 0; i < m.length; i++) { L[i]! += m[i]! * 0.7; R[i]! += m[i]! * 0.7; } for (let i = 0; i < 14; i++) { const p = r.range(-0.7, 0.7), t = 0.01 + 0.5 * r.next() ** 2, c = clay(r, { f: r.range(2300, 5600), n: 3, ring: r.range(0.08, 0.3), damp: 0.4, hard: 14000 }), g = r.range(0.15, 0.6); strike(L, t, g * panL(p), c); strike(R, t, g * panR(p), c); } return [L, R]; } },
    // One sharp breath down the pipe: a hollow note the glass answers.
    'blowpipe.call': { n: 1, db: -16, make: r => { const o = sig(0.7); noise(o, r, 0, 0.2, { f: [0, 1300, 0.05, 3400, 0.2, 1500], q: 0.9, amp: [0, 0, 0.02, 1.2, 0.2, 0] }); bell(o, 0.02, D * 4, 0.5, 0.5); tone(o, 0, 0.25, [0, D * 2, 0.25, D * 2.02], [0, 0, 0.02, 0.6, 0.25, 0], 1.5); return [o]; } },
  },
  moves: { pop(k) { k.play('blowpipe.call', 1, 1, k.HIGH, NaN, NaN, 0, 0.4); } },
  on: {
    swing(k, e) { k.play('whoosh2', 1.1, 0.85 * k.vary(0.05), k.HIGH); glaze(k, e.glaze, e.heavy); return true; },
    shoot(k, e, w) { const big = w.hero.move.name === 'puff3'; k.play('blowpipe.puff', big ? 1.3 : 1, (big ? 0.72 : 1) * k.vary(0.05), k.HIGH); return true; },
    impact(k, e) { k.play('blowpipe.pop', 0.7 + 0.4 * Math.min(1, e.r / 2), (1.3 - 0.3 * Math.min(1.4, e.r)) * k.vary(0.06), k.HIGH, e.x, e.z, 0, 0.45); if (e.r > 1.4) k.play('plates', 0.8, 1.35, k.MID, e.x, e.z, 0.02, 0.5); return true; },
  },
};
