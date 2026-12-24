// Platter: a great dish on its rim. It whirrs up, thunders along, and rings down flat like a dropped coin.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, strike, clay, tick, at, atLog, type Mode } from '../dsp.ts';
import type { Rng } from '../../core/rng.ts';
const dish = (r: Rng, f: number, t: number): Mode[] => clay(r, { f, n: 7, ring: t, damp: 0.45, hard: 7000, split: 0.02 });
const near = (d: number) => 1 / (1 + (d / 12) ** 2);
export const platter: ContentSound = {
  set: 'late', body: 'glass',
  sfx: {
    // Rim scraping the same spot, each turn quicker than the last.
    'platter.wind': { n: 3, db: -12, make: r => { const o = sig(0.88); for (let t = 0; t < 0.8;) { const d = 1 / atLog([0, 8, 0.8, 26], t); noise(o, r, t, d, { f: [0, 900 + t * 900, d * 0.4, 1900 + t * 1700, d, 900 + t * 900], q: 2, amp: [0, 0.25, d * 0.35, 1.1, d, 0.25], rough: 0.5, rate: 120 }); strike(o, t, 0.35, dish(r, 390 * (1 + t * 0.5), 0.08)); t += d; } tone(o, 0, 0.82, [0, 150, 0.8, 430], [0, 0, 0.012, 0.35, 0.76, 0.5, 0.82, 0], 1.8); return [o]; } },
    'platter.roll': { n: 1, db: -14, loop: 0.25, make: r => { const o = sig(1.45); noise(o, r, 0, 1.45, { type: 'lp', f: [0, 520], amp: [0, 1.3], rough: 0.7, rate: 24 }); for (let i = 0; i < 12; i++) { noise(o, r, i * 0.12, 0.12, { f: [0, 1300], q: 1.6, amp: [0, 0.1, 0.05, 0.8, 0.12, 0.1], rough: 0.4, rate: 90 }); if (i % 3 === 0) strike(o, i * 0.12, 0.3, dish(r, 310, 0.12)); } return [o]; } },
    // Settling: each wobble shorter and higher than the one before.
    'platter.flat': { n: 2, db: -14, make: r => { const o = sig(2.1); let t = 0.02, gap = r.range(0.2, 0.24); while (t < 1.85 && gap > 0.014) { strike(o, t, at([0, 1, 1.4, 0.6, 1.9, 0.35], t), dish(r, 300 * (1 + t * 0.22), 0.16)); tick(o, r, t, 2300, 2, 0.35); t += gap; gap *= 0.9; } strike(o, t, 0.7, dish(r, 270, 0.22)); return [o]; } },
    'platter.clang': { n: 3, db: -14, make: r => { const o = sig(0.8); strike(o, 0, 1, dish(r, r.range(500, 560), 0.6)); tick(o, r, 0, 4200, 2, 0.9); return [o]; } },
  },
  windup: { spin: { sound: 'platter.wind' }, bounce: { sound: 'platter.wind' } },
  moves: { flat(k, a) { k.play('platter.flat', 1, k.vary(0.04), k.HIGH, a.x, a.z, 0.05, 0.4); } },
  held: { sound: 'platter.roll', level(w) { let v = 0; for (const a of w.actors) if (a.def === 'platter' && a.move.name === 'roll' && !a.dead) v = Math.max(v, near(Math.hypot(a.x - w.hero.x, a.z - w.hero.z))); return v; } },
  on: { fx(k, e) { if (e.name === 'platter.clang') k.play('platter.clang', 1 / (1 + 0.4 * k.chain('platter.clang', 0.3)), k.vary(0.05), k.HIGH, e.x, e.z, 0, 0.4); return true; }, shoot(k, e) { k.play('whooshE', 1, 1.5, k.MID, e.x, e.z); return true; }, impact(k, e) { k.play('fizzle', 0.9, k.vary(0.08), k.MID, e.x, e.z); return true; } },
};
