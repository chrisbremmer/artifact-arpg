// The other five glazes. Ash is breath, Raku is thunder and shock, Oxblood fire, Cobalt lightning, Tenmoku iron.
import type { ContentSound } from './index.ts';
import { sig, noise, tone, thump, strike, clay, tick, type Mode } from '../dsp.ts';
import { bell, crackles, crunch, D } from '../craft.ts';
/** Things that go off in a row: the first is the loudest, and later ones let go of their voice first. */
const row = (n: number) => 1 / (1 + 0.4 * n);

export const ash: ContentSound = {
  sfx: {
    // Something that was not there hits something that was: a hush drawn in, then a soft blow.
    'ash.strike': { n: 3, db: -16.5, make: r => { const o = sig(0.6); noise(o, r, 0, 0.09, { f: [0, 900, 0.09, 3200], q: 0.8, amp: [0, 0.1, 0.085, 0.8, 0.09, 0] }); thump(o, 0.07, 170, 82, 0.02, 0.13, 0.9, 1.3); noise(o, r, 0.07, 0.5, { type: 'lp', f: [0, 3600, 0.5, 700], amp: [0, 1.1, 0.06, 0.4, 0.5, 0], rough: 0.5, rate: 32 }); return [o]; } },
    'ash.miss': { n: 2, db: -17, make: r => { const o = sig(0.7); noise(o, r, 0, 0.6, { f: [0, 700, 0.2, 2300, 0.6, 900], q: 2.2, amp: [0, 0, 0.12, 1, 0.6, 0], rough: 0.3 }); tone(o, 0, 0.6, [0, D * 3, 0.6, D * 2], [0, 0, 0.1, 0.3, 0.6, 0]); return [o]; } },
    'ash.close': { n: 1, db: -16, make: r => { const o = sig(0.9); noise(o, r, 0, 0.3, { f: [0, 1200, 0.3, 4200], q: 1.2, amp: [0, 0, 0.05, 0.8, 0.3, 0] }); bell(o, 0.05, D * 3, 0.6, 0.6, 0.4); bell(o, 0.2, D * 4.5, 0.6, 0.65, 0.4); return [o]; } },
  },
  on: {
    fx(k, e) {
      if (e.name === 'ash.strike') { const n = k.chain(e.name, 0.4); k.play('ash.strike', row(n), k.vary(0.05), n > 2 ? k.MID : k.HIGH, e.x, e.z, 0, 0.45); }
      else if (e.name === 'ash.miss') k.play('ash.miss', 1, k.vary(0.04), k.HIGH, NaN, NaN, 0, 0.5);
      else if (e.name === 'ash.close') k.play('ash.close', 1, 1, k.HIGH, NaN, NaN, 0, 0.4);
      else if (e.name === 'ash.ready') k.play('ash.miss', 0.4, 1.5, k.LOW);
      return true;
    },
    zone: () => true, shoot: () => true, impact: () => true,
  },
};
const loud = (d: number) => 1 / (1 + (d / 10) ** 2);
export const raku: ContentSound = {
  sfx: {
    // Red-hot clay meets cold water: a bang with steam behind it.
    'raku.boom': { n: 4, db: -12, make: r => { const o = sig(1.1); tick(o, r, 0, 1500, 7, 1.2); thump(o, 0, 190, 54, 0.035, 0.3, 1.1, 2.2); noise(o, r, 0, 0.3, { f: [0, 1700, 0.3, 360], q: 0.6, amp: [0, 1.2, 0.3, 0], rough: 0.7, rate: 80 }); noise(o, r, 0.05, 1, { type: 'hp', f: [0, 3300], amp: [0, 0, 0.06, 0.45, 1, 0], rough: 0.8, rate: 44 }); crunch(o, r, 0.01, 10, 0.1, 400, 1800, 0.5); return [o]; } },
    'raku.sizzle': { n: 3, db: -25, make: r => { const o = sig(0.4); noise(o, r, 0, 0.38, { f: [0, 4800, 0.38, 3000], q: 0.8, amp: [0, 0, 0.01, 1, 0.38, 0], rough: 0.95, rate: 70 }); crackles(o, r, 8, 0, 0.3, 0.7); return [o]; } },
    'raku.grudge': { n: 1, db: -16.5, make: r => { const o = sig(0.8); tone(o, 0, 0.7, [0, D / 2, 0.3, D, 0.7, D], [0, 0, 0.25, 1, 0.7, 0], 3); strike(o, 0.28, 0.6, clay(r, { f: D * 2, n: 6, ring: 0.4, damp: 0.8, hard: 2500 })); noise(o, r, 0, 0.32, { f: [0, 300, 0.3, 1300], q: 1.5, amp: [0, 0, 0.29, 0.8, 0.32, 0], rough: 0.8, rate: 40 }); return [o]; } },
    'raku.ball': { n: 1, db: -21, loop: 0.2, make: r => { const o = sig(1.2); tone(o, 0, 1.2, [0, D * 0.75], [0, 0.6], 4); noise(o, r, 0, 1.2, { f: [0, 2400], q: 1.2, amp: [0, 0.5], rough: 1, rate: 38 }); crackles(o, r, 26, 0, 1.1, 1, 2500, 7000); return [o]; } },
  },
  held: { sound: 'raku.ball', level(w) { let v = 0; for (const p of w.projectiles) if (p.def === 'raku.ball' && !p.dead) v = Math.max(v, loud(Math.hypot(p.x - w.hero.x, p.z - w.hero.z))); return v; } },
  on: {
    fx(k, e) {
      if (e.name === 'raku.boom') { const n = k.chain(e.name, 0.3); if (n < 5) k.play('raku.boom', row(n) * Math.min(1.15, 0.6 + e.r * 0.14), Math.max(0.72, 1.3 - e.r * 0.13) * k.vary(0.05), n > 1 ? k.MID : k.HIGH, e.x, e.z, 0, 0.45); if (!n && e.r > 2.5) k.duck(0.55, 0.12, 0.2); }
      else if (e.name === 'raku.fuse' || e.name === 'raku.sizzle') k.play('raku.sizzle', 1, (e.name === 'raku.fuse' ? 1.2 : 0.95) * k.vary(0.08), k.LOW, e.x, e.z);
      else if (e.name === 'raku.grudge') k.play('raku.grudge', 1, 1, k.HIGH, NaN, NaN, 0, 0.35);
      else if (e.name === 'raku.fed') k.play('pickMend', 0.6, 0.84, k.MID);
      return true;
    },
    shoot: () => true, impact: () => true, zone: () => true,
  },
};
export const oxblood: ContentSound = { on: { fx(k, e) { if (e.name === 'oxblood.burnout') { const n = k.chain(e.name, 0.25); if (n < 4) { k.play('flashover', (0.35 + 0.3 * e.r) * row(n), (1.45 - 0.25 * e.r) * k.vary(0.05), n > 1 ? k.MID : k.HIGH, e.x, e.z, 0, 0.35); } } return true; } } };
export const cobalt: ContentSound = {
  sfx: {
    // From the roof to the floor: a split with no warning, then the room answers.
    'cobalt.strike': { n: 4, db: -14, make: r => { const o = sig(0.9); tick(o, r, 0, 6000, 2, 1.4); noise(o, r, 0, 0.12, { type: 'hp', f: [0, 1500], amp: [0, 1.4, 0.02, 0.7, 0.12, 0], rough: 1, rate: 400 }); for (let i = 0; i < 5; i++) tick(o, r, r.range(0.01, 0.11), r.range(2500, 6500), 2, 0.8); thump(o, 0.005, 240, 90, 0.02, 0.15, 0.7, 1.6); noise(o, r, 0.05, 0.8, { type: 'lp', f: [0, 900, 0.8, 200], amp: [0, 0.8, 0.8, 0], rough: 0.8, rate: 22 }); return [o]; } },
    'cobalt.full': { n: 1, db: -18.5, make: r => { const o = sig(0.6); tone(o, 0, 0.26, [0, D * 2, 0.24, D * 8], [0, 0, 0.2, 0.6, 0.26, 0], 1.5); bell(o, 0.22, D * 8, 0.6, 0.35, 1.4); noise(o, r, 0, 0.26, { type: 'hp', f: [0, 4200], amp: [0, 0, 0.23, 0.4, 0.26, 0], rough: 1, rate: 120 }); return [o]; } },
  },
  on: { fx(k, e) {
    if (e.name === 'cobalt.strike') { const n = k.chain(e.name, 0.2); k.play('cobalt.strike', row(n), k.vary(0.07), n > 2 ? k.MID : k.HIGH, e.x, e.z, 0, 0.5); }
    else if (e.name === 'cobalt.circuit') { if (!k.chain(e.name, 0.1)) k.play('zap', 2, 0.55, k.HIGH, e.x, e.z, 0, 0.45); }
    else if (e.name === 'cobalt.full') k.play('cobalt.full', 1, 1, k.HIGH, NaN, NaN, 0, 0.3);
    return true;
  } },
};
const iron = (f: number, t: number): Mode[] => [[f, 1, t], [f * 2.756, 0.7, t * 0.9], [f * 5.4, 0.4, t * 0.5], [f * 8.93, 0.2, t * 0.25]];
export const tenmoku: ContentSound = {
  sfx: {
    // A chain hauled over stone.
    'tenmoku.net': { n: 2, db: -16.5, make: r => { const o = sig(0.65); for (let t = 0; t < 0.45; t += r.range(0.02, 0.05)) strike(o, t, r.range(0.3, 0.8) * (1 - t), iron(r.range(330, 520), 0.07)); noise(o, r, 0, 0.5, { f: [0, 520, 0.5, 260], q: 1, amp: [0, 0, 0.04, 1, 0.5, 0], rough: 0.9, rate: 45 }); return [o]; } },
    'tenmoku.dig': { n: 2, db: -17, make: r => { const o = sig(0.35); thump(o, 0, 135, 68, 0.02, 0.14, 1, 1.8); tick(o, r, 0, 1500, 4, 0.8); strike(o, 0, 0.5, iron(230, 0.13)); return [o]; } },
  },
  on: {
    fx(k, e) {
      if (e.name === 'tenmoku.net') k.play('tenmoku.net', Math.min(1.1, 0.7 + e.r * 0.06), k.vary(0.05), k.MID, e.x, e.z);
      else if (e.name === 'tenmoku.dig') k.play('tenmoku.dig', 1, k.vary(0.04), k.HIGH, e.x, e.z);
      else if (e.name === 'tenmoku.pull') k.play('tenmoku.dig', 0.22, 0.7, k.LOW, e.x, e.z);
      else if (e.name === 'tenmoku.gather') k.play('clinkM', 1.1, 0.8 * k.vary(0.06), k.LOW, e.x, e.z);
      return true;
    },
    shoot(k, e) { if (k.chain('tenmoku.piece', 0.1) < 2) k.play('whooshE', 0.7, 1.7 * k.vary(0.08), k.MID, e.x, e.z); return true; }, impact: () => true,
  },
};
