// The Unbroken: porcelain that has never been struck. Its tones are clean, still and exact; only what breaks off it makes noise.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, strike, clay, tick, panL, panR, type Mode } from '../dsp.ts';
import type { Rng } from '../../core/rng.ts';
import { D } from '../craft.ts';
const bowl = (r: Rng, f: number, t: number): Mode[] => [[1, 1, 1], [1.003, 0.5, 0.95], [2.71, 0.5, 0.6], [5.15, 0.3, 0.4], [8.3, 0.15, 0.25]].map(([k, a, d]): Mode => [f * k! * r.range(0.999, 1.001), a!, t * d!]);
/** Seconds as written in src/sim/bosses/unbroken.ts. If a move changes there, change it here. */
const DUR: Record<string, number> = { cuts: 2.75, cross: 3.2, wait: 2.3, blaze: 3.3 }, ANSWER = 1.45, OPEN = [0.3, 0.88] as const, ENDING = 2.9;
export const unbroken: ContentSound = {
  set: 'longkiln', body: 'glass',
  sfx: {
    // The blade comes round: a struck bowl, then two bowed notes closing on each other until they are one.
    'unbroken.wind': { n: 3, db: -11.5, make: r => { const o = sig(0.88); strike(o, 0, 0.8, bowl(r, D * 6, 0.3)); tick(o, r, 0, 6200, 2, 0.5); for (const [f0, f1, a] of [[4, 6, 0.8], [9, 6.03, 0.6], [8, 12, 0.25]] as const) tone(o, 0, 0.82, [0, D * f0, 0.8, D * f1], [0, 0, 0.012, a * 0.6, 0.76, a, 0.82, 0], 1.1); noise(o, r, 0, 0.82, { f: [0, 3000, 0.8, 8200], q: 3, amp: [0, 0.15, 0.76, 0.9, 0.82, 0] }); return [o]; } },
    // It lifts or draws back for something long: one note climbing two octaves, with a tremor that quickens.
    'unbroken.rise': { n: 2, db: -11.5, make: r => { const o = sig(0.88), w = sig(0.88); strike(o, 0, 0.7, bowl(r, D * 3, 0.35)); for (const [m, a] of [[1, 1], [1.5, 0.5], [3.01, 0.22]] as const) tone(w, 0, 0.82, [0, D * 3 * m, 0.25, D * 3.6 * m, 0.8, D * 12 * m], [0, 0, 0.015, a * 0.7, 0.76, a, 0.82, 0], 1.2); for (let i = 0, ph = 0; i < w.length; i++) { const t = i / 48000; ph += (7 + 26 * t) / 48000; o[i]! += w[i]! * (0.72 + 0.28 * Math.sin(6.283 * ph)); } noise(o, r, 0, 0.82, { f: [0, 1400, 0.8, 5600], q: 1.6, amp: [0, 0.2, 0.76, 0.8, 0.82, 0] }); return [o]; } },
    // Perfectly still. One pure tone that does not move at all, and stops when the danger of touching it does.
    'unbroken.still': { n: 1, db: -14, make: r => { const o = sig(0.86); strike(o, 0, 0.6, bowl(r, D * 12, 0.5)); for (const [m, a] of [[1, 1], [2, 0.16], [1.5, 0.3]] as const) tone(o, 0, 0.84, [0, D * 8 * m], [0, 0, 0.01, a, 0.78, a * 0.85, 0.84, 0]); return [o]; } },
    // One long clean cut: air, then the edge singing.
    'unbroken.cut': { n: 3, db: -12, tail: 0.15, make: r => { const o = sig(0.75); noise(o, r, 0, 0.2, { f: [0, 1900, 0.06, 7600, 0.2, 3400], q: 1.1, amp: [0, 0, 0.012, 1.3, 0.2, 0] }); strike(o, 0.015, 0.55, bowl(r, D * r.pick([10, 10.1, 9.9]), 0.5)); tone(o, 0, 0.16, [0, 900, 0.16, 260], [0, 0, 0.01, 0.6, 0.16, 0], 1.4); return [o]; } },
    // A piece that was never meant to come off, coming off: one hard crack, and white shards a long way down.
    'unbroken.snap': { n: 2, db: -10, tail: 0.3, make: r => { const L = sig(2.4), R = sig(2.4), m = sig(0.5); tick(m, r, 0, 5200, 7, 2); tick(m, r, 0.012, 3100, 5, 1.2); strike(m, 0, 1, clay(r, { f: 830, n: 7, ring: 0.3, damp: 0.4, hard: 14000 })); noise(m, r, 0, 0.09, { f: [0, 4200, 0.09, 1300], q: 0.7, amp: [0, 1.2, 0.09, 0] }); for (let i = 0; i < m.length; i++) { L[i]! += m[i]! * 0.7; R[i]! += m[i]! * 0.7; } for (let i = 0; i < 46; i++) { const p = r.range(-0.9, 0.9), t = 0.12 + 1.5 * r.next() ** 1.6, g = r.range(0.1, 0.45) * (1 - t * 0.4), c = bowl(r, r.range(1300, 4800), r.range(0.1, 0.5)); strike(L, t, g * panL(p), c); strike(R, t, g * panR(p), c); } return [L, R]; } },
  },
  windup: { roar: { sound: 'unbroken.still' }, cuts: { sound: 'unbroken.wind' }, cross: { sound: 'unbroken.wind' }, fan: { sound: 'unbroken.wind' }, lunge: { sound: 'unbroken.rise' }, fall: { sound: 'unbroken.rise' }, blaze: { sound: 'stoker.wind' } },
  moves: { stagger(k, a) { k.play('unbroken.snap', 0.6, 1.25, k.HIGH, a.x, a.z, 0.04, 0.5); } },
  held: { sound: 'stoker.jet', level(w) { for (const a of w.actors) if (a.def === 'unbroken' && a.move.name === 'blaze' && !a.dead) { const t = a.move.t / a.move.dur * DUR.blaze!; return t > 1.05 && t < 2.2 ? 1 : 0; } return 0; }, rate: () => 1.2 },
  on: {
    windup(k, e) { if (e.move !== 'wait') return false; k.duck(0.35, 0.8, 0.4); k.warn('unbroken.still', e.id, 'wait', OPEN[1], e.x, e.z); return true; },   // the music holds its breath with it
    // Struck while it stood still: the answer is on its way.
    hit(k, e, w) { if (e.kind !== 'burn') for (const a of w.actors) if (a.id === e.id) { const m = a.move; if (m.name === 'wait' && m.t > OPEN[0] && m.t < OPEN[1] && k.chain('unbroken.struck', 0.6) === 0) k.warn('unbroken.wind', a.id, 'wait', ANSWER * m.dur / DUR.wait! - m.t, a.x, a.z); break; } },
    swing(k, e, w) {
      k.play('unbroken.cut', e.heavy ? 1.2 : 0.95, (e.heavy ? 0.75 : e.dir < 0 ? 1.1 : 1) * k.vary(0.02), k.HIGH, e.x, e.z, 0, 0.4);
      for (const a of w.actors) if (a.id === e.id && a.move.name === 'cuts') { const pace = a.move.dur / DUR.cuts!, t = a.move.t / pace; if (t < 1.8) k.warn('unbroken.wind', a.id, 'cuts', (t < 1 ? 0.58 : 0.75) * pace, a.x, a.z, 0.85); }
      return true;
    },
    fx(k, e, w) {
      switch (e.name) {
        case 'unbroken.lunge': k.play('unbroken.cut', 1.1, 0.85, k.HIGH, e.x, e.z, 0, 0.45); k.play('whooshE', 2, 0.75, k.HIGH, e.x, e.z, 0, 0.4); break;
        case 'unbroken.wall': k.play('unbroken.snap', 0.6, 1.4, k.HIGH, e.x, e.z, 0, 0.5); k.play('column', 0.7, 1.1, k.HIGH, e.x, e.z, 0, 0.5); break;
        case 'unbroken.land': k.play('unbroken.cut', 0.9, 0.62, k.HIGH, e.x, e.z, 0, 0.5); break;   // the slam itself has the weight
        case 'unbroken.answer': k.play('unbroken.cut', 1.3, 0.68, k.HIGH, e.x, e.z, 0, 0.55); k.play('slamFoe', 0.7, 1.3, k.MID, e.x, e.z, 0, 0.4); break;
        case 'unbroken.shard': k.play('unbroken.cut', 0.75, 1.25 + 0.07 * k.chain('unbroken.shard', 0.3), k.HIGH, e.x, e.z, 0, 0.35); break;
        case 'unbroken.bar': {
          if (k.chain('unbroken.bar', 0.05)) break;   // two lines, one blow
          k.play('unbroken.cut', 1.25, 0.8 * k.vary(0.02), k.HIGH, e.x, e.z, 0, 0.55); k.play('whooshE', 1.6, 0.6, k.MID, e.x, e.z, 0, 0.4);
          for (const a of w.actors) if (a.id === e.id && a.move.name === 'cross') { const pace = a.move.dur / DUR.cross!; if (a.move.t < 2.1 * pace) k.warn('unbroken.wind', a.id, 'cross', 0.7 * pace, a.x, a.z, 0.85); }
          break;
        }
        case 'unbroken.blaze': k.play('flashover', 1.1, 0.8, k.HIGH, e.x, e.z, 0, 0.45); break;
        case 'unbroken.shock': k.play('crazed', 2.4, 0.9, k.HIGH, e.x, e.z, 0, 0.5); k.play('unbroken.snap', 0.4, 1.5, k.HIGH, e.x, e.z, 0.05, 0.5); break;   // brittle now: hit it
        // It cracks, kneels, tries to stand, slips, opens its arms: each crack longer and lower than the last.
        case 'unbroken.ending': k.play('unbroken.snap', 0.4 + 0.13 * e.r, 1.7 - 0.16 * e.r, k.HURT, e.x, e.z, 0, 0.6); if (e.r > 4) k.play('flashover', 1.1, 0.65, k.HIGH, e.x, e.z, 0, 0.5); break;
        case 'unbroken.snap': k.play('unbroken.snap', e.r > 1 ? 1.25 : 1.05, e.r > 1 ? 0.8 : 1, k.HURT, e.x, e.z, 0, 0.6); if (e.r > 1) k.play('flashover', 0.9, 0.7, k.HIGH, e.x, e.z, 0.12, 0.5); k.duck(0.2, 0.9, 0.6); break;
      }
      return true;
    },
    // Its last strength goes: the music all but stops, and only the cracks are left until it breaks.
    boss(k, e) { if (e.stage !== 'down') return false; k.duck(0.12, ENDING, 1.2); k.play('unbroken.still', 0.8, 0.5, k.HURT, NaN, NaN, 0, 0.6); return true; },
    // At last. Three breaks, each deeper than the one before, under the usual end of a boss.
    death(k, e) {
      for (let i = 0; i < 3; i++) k.play('unbroken.snap', 1.1 + 0.1 * i, [1, 0.78, 0.56][i]!, k.HURT, e.x, e.z, [0, 0.3, 0.75][i]!, 0.6);
      k.play('plates', 1.2, 0.9, k.HIGH, e.x, e.z, 0, 0.5); k.play('column', 1, 0.7, k.HIGH, NaN, NaN, 0, 0.6); k.play('finale', 1.2, 0.72, k.HURT, NaN, NaN, 0.35, 0.9); k.duck(0.1, 1.1, 0.8); return true;
    },
  },
};
