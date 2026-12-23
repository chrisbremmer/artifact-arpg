// Every sound effect, as layered recipes: transient, body, tail. Rendered once to buffers at load, several variations each.
import { Rng } from '../core/rng.ts';
import { SR, sig, noise, tone, thump, bubble, strike, clay, tick, finish, loopFold, filter, drive, saw, panL, panR, atLog, at, reverse, Svf, type Sig, type Mode, type Clay } from './dsp.ts';

import type { Sfx } from './recipe.ts';
import { CONTENT_SOUND } from './content/index.ts';
export type { Sfx } from './recipe.ts';

const HI = 5200;
/** A cluster of tiny shard contacts: crunch. */
function crunch(o: Sig, r: Rng, t0: number, n: number, span: number, lo: number, hi: number, g: number) {
  for (let i = 0; i < n; i++) { const u = r.next(); strike(o, t0 + span * u * u, g * r.range(0.3, 1) * (1 - u * 0.7), clay(r, { f: lo * (hi / lo) ** r.next(), n: 4, ring: r.range(0.015, 0.05), damp: 1, hard: 8000, shell: 0 })); }
}
interface Break { n: number; dur: number; lo: number; hi: number; ring: number; damp: number; sub?: number; crack?: number; land?: number; wide?: number }
/**
 * Something fired breaking apart: the crack, then every shard flies, lands and bounces on its own clock.
 * Bounce gaps shrink geometrically, which is what the ear reads as "pieces settling".
 */
function shatter(r: Rng, b: Break): [Sig, Sig] {
  const L = sig(b.dur), R = sig(b.dur), m = sig(0.5), wide = b.wide ?? 0.8, land = b.land ?? 0.3;
  tick(m, r, 0, 3200, 7, 1.5 * (b.crack ?? 1));
  noise(m, r, 0, 0.16, { type: 'bp', f: [0, 2600, 0.16, 700], q: 0.6, amp: [0, 0.9, 0.012, 0.5, 0.16, 0], rough: 0.7, rate: 220 });
  if (b.sub) thump(m, 0, b.sub * 2.4, b.sub, 0.03, 0.34, 1.1, 2);
  crunch(m, r, 0.002, 26, 0.09, b.lo, b.hi, 0.75);
  for (let i = 0; i < m.length; i++) { L[i]! += m[i]! * 0.71; R[i]! += m[i]! * 0.71; }
  const tmp: Mode[][] = [[], []];
  for (let k = 0; k < b.n; k++) {
    const size = r.next() ** 1.7, f = b.hi * (b.lo / b.hi) ** size, p = r.range(-wide, wide), gl = panL(p), gr = panR(p);
    const base = clay(r, { f, n: 5, ring: b.ring * r.range(0.4, 1.3) * (0.4 + size), damp: b.damp, hard: 9000, shell: 0 });
    let t = r.chance(0.35) ? r.range(0.004, 0.09) : land * r.range(0.45, 1.5) + r.next() ** 3 * land * 1.6, a = (0.16 + 0.5 * size) * r.range(0.4, 1.1), gap = r.range(0.09, 0.26) * (0.6 + 0.6 * size);
    const keep = r.range(0.42, 0.66);
    for (let j = 0; j < 9 && t < b.dur - 0.05 && a > 0.004; j++) {
      const c = tmp[0]!, d = tmp[1]!; c.length = d.length = 0;
      for (const [mf, ma, mt] of base) { const q = ma * r.range(0.5, 1.2); c.push([mf, q * gl, mt]); d.push([mf, q * gr, mt]); }   // each bounce lands on another edge
      strike(L, t, a, c); strike(R, t, a, d);
      t += gap; gap *= keep; a *= keep * r.range(0.75, 1.05); if (gap < 0.006) break;
    }
  }
  return [L, R];
}
/** Mono whoosh moved across the stereo field. */
function sweepPan(m: Sig, from: number, to: number, g = 1): Sig[] {
  const L = new Float32Array(m.length), R = new Float32Array(m.length);
  for (let i = 0; i < m.length; i++) { const p = from + (to - from) * i / m.length; L[i] = m[i]! * panL(p) * g; R[i] = m[i]! * panR(p) * g; }
  return [L, R];
}
const crackles = (o: Sig, r: Rng, n: number, t0: number, t1: number, g: number, lo = 1800, hi = 7000) => { for (let i = 0; i < n; i++) tick(o, r, t0 + (t1 - t0) * r.next(), r.range(lo, hi), r.range(0.6, 2), g * r.next() ** 2); };
/** Stick-slip: a heavy body dragged on stone lets go in jerks. Rate and pitch follow the breakpoints. */
function creak(o: Sig, r: Rng, dur: number, rate: readonly number[], pitch: readonly number[], amp: readonly number[], body: readonly number[], tilt = 0.45) {
  for (let t = 0.004; t < dur;) {
    const p = atLog(pitch, t), a = at(amp, t) * r.range(0.45, 1.1);
    strike(o, t, a, body.map((f, i): Mode => [f * p * r.range(0.985, 1.015), 1 / (1 + i * tilt), 0.07 / (1 + i * 0.25)]));
    t += r.range(0.72, 1.3) / atLog(rate, t);
  }
}
/** Tuned pot or glass struck softly. Shared by rewards and UI so they agree with the music (D as home). */
const bell = (o: Sig, t: number, f: number, g: number, ring: number, bright = 1) => strike(o, t, g, [[f, 1, ring], [f * 1.003, 0.35, ring * 0.9], [f * 2.01, 0.42 * bright, ring * 0.55], [f * 2.76, 0.26 * bright, ring * 0.36], [f * 4.09, 0.13 * bright, ring * 0.22], [f * 5.43, 0.08 * bright, ring * 0.14]]);
const D = 146.832, st = (n: number) => 2 ** (n / 12);   // D3
/** Bowed-glass swell: soft attack, slow beating. */
function glow(o: Sig, t0: number, dur: number, f: number, g: number, atk: number) {
  for (const [k, a] of [[1, 1], [1.0035, 0.6], [2, 0.28], [3.003, 0.1]] as const) tone(o, t0, dur, [0, f * k], [0, 0, atk, g * a, dur * 0.55, g * a * 0.6, dur, 0]);
}

function hit(r: Rng, heavy: boolean): Sig[] {
  const o = sig(heavy ? 0.75 : 0.5);
  if (!heavy) {
    const f = r.range(560, 700);
    tick(o, r, 0, r.range(3000, 4200), 3, 0.8);
    strike(o, 0, 0.95, clay(r, { f, n: 6, ring: 0.17, damp: 0.9, hard: 4200, split: 0.01 }));
    strike(o, 0.0006, 0.34, clay(r, { f: r.range(2100, 2700), n: 5, ring: 0.42, damp: 0.5, hard: 9000, split: 0.006 }));   // the glassy blade
    thump(o, 0, 300, 165, 0.012, 0.085, 0.75);
    crunch(o, r, 0.012, 7, 0.13, 2200, 7000, 0.14);
  } else {
    tick(o, r, 0, 2300, 7, 1.1);
    thump(o, 0, 150, 47, 0.028, 0.42, 1.05, 2.4);
    noise(o, r, 0.001, 0.13, { f: [0, 1500, 0.13, 420], q: 0.7, amp: [0, 1.7, 0.02, 0.8, 0.13, 0], rough: 0.75, rate: 260 });
    crunch(o, r, 0.001, 30, 0.085, 700, HI, 0.95);
    strike(o, 0, 1.25, clay(r, { f: r.range(225, 275), n: 7, ring: 0.3, damp: 0.8, hard: 3000 }));
    strike(o, 0.001, 0.26, clay(r, { f: r.range(1700, 2100), n: 5, ring: 0.5, damp: 0.5, hard: 8000, split: 0.006 }));
    crunch(o, r, 0.09, 14, 0.4, 1800, 6500, 0.2);
  }
  return [o];
}
function step(r: Rng, on: 'stone' | 'slip' | 'water' | 'heavy'): Sig[] {
  const o = sig(on === 'stone' ? 0.16 : 0.34);
  if (on === 'stone') {
    tick(o, r, 0, r.range(1700, 2600), 2, 0.4); strike(o, 0, 0.5, clay(r, { f: r.range(760, 1050), n: 4, ring: 0.05, hard: 2600 }));
    thump(o, 0, 190, 95, 0.012, 0.07, 0.8); noise(o, r, 0.012, 0.09, { f: [0, 3200, 0.09, 1900], q: 0.8, amp: [0, 0, 0.02, 0.13, 0.09, 0], rough: 0.9, rate: 300 });
  } else if (on === 'heavy') {
    thump(o, 0, 105, 46, 0.02, 0.24, 1.1, 2); crunch(o, r, 0.002, 14, 0.08, 500, 2800, 0.5); strike(o, 0, 0.4, clay(r, { f: r.range(230, 300), n: 5, ring: 0.1, damp: 1.2, hard: 1500 }));
    noise(o, r, 0.01, 0.2, { type: 'lp', f: [0, 1400, 0.2, 300], amp: [0, 0.35, 0.2, 0], rough: 0.9, rate: 160 });
  } else if (on === 'slip') {
    noise(o, r, 0, 0.09, { f: [0, 420, 0.05, 900, 0.09, 380], q: 2.2, amp: [0, 0, 0.012, 1, 0.09, 0], rough: 0.4, rate: 90 }); thump(o, 0, 130, 70, 0.02, 0.1, 0.6);
    noise(o, r, 0.12, 0.09, { f: [0, 700, 0.09, 1900], q: 4, amp: [0, 0, 0.04, 0.5, 0.09, 0] }); for (let i = 0; i < 4; i++) bubble(o, r.range(0.03, 0.2), r.range(350, 900), 0.6, 0.06, 0.2);
  } else {
    noise(o, r, 0, 0.26, { f: [0, 700, 0.03, 2300, 0.26, 1100], q: 0.7, amp: [0, 0, 0.012, 0.6, 0.06, 0.3, 0.26, 0], rough: 0.7, rate: 140 }); thump(o, 0, 170, 80, 0.02, 0.1, 0.6);
    for (let i = 0; i < 9; i++) bubble(o, r.range(0.01, 0.24), r.range(600, 2100), r.range(0.1, 0.5), r.range(0.03, 0.09), 0.2);
  }
  return [o];
}
/** Wet clay landing: slap, squelch, bubbles. */
function splat(r: Rng, big: number): Sig[] {
  const o = sig(0.62);
  noise(o, r, 0, 0.1, { type: 'lp', f: [0, 3600, 0.1, 420], q: 0.8, amp: [0, 1.4, 0.015, 0.7, 0.1, 0] }); thump(o, 0, 190 / big, 62, 0.025, 0.2, 1, 1.6);
  noise(o, r, 0.03, 0.3, { f: [0, 480, 0.08, 1500 / big, 0.17, 520, 0.3, 1150], q: 3.4, amp: [0, 0, 0.04, 0.95, 0.12, 0.35, 0.18, 0.5, 0.3, 0], rough: 0.55, rate: 60 });
  for (let i = 0; i < 15; i++) { const u = r.next(); bubble(o, 0.02 + 0.45 * u, r.range(260, 1100), r.range(0.3, 1), r.range(0.03, 0.09), 0.34 * (1 - u)); }
  return [o];
}
function whoosh(r: Rng, kind: 0 | 1 | 2): Sig[] {
  const j = r.range(0.93, 1.08);
  if (kind === 0) {   // slash1: quick, high, thin
    const o = sig(0.27);
    noise(o, r, 0, 0.26, { f: [0, 700 * j, 0.1, 3300 * j, 0.26, 1300], q: 1.5, amp: [0, 0, 0.05, 0.25, 0.1, 1, 0.16, 0.35, 0.26, 0], rough: 0.25, rate: 70 });
    noise(o, r, 0.02, 0.2, { f: [0, 1900, 0.08, 5600 * j, 0.2, 3000], q: 5, amp: [0, 0, 0.08, 0.7, 0.2, 0] });
    return sweepPan(o, -0.5, 0.5);
  }
  if (kind === 1) {   // slash2: returns lower and thicker, the plate edge hums
    const o = sig(0.33);
    noise(o, r, 0, 0.32, { f: [0, 380, 0.13, 1500 * j, 0.32, 420], q: 1.3, amp: [0, 0, 0.06, 0.3, 0.13, 1, 0.2, 0.4, 0.32, 0], rough: 0.4, rate: 48 });
    tone(o, 0.03, 0.26, [0, 300, 0.1, 470 * j, 0.26, 330], [0, 0, 0.1, 0.035, 0.26, 0], 1.5);
    return sweepPan(o, 0.55, -0.55);
  }
  const o = sig(0.44);   // slam: a heave overhead, then the drop. The blow lands at 0.21 s.
  noise(o, r, 0, 0.42, { type: 'bp', f: [0, 190, 0.14, 560 * j, 0.2, 2300, 0.42, 420], q: 0.9, amp: [0, 0, 0.1, 0.5, 0.15, 0.7, 0.2, 1, 0.42, 0], rough: 0.5, rate: 36 });
  noise(o, r, 0.08, 0.24, { f: [0, 1500, 0.12, 4200 * j, 0.24, 1500], q: 3, amp: [0, 0, 0.12, 0.5, 0.24, 0] });
  tone(o, 0, 0.3, [0, 96, 0.17, 150, 0.3, 70], [0, 0, 0.17, 0.14, 0.3, 0], 2);
  return sweepPan(o, -0.2, 0.2);
}
function boom(r: Rng, friendly: boolean): Sig[] {
  const [L, R] = shatter(r, { n: friendly ? 26 : 34, dur: 1.5, lo: friendly ? 900 : 300, hi: friendly ? 6500 : 1900, ring: friendly ? 0.1 : 0.055, damp: 1, land: 0.3, crack: 0.7 });
  const m = sig(1.5);
  thump(m, 0, 118, 33, 0.045, 0.85, 2, 2.6); thump(m, 0, 260, 72, 0.02, 0.16, 1.1, 1.5);
  noise(m, r, 0, 0.9, { type: 'lp', f: [0, friendly ? 3400 : 1500, 0.12, friendly ? 900 : 600, 0.9, 150], amp: [0, 2.4, 0.05, 1.3, 0.9, 0], rough: 0.6, rate: 60 });
  if (friendly) { noise(m, r, 0.02, 0.6, { f: [0, 700, 0.1, 1900, 0.6, 350], q: 0.7, amp: [0, 0, 0.08, 0.7, 0.6, 0], rough: 0.6, rate: 40 }); strike(m, 0, 1, clay(r, { f: 392, n: 6, ring: 0.8, damp: 0.6, hard: 6000 })); }
  else strike(m, 0, 1.4, clay(r, { f: 158, n: 7, ring: 0.28, damp: 1.1, hard: 1700, shell: 0 }));
  for (let i = 0; i < m.length; i++) { L[i] = L[i]! * 0.95 + m[i]!; R[i] = R[i]! * 0.95 + m[i]!; }
  return [L, R];
}
function wood(r: Rng, o: Sig, n: number, span: number) {
  for (let i = 0; i < n; i++) { const t = i ? span * r.next() ** 1.6 : 0, f = r.range(170, 520), g = i ? r.range(0.2, 0.7) : 1; strike(o, t, g, [[f, 1, 0.09], [f * 2.75, 0.6, 0.05], [f * 5.2, 0.35, 0.03], [f * 7.9, 0.2, 0.02]]); tick(o, r, t, r.range(1200, 2600), 5, g * 0.8); }
}

export const SFX: Record<string, Sfx> = {
  // ---- hits
  hitL: { n: 7, db: -11, make: r => hit(r, false) },
  hitH: { n: 5, db: -10.5, make: r => hit(r, true) },
  crit: { n: 3, db: -17, make: (r, v) => {
    const o = sig(1.7), f = D * 8 * [1, 1.4983, 1.122][v]!;
    tick(o, r, 0, 7000, 2, 0.5); bell(o, 0, f, 0.8, 1.5, 1.5); bell(o, 0.018, f * 1.4983, 0.4, 1.1, 1.2);
    noise(o, r, 0, 0.35, { type: 'hp', f: [0, 6500], amp: [0, 0.12, 0.35, 0], rough: 0.8, rate: 90 }); return [o];
  } },
  hitClay: { n: 4, db: -16, make: r => splat(r, 1.1) },
  hitEmber: { n: 3, db: -11.5, make: r => {
    const o = sig(0.75);
    thump(o, 0, 190, 52, 0.03, 0.3, 1.1, 1.8); noise(o, r, 0, 0.5, { type: 'lp', f: [0, 4200, 0.08, 1700, 0.5, 260], amp: [0, 0.2, 0.02, 1, 0.12, 0.45, 0.5, 0], rough: 0.6, rate: 45 });
    strike(o, 0.001, 0.6, clay(r, { f: r.range(480, 560), ring: 0.22 })); crackles(o, r, 26, 0.04, 0.65, 0.5); return [o];
  } },
  collide: { n: 4, db: -15, make: r => { const o = sig(0.5); thump(o, 0, 130, 58, 0.02, 0.2, 1.1, 1.6); strike(o, 0, 0.9, clay(r, { f: r.range(190, 250), n: 6, ring: 0.15, damp: 1.2, hard: 1800 })); crunch(o, r, 0, 18, 0.07, 600, 3500, 0.8); crunch(o, r, 0.08, 6, 0.3, 1500, 5000, 0.1); return [o]; } },
  crash: { n: 3, db: -12, make: r => {   // a body meets masonry: dead stone knock, then grit. No ring, so it never passes for the hero's slam
    const o = sig(0.8); tick(o, r, 0, 1500, 6, 1.1); thump(o, 0, 150, 60, 0.018, 0.16, 1, 1.8); strike(o, 0, 1.2, [[310, 1, 0.05], [522, 0.8, 0.04], [890, 0.5, 0.03]]);
    crunch(o, r, 0.004, 24, 0.1, 500, 2600, 0.8); noise(o, r, 0.03, 0.6, { f: [0, 1500, 0.6, 700], q: 0.7, amp: [0, 0, 0.03, 0.5, 0.6, 0], rough: 0.95, rate: 120 }); return [o];
  } },
  zap: { n: 5, db: -21, make: r => {   // where an arc lands: a snap and a small pot
    const o = sig(0.2); tick(o, r, 0, 5200, 2, 1); for (let t = 0.004; t < 0.07; t += r.range(0.005, 0.011)) tick(o, r, t, r.range(1800, 3600), 1, 0.7); strike(o, 0.002, 0.7, clay(r, { f: r.range(1050, 1300), n: 4, ring: 0.09, damp: 0.7, hard: 6000 })); return [o];
  } },
  propHit: { n: 4, db: -19, make: r => { const o = sig(0.4); tick(o, r, 0, 1800, 3, 0.4); strike(o, 0, 1, clay(r, { f: r.range(300, 380), n: 6, ring: 0.24, damp: 1.1, hard: 2400 })); thump(o, 0, 210, 120, 0.015, 0.1, 0.6); return [o]; } },
  hurt: { n: 4, db: -7.5, make: r => {
    const o = sig(0.85), k = r.range(0.97, 1.03);
    tick(o, r, 0, 2600, 9, 1.5); crunch(o, r, 0, 22, 0.05, 1200, HI, 0.7); thump(o, 0, 210, 50, 0.03, 0.34, 1.4, 3);
    // Two porcelain partials a semitone apart, sagging: the body under strain. Nothing else in the game makes this interval.
    for (const [f, a] of [[932, 0.5], [988, 0.5], [1480, 0.26], [1865, 0.2]] as const) { tone(o, 0.004, 0.42, [0, f * k * 1.09, 0.04, f * k, 0.42, f * k * 0.86], [0, 0, 0.004, a * 0.8, 0.07, a * 0.4, 0.42, 0], 2); strike(o, 0.002, a * 0.7, clay(r, { f: f * k, n: 5, ring: 0.3, damp: 0.5, shell: 0 })); }
    noise(o, r, 0.03, 0.5, { f: [0, 2400, 0.5, 500], q: 0.8, amp: [0, 0, 0.05, 0.5, 0.5, 0], rough: 0.6, rate: 50 }); return [o];
  } },
  // ---- breaking
  breakS: { n: 4, db: -17, tail: 0.15, make: r => shatter(r, { n: 34, dur: 1.5, lo: 1100, hi: 7500, ring: 0.13, damp: 0.7, land: 0.24 }) },
  breakM: { n: 5, db: -13, tail: 0.2, make: r => shatter(r, { n: 58, dur: 2.1, lo: 620, hi: 6500, ring: 0.17, damp: 0.8, sub: 62, land: 0.32 }) },
  breakL: { n: 3, db: -10.5, tail: 0.3, make: r => shatter(r, { n: 92, dur: 2.9, lo: 380, hi: 5800, ring: 0.2, damp: 0.85, sub: 42, land: 0.42 }) },
  breakWet: { n: 3, db: -13, tail: 0.2, make: r => { const s = shatter(r, { n: 40, dur: 1.9, lo: 700, hi: 4600, ring: 0.1, damp: 1.1, sub: 58, land: 0.3 }), w = splat(r, 1.3)[0]!; for (const x of s) for (let i = 0; i < w.length; i++) x[i]! += w[i]! * 0.8; return s; } },
  plates: { n: 3, db: -14, tail: 0.2, make: r => { const s = shatter(r, { n: 70, dur: 2.3, lo: 1500, hi: 8200, ring: 0.36, damp: 0.45, land: 0.3 }); for (let i = 0; i < 5; i++) { const p = r.range(-0.6, 0.6), t = 0.02 + i * r.range(0.04, 0.09), c = clay(r, { f: r.range(640, 1250), n: 6, ring: 0.6, damp: 0.5, shell: 0 }); strike(s[0], t, 0.5 * panL(p), c); strike(s[1], t, 0.5 * panR(p), c); } return s; } },
  crate: { n: 3, db: -14, tail: 0.1, make: r => { const o = sig(1); thump(o, 0, 170, 68, 0.02, 0.2, 1, 1.6); wood(r, o, 26, 0.6); noise(o, r, 0, 0.3, { f: [0, 1700, 0.3, 500], q: 0.8, amp: [0, 0.7, 0.3, 0], rough: 0.8, rate: 150 }); return [o]; } },
  column: { n: 2, db: -10, tail: 0.4, make: r => { const s = shatter(r, { n: 80, dur: 2.8, lo: 210, hi: 1900, ring: 0.05, damp: 1.4, sub: 36, land: 0.5 }); for (const x of s) noise(x, r, 0.05, 2.2, { type: 'lp', f: [0, 1100, 2.2, 160], amp: [0, 0.2, 0.2, 0.9, 2.2, 0], rough: 0.7, rate: 24 }); return s; } },
  last: { n: 4, db: -17, make: r => {   // what a kill has and a broken pot has not: the thing inside lets go, a hollow falling groan
    const o = sig(0.75), f = r.range(400, 450); for (const [k, a] of [[1, 0.8], [1.19, 0.5], [2.02, 0.4], [3.1, 0.2]] as const) tone(o, 0.03, 0.62, [0, f * k, 0.1, f * k * 0.92, 0.62, f * k * 0.42], [0, 0, 0.03, a, 0.2, a * 0.6, 0.62, 0], 1.8);
    noise(o, r, 0.03, 0.66, { f: [0, 1900, 0.66, 420], q: 2.2, amp: [0, 0, 0.05, 0.8, 0.66, 0], rough: 0.5, rate: 40 }); return [o];
  } },
  heroDeath: { n: 1, db: -7.5, tail: 1, make: r => {
    const s = shatter(r, { n: 170, dur: 4.6, lo: 480, hi: 7800, ring: 0.42, damp: 0.5, sub: 38, land: 0.6, crack: 1.4, wide: 1 }), m = sig(4.6);
    thump(m, 0, 160, 31, 0.05, 1.3, 2, 2.4); noise(m, r, 0.02, 1.9, { type: 'lp', f: [0, 5000, 0.3, 1600, 1.9, 90], amp: [0, 0.3, 0.06, 1.1, 0.5, 0.5, 1.9, 0], rough: 0.55, rate: 26 });   // the fire goes out
    for (const [f, a] of [[622, 0.4], [659, 0.4], [1245, 0.2]] as const) tone(m, 0, 1.3, [0, f, 1.3, f * 0.6], [0, a, 1.3, 0], 1.2);
    for (const x of s) for (let i = 0; i < x.length; i++) x[i]! += m[i]! * 0.8; return s;
  } },
  deathBell: { n: 1, db: -11, tail: 2, make: () => { const o = sig(9), f = D; strike(o, 0, 1, [[f / 2, 0.55, 9], [f, 1, 8], [f * 1.0021, 0.6, 7.5], [f * 1.19, 0.42, 5], [f * 1.5, 0.3, 4], [f * 2.003, 0.55, 4], [f * 2.52, 0.2, 2.4], [f * 3.01, 0.2, 1.8], [f * 4.2, 0.16, 1.1], [f * 5.6, 0.1, 0.6]]); return [o]; } },
  // ---- motion
  whoosh1: { n: 4, db: -20.5, make: r => whoosh(r, 0) }, whoosh2: { n: 4, db: -20, make: r => whoosh(r, 1) }, whoosh3: { n: 3, db: -17, make: r => whoosh(r, 2) },
  whooshE: { n: 3, db: -20, make: r => { const o = sig(0.42); noise(o, r, 0, 0.4, { f: [0, 160, 0.2, 720, 0.4, 200], q: 1, amp: [0, 0, 0.2, 1, 0.4, 0], rough: 0.6, rate: 26 }); crunch(o, r, 0.08, 9, 0.25, 500, 1800, 0.06); return [o]; } },
  dash: { n: 4, db: -20, make: r => {
    const o = sig(0.55), j = r.range(0.92, 1.1);
    thump(o, 0, 120, 50, 0.03, 0.16, 0.7, 1.4); noise(o, r, 0, 0.5, { type: 'lp', f: [0, 900, 0.05, 5200 * j, 0.2, 1900, 0.5, 260], amp: [0, 0, 0.035, 1, 0.14, 0.55, 0.5, 0], rough: 0.65, rate: 42 });
    noise(o, r, 0, 0.32, { f: [0, 420, 0.07, 1250 * j, 0.32, 330], q: 2, amp: [0, 0, 0.05, 0.9, 0.32, 0], rough: 0.3 }); crackles(o, r, 16, 0.05, 0.45, 0.42); return sweepPan(o, -0.15, 0.15);
  } },
  dashFire: { n: 3, db: -19, make: r => { const o = sig(0.75); noise(o, r, 0, 0.7, { f: [0, 700, 0.09, 1700, 0.7, 480], q: 0.9, amp: [0, 0, 0.06, 1, 0.3, 0.5, 0.7, 0], rough: 0.95, rate: 26 }); crackles(o, r, 44, 0.03, 0.7, 0.9, 1400, 5000); return sweepPan(o, -0.2, 0.2); } },
  dashSpark: { n: 3, db: -21.5, make: r => { const o = sig(0.5); for (let t = 0; t < 0.4; t += r.range(0.008, 0.022)) tick(o, r, t, r.range(3500, 9500), 0.8, r.range(0.4, 1.1) * (1 - t * 1.8)); tone(o, 0, 0.34, [0, 620, 0.3, 2500], [0, 0, 0.05, 0.22, 0.3, 0.12, 0.34, 0], 3); return sweepPan(o, -0.3, 0.3); } },
  rush: { n: 3, db: -13.5, make: r => {   // the waster's charge itself: feet too fast for its weight, and a wall of air
    const o = sig(0.8); for (let i = 0, t = 0; t < 0.62; i++, t += 0.088 - i * 0.003) { const g = 0.6 + t; thump(o, t, 125, 58, 0.016, 0.1, g, 1.8); crunch(o, r, t, 7, 0.03, 600, 2800, 0.5 * g); }
    noise(o, r, 0, 0.74, { f: [0, 320, 0.45, 1050, 0.74, 380], q: 1.1, amp: [0, 0, 0.1, 0.6, 0.45, 1.1, 0.74, 0], rough: 0.6, rate: 23 }); return [o];
  } },
  dashReady: { n: 2, db: -26, make: r => { const o = sig(0.4); noise(o, r, 0, 0.12, { f: [0, 900, 0.12, 2600], q: 1.5, amp: [0, 0, 0.06, 0.4, 0.12, 0] }); bell(o, 0.05, D * 6, 0.5, 0.3, 0.5); return [o]; } },
  denied: { n: 2, db: -23, make: r => { const o = sig(0.22); for (const t of [0, 0.07]) { strike(o, t, 1, clay(r, { f: 235 - t * 500, n: 4, ring: 0.05, damp: 1.6, hard: 900 })); thump(o, t, 150, 90, 0.01, 0.05, 0.7); } return [o]; } },
  cough: { n: 2, db: -21, make: r => { const o = sig(0.3); for (const [t, g] of [[0, 1], [0.1, 0.6]] as const) { noise(o, r, t, 0.12, { f: [0, 520, 0.12, 300], q: 1.4, amp: [0, 0, 0.012, 1.3 * g, 0.12, 0], rough: 0.7, rate: 90 }); tick(o, r, t, 2600, 2, 0.35 * g); } return [o]; } },   // no fire to spit
  // ---- fire
  edgeFire: { n: 3, db: -21.5, make: r => { const o = sig(0.42); noise(o, r, 0, 0.4, { f: [0, 480, 0.12, 1500, 0.4, 600], q: 0.8, amp: [0, 0, 0.1, 1, 0.4, 0], rough: 1, rate: 38 }); crackles(o, r, 20, 0.05, 0.38, 0.9, 1500, 4500); return [o]; } },
  flare: { n: 3, db: -23, make: r => { const o = sig(0.5); noise(o, r, 0, 0.48, { type: 'lp', f: [0, 400, 0.05, 1900, 0.48, 350], amp: [0, 0, 0.04, 1, 0.48, 0], rough: 0.8, rate: 36 }); crackles(o, r, 12, 0.02, 0.4, 0.6); return [o]; } },
  fizzle: { n: 4, db: -17, make: r => {   // the ember dies on stone: a tok, then a hiss
    const o = sig(0.6); strike(o, 0, 0.7, [[640, 1, 0.05], [1130, 0.7, 0.04]]); tick(o, r, 0, 2400, 3, 0.7); noise(o, r, 0.01, 0.56, { f: [0, 3400, 0.56, 6200], q: 0.9, amp: [0, 0, 0.02, 0.8, 0.12, 0.35, 0.56, 0], rough: 0.8, rate: 90 }); return [o];
  } },
  flashover: { n: 3, db: -11.5, tail: 0.1, make: r => {   // air catching all at once: a breath in, then the room lights
    const o = sig(1); noise(o, r, 0, 0.07, { f: [0, 700, 0.07, 3200], q: 1.2, amp: [0, 0, 0.06, 0.6, 0.07, 0] }); thump(o, 0.045, 210, 88, 0.03, 0.2, 0.9, 1.6);
    noise(o, r, 0.04, 0.9, { type: 'lp', f: [0, 1200, 0.05, 5600, 0.3, 1500, 0.9, 300], amp: [0, 0, 0.02, 1.5, 0.16, 0.8, 0.9, 0], rough: 0.75, rate: 28 }); crackles(o, r, 60, 0.08, 0.85, 0.9, 1500, 6500); return [o];
  } },
  spit: { n: 4, db: -14, make: r => {
    const o = sig(0.6), j = r.range(0.92, 1.08);
    noise(o, r, 0, 0.09, { f: [0, 380, 0.05, 2400 * j, 0.09, 1200], q: 1.4, amp: [0, 0, 0.02, 1.3, 0.09, 0] }); thump(o, 0.004, 330 * j, 82, 0.03, 0.17, 1, 1.5);
    noise(o, r, 0.01, 0.34, { f: [0, 950 * j, 0.34, 380], q: 4, amp: [0, 0, 0.02, 0.8, 0.34, 0], rough: 0.5, rate: 50 }); noise(o, r, 0.03, 0.5, { f: [0, 3400, 0.5, 900], q: 0.8, amp: [0, 0, 0.03, 0.55, 0.5, 0], rough: 0.85, rate: 70 }); crackles(o, r, 9, 0.05, 0.4, 0.3); return [o];
  } },
  emberHome: { n: 2, db: -15.5, make: r => { const o = sig(0.8); noise(o, r, 0, 0.4, { f: [0, 700, 0.05, 2600, 0.4, 700], q: 1, amp: [0, 0, 0.045, 0.9, 0.4, 0], rough: 0.4, rate: 60 }); thump(o, 0.04, 170, 84, 0.02, 0.16, 0.8, 1.3); bell(o, 0.045, D * 4, 0.6, 0.6, 0.8); bell(o, 0.1, D * 6, 0.6, 0.6, 0.7); return [o]; } },
  crescent: { n: 3, db: -13, tail: 0.2, make: r => {
    const o = sig(1.15), j = r.range(0.95, 1.05);
    thump(o, 0, 170, 45, 0.04, 0.4, 1.2, 2); noise(o, r, 0, 1, { type: 'lp', f: [0, 1400, 0.09, 6200 * j, 0.4, 1800, 1, 240], amp: [0, 0, 0.04, 1.1, 0.3, 0.55, 1, 0], rough: 0.5, rate: 34 });
    noise(o, r, 0, 0.7, { f: [0, 600, 0.12, 2100 * j, 0.7, 500], q: 3, amp: [0, 0, 0.08, 1, 0.7, 0], rough: 0.2 });
    for (const [k, a] of [[2, 0.3], [3, 0.24], [4.49, 0.18], [6, 0.1]] as const) tone(o, 0.01, 1, [0, D * k * 0.97, 0.06, D * k, 1, D * k * 0.985], [0, 0, 0.03, a, 0.25, a * 0.6, 1, 0], 1.2);
    crackles(o, r, 30, 0.08, 0.9, 0.4); return sweepPan(o, -0.25, 0.25);
  } },
  chargeLoop: { n: 1, db: -21, loop: 0.5, make: r => {
    const o = sig(3.5); for (const [k, a] of [[1, 0.7], [1.004, 0.5], [1.5, 0.35], [2, 0.4], [2.01, 0.25], [3, 0.2], [4.02, 0.12]] as const) tone(o, 0, 3.5, [0, D * k], [0, a], 0.9);
    noise(o, r, 0, 3.5, { f: [0, 900], q: 1.2, amp: [0, 0.6], rough: 0.8, rate: 24 }); return [o];
  } },
  chargeStart: { n: 2, db: -21, make: r => { const o = sig(0.6); noise(o, r, 0, 0.55, { f: [0, 260, 0.5, 1500], q: 1.4, amp: [0, 0, 0.12, 0.8, 0.55, 0], rough: 0.6, rate: 40 }); strike(o, 0, 0.6, clay(r, { f: 330, ring: 0.3 })); thump(o, 0, 90, 62, 0.03, 0.3, 0.6); return [o]; } },
  chargeFull: { n: 1, db: -13.5, make: r => { const o = sig(1.3); tick(o, r, 0, 5200, 3, 0.8); bell(o, 0, D * 6, 0.9, 1.2, 1.5); bell(o, 0.055, D * 8, 0.95, 1.2, 1.4); thump(o, 0, 180, 70, 0.02, 0.22, 0.8, 1.6); noise(o, r, 0, 0.4, { f: [0, 1200, 0.1, 4200, 0.4, 1500], q: 1, amp: [0, 0, 0.03, 0.5, 0.4, 0], rough: 0.5 }); return [o]; } },
  ignite: { n: 2, db: -17, make: r => { const o = sig(1.3); thump(o, 0.02, 120, 48, 0.05, 0.4, 1.1, 1.5); noise(o, r, 0, 1.2, { type: 'lp', f: [0, 500, 0.1, 3300, 0.4, 1200, 1.2, 420], amp: [0, 0, 0.08, 1, 0.3, 0.5, 1.2, 0], rough: 0.6, rate: 30 }); crackles(o, r, 34, 0.1, 1.2, 0.5); return [o]; } },
  burn: { n: 6, db: -31, make: r => { const o = sig(0.24); noise(o, r, 0, 0.2, { f: [0, r.range(3200, 5000), 0.2, 2200], q: 1.2, amp: [0, 0, 0.012, 0.7, 0.2, 0], rough: 0.9, rate: 130 }); crackles(o, r, 5, 0, 0.18, 0.9); return [o]; } },
  arc: { n: 6, db: -15, make: r => {
    const o = sig(0.46); let t = 0; tick(o, r, 0, 6500, 4, 1.7); thump(o, 0, 420, 120, 0.008, 0.06, 0.8, 2);
    while (t < 0.36) { tick(o, r, t, r.range(2200, 9500), r.range(0.4, 1.8), r.range(0.3, 1.3) * (1 - t * 2.4)); t += r.range(0.002, 0.011) * (1 + t * 7); }   // re-strikes, thinning out
    const b = sig(0.4); let ph = 0; const f = r.range(96, 130); for (let i = 0; i < b.length; i++) { const s = i / SR; ph += f * (1 + 0.5 * Math.sin(s * 170)) / SR; ph -= Math.floor(ph); b[i] = (ph < 0.12 ? 1 : -0.1) * (r.next() * 2 - 1) * Math.exp(-s * 9); } filter(b, 'hp', 1500); for (let i = 0; i < b.length; i++) o[i]! += b[i]! * 1.1;
    noise(o, r, 0, 0.2, { f: [0, 7000, 0.2, 1800], q: 2, amp: [0, 0.9, 0.04, 0.4, 0.2, 0], rough: 0.9, rate: 300 }); return [o];
  } },
  // ---- slams and clay
  iron: { n: 3, db: -12.5, make: r => {   // Cast Iron: the only metal in the game. A dull anvil, choked at once
    const o = sig(0.7), f = r.range(205, 225); tick(o, r, 0, 2100, 5, 0.9); thump(o, 0, 130, 70, 0.02, 0.14, 0.8, 1.6); strike(o, 0, 0.8, [[f, 1, 0.34], [f * 2.756, 0.9, 0.4], [f * 5.404, 0.7, 0.3], [f * 8.933, 0.4, 0.18], [f * 2.79, 0.5, 0.36]]);
    noise(o, r, 0, 0.3, { f: [0, 900, 0.3, 300], q: 1, amp: [0, 0.5, 0.3, 0], rough: 0.6, rate: 50 }); return [o];
  } },
  bat: { n: 4, db: -13.5, make: r => {   // clay cut out of the air: a clean slap, spray, the blade singing
    const o = sig(0.45); tick(o, r, 0, 3000, 5, 1.5); noise(o, r, 0, 0.16, { f: [0, 1500, 0.05, 3800, 0.16, 2200], q: 0.8, amp: [0, 1, 0.03, 0.8, 0.16, 0], rough: 0.7, rate: 160 }); strike(o, 0.002, 0.5, clay(r, { f: r.range(2300, 2700), n: 4, ring: 0.36, damp: 0.5, hard: 9000 }));
    for (let i = 0; i < 8; i++) bubble(o, r.range(0.04, 0.3), r.range(900, 2200), 0.5, 0.04, 0.25); return [o];
  } },
  lid: { n: 3, db: -17, make: r => {   // a jar that is not a jar: the lid rattles and lifts. Curious, not yet a threat
    const o = sig(0.7); let t = 0.02, g = 0.09; const c = r.range(820, 980); for (let i = 0; i < 7; i++) { strike(o, t, 0.5 + i * 0.09, clay(r, { f: c * (1 + (i % 2) * 0.16), n: 5, ring: 0.06, damp: 0.9, hard: 5000 })); t += g; g *= 0.8; }
    noise(o, r, 0.36, 0.2, { f: [0, 1300, 0.2, 2700], q: 2.5, amp: [0, 0, 0.12, 0.8, 0.2, 0], rough: 0.8, rate: 150 }); strike(o, 0.54, 0.8, clay(r, { f: c * 0.7, n: 6, ring: 0.16, hard: 3500 })); return [o];
  } },
  slamHero: { n: 3, db: -8.5, tail: 0.2, make: r => boom(r, true) }, slamFoe: { n: 3, db: -9, tail: 0.2, make: r => boom(r, false) },
  splat: { n: 5, db: -14.5, make: r => splat(r, 1.35) },
  slipSpit: { n: 4, db: -15, make: r => { const o = sig(0.4); noise(o, r, 0, 0.1, { f: [0, 260, 0.05, 1150, 0.1, 600], q: 2.5, amp: [0, 0, 0.02, 1.4, 0.1, 0] }); thump(o, 0, 95, 210, 0.03, 0.12, 0.9, 1.6); for (let i = 0; i < 7; i++) bubble(o, r.range(0.02, 0.26), r.range(300, 800), 0.9, 0.06, 0.36); strike(o, 0.01, 0.35, clay(r, { f: 210, ring: 0.15, damp: 1.4, hard: 900 })); return [o]; } },
  baked: { n: 2, db: -20, make: r => { const o = sig(1.1); noise(o, r, 0, 1, { f: [0, 5200, 1, 2400], q: 0.7, amp: [0, 0, 0.04, 0.6, 1, 0], rough: 0.7, rate: 60 }); for (let i = 0; i < 24; i++) strike(o, 0.1 + 0.8 * r.next(), 0.35 * r.next(), clay(r, { f: r.range(1400, 4200), n: 3, ring: 0.03, shell: 0 })); return [o]; } },
  // ---- warnings: one dry and rising, one wet and swelling
  windWaster: { n: 3, db: -11, make: r => {
    const o = sig(0.92);
    creak(o, r, 0.8, [0, 34, 0.18, 24, 0.5, 40, 0.8, 92], [0, 0.8, 0.8, 1.9], [0, 3.2, 0.18, 2.2, 0.35, 1.5, 0.78, 2.3, 0.8, 0], [r.range(225, 250), 410, 655, 1120, 1730, 2650, 3700], 0.22);
    tone(o, 0, 0.84, [0, 58, 0.8, 122], [0, 0, 0.02, 0.25, 0.78, 0.4, 0.84, 0], 3); strike(o, 0, 3, clay(r, { f: r.range(430, 480), n: 6, ring: 0.2, damp: 0.9, hard: 5000 }));   // speaks at once: the player needs the whole wind-up
    noise(o, r, 0, 0.84, { f: [0, 300, 0.8, 1500], q: 0.9, amp: [0, 0, 0.3, 0.2, 0.78, 0.65, 0.84, 0], rough: 0.85, rate: 55 }); return [o];
  } },
  windCharge: { n: 3, db: -13.5, make: r => {
    const o = sig(0.86), g = sig(0.86); let ph = 0;   // a grinding growl, then it digs in
    for (let i = 0; i < g.length; i++) { const t = i / SR, f = atLog([0, 74, 0.45, 62, 0.8, 112], t); ph += f / SR; ph -= Math.floor(ph); g[i] = saw(ph, f / SR) * at([0, 0, 0.1, 0.6, 0.7, 1, 0.8, 0], t) * (0.65 + 0.35 * Math.sin(t * 2 * Math.PI * 27)); }
    const a = new Svf(520, 4), b = new Svf(1180, 5); for (let i = 0; i < g.length; i++) { a.run(g[i]!); b.run(g[i]!); o[i]! += a.bp * 1.1 + b.bp * 0.7 + g[i]! * 0.12; }
    for (const t of [0.12, 0.42, 0.62]) { noise(o, r, t, 0.16, { f: [0, 700, 0.16, 2100], q: 1.6, amp: [0, 0, 0.1, 0.9, 0.16, 0], rough: 0.8, rate: 190 }); thump(o, t + 0.12, 120, 62, 0.02, 0.12, 0.7); } return [o];
  } },
  windSlip: { n: 3, db: -12.5, make: r => {
    const o = sig(0.92), g = sig(0.92); let ph = 0;
    for (let i = 0; i < g.length; i++) { const t = i / SR, f = atLog([0, 82, 0.8, 175], t); ph += f / SR; ph -= Math.floor(ph); const am = 0.5 + 0.5 * Math.sin(2 * Math.PI * (9 * t + 9 * t * t)); g[i] = saw(ph, f / SR) * am * at([0, 0, 0.015, 1.1, 0.16, 0.85, 0.4, 0.75, 0.78, 1, 0.84, 0], t); }
    const a = new Svf(300, 6); for (let i = 0; i < g.length; i++) { const t = i / SR; if (!(i & 31)) a.set(atLog([0, 260, 0.8, 880], t) * (1 + 0.35 * Math.sin(2 * Math.PI * (9 * t + 9 * t * t))), 6); a.run(g[i]!); o[i]! += a.bp * 1.5; }
    for (let t = 0.01; t < 0.8; t += r.range(0.4, 1.3) * atLog([0, 0.05, 0.8, 0.012], t)) bubble(o, t, r.range(0.8, 1.3) * atLog([0, 260, 0.8, 760], t), r.range(0.5, 1.1), 0.07, at([0, 0.8, 0.2, 0.5, 0.78, 0.75], t)); noise(o, r, 0, 0.12, { f: [0, 500, 0.06, 1500, 0.12, 700], q: 2.5, amp: [0, 0, 0.015, 1.3, 0.12, 0] }); return [o];
  } },
  falling: { n: 3, db: -18, make: r => {   // clay in the air: a wet flutter that drops until it lands at 0.8 s
    const o = sig(0.86); tone(o, 0, 0.82, [0, 1250 * r.range(0.96, 1.04), 0.8, 430], [0, 0, 0.03, 0.3, 0.6, 0.4, 0.79, 0.6, 0.82, 0], 1.6); noise(o, r, 0, 0.82, { f: [0, 2300, 0.8, 800], q: 3, amp: [0, 0, 0.05, 0.6, 0.78, 1.2, 0.82, 0], rough: 0.9, rate: 22 }); return [o];
  } },
  spawn: { n: 3, db: -20, make: r => {   // shards fly back together
    const s = shatter(r, { n: 30, dur: 0.9, lo: 500, hi: 4200, ring: 0.09, damp: 1, land: 0.3, crack: 0.4 }); for (const x of s) { reverse(x); for (let i = 0; i < x.length; i++) x[i]! *= (i / x.length) ** 0.7; }
    for (const x of s) { const y = new Float32Array(x.length + SR * 0.3); y.set(x); noise(y, r, 0, 0.9, { type: 'lp', f: [0, 160, 0.9, 700], amp: [0, 0, 0.8, 0.8, 0.9, 0], rough: 0.7, rate: 24 }); thump(y, 0.88, 120, 55, 0.02, 0.24, 0.9, 1.5); s[s.indexOf(x)] = y; } return s;
  } },
  // ---- states
  charged: { n: 3, db: -25, make: r => { const o = sig(0.3); for (let t = 0; t < 0.2; t += r.range(0.006, 0.03)) tick(o, r, t, r.range(3000, 9000), 0.8, r.range(0.2, 0.8)); tone(o, 0, 0.26, [0, 1300, 0.26, 3100], [0, 0, 0.1, 0.12, 0.26, 0], 2); return [o]; } },
  stagger: { n: 2, db: -16, make: r => { const o = sig(0.95); strike(o, 0, 1, clay(r, { f: 176, n: 6, ring: 0.8, damp: 0.8, hard: 1800, split: 0.03 })); thump(o, 0, 120, 62, 0.02, 0.25, 0.9, 1.6); return [o]; } },
  crazed: { n: 3, db: -24, make: r => { const o = sig(0.8); for (let i = 0; i < 12; i++) strike(o, 0.6 * r.next() ** 1.4, r.range(0.2, 0.8), clay(r, { f: r.range(2800, 6500), n: 3, ring: 0.16, damp: 0.4, hard: 12000 })); return [o]; } },
  squelch: { n: 2, db: -24, make: r => step(r, 'slip') },
  throb: { n: 1, db: -15, hp: 20, make: r => { const o = sig(0.8); thump(o, 0, 88, 47, 0.04, 0.32, 1, 2.6); thump(o, 0.23, 78, 43, 0.04, 0.36, 0.72, 2.4); noise(o, r, 0.02, 0.7, { f: [0, 210, 0.3, 480, 0.7, 180], q: 1.3, amp: [0, 0, 0.12, 0.5, 0.26, 0.2, 0.4, 0.4, 0.7, 0], rough: 0.5, rate: 30 }); return [o]; } },
  // ---- feet
  stepStone: { n: 8, db: -30, make: r => step(r, 'stone') }, stepSlip: { n: 5, db: -29, make: r => step(r, 'slip') }, stepWater: { n: 5, db: -29, make: r => step(r, 'water') }, stepHeavy: { n: 5, db: -24, make: r => step(r, 'heavy') },
  // ---- debris
  clinkS: { n: 10, db: -27, make: r => { const o = sig(0.3); strike(o, 0, 1, clay(r, { f: r.range(2300, 4300), n: 5, ring: 0.16, damp: 0.6, hard: 11000, shell: 0 })); tick(o, r, 0, 5000, 1, 0.25); return [o]; } },
  clinkM: { n: 8, db: -25, make: r => { const o = sig(0.34); strike(o, 0, 1, clay(r, { f: r.range(950, 1700), n: 6, ring: 0.17, damp: 0.8, hard: 7000, shell: 0 })); tick(o, r, 0, 3500, 1.5, 0.25); return [o]; } },
  clinkL: { n: 6, db: -22, make: r => { const o = sig(0.4); strike(o, 0, 1, clay(r, { f: r.range(330, 600), n: 7, ring: 0.17, damp: 1, hard: 3500, shell: 0 })); thump(o, 0, 170, 95, 0.012, 0.09, 0.6); tick(o, r, 0, 2400, 2, 0.3); return [o]; } },
  // ---- rewards. Pitches come from the score's home, D.
  grog: { n: 5, db: -21, make: r => { const o = sig(0.4), f = r.range(1900, 2300); for (let i = 0; i < 3; i++) strike(o, i * r.range(0.035, 0.05), 0.6 + i * 0.2, clay(r, { f: f * st([0, 3, 7][i]!), n: 4, ring: 0.12, damp: 0.7, hard: 8000 })); crunch(o, r, 0, 6, 0.06, 2000, 6000, 0.12); return [o]; } },
  pickMend: { n: 2, db: -17, tail: 0.3, make: r => { const o = sig(1.6); glow(o, 0, 1.5, D * 2, 0.3, 0.12); glow(o, 0.05, 1.4, D * 3, 0.2, 0.15); bell(o, 0, D * 2, 0.6, 1, 0.7); bell(o, 0.1, D * 3, 0.6, 1.1, 0.7); bell(o, 0.2, D * 4 * st(2), 0.6, 1.2, 0.7); noise(o, r, 0, 0.5, { f: [0, 900, 0.5, 2600], q: 1, amp: [0, 0, 0.2, 0.15, 0.5, 0] }); return [o]; } },
  mend: { n: 1, db: -16, tail: 0.8, make: r => {
    const L = sig(4.2), R = sig(4.2);   // gold runs into the cracks: D major with an added ninth, the brightest harmony in the game
    [0, 7, 12, 16, 19, 26].forEach((n, i) => { const f = D * st(n); glow(L, i * 0.07, 4, f * 0.999, 0.3 / (1 + i * 0.25), 0.7); glow(R, i * 0.09, 3.9, f * 1.0015, 0.3 / (1 + i * 0.25), 0.75); });
    [0, 7, 9, 16, 14, 24].forEach((n, i) => { const p = i % 2 ? 0.4 : -0.4, t = 0.15 + i * 0.19; bell(L, t, D * 2 * st(n), 0.34 * panL(p), 1.9, 0.8); bell(R, t, D * 2 * st(n), 0.34 * panR(p), 1.9, 0.8); });
    for (let i = 0; i < 42; i++) { const u = r.next(), p = r.range(-1, 1), t = 0.1 + u * 2.2, f = D * 8 * st(r.pick([0, 2, 4, 7, 9, 12, 14])), g = 0.06 * r.next(); bell(L, t, f, g * panL(p), 0.7); bell(R, t, f, g * panR(p), 0.7); }
    for (const x of [L, R]) noise(x, r, 0, 2.6, { f: [0, 700, 1.2, 3400, 2.6, 1500], q: 0.7, amp: [0, 0, 0.5, 0.07, 2.6, 0], rough: 0.6, rate: 20 }); return [L, R];
  } },
  boon: { n: 1, db: -14.5, tail: 0.6, make: r => {
    const L = sig(3.4), R = sig(3.4);   // the glaze pours, then the motif's opening rings on the pot
    for (const x of [L, R]) { noise(x, r, 0, 0.9, { f: [0, 260, 0.5, 1500, 0.9, 420], q: 2.4, amp: [0, 0, 0.35, 0.5, 0.9, 0], rough: 0.5, rate: 22 }); thump(x, 0.42, 110, 36.7, 0.05, 1, 1, 1.8); glow(x, 0.3, 3, D, 0.3, 0.25); glow(x, 0.3, 3, D * (x === L ? 1.5 : 1.503), 0.24, 0.3); }
    for (let i = 0; i < 9; i++) bubble(L, r.range(0.05, 0.6), r.range(240, 640), 0.7, 0.09, 0.14);
    [[0, 0.42], [7, 0.6], [14, 0.78], [19, 1.05]].forEach(([n, t], i) => { const p = [-0.4, 0.3, -0.15, 0.4][i]!; bell(L, t!, D * 2 * st(n!), 0.55 * panL(p), 2.2, 1); bell(R, t!, D * 2 * st(n!), 0.55 * panR(p), 2.2, 1); }); return [L, R];
  } },
  offer: { n: 1, db: -18, tail: 0.6, make: r => { const L = sig(2.8), R = sig(2.8); [0, 2, 7, 12, 14, 19, 24, 26].forEach((n, i) => { const p = Math.sin(i * 2.1) * 0.7, t = i * 0.085; bell(L, t, D * 4 * st(n - 12), 0.35 * panL(p), 1.8, 0.9); bell(R, t, D * 4 * st(n - 12), 0.35 * panR(p), 1.8, 0.9); }); for (const x of [L, R]) { glow(x, 0, 2.6, D * (x === L ? 1 : 1.003), 0.3, 0.5); noise(x, r, 0, 1, { f: [0, 1200, 1, 5000], q: 0.8, amp: [0, 0, 0.6, 0.08, 1, 0] }); } return [L, R]; } },
  // ---- the room
  wave: { n: 2, db: -12, tail: 0.6, make: r => { const o = sig(3.2); thump(o, 0, 110, 36.7, 0.06, 1.2, 1.5, 2.2); strike(o, 0, 2, clay(r, { f: 73.4, n: 7, ring: 2.8, damp: 0.55, hard: 1500, split: 0.008 })); noise(o, r, 0, 1.6, { type: 'lp', f: [0, 900, 1.6, 140], amp: [0, 0.6, 0.1, 0.35, 1.6, 0], rough: 0.7, rate: 20 }); crunch(o, r, 0.1, 14, 0.9, 900, 4200, 0.07); return [o]; } },
  finale: { n: 1, db: -14, tail: 0.6, make: r => { const o = sig(2.4); thump(o, 0, 98, 36.7, 0.09, 1.5, 1.2, 1.8); glow(o, 0, 2.3, D, 0.4, 0.06); glow(o, 0, 2.3, D * 1.5, 0.25, 0.1); noise(o, r, 0, 1.8, { type: 'lp', f: [0, 2600, 0.5, 700, 1.8, 160], amp: [0, 0, 0.03, 0.7, 1.8, 0], rough: 0.5, rate: 14 }); return [o]; } },
  passage: { n: 2, db: -19, tail: 0.4, make: r => { const o = sig(1.8); noise(o, r, 0, 1.7, { f: [0, 240, 0.5, 900, 1.7, 220], q: 0.8, amp: [0, 0, 0.35, 0.9, 1.7, 0], rough: 0.5, rate: 9 }); for (const t of [0.05, 0.4, 0.78]) { thump(o, t, 130, 62, 0.02, 0.12, 0.5); strike(o, t, 0.35, clay(r, { f: 620, n: 4, ring: 0.05, hard: 2400 })); } return [o]; } },
  rekindle: { n: 1, db: -16, tail: 0.5, make: r => { const o = sig(2); crackles(o, r, 14, 0, 0.4, 0.5); noise(o, r, 0.3, 1.6, { type: 'lp', f: [0, 400, 0.25, 3000, 1.6, 400], amp: [0, 0, 0.2, 1, 1.6, 0], rough: 0.7, rate: 24 }); thump(o, 0.42, 100, 55, 0.04, 0.3, 0.8, 1.4); bell(o, 0.45, D * 2, 0.4, 1.2, 0.7); bell(o, 0.55, D * 3, 0.3, 1.1, 0.6); return [o]; } },
  cleared: { n: 1, db: -17, tail: 0.6, make: r => { const o = sig(2.8); glow(o, 0, 2.7, D, 0.5, 0.15); glow(o, 0, 2.7, D * 1.5, 0.35, 0.2); bell(o, 0, D * 2, 0.5, 2.4, 0.8); bell(o, 0.02, D * 3, 0.4, 2, 0.8); noise(o, r, 0, 1.4, { f: [0, 1800, 1.4, 300], q: 0.7, amp: [0, 0, 0.1, 0.4, 1.4, 0], rough: 0.4 }); return [o]; } },
  door: { n: 1, db: -14, tail: 0.3, make: r => { const o = sig(2.3); creak(o, r, 1.7, [0, 26, 1, 40, 1.7, 22], [0, 0.55, 1.7, 0.7], [0, 0, 0.15, 0.6, 1.5, 0.5, 1.7, 0], [130, 238, 395, 720]); noise(o, r, 0, 1.75, { type: 'lp', f: [0, 420, 1, 620, 1.75, 260], amp: [0, 0, 0.12, 1.1, 1.6, 0.9, 1.75, 0], rough: 0.7, rate: 20 }); thump(o, 1.72, 95, 40, 0.03, 0.5, 1.5, 2); crunch(o, r, 1.72, 14, 0.4, 500, 3000, 0.16); return [o]; } },
  air: { n: 1, db: -36, sr: 24000, loop: 2, make: r => [0, 1].map(() => { const o = sig(14, 24000); noise(o, r, 0, 14, { type: 'lp', f: [0, 240, 5, 380, 9, 200, 14, 300], amp: [0, 1], rough: 0.4, rate: 0.7 }, 24000); noise(o, r, 0, 14, { f: [0, 620, 6, 840, 14, 560], q: 9, amp: [0, 0.16, 6, 0.3, 14, 0.1], rough: 0.8, rate: 0.5 }, 24000); return o; }) },
  fire: { n: 1, db: -37, loop: 0.6, make: r => { const o = sig(6.6); noise(o, r, 0, 6.6, { type: 'lp', f: [0, 520], amp: [0, 0.8], rough: 0.8, rate: 9 }); crackles(o, r, 60, 0.02, 6.5, 0.9, 1200, 5200); return [o]; } },
  // The Glazeworks: standing water, a long pipe humming, vats turning over somewhere below.
  airGlaze: { n: 1, set: 'glazeworks', db: -35, sr: 24000, loop: 2, make: r => { const o = [0, 1].map(() => { const x = sig(14, 24000); noise(x, r, 0, 14, { type: 'lp', f: [0, 330, 6, 460, 14, 300], amp: [0, 0.8], rough: 0.4, rate: 0.9 }, 24000); noise(x, r, 0, 14, { f: [0, 1480, 7, 1700, 14, 1400], q: 5, amp: [0, 0.1, 7, 0.22, 14, 0.08], rough: 0.9, rate: 1.3 }, 24000); return x; });
    for (const [f, a] of [[73.4, 0.1], [110.3, 0.07], [220.9, 0.022]] as const) for (const x of o) tone(x, 0, 14, [0, f * r.range(0.998, 1.002)], [0, a, 5, a * 0.5, 9, a, 14, a * 0.7], 0, 24000);
    for (let i = 0; i < 26; i++) { const p = r.range(-0.8, 0.8), x = sig(0.3, 24000), t = Math.floor(r.range(0.1, 13.4) * 24000); bubble(x, 0, r.range(110, 420), r.range(0.4, 1), r.range(0.1, 0.25), r.range(0.05, 0.22), 24000); for (let j = 0; j < x.length; j++) { o[0]![t + j]! += x[j]! * panL(p); o[1]![t + j]! += x[j]! * panR(p); } } return o; } },
  // The Long Kiln: a fire a hundred paces long, heard through brick, drawing breath.
  airKiln: { n: 1, set: 'longkiln', db: -34, sr: 24000, loop: 2, make: r => [0, 1].map(() => { const o = sig(14, 24000); noise(o, r, 0, 14, { type: 'lp', f: [0, 150, 3.5, 260, 7, 140, 10.5, 270, 14, 150], amp: [0, 1.2, 3.5, 2, 7, 1.2, 10.5, 2, 14, 1.2], rough: 0.5, rate: 3.5 }, 24000); noise(o, r, 0, 14, { f: [0, 430, 4, 620, 8, 410, 12, 640, 14, 430], q: 6, amp: [0, 0.16, 4, 0.34, 8, 0.14, 12, 0.3, 14, 0.16], rough: 0.7, rate: 0.8 }, 24000); return o; }) },
  /** A valve letting go, or a vat turning over. */
  pipeSigh: { n: 4, set: 'glazeworks', db: -31, make: (r, v) => { const o = sig(1.1); if (v & 1) { for (let i = 0; i < 5; i++) bubble(o, 0.08 * i + r.range(0, 0.06), r.range(120, 260) * (1 + i * 0.12), 0.8, 0.22, 0.8 - i * 0.1); } else { noise(o, r, 0, 1.05, { f: [0, 3600, 1, 1900], q: 1.2, amp: [0, 0, 0.03, 1, 0.5, 0.4, 1.05, 0], rough: 0.5, rate: 40 }); strike(o, 0.01, 0.25, clay(r, { f: r.range(480, 640), n: 5, ring: 0.6, damp: 0.5 })); } return [o]; } },
  /** Brick settling in the heat. */
  brickTick: { n: 4, set: 'longkiln', db: -30, make: (r, v) => { const o = sig(0.9), k = v & 1 ? 1 : r.int(2, 4); for (let i = 0; i < k; i++) strike(o, i * r.range(0.07, 0.16), 1 / (i + 1), clay(r, { f: r.range(700, 1500), n: 5, ring: 0.09, damp: 0.8, hard: 5000, shell: 0 })); if (v & 1) noise(o, r, 0.02, 0.8, { f: [0, 260, 0.8, 170], q: 7, amp: [0, 0, 0.1, 1.6, 0.8, 0], rough: 1, rate: 34 }); return [o]; } },
  drip: { n: 6, db: -30, make: r => { const o = sig(0.3), f = r.range(700, 1500); tick(o, r, 0, 3500, 1, 0.12); bubble(o, 0.004, f, 0.25, 0.09, 0.9); if (r.chance(0.6)) bubble(o, r.range(0.05, 0.12), f * r.range(1.2, 1.7), 0.3, 0.06, 0.5); return [o]; } },
  // ---- interface: small pots on a wooden bench
  uiHover: { n: 4, db: -35, make: r => { const o = sig(0.12); strike(o, 0, 1, clay(r, { f: r.range(1500, 1750), n: 4, ring: 0.05, damp: 0.8, hard: 5000 })); return [o]; } },
  uiSelect: { n: 3, db: -21, make: r => { const o = sig(0.5); tick(o, r, 0, 3000, 2, 0.3); strike(o, 0, 0.9, clay(r, { f: D * 4, n: 6, ring: 0.3, damp: 0.8, hard: 4000, split: 0.004 })); thump(o, 0, 190, 98, 0.015, 0.12, 0.9); return [o]; } },
  uiBack: { n: 2, db: -23, make: r => { const o = sig(0.4); strike(o, 0, 0.8, clay(r, { f: D * 3, n: 5, ring: 0.14, hard: 2600 })); strike(o, 0.075, 0.8, clay(r, { f: D * 2, n: 5, ring: 0.2, hard: 2000 })); return [o]; } },
  uiOpen: { n: 2, db: -21, make: r => { const o = sig(0.7); noise(o, r, 0, 0.26, { f: [0, 500, 0.26, 1500], q: 1.1, amp: [0, 0, 0.18, 0.6, 0.26, 0], rough: 0.7, rate: 120 }); strike(o, 0.24, 0.8, clay(r, { f: D * 2, n: 6, ring: 0.36, hard: 2600 })); thump(o, 0.24, 160, 74, 0.02, 0.18, 0.9); return [o]; } },
  uiStart: { n: 1, db: -12, tail: 0.8, make: r => { const o = sig(4); thump(o, 0, 120, 36.7, 0.06, 1.3, 1.6, 2); strike(o, 0, 0.9, clay(r, { f: 73.4, n: 7, ring: 3, damp: 0.6, hard: 1700, split: 0.006 })); noise(o, r, 0, 1.6, { type: 'lp', f: [0, 500, 0.14, 4200, 0.6, 1300, 1.6, 200], amp: [0, 0, 0.1, 0.9, 0.5, 0.4, 1.6, 0], rough: 0.55, rate: 30 }); crackles(o, r, 30, 0.1, 1.5, 0.4); bell(o, 0.02, D * 2, 0.5, 2.6, 1); bell(o, 0.3, D * 3, 0.45, 2.6, 1); return [o]; } },
};
const seedOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
for (const o of Object.values(CONTENT_SOUND)) for (const n in o.sfx) { if (SFX[n]) throw new Error(`sound '${n}' already exists`); SFX[n] = o.set ? { ...o.sfx[n]!, set: o.set } : o.sfx[n]!; }
export function renderSfx(name: string, v: number): Sig[] {
  const s = SFX[name]!, sr = s.sr ?? SR; let ch = s.make(new Rng(seedOf(name) + v * 7919), v);
  if (s.loop) { ch = loopFold(ch, s.loop, sr); return finish(ch, s.db, { sr, head: 0, tail: 0, hp: 1 }); }
  return finish(ch, s.db, { sr, hp: s.hp, tail: s.tail });
}
export type { Clay }; export { drive };
