// The tongs: two bright bits of smith's iron. Light, dry, close together.
import type { ContentSound } from './index.ts';
import { glaze } from './shared.ts';
import { sig, noise, thump, strike, tick, type Mode } from '../dsp.ts';
import type { Rng } from '../../core/rng.ts';
import { creak } from '../craft.ts';
const iron = (r: Rng, f: number, t: number): Mode[] => [[1, 1, 1], [2.76, 0.7, 0.8], [2.79, 0.3, 0.75], [5.4, 0.4, 0.45], [8.93, 0.25, 0.25]].map(([k, a, d]): Mode => [f * k! * r.range(0.99, 1.01), a!, t * d!]);
const JAB: Record<string, number> = { jab1: 1, jab2: 1.08, jab3: 1.17, jab4: 1.27 };
export const tongs: ContentSound = {
  sfx: {
    'tongs.jab': { n: 4, db: -20, make: r => { const o = sig(0.26); noise(o, r, 0, 0.17, { f: [0, 700, 0.05, 2900, 0.17, 1200], q: 1.3, amp: [0, 0, 0.035, 1, 0.17, 0], rough: 0.3 }); strike(o, 0.03, 0.3, iron(r, r.range(860, 960), 0.13)); return [o]; } },
    'tongs.snap': { n: 3, db: -15.5, make: r => { const o = sig(0.5); noise(o, r, 0, 0.14, { f: [0, 500, 0.12, 2400], q: 1.1, amp: [0, 0, 0.11, 0.9, 0.14, 0] }); strike(o, 0.12, 1, iron(r, r.range(560, 610), 0.22)); tick(o, r, 0.12, 3600, 2, 0.9); thump(o, 0.12, 210, 110, 0.015, 0.09, 0.8); return [o]; } },
    'tongs.grip': { n: 2, db: -16, make: r => { const o = sig(0.6); strike(o, 0, 0.8, iron(r, 470, 0.13)); tick(o, r, 0, 2600, 3, 0.8); creak(o, r, 0.42, [0, 46, 0.42, 24], [0, 1.3, 0.42, 1], [0, 0.7, 0.3, 0.45, 0.42, 0], [640, 1130, 1900, 2900]); return [o]; } },
  },
  on: { swing(k, e) { if (e.move === 'snap') k.play('tongs.snap', 1, k.vary(0.04), k.HIGH); else if (e.move === 'grab') k.play('tongs.snap', 0.7, 1.25, k.HIGH); else if (e.move === 'lunge') { k.play('whoosh2', 0.9, 1.15, k.HIGH); k.play('tongs.jab', 1, 0.85, k.HIGH); } else k.play('tongs.jab', 1, (JAB[e.move] ?? 1) * k.vary(0.03), k.HIGH); glaze(k, e.glaze, e.heavy); return true; } },
  moves: { hold(k) { k.play('tongs.grip', 1, k.vary(0.04), k.HIGH, NaN, NaN, 0, 0.25); }, throw(k) { k.play('whoosh3', 1.1, 0.9, k.HIGH, NaN, NaN, 0.04); k.play('tongs.snap', 0.6, 0.8, k.MID, NaN, NaN, 0); } },
};
