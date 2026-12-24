// Vatling: a lump of glaze in a cracked pot. Thick, wet and round, with the pot clinking on top.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, thump, bubble, strike, clay, tick, atLog } from '../dsp.ts';
import { creak } from '../craft.ts';
export const vatling: ContentSound = {
  set: 'glazeworks', body: 'wet',
  sfx: {
    // Presses itself down, strained and gurgling; leaves the floor with a pop; a falling whistle until it lands.
    'vatling.wind': { n: 3, db: -11.5, make: r => { const o = sig(0.88), J = 0.44; creak(o, r, J, [0, 34, J, 88], [0, 0.8, J, 1.7], [0, 0.9, J * 0.9, 1, J, 0], [420, 900, 1650], 0.4); for (let t = 0; t < J; t += r.range(0.02, 0.045)) bubble(o, t, atLog([0, 520, J, 230], t) * r.range(0.8, 1.25), -0.3, 0.08, 0.7); bubble(o, J, 330, 2.4, 0.16, 1.5); tick(o, r, J, 2600, 3, 0.8); strike(o, J, 0.5, clay(r, { f: 720, n: 5, ring: 0.12, damp: 0.6, hard: 6000 })); tone(o, J, 0.38, [0, 640, 0.1, 1080, 0.36, 430], [0, 0, 0.03, 0.75, 0.32, 0.8, 0.38, 0], 1.4); noise(o, r, J, 0.38, { f: [0, 900, 0.1, 1700, 0.36, 700], q: 1.5, amp: [0, 0.2, 0.32, 0.7, 0.38, 0], rough: 0.4, rate: 30 }); return [o]; } },
    'vatling.splash': { n: 3, db: -11.5, make: r => { const o = sig(0.75); thump(o, 0, 170, 70, 0.03, 0.14, 0.7, 1.2); noise(o, r, 0, 0.26, { f: [0, 2100, 0.26, 480], q: 0.7, amp: [0, 1.3, 0.04, 0.8, 0.26, 0], rough: 0.7, rate: 90 }); for (let i = 0; i < 18; i++) bubble(o, 0.03 + 0.55 * r.next() ** 1.5, r.range(180, 700), 0.5, 0.14, r.range(0.35, 0.8)); strike(o, 0.008, 0.6, clay(r, { f: r.range(560, 660), n: 5, ring: 0.14, damp: 0.6, hard: 5000 })); return [o]; } },
    // The pot gives, and two lumps slop out one after the other.
    'vatling.split': { n: 2, db: -12.5, make: r => { const o = sig(0.85); tick(o, r, 0, 3300, 4, 1.2); for (const [t, f] of [[0.06, 300], [0.2, 390]] as const) { bubble(o, t, f, 1.6, 0.2, 1.3); noise(o, r, t, 0.16, { f: [0, 700, 0.16, 1700], q: 1.4, amp: [0, 0, 0.03, 1, 0.16, 0], rough: 0.6, rate: 60 }); } for (let i = 0; i < 9; i++) strike(o, r.range(0, 0.4), r.range(0.2, 0.5), clay(r, { f: r.range(900, 2400), n: 4, ring: 0.1, damp: 0.5, hard: 8000 })); return [o]; } },
  },
  windup: { hop: { sound: 'vatling.wind' } },
  on: {
    fx(k, e) {
      if (e.name === 'vatling.splash') { const small = e.r < 1; k.play('vatling.splash', small ? 0.6 : e.r > 1.5 ? 1.2 : 1, (small ? 1.45 : e.r > 1.5 ? 0.85 : 1) * k.vary(0.05), k.HIGH, e.x, e.z, 0, 0.35); }
      else if (e.name === 'vatling.split') k.play('vatling.split', 1, k.vary(0.05), k.HIGH, e.x, e.z, 0.05, 0.35);
      return true;
    },
    spawn(_k, e, w) { for (const a of w.actors) if (a.id === e.id) return a.radius < 0.45; return false; },   // the split already says two came out
  },
};
