// The wheel: a potter's stone, spinning. You hear where it is, and you hear a clean catch.
import type { ContentSound } from './index.ts';
import { glaze } from './shared.ts';
import { sig, noise, tone, thump, strike, clay, tick } from '../dsp.ts';
import { bell, D } from '../craft.ts';
export const wheel: ContentSound = {
  sfx: {
    'wheel.hurl': { n: 2, db: -17, make: r => { const o = sig(0.5); noise(o, r, 0, 0.45, { f: [0, 260, 0.1, 1100, 0.45, 420], q: 1.2, amp: [0, 0, 0.08, 1, 0.45, 0], rough: 0.9, rate: 36 }); tone(o, 0, 0.4, [0, 120, 0.1, 230, 0.4, 170], [0, 0, 0.07, 0.5, 0.4, 0], 2); return [o]; } },
    // Grit under stone, once round and round again.
    'wheel.spin': { n: 1, db: -20, loop: 0.25, make: r => { const o = sig(1.25); for (let i = 0; i < 10; i++) noise(o, r, i * 0.125, 0.125, { f: [0, 700, 0.05, 1500, 0.125, 700], q: 1.3, amp: [0, 0.15, 0.05, 1, 0.125, 0.15], rough: 0.4, rate: 90 }); tone(o, 0, 1.25, [0, 147], [0, 0.22], 2); return [o]; } },
    'wheel.clack': { n: 3, db: -14, make: r => { const o = sig(0.5); strike(o, 0, 1, clay(r, { f: r.range(330, 380), n: 7, ring: 0.2, damp: 0.7, hard: 5000, shell: 0 })); tick(o, r, 0, 2700, 4, 1); thump(o, 0, 170, 84, 0.015, 0.11, 0.8, 1.4); noise(o, r, 0.02, 0.3, { f: [0, 1500, 0.3, 700], q: 1.2, amp: [0, 0.5, 0.3, 0], rough: 1, rate: 60 }); return [o]; } },
    // Met at the right moment, stone sings.
    'wheel.catch': { n: 2, db: -15, make: (r, v) => { const o = sig(0.9); tick(o, r, 0, 3000, 3, 0.8); thump(o, 0, 160, 98, 0.015, 0.09, 0.7); bell(o, 0.004, D * (v ? 3 : 4), 0.8, 0.7, 1.2); bell(o, 0.03, D * 6, 0.35, 0.5); return [o]; } },
  },
  held: { sound: 'wheel.spin', level(w) { for (const p of w.projectiles) if (p.def === 'wheel') return (Math.abs(p.vx) + Math.abs(p.vz) < 0.1 ? 1.5 : 0.7) / (1 + (Math.hypot(p.x - w.hero.x, p.z - w.hero.z) / 12) ** 2); return 0; }, rate(w) { for (const p of w.projectiles) if (p.def === 'wheel') return Math.abs(p.vx) + Math.abs(p.vz) < 0.1 ? 0.8 : 1.15; return 1; } },
  on: {
    swing(k, e) { if (e.move === 'hurl') k.play('wheel.hurl', e.heavy ? 1.25 : 1, (e.heavy ? 1.15 : 1) * k.vary(0.05), k.HIGH); else if (e.move === 'kick') k.play('whoosh1', 1, 0.82 * k.vary(0.05), k.HIGH); else { k.play('whoosh3', 1, e.move === 'ram' ? 0.95 : 1.15, k.HIGH); if (e.move === 'ram') k.play('wheel.hurl', 0.6, 0.8, k.MID); } glaze(k, e.glaze, e.heavy); return true; },
    shoot: () => true,
    impact(k, e) {
      if (e.def === 'wheel.catch') { if (e.r > 0.9) k.play('wheel.catch', 1, 1, k.HIGH, NaN, NaN, 0, 0.35); else k.play('wheel.clack', 0.45, 1.3 * k.vary(0.05), k.MID); }
      else k.play('wheel.clack', 1, (e.r > 0.9 ? 0.75 : 1) * k.vary(0.05), k.HIGH, e.x, e.z);
      return true;
    },
  },
};
