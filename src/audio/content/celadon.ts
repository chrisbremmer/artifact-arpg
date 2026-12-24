// Celadon: a glaze that crazes, then lets go. Glass-clear and high, over everything made of earth.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, strike, clay, tick, panL, panR } from '../dsp.ts';
import { bell, D, st } from '../craft.ts';
export const celadon: ContentSound = {
  sfx: {
    // A crack with no body, then one clear ring and a few slivers.
    'celadon.shatter': { n: 4, db: -14.5, make: (r, v) => { const L = sig(1.1), R = sig(1.1), m = sig(1.1); tick(m, r, 0, 5200, 3, 1.2); tick(m, r, 0.012, 3300, 3, 0.7); bell(m, 0.006, D * 8 * st([0, 0, 2, 2][v]!), 1, 1, 1.4); for (let i = 0; i < m.length; i++) { L[i]! += m[i]! * 0.7; R[i]! += m[i]! * 0.7; } for (let i = 0; i < 12; i++) { const p = r.range(-0.8, 0.8), t = 0.008 + 0.4 * r.next() ** 2, g = r.range(0.12, 0.45), c = clay(r, { f: r.range(3000, 7000), n: 3, ring: r.range(0.06, 0.25), damp: 0.4, hard: 16000 }); strike(L, t, g * panL(p), c); strike(R, t, g * panR(p), c); } return [L, R]; } },
    // The rim of a bowl answering, up over a third of a second.
    'celadon.ring': { n: 2, db: -20, make: r => { const o = sig(0.75), f = D * 4; for (const [k, a] of [[1, 1], [1.006, 0.7], [2, 0.3]] as const) tone(o, 0, 0.7, [0, f * k * 0.75, 0.35, f * k * 1.5, 0.7, f * k * 1.5], [0, 0, 0.03, a * 0.35, 0.32, a, 0.7, 0]); noise(o, r, 0, 0.4, { f: [0, 2400, 0.35, 5200], q: 3, amp: [0, 0, 0.3, 0.25, 0.4, 0], rough: 0.6, rate: 40 }); return [o]; } },
  },
  on: {
    fx(k, e) {
      if (e.name === 'celadon.shatter') { const n = k.chain('celadon.shatter', 0.4), big = e.r > 1.5; k.play('celadon.shatter', (big ? 1 : 0.65) / (1 + 0.35 * n), (big ? 1 : 1.26) * k.vary(0.03), n > 2 ? k.MID : k.HIGH, e.x, e.z, 0, 0.5); }
      else if (e.name === 'celadon.ring') { if (k.chain('celadon.ring', 0.3) === 0) k.play('celadon.ring', 1, k.vary(0.02), k.MID, e.x, e.z, 0, 0.6); }
      else if (e.name === 'celadon.last') { k.play('celadon.shatter', 1.1, 0.63, k.HIGH, e.x, e.z, 0.02, 0.6); k.play('plates', 0.7, 1.4, k.MID, e.x, e.z, 0.02, 0.4); k.duck(0.6, 0.1, 0.15); }
      else if (e.name === 'celadon.fault') { const n = k.chain('celadon.fault', 0.3); k.play('celadon.shatter', 0.7 / (1 + 0.15 * n), (0.8 + 0.05 * Math.min(n, 8)) * k.vary(0.02), k.MID, e.x, e.z, 0, 0.5); }
      return true;
    },
    zone: () => true, shoot: () => true, impact: () => true,
  },
};
