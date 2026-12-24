// Mother Lustre: silk, porcelain and a singing voice. Beautiful until the coat comes off; under it is one small plain pot.
import type { ContentSound, SoundKit } from './index.ts';
import type { WorldView } from '../../sim/types.ts';
import { sig, noise, tone, thump, bubble, strike, clay, tick, at, atLog, panL, panR, saw, Svf, SR } from '../dsp.ts';
import { bell, D } from '../craft.ts';
const HOLD: Record<string, readonly [dur: number, next: number, until: number]> = { waltz: [4, 1.05, 2.6], pour: [2.35, 0.45, 1.6], ripple: [3.35, 0.65, 2.3] };
/** Attacks with several blows: each blow that lands warns of the next. */
function again(k: SoundKit, w: WorldView, id: number, move: string, sound: string) {
  const h = HOLD[move]!; for (const a of w.actors) if (a.id === id && a.move.name === move) { const pace = a.move.dur / h[0]; if (a.move.t < h[2] * pace) k.warn(sound, id, move, h[1] * pace, a.x, a.z, 0.85); return; }
}
export const mother: ContentSound = {
  set: 'glazeworks', body: 'small',
  sfx: {
    // Skirts gathering speed, a wet finger on the rim of a glass above them.
    'mother.wind': { n: 3, db: -11.5, make: r => { const o = sig(0.88); for (let t = 0; t < 0.78;) { const d = 1 / atLog([0, 4.5, 0.8, 13], t); noise(o, r, t, d, { f: [0, 800 + t * 500, d * 0.45, 2300 + t * 1700, d, 900 + t * 700], q: 1.3, amp: [0, t ? 0.2 : 1, d * 0.4, 1.1, d, 0.2], rough: 0.35, rate: 50 }); t += d; } for (const [m, a] of [[1, 1], [1.007, 0.6], [2, 0.25]] as const) tone(o, 0, 0.82, [0, D * 3 * m, 0.45, D * 3.37 * m, 0.8, D * 4.24 * m], [0, 0, 0.02, a * 0.4, 0.76, a * 0.65, 0.82, 0]); return [o]; } },
    // The ladle dips and comes up full.
    'mother.ladle': { n: 2, db: -12, make: r => { const o = sig(0.88); bell(o, 0, D * 5, 0.8, 0.35); tick(o, r, 0, 3000, 2, 0.6); for (let t = 0.02; t < 0.76; t += r.range(0.02, 0.055)) bubble(o, t, atLog([0, 260, 0.78, 900], t) * r.range(0.8, 1.25), 0.8, 0.09, at([0, 0.9, 0.3, 0.5, 0.78, 0.9], t)); noise(o, r, 0, 0.82, { f: [0, 700, 0.8, 2600], q: 1.8, amp: [0, 0.4, 0.76, 0.9, 0.82, 0], rough: 0.6, rate: 28 }); tone(o, 0, 0.82, [0, D * 1.5, 0.8, D * 2.52], [0, 0, 0.015, 0.4, 0.76, 0.5, 0.82, 0], 1.6); return [o]; } },
    // Her voice: one vowel, two notes that should not go together.
    'mother.voice': { n: 2, db: -12.5, make: (r, v) => { const L = sig(1.5), R = sig(1.5); for (const [o, m] of [[L, 1], [R, 1.004]] as const) { for (const [k, g] of [[1, 1], [v ? 1.414 : 1.26, 0.7], [2.005, 0.35]] as const) { let ph = r.next(), q = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; if (!(i & 31)) q = D * 2 * k * m * atLog([0, 0.9, 0.1, 1, 0.55, 1, 0.8, 1.19, 1.5, 0.94], t) * (1 + 0.009 * Math.min(1, t * 3) * Math.sin(6.283 * 5.4 * t)) / SR; ph += q; if (ph >= 1) ph -= 1; o[i]! += saw(ph, q) * g; } } const a = new Svf(720, 6), b = new Svf(1150, 8), c = new Svf(2800, 9); for (let i = 0; i < o.length; i++) { const x = o[i]!; a.run(x); b.run(x); c.run(x); o[i] = (a.bp + b.bp * 0.8 + c.bp * 0.3) * at([0, 0, 0.025, 0.8, 0.8, 1.2, 1.5, 0], i / SR); } noise(o, r, 0, 1.4, { f: [0, 3200], q: 0.7, amp: [0, 0, 0.05, 0.12, 1.4, 0] }); } return [L, R]; } },
    'mother.splash': { n: 3, db: -14, make: r => { const o = sig(0.8); noise(o, r, 0, 0.3, { f: [0, 2600, 0.3, 700], q: 0.8, amp: [0, 1.2, 0.03, 0.7, 0.3, 0], rough: 0.7, rate: 120 }); thump(o, 0, 190, 90, 0.02, 0.12, 0.6); for (let i = 0; i < 12; i++) bubble(o, 0.02 + 0.4 * r.next() ** 2, r.range(350, 1500), 0.6, 0.07, r.range(0.1, 0.4)); bell(o, 0.01, D * r.pick([5, 6, 7.5]), 0.3, 0.45); return [o]; } },
    // A whole coat of glaze lets go at once.
    'mother.shed': { n: 1, db: -10, tail: 0.3, make: r => { const L = sig(2.6), R = sig(2.6), m = sig(0.4); tick(m, r, 0, 4300, 6, 1.6); thump(m, 0, 210, 74, 0.03, 0.26, 1, 1.8); noise(m, r, 0, 0.3, { f: [0, 3800, 0.3, 900], q: 0.6, amp: [0, 1.2, 0.3, 0], rough: 0.8, rate: 160 }); for (let i = 0; i < m.length; i++) { L[i]! += m[i]! * 0.7; R[i]! += m[i]! * 0.7; } for (let i = 0; i < 70; i++) { const p = r.range(-0.95, 0.95), t = 0.01 + 1.7 * r.next() ** 2.2, g = r.range(0.1, 0.55) * (1 - t * 0.35), c = clay(r, { f: r.range(1400, 6500), n: 4, ring: r.range(0.08, 0.5), damp: 0.4, hard: 14000 }); strike(L, t, g * panL(p), c); strike(R, t, g * panR(p), c); } return [L, R]; } },
  },
  windup: { twirl: { sound: 'mother.wind' }, skate: { sound: 'mother.wind' }, waltz: { sound: 'mother.wind' }, flail: { sound: 'mother.wind' }, pour: { sound: 'mother.ladle' }, rain: { sound: 'mother.ladle' }, ripple: { sound: 'mother.voice' }, roar: { sound: 'mother.voice' } },
  on: {
    fx(k, e, w) {
      switch (e.name) {
        case 'mother.twirl': k.play('whooshE', 2, 0.8, k.HIGH, e.x, e.z, 0, 0.4); k.play('mother.splash', 0.5, 1.4, k.MID, e.x, e.z); break;
        case 'mother.spray': k.play('mother.splash', 1.1, 0.8, k.HIGH, e.x, e.z, 0, 0.45); break;
        case 'mother.pour': k.play('mother.splash', 1, k.vary(0.06), k.HIGH, e.x, e.z, 0, 0.35); again(k, w, e.id, 'pour', 'mother.ladle'); break;
        case 'mother.skate': k.play('whooshE', 2, 0.6 * k.vary(0.04), k.HIGH, e.x, e.z, 0, 0.45); k.play('squelch', 2, 0.6, k.MID, e.x, e.z); again(k, w, e.id, 'waltz', 'mother.wind'); break;
        case 'mother.land': { const n = k.chain('mother.land', 0.2); k.play('mother.splash', 0.9 / (1 + 0.2 * n), 1.15 * k.vary(0.08), n > 2 ? k.MID : k.HIGH, e.x, e.z, 0, 0.35); break; }
        case 'mother.ripple': k.play('slamFoe', 0.8, 1.15, k.HIGH, e.x, e.z, 0, 0.5); k.play('mother.splash', 0.8, 0.7, k.HIGH, e.x, e.z, 0, 0.5); again(k, w, e.id, 'ripple', 'mother.voice'); break;
        case 'mother.flail': k.play('whooshE', 1.3, 1.5, k.HIGH, e.x, e.z); break;
        case 'mother.craze': k.play('mother.shed', 0.45, 1.5, k.HIGH, e.x, e.z, 0, 0.4); k.play('crazed', 2.2, 0.8, k.HIGH, e.x, e.z, 0.08, 0.5); break;   // brittle now: hit her
        case 'mother.shed': k.play('mother.shed', e.r > 2 ? 1.2 : 1, e.r > 2 ? 0.8 : 1, k.HURT, e.x, e.z, 0, 0.6); if (e.r > 2) k.hush(); else k.duck(0.25, 0.7, 0.5); break;
      }
      return true;
    },
    // Each gob falls with the same note as thrown clay, heard where it will land. That note already means: look down.
    shoot(k, e) { const f = (e.vy + Math.sqrt(e.vy * e.vy + 28 * e.y)) / 14; if (k.chain('mother.drop', 0.1) < 4) k.warn('falling', e.id, '', f, e.x + e.vx * f, e.z + e.vz * f, 0.8); return true; },
    impact: () => true,
  },
};
