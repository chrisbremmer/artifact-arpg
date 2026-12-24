// The Kneader: tonnes of wet clay with a body's habits. Everything it does stretches, tears or lands.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, thump, bubble, strike, clay, at, atLog, saw, Svf, SR, type Sig } from '../dsp.ts';
import type { Rng } from '../../core/rng.ts';
/** A throat made of clay: a low growl through two moving hollows. */
function groan(o: Sig, r: Rng, dur: number, pitch: readonly number[], amp: readonly number[], open: readonly number[], g: number) {
  let ph = 0, q = 0; const a = new Svf(300, 4), b = new Svf(900, 5), j = r.range(0.95, 1.05), flut = r.range(17, 23);
  for (let i = 0, n = Math.min(o.length, dur * SR); i < n; i++) { const t = i / SR; if (!(i & 31)) { const f = atLog(open, t); a.set(f, 4); b.set(f * 2.7, 5); q = atLog(pitch, t) * j / SR; } ph += q * (1 + 0.05 * Math.sin(6.283 * flut * t)); if (ph >= 1) ph -= 1; const x = saw(ph, q) * (0.7 + 0.3 * Math.sin(6.283 * flut * 0.5 * t)); a.run(x); b.run(x); o[i]! += (a.bp * 1.3 + b.bp * 0.8 + x * 0.1) * at(amp, t) * g; }
}
export const kneader: ContentSound = {
  body: 'huge',
  sfx: {
    'kneader.roar': { n: 2, db: -12, make: r => { const L = sig(2.2), R = sig(2.2); for (const [o, k] of [[L, 1], [R, 1.012]] as const) { groan(o, r, 2.1, [0, 44 * k, 0.5, 78 * k, 1.3, 70 * k, 2.1, 38 * k], [0, 0, 0.08, 0.8, 0.5, 1.2, 1.3, 1, 2.1, 0], [0, 240, 0.5, 620, 1.3, 520, 2.1, 210], 1); noise(o, r, 0, 2.1, { f: [0, 300, 0.5, 1100, 2.1, 260], q: 0.7, amp: [0, 0, 0.1, 0.35, 0.6, 0.5, 2.1, 0], rough: 0.9, rate: 38 }); for (let t = 0.05; t < 1.8; t += r.range(0.03, 0.14)) bubble(o, t, r.range(90, 420), r.range(0.3, 1), 0.12, r.range(0.1, 0.4)); } return [L, R]; } },
    // Arms go up: skin stretches with a rising groan and ends on a held breath.
    'kneader.wind': { n: 3, db: -11.5, make: r => { const o = sig(0.92); groan(o, r, 0.86, [0, 62, 0.8, 118], [0, 0, 0.012, 1.1, 0.3, 0.8, 0.78, 1.2, 0.86, 0], [0, 300, 0.8, 760], 1); thump(o, 0, 170, 74, 0.02, 0.18, 1, 1.6); for (let t = 0.01; t < 0.78; t += r.range(0.012, 0.05)) bubble(o, t, atLog([0, 180, 0.8, 620], t) * r.range(0.7, 1.4), 0.6, 0.06, at([0, 0.7, 0.3, 0.35, 0.8, 0.7], t)); noise(o, r, 0, 0.85, { f: [0, 420, 0.8, 1900], q: 1.2, amp: [0, 0.5, 0.2, 0.25, 0.78, 0.7, 0.85, 0], rough: 0.95, rate: 44 }); return [o]; } },
    // A handful torn loose, or an arm dragged back: short rips getting closer.
    'kneader.tear': { n: 3, db: -11, make: r => { const o = sig(0.9); for (const t of [0, 0.22, 0.4, 0.54, 0.65, 0.73]) { noise(o, r, t, 0.13, { f: [0, 700 + t * 900, 0.13, 2300 + t * 1200], q: 1.5, amp: [0, 0, 0.012, 1.3, 0.13, 0], rough: 0.9, rate: 150 }); bubble(o, t + 0.01, r.range(180, 260) * (1 + t), 0.8, 0.12, 0.8); } tone(o, 0, 0.84, [0, 84, 0.8, 190], [0, 0, 0.02, 0.35, 0.78, 0.5, 0.84, 0], 2.6); return [o]; } },
    // What a fist adds to a slam: a slab slapped on a bench, and the suck as it lifts.
    'kneader.fist': { n: 3, db: -12, make: r => { const o = sig(1); noise(o, r, 0, 0.14, { f: [0, 1900, 0.14, 500], q: 0.7, amp: [0, 1.6, 0.02, 0.8, 0.14, 0], rough: 0.5, rate: 170 }); strike(o, 0, 0.7, clay(r, { f: 128, n: 5, ring: 0.22, damp: 1.6, hard: 900 })); for (let i = 0; i < 12; i++) bubble(o, 0.03 + 0.3 * r.next() ** 2, r.range(160, 700), 0.6, 0.08, r.range(0.1, 0.4)); noise(o, r, 0.34, 0.5, { f: [0, 260, 0.45, 1300], q: 3.5, amp: [0, 0, 0.3, 0.5, 0.46, 0.9, 0.5, 0], rough: 0.7, rate: 60 }); return [o]; } },
    'kneader.drag': { n: 1, db: -13, loop: 0.3, make: r => { const o = sig(1.9); noise(o, r, 0, 1.9, { type: 'lp', f: [0, 420], amp: [0, 1.5], rough: 0.9, rate: 21 }); noise(o, r, 0, 1.9, { f: [0, 1150], q: 1.1, amp: [0, 0.6], rough: 1, rate: 47 }); for (let i = 0; i < 40; i++) bubble(o, r.range(0, 1.8), r.range(120, 520), 0.6, 0.09, r.range(0.1, 0.4)); return [o]; } },
  },
  windup: { roar: { sound: 'kneader.roar' }, press: { sound: 'kneader.wind' }, knead: { sound: 'kneader.wind' }, quake: { sound: 'kneader.wind' }, reach: { sound: 'kneader.wind' }, swipe: { sound: 'kneader.tear' }, fling: { sound: 'kneader.tear' }, drive: { sound: 'windCharge' } },
  moves: { shift(k, a) { k.play('kneader.roar', 1.1, 0.85, k.WARN, a.x, a.z, 0, 0.6); }, stagger(k, a) { k.play('kneader.roar', 0.7, 1.35, k.HIGH, a.x, a.z, 0.05, 0.5); } },
  held: { sound: 'kneader.drag', level(w) { for (const a of w.actors) if (a.def === 'kneader' && a.move.name === 'drive' && a.move.t > a.move.dur * 0.55 && !a.dead) return 1; return 0; } },
  on: {
    fx(k, e, w) {
      let t = 9, pace = 1; for (const a of w.actors) if (a.id === e.id) { pace = a.move.dur / (a.move.name === 'reach' ? 3.2 : 3.35); t = a.move.t / pace; break; }
      if (e.name === 'kneader.fist') { k.play('kneader.fist', 1, k.vary(0.05), k.HIGH, e.x, e.z, 0, 0.35); k.play('slamFoe', 0.6, 1.25, k.MID, e.x, e.z); if (t < 1.1) k.warn('kneader.wind', e.id, 'reach', 1.1 * pace, e.x, e.z, 0.9); }   // out, and then back from behind
      else if (e.name === 'kneader.band') { if (e.r > 3) k.play('slamFoe', e.r > 6 ? 0.7 : 0.85, 0.85, k.HIGH, e.x, e.z, 0, 0.5); if (t < 2) k.warn('kneader.wind', e.id, 'quake', 0.65 * pace, e.x, e.z, 0.8); }   // the shock runs outward; the first band has the slam itself
      else if (e.name === 'kneader.wall') { k.play('column', 0.9, 0.9, k.HIGH, e.x, e.z, 0, 0.5); k.play('kneader.fist', 1, 0.8, k.HIGH, e.x, e.z); }
      else if (e.name === 'kneader.bake') { k.play('ignite', 1.4, 0.6, k.HIGH, e.x, e.z, 0, 0.4); k.play('crazed', 2, 0.6, k.HIGH, e.x, e.z, 0.12, 0.5); }   // hard and brittle now: hit it
      return true;
    },
    swing(k, e) { k.play('whooshE', 1.6, 0.6, k.HIGH, e.x, e.z, 0, 0.4); k.play('kneader.fist', 0.6, 1.3, k.MID, e.x, e.z, 0.05); return true; },
    slam(k, e, w) {
      for (const a of w.actors) if (a.def === 'kneader') {
        const m = a.move, pace = m.dur / (m.name === 'knead' ? 3.05 : 3); if (m.name !== 'press' && m.name !== 'knead' && m.name !== 'quake') return;
        k.play('kneader.fist', m.name === 'press' ? 1.1 : 0.85, (m.name === 'press' ? 0.82 : 1) * k.vary(0.05), k.HIGH, e.x, e.z, 0, 0.4);
        if (m.name === 'knead') { if (m.t < 2.2 * pace) k.warn('kneader.wind', a.id, 'knead', 0.53 * pace, e.x, e.z, 0.8); }   // the next fist is already up
        return;
      }
    },
  },
};
