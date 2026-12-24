// Conewarden: a priest of the kiln's own thermometers. It hums, the floor hums back, and then the floor opens.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, thump, strike, clay, saw, at, atLog, Svf, SR, type Sig } from '../dsp.ts';
import { crackles, creak, D } from '../craft.ts';
/** A closed-mouth chant, two voices a fifth apart. */
function chant(o: Sig, dur: number, f: number, bend: readonly number[], amp: readonly number[]) {
  const a = new Svf(420, 5), b = new Svf(1000, 7); for (const [k, g] of [[1, 1], [1.006, 0.7], [1.5, 0.6]] as const) { let ph = 0, q = 0; for (let i = 0, n = Math.min(o.length, dur * SR); i < n; i++) { const t = i / SR; if (!(i & 31)) q = f * k * atLog(bend, t) / SR; ph += q; if (ph >= 1) ph -= 1; o[i]! += saw(ph, q) * g; } }
  for (let i = 0; i < o.length; i++) { const t = i / SR; if (!(i & 63)) a.set(atLog([0, 380, dur, 760], t), 5); a.run(o[i]!); b.run(o[i]!); o[i] = (a.bp * 1.2 + b.bp * 0.5) * at(amp, t); }
}
export const conewarden: ContentSound = {
  set: 'longkiln',
  sfx: {
    'conewarden.chant': { n: 2, db: -12, make: r => { const o = sig(0.9); chant(o, 0.84, D * r.range(0.995, 1.005), [0, 1, 0.45, 1.06, 0.8, 1.5], [0, 0, 0.015, 1, 0.3, 0.8, 0.77, 1.3, 0.84, 0]); strike(o, 0, 0.5, clay(r, { f: 620, n: 5, ring: 0.3, damp: 0.5 })); return [o]; } },
    // Under every mark, rising until it breaks through.
    'conewarden.under': { n: 1, db: -14, loop: 0.3, make: r => { const o = sig(1.5); noise(o, r, 0, 1.5, { type: 'lp', f: [0, 300], amp: [0, 1.8], rough: 0.8, rate: 26 }); noise(o, r, 0, 1.5, { f: [0, 820], q: 3, amp: [0, 0.9], rough: 0.9, rate: 33 }); tone(o, 0, 1.5, [0, D], [0, 0.25], 2.5); crackles(o, r, 22, 0.02, 1.4, 0.7, 1200, 4000); return [o]; } },
    'conewarden.erupt': { n: 4, db: -13, make: r => { const o = sig(0.9); thump(o, 0, 150, 58, 0.03, 0.22, 0.9, 1.8); noise(o, r, 0, 0.75, { f: [0, 700, 0.06, 2100, 0.75, 420], q: 0.7, amp: [0, 0, 0.015, 1.4, 0.2, 0.6, 0.75, 0], rough: 0.7, rate: 48 }); crackles(o, r, 20, 0.03, 0.7, 0.8); return [o]; } },
    'conewarden.bend': { n: 2, db: -16, make: r => { const o = sig(1.7); creak(o, r, 1.5, [0, 38, 1.5, 9], [0, 1.4, 1.5, 0.6], [0, 0.6, 1.1, 0.7, 1.5, 0], [420, 760, 1300]); chant(o, 1.6, D * 1.5, [0, 1, 1.5, 0.5], [0, 0, 0.05, 0.7, 1, 0.5, 1.6, 0]); return [o]; } },
  },
  windup: { mark: { sound: 'conewarden.chant' }, push: { sound: 'conewarden.chant' } },
  moves: { bend(k, a) { k.play('conewarden.bend', 1, 1, k.HIGH, a.x, a.z, 0, 0.4); } },
  held: { sound: 'conewarden.under', level(w) { let v = 0; for (const p of w.projectiles) if (p.def === 'conewarden.spot' && p.t > 0) v = Math.max(v, 0.35 + 0.75 * Math.min(1, p.t / 0.95)); return v; }, rate(w) { let v = 0; for (const p of w.projectiles) if (p.def === 'conewarden.spot') v = Math.max(v, p.t); return 0.8 + 0.6 * Math.min(1, v / 0.95); } },
  on: {
    fx(k, e) { if (e.name === 'conewarden.push') { k.play('whooshE', 1.8, 0.75, k.HIGH, e.x, e.z, 0, 0.4); k.play('conewarden.erupt', 0.5, 1.4, k.MID, e.x, e.z); } return true; },
    shoot: () => true,
    impact(k, e) { const n = k.chain('conewarden.erupt', 0.1); if (n < 3) k.play('conewarden.erupt', 1 / (1 + 0.45 * n), (1 - 0.07 * n) * k.vary(0.05), n ? k.MID : k.HIGH, e.x, e.z, 0, 0.4); return true; },
  },
};
