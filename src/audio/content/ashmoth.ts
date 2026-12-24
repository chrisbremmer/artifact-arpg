// Ashmoth: plates of ash on slow wings. Papery and dry in the air, brittle on the floor.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, strike, clay, tick, atLog } from '../dsp.ts';
import { crunch } from '../craft.ts';
export const ashmoth: ContentSound = {
  set: 'longkiln', body: 'small',
  sfx: {
    // Wingbeats doubling as it climbs, with a thin cry over them.
    'ashmoth.wind': { n: 3, db: -13, make: r => { const o = sig(0.88), f = r.range(690, 740); for (let t = 0; t < 0.78;) { const d = 1 / atLog([0, 9, 0.8, 24], t); noise(o, r, t, d, { f: [0, 700, d * 0.4, 1900 + t * 900, d, 700], q: 1.2, amp: [0, 0, d * 0.3, 1.2, d, 0], rough: 0.4, rate: 100 }); t += d; } tone(o, 0, 0.82, [0, f, 0.4, f * 1.2, 0.8, f * 2.1], [0, 0, 0.015, 0.45, 0.4, 0.3, 0.77, 0.7, 0.82, 0], 1.2); return [o]; } },
    // Ash shaken loose: a dry sift that thickens.
    'ashmoth.sift': { n: 2, db: -14.5, make: r => { const o = sig(0.88); noise(o, r, 0, 0.84, { type: 'hp', f: [0, 2600], amp: [0, 0.35, 0.4, 0.4, 0.78, 0.9, 0.84, 0], rough: 0.95, rate: 19 }); for (let t = 0; t < 0.78; t += r.range(0.03, 0.08)) strike(o, t, r.range(0.3, 0.7), clay(r, { f: r.range(1200, 2100), n: 3, ring: 0.03, damp: 0.6, shell: 0 })); return [o]; } },
    'ashmoth.land': { n: 3, db: -14, make: r => { const o = sig(0.8); tick(o, r, 0, 1700, 5, 1); crunch(o, r, 0, 14, 0.12, 450, 2200, 0.8); noise(o, r, 0.02, 0.6, { type: 'lp', f: [0, 2400, 0.6, 500], amp: [0, 0.7, 0.6, 0], rough: 0.6, rate: 30 }); for (let i = 0; i < 5; i++) strike(o, r.range(0.12, 0.5), 0.35, clay(r, { f: r.range(800, 1700), n: 4, ring: 0.06, shell: 0 })); return [o]; } },
    'ashmoth.wings': { n: 1, db: -25, loop: 0.2, make: r => { const o = sig(1.68); for (let i = 0; i < 5; i++) noise(o, r, i * 0.37, 0.2, { f: [0, 380, 0.08, 1150, 0.2, 420], q: 1.1, amp: [0, 0, 0.07, 1, 0.2, 0], rough: 0.4, rate: 60 }); return [o]; } },
  },
  windup: { climb: { sound: 'ashmoth.wind' }, shed: { sound: 'ashmoth.sift' } },
  moves: { dive(k, a) { k.play('whooshE', 1.7, 1.2 * k.vary(0.05), k.HIGH, a.x, a.z); } },
  held: { sound: 'ashmoth.wings', level(w) { let v = 0; for (const a of w.actors) if (a.def === 'ashmoth' && a.move.name === 'hover' && !a.dead) v = Math.max(v, 1 / (1 + (Math.hypot(a.x - w.hero.x, a.z - w.hero.z) / 9) ** 2)); return v; } },
  on: { fx(k, e) { if (e.name === 'ashmoth.land') k.play('ashmoth.land', 1, k.vary(0.06), k.HIGH, e.x, e.z, 0, 0.35); else if (e.name === 'ashmoth.shed') k.play('ashmoth.land', 0.45, 1.5, k.MID, e.x, e.z); return true; }, zone: () => true },
};
