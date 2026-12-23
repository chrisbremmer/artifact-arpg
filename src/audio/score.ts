// The score. Original music, composed here as data and arranged bar by bar, so it can change with the fight and never repeats exactly.
//
// Home is D on a five-note ceramic scale (D E F A Bb) with a restless bass under it. The theme is five notes: D A Bb F E.
// It rises a fifth, leans on the flat sixth, and falls to the second, which never quite resolves. Only clearing a room lets it end (F# E D).
import { Rng } from '../core/rng.ts';

export type Layer = 'low' | 'pad' | 'idio' | 'lead' | 'ost' | 'perc' | 'brass';
/** What the score asks for. Times in seconds on the audio clock. */
export interface Out { note(layer: Layer, inst: string, midi: number, vel: number, t: number, dur: number, atk: number, rel: number, pan: number): void }
export type Mood = 'off' | 'title' | 'explore' | 'tension' | 'combat' | 'resolve' | 'dead';

interface Chord { bass: number; pad: readonly number[]; pool: readonly number[] /* pitch classes for melody and patterns, strongest first */ }
const C: Record<string, Chord> = {
  Dm: { bass: 38, pad: [53, 57, 64, 69], pool: [2, 9, 5, 4, 10] }, DmF: { bass: 41, pad: [57, 62, 64, 69], pool: [5, 9, 2, 4, 0] },
  Bb: { bass: 46, pad: [53, 57, 62, 64], pool: [10, 5, 2, 4, 9] }, Gm: { bass: 43, pad: [53, 58, 62, 69], pool: [7, 2, 10, 9, 5] },
  C6: { bass: 48, pad: [55, 57, 62, 64], pool: [0, 7, 4, 2, 9] }, F: { bass: 41, pad: [52, 57, 60, 67], pool: [5, 0, 9, 4, 7] },
  As: { bass: 45, pad: [52, 57, 58, 62], pool: [9, 4, 2, 10, 5] }, A7: { bass: 45, pad: [55, 58, 61, 64], pool: [9, 1, 4, 10, 7] },
  Eb: { bass: 39, pad: [55, 58, 62, 69], pool: [3, 10, 7, 2, 9] }, D: { bass: 38, pad: [54, 57, 64, 69], pool: [2, 9, 6, 4, 11] },
};
/** Melody notes: bar, step (12 to the bar), length in steps, MIDI. */
type Tune = readonly (readonly [number, number, number, number])[];
interface Chapter { ch: readonly string[] /* one per two bars */; tune: Tune }
const CH: Record<string, Chapter> = {
  A: { ch: ['Dm', 'Dm', 'Bb', 'Gm'], tune: [[0, 0, 6, 62], [0, 6, 4, 69], [0, 10, 2, 70], [1, 0, 6, 65], [1, 6, 16, 64], [4, 0, 6, 69], [4, 6, 6, 65], [5, 0, 12, 64], [6, 0, 8, 62], [6, 8, 4, 65], [7, 0, 11, 64]] },
  B: { ch: ['Dm', 'Bb', 'Gm', 'As'], tune: [[0, 0, 9, 69], [0, 9, 3, 70], [1, 0, 6, 69], [1, 6, 6, 64], [2, 0, 6, 65], [2, 6, 3, 64], [2, 9, 3, 62], [3, 0, 11, 69], [4, 0, 6, 70], [4, 6, 6, 74], [5, 0, 3, 72], [5, 3, 3, 70], [5, 6, 6, 69], [6, 0, 6, 64], [6, 6, 6, 70], [7, 0, 11, 69]] },
  C: { ch: ['Gm', 'C6', 'F', 'Bb'], tune: [[0, 0, 6, 74], [0, 6, 3, 72], [0, 9, 3, 70], [1, 0, 11, 69], [2, 0, 6, 67], [2, 6, 6, 76], [3, 0, 11, 74], [4, 0, 6, 72], [4, 6, 6, 69], [5, 0, 9, 76], [5, 9, 3, 77], [6, 0, 6, 74], [6, 6, 6, 81], [7, 0, 6, 77], [7, 6, 5, 76]] },
  D: { ch: ['Bb', 'F', 'Gm', 'A7'], tune: [[0, 0, 6, 74], [0, 6, 4, 81], [0, 10, 2, 82], [1, 0, 6, 77], [1, 6, 5, 76], [2, 0, 6, 72], [2, 6, 4, 79], [2, 10, 2, 81], [3, 0, 6, 76], [3, 6, 5, 72], [4, 0, 6, 70], [4, 6, 4, 77], [4, 10, 2, 79], [5, 0, 11, 74], [6, 0, 6, 73], [6, 6, 6, 76], [7, 0, 6, 70], [7, 6, 5, 69]] },
  E: { ch: ['Eb', 'Eb', 'Dm', 'Dm'], tune: [[1, 0, 6, 67], [1, 6, 6, 74], [2, 0, 12, 69], [3, 0, 9, 70], [3, 9, 3, 69], [4, 0, 11, 69], [5, 0, 6, 65], [5, 6, 6, 64], [6, 0, 20, 62]] },
  F: { ch: ['DmF', 'Gm', 'Eb', 'A7'], tune: [[0, 0, 6, 69], [0, 6, 6, 74], [1, 0, 11, 77], [2, 0, 6, 70], [2, 6, 6, 74], [3, 0, 11, 79], [4, 0, 6, 79], [4, 6, 4, 74], [4, 10, 2, 75], [5, 0, 11, 70], [6, 0, 6, 73], [6, 6, 6, 76], [7, 0, 6, 79], [7, 6, 5, 76]] },
};
// Each mood walks its own order through the chapters. Different lengths, so arrangements and harmony drift apart.
const FORM: Partial<Record<Mood, string>> = { title: 'ABCDAEFB', explore: 'ABECADBFCE', tension: 'EBAFDEBC', combat: 'ADBFCEAFDB' };
const TEMPO: Record<Mood, number> = { off: 60, title: 54, explore: 58, tension: 72, combat: 94, resolve: 60, dead: 46 };   // dotted quarters per minute

// Percussion, one character per sixteenth, 0-9 = strength.
type Kit = Record<string, string>;
const BEATS: Kit[] = [
  { dum: '9..5..7..5..', tak: '......8....4', ghost: '.33.33.33.3.', shake: '6.3.5.3.6.3.', boom: '8...........' },
  { dum: '9..6...7..6.', tak: '......8.....', ghost: '.4.3.4.3.4.3', shake: '5.5.5.5.5.5.', clack: '7...5...5...', boom: '8.....5.....' },
  { dum: '9.6...8.6...', tom: '....6.....76', tak: '......8..5..', ghost: '.3.3.3.3.3..', shake: '6.3.5.3.6.3.', boom: '9...........' },
  { dum: '9..5..8.....', tom: '...6..6..7.7', tak: '......7....5', ghost: '.33.3..33.3.', clack: '6..4..6..4..', boom: '9.....6.....' },
];
// Five-four as 3+3+2+2 eighths: the floor tilts.
const BEATS5: Kit[] = [
  { dum: '9..5..8..5..8...8...', tak: '......8.....6...7.6.', ghost: '.33.33.33.3..3.3.3.3', shake: '6.3.5.3.6.3.6.3.6.3.', boom: '9...........7.......' },
  { dum: '9.6...8.....8..68...', tom: '....6....6.7..6...77', tak: '......8.......7.....', ghost: '.3.3.3.3.3.3.3.3.3..', clack: '7.....6.....6...6...', boom: '9.....6.....7...7...' },
];
const FILL: Kit = { dum: '9..7..8.7.8.', tom: '..6.77.6.8.9', tak: '......7..7.8', ghost: '.3.3.3......', boom: '9..........7' };
const TENSE: Kit[] = [{ dum: '6.....4.....', ghost: '...3....3..3', shake: '3...2...3...' }, { dum: '6.......4...', ghost: '...3.3....3.', udu: '......5.....' }, { dum: '6.....4..3..', ghost: '....3....3.3', shake: '3...2...3...', udu: '...........4' }];
const OST = ['0.0102010201', '010201020102', '0.02.01.0312', '001002001003'], OST5 = ['0.01020102010.0201.2', '001001002001012.0123'];
const PLUCK = ['0.2.1.3.2.1.', '0..2..1..3.2', '2.0.3.1.2.3.', '0.1.2.3.4.3.'];
const CELLS = ['0.....1.....', '0...1.....2.', '...0.....1..', '0.1...2.....', '......0.1.2.', '0.....', '............'];
interface Ev { s: number; l: Layer; i: string; m: number; v: number; d: number; a: number; r: number; p: number }
const vel = (c: string) => (c.charCodeAt(0) - 48) / 9;

export class Score {
  mood: Mood = 'off'; want: Mood = 'off'; heat = 0; bars = 0;
  private out: Out; private r: Rng; private t = 0; private step = 0; private len = 12; private sixteenth = 0.1; private bpm = 58;
  private evs: Ev[] = []; private at = 0;
  private pos: Partial<Record<Mood, number>> = {}; private bar = 0; private chap: Chapter = CH.A!; private five = false; private phrase = 0; private melody: 'flute' | 'glass' | 'bowl' | 'horn' | 'none' = 'none'; private beat = 0; private walk = 2; private dwell = 0; private first = true;
  constructor(out: Out, seed = 1) { this.out = out; this.r = new Rng(seed); }

  /** Ask for a mood. It takes over on a bar line; going up in intensity is led in by a fill. */
  to(m: Mood) {
    if (m === this.want) return; this.want = m;
    if (this.mood === 'off') return;
    if (m === 'resolve') { this.len = Math.min(this.len, Math.ceil((this.step + 1) / 6) * 6); return; }   // relief must not wait: cut to the next half bar
    const up = (m === 'combat' && this.mood !== 'resolve') || (m === 'tension' && this.mood === 'explore'), left = this.len - this.step;
    if (up && left >= 4) this.lead(left, m === 'combat');
  }
  /** Silence at once (death). The engine fades what is already sounding. */
  stop() { this.mood = this.want = 'off'; this.evs.length = 0; }

  /** Schedules everything that starts before `until`. Call every frame. */
  tick(now: number, until: number) {
    if (this.mood === 'off') { if (this.want === 'off') return; this.t = now + 0.06; this.begin(); }
    if (this.t < now - 0.25) { const lag = now + 0.03 - this.t; this.t += lag; }   // the tab slept: carry on from here
    while (this.t < until) {
      while (this.at < this.evs.length && this.evs[this.at]!.s <= this.step) {
        const e = this.evs[this.at++]!, perc = e.l === 'perc', t = this.t + (e.s % 1) * this.sixteenth + (perc ? this.r.range(-0.003, 0.004) : this.r.range(0, 0.009));
        this.out.note(e.l, e.i, e.m, e.v * this.r.range(0.9, 1.08), Math.max(now, t), e.d * this.sixteenth, e.a, e.r, e.p);
      }
      this.t += this.sixteenth;
      if (++this.step >= this.len) this.begin();
    }
  }
  private ev(s: number, l: Layer, i: string, m: number, v: number, d = 1, a = 0, r = 0.1, p = 0) { this.evs.push({ s, l, i, m, v, d, a, r, p }); }
  private kit(k: Kit, gain: number) {
    for (const n in k) { const s = k[n]!, p = n === 'tak' ? 0.25 : n === 'clack' ? -0.4 : n === 'shake' ? 0.45 : n === 'tom' ? -0.2 : n === 'ghost' ? 0.1 : 0; for (let i = 0; i < s.length && i < this.len; i++) if (s[i] !== '.') this.ev(i, 'perc', n, 60, vel(s[i]!) * gain, 8, 0, 0.1, p); }
  }
  private lead(left: number, big: boolean) {
    const s0 = this.step + 1, n = left - 1; this.ev(Math.max(s0, this.len - 1.5 / this.sixteenth), 'perc', 'rise', 60, big ? 0.9 : 0.5, 40);
    if (big) for (let i = Math.max(0, n - 8); i < n; i++) { const u = (i + 9 - n) / 9; if (i % 2 === n % 2 || u > 0.6) this.ev(s0 + i, 'perc', u > 0.75 ? 'tom' : 'dum', 60, 0.3 + 0.55 * u); }
    this.sort();
  }
  private sort() { const rest = this.evs.splice(this.at); rest.sort((a, b) => a.s - b.s); this.evs.push(...rest); }

  /** Compose the next bar. */
  private begin() {
    this.step = 0; this.at = 0; this.evs.length = 0; this.bars++; this.dwell++;
    const was = this.mood;
    if (this.want !== this.mood && !(this.mood === 'resolve' && this.bar < 3) && !(this.mood === 'combat' && this.want !== 'resolve' && this.dwell < 4)) {
      this.mood = this.want; this.dwell = 0; const keep = was !== 'off' && was !== 'title' && was !== 'dead' && was !== 'resolve' && this.mood !== 'resolve' && this.bar < 5;   // finish the running progression if it has bars left
      if (keep) { this.bar++; this.dress(); } else { this.bar = 0; this.chapter(); }
      if (this.mood === 'combat') this.bpm = TEMPO.combat; if (this.mood === 'resolve') this.bpm = 66;
    } else if (++this.bar >= (this.mood === 'resolve' ? 5 : 8)) { this.bar = 0; if (this.mood === 'resolve') { this.mood = this.want = 'explore'; } this.chapter(); }
    if (this.first) { this.bar = 0; this.first = false; }
    this.bpm += (TEMPO[this.mood] - this.bpm) * 0.4; this.sixteenth = 60 / this.bpm / 6;
    this.len = this.mood === 'combat' && this.five ? 20 : 12;
    if (this.mood === 'resolve') this.resolve(); else this.compose(C[this.chap.ch[this.bar >> 1]!]!, this.bar, was !== this.mood);
    this.sort();
  }
  private chapter() {
    const m = this.mood, f = FORM[m === 'dead' ? 'explore' : m] ?? 'A', i = this.pos[m] ?? 0; this.pos[m] = i + 1; this.chap = CH[f[i % f.length]!]!; this.phrase = i; this.dress();
  }
  /** Choose who plays what for this stretch. */
  private dress() {
    const m = this.mood, i = this.phrase, r = this.r; this.five = m === 'combat' && i % 4 === 2; this.beat = r.int(0, 3);
    this.melody = m === 'title' ? (['flute', 'glass', 'flute', 'horn'] as const)[i % 4]! : m === 'explore' ? (['flute', 'none', 'glass', 'none', 'flute'] as const)[i % 5]! : m === 'tension' ? (['none', 'glass', 'none', 'bowl'] as const)[i % 4]! : m === 'combat' ? (['horn', 'none', 'flute', 'horn', 'glass'] as const)[i % 5]! : 'none';
  }
  /** Nearest pitch of a pool degree inside a register. */
  private near(ch: Chord, deg: number, lo: number): number { const pc = ch.pool[((deg % 5) + 5) % 5]!; return lo + ((pc - lo) % 12 + 12) % 12; }

  private compose(ch: Chord, bar: number, fresh: boolean) {
    const m = this.mood, r = this.r, L = this.len, combat = m === 'combat', tense = m === 'tension', first = !(bar & 1) || fresh, two = L * (bar & 1 ? 1 : 2), warm = this.heat, arc = combat ? 1 : [0.7, 0.75, 0.85, 0.95, 1.15, 1.1, 0.9, 0.7][bar]!;   // quiet music breathes over eight bars
    // ---- ground: bows, one note per chord, always overlapping
    if (first) {
      const hold = two + 3; this.ev(0, 'low', 'bow', ch.bass, combat ? 0.7 : 0.85 * arc, hold, m === 'title' ? 1.4 : combat ? 0.12 : 0.9, 1.4, -0.1);
      if (ch.bass > 40 && !combat) this.ev(0, 'low', 'bow', ch.bass - 12, 0.5 * arc, hold, 1.2, 1.4, 0.1);
      if (!tense) this.ev(1, 'low', 'bow', ch.bass + 7, 0.42 * arc, hold, 1.6, 1.5, 0.35);
    }
    // ---- voices: swell in for alternate chords when exploring, stand their ground in a fight
    const sing = m === 'title' ? bar >= 4 || this.phrase > 0 : m === 'explore' ? this.phrase % 3 !== 0 || bar >= 4 : m === 'tension' ? bar >= 4 : m === 'combat';
    if (first && sing) ch.pad.forEach((n, i) => { if (combat && (n - ch.bass === 13 || (i === 0 && ch.pad.some(q => Math.abs(q - n - 12) < 2)))) return;   // under drums and blows a low semitone is only mud; the tune keeps the tension
      if (m === 'explore' && this.phrase % 2 && i === 3) return; this.ev(i * 0.2, 'pad', 'choir', combat && i === 0 ? n + 12 : n, (combat ? 0.85 : (tense ? 0.45 : 0.64) * arc) * (i === 3 ? 0.75 : 1), two + 2, combat ? 0.35 : 1.5, combat ? 0.7 : 1.7, [-0.4, 0.4, -0.15, 0.2][i]!); });
    // ---- struck pots
    if (m === 'title' || m === 'dead') {
      const arp = m === 'dead' ? '0...........' : ['0.2.1.3.4.3.', '0.1.2.4.3.2.', '0..2.1..3.2.'][this.phrase % 3]!;
      for (let i = 0; i < 12; i++) if (arp[i] !== '.' && (m === 'title' ? this.phrase || bar > 1 || i === 0 : bar % 2 === 0)) { const d = +arp[i]!, n = this.near(ch, d, d > 2 ? 69 : 57); this.ev(i, 'idio', m === 'dead' ? 'glass' : 'bowl', m === 'dead' ? n + 12 : n, (i ? 0.4 : 0.6) * (m === 'dead' ? 0.6 : 1), 24, 0, 0.5, d * 0.28 - 0.5); }
    } else if (m === 'explore') {
      const c = r.pick(CELLS); for (let i = 0; i < c.length; i++) if (c[i] !== '.') { this.walk += r.pick([-2, -1, -1, 1, 1, 2]); this.walk = Math.max(-3, Math.min(6, this.walk)); const n = this.near(ch, this.walk, this.walk > 3 ? 74 : this.walk < 0 ? 50 : 62); const gl = r.chance(0.25); this.ev(i, 'idio', gl ? 'glass' : 'bowl', gl && n < 62 ? n + 12 : n, r.range(0.35, 0.75), 24, 0, 0.5, r.range(-0.6, 0.6)); if (r.chance(0.18)) this.ev(i + 1.1, 'idio', 'bowl', this.near(ch, this.walk + 1, 74), 0.3, 24, 0, 0.5, r.range(-0.6, 0.6)); }
    }
    if (tense || combat) {
      const p = L === 20 ? '0.2.1.3.2.1.0.2.3.4.' : PLUCK[(this.phrase + (bar >> 2)) % PLUCK.length]!; for (let i = 0; i < L; i++) if (p[i] !== '.' && (tense || !(this.phrase & 1) || bar > 3)) { const d = +p[i]!; this.ev(i, 'idio', 'pluck', this.near(ch, d, d > 2 ? 74 : 62), (i ? 0.42 : 0.6) * (tense ? 0.8 : 0.9), 10, 0, 0.2, d * 0.25 - 0.5); }
      // bowed sixteenths: chord root, fifth and a neighbour, never the same bar twice
      const o = combat ? (L === 20 ? OST5[bar >> 2]! : OST[(this.phrase + (bar >> 1)) % OST.length]!) : '0.....0...0.', b = ch.bass < 40 ? ch.bass + 12 : ch.bass, up = [0, 7, 12, r.pick([13, 10, 15])];
      for (let i = 0; i < L; i++) if (o[i] && o[i] !== '.') { const d = +o[i]!, acc = i % 6 === 0 || (L === 20 && i > 11 && i % 4 === 0); this.ev(i, 'ost', 'spic', this.fit(ch, b + up[d]!), (acc ? 0.95 : 0.55 + 0.12 * d) * (combat ? 1 : 0.72), 3.4, 0, 0.05, d * 0.15 - 0.2); }
    }
    // ---- drums
    if (combat) {
      const fill = bar === 7 || (bar === 3 && r.chance(0.5)); this.kit(fill && L === 12 ? FILL : L === 20 ? BEATS5[(this.beat + (bar >> 2)) % 2]! : BEATS[(this.beat + (bar >> 2)) % 4]!, 0.74 + 0.26 * warm);
      if (fresh) { this.ev(0, 'perc', 'boom', 60, 1); this.ev(0, 'perc', 'gong', 38, 0.8, 60); }
      if (first && (bar % 4 === 0 || fresh)) { this.ev(0, 'brass', 'horn', this.fit(ch, ch.bass < 41 ? ch.bass + 12 : ch.bass), 0.8, L * 1.4, 0.05, 0.6, -0.25); this.ev(0, 'brass', 'horn', ch.pad.some(q => Math.abs(q - ch.bass - 19) === 1) ? ch.bass + 24 : ch.bass + 19, 0.55, L * 1.4, 0.05, 0.6, 0.25); }
    } else if (tense) this.kit(TENSE[(this.beat + (bar >> 1)) % 3]!, 0.95 + 0.4 * warm);
    else if (bar === 0) { this.ev(0, 'perc', 'gong', 38, m === 'title' ? 0.6 : 0.36, 80); if (m === 'title') this.ev(0, 'perc', 'boom', 60, 0.5); }
    else if (m === 'explore' && bar === 5) { this.ev(9, 'perc', 'udu', 60, 0.3); this.ev(11, 'perc', 'udu', 60, 0.42); }
    // ---- the tune
    if (this.melody !== 'none' && m !== 'dead') for (const [b, s, d, n] of this.chap.tune) if (b === bar) {
      const w = L === 20 ? (s < 6 ? s * 2 : 12 + Math.round((s - 6) * 4 / 3)) : s, long = L === 20 ? d * 1.7 : d, g = this.melody;
      if (g === 'flute') this.ev(w, 'lead', 'flute', combat ? n + 12 > 84 ? n : n + 12 : n, combat ? 1 : 0.8, long, s ? 0.05 : 0.09, 0.22, 0.1);
      else if (g === 'horn') { this.ev(w, 'brass', 'horn', n - 12, combat ? 1 : 0.5, long, 0.04, 0.3, -0.15); if (combat && this.phrase > 2) this.ev(w, 'brass', 'horn', n - 12 > 58 ? n - 24 : n - 12, 0.4, long, 0.04, 0.3, 0.3); }
      else { const q = g === 'bowl' && n > 76 ? n : n + 12; this.ev(w, 'lead', g, q, 0.85, long + 1, 0, 0.9, 0.15); if (g === 'glass' && d > 5) this.ev(w + 3, 'lead', 'glass', q, 0.28, long, 0, 0.9, -0.5); }   // glass answers itself
    }
    // The theme's head, far away, at the end of quiet stretches without a tune
    if ((m === 'explore' || m === 'dead') && this.melody === 'none' && bar === 6 && (ch === C.Dm || ch === C.Bb || ch === C.Gm)) [74, 81, 82, 77, 76].forEach((n, i) => this.ev([0, 3, 5, 6, 9][i]!, 'lead', 'glass', n, 0.42 - i * 0.03, [4, 3, 2, 4, 14][i]!, 0, 1.1, 0.5 - i * 0.2));
  }
  /** Moves a passing note onto the chord's colours when it would grind against them. */
  private fit(ch: Chord, n: number): number { const pc = n % 12; if (ch.pool.includes(pc)) return n; return ch.pool.includes((pc + 11) % 12) ? n - 1 : ch.pool.includes((pc + 1) % 12) ? n + 1 : n; }

  /** The only place the theme comes home: Bb, C, then D major. Five bars. */
  private resolve() {
    const b = this.bar, ch = [C.Bb!, C.C6!, C.D!, C.D!, C.D!][b]!, hold = b === 2 ? 40 : 14;
    if (b < 3) {
      this.ev(0, 'low', 'bow', ch.bass, 0.85, hold, 0.2, 2.2, 0); this.ev(0, 'low', 'bow', ch.bass + 7, 0.45, hold, 0.4, 2.2, 0.3);
      ch.pad.forEach((n, i) => this.ev(0, 'pad', 'choir', n, 0.8, hold, b === 2 ? 0.5 : 0.35, b === 2 ? 2.8 : 0.9, i * 0.25 - 0.4));
      this.ev(0, 'perc', 'boom', 60, b === 2 ? 0.9 : 0.6); if (b === 2) this.ev(0, 'perc', 'gong', 38, 0.7, 90); this.ev(0, 'brass', 'horn', ch.bass + 12, 0.5, b === 2 ? 22 : 11, 0.1, 1, -0.2);
    }
    const T: Tune = [[0, 0, 6, 74], [0, 6, 4, 81], [0, 10, 2, 82], [1, 0, 6, 79], [1, 6, 6, 76], [2, 0, 6, 78], [2, 6, 6, 76], [3, 0, 18, 74]];
    for (const [tb, s, d, n] of T) if (tb === b) { this.ev(s, 'lead', 'flute', n, 0.95, d, 0.05, d > 12 ? 0.9 : 0.22, 0.05); this.ev(s, 'lead', 'glass', n + 12 > 95 ? n : n + 12, 0.45, d + 1, 0, 1, -0.3); }
    if (b >= 2) [62, 69, 76, 78, 81, 86].forEach((n, i) => { if (b === 2 || i % 2) this.ev(1 + i * 2 - (b === 2 ? 1 : 0), 'idio', 'bowl', n, 0.5 - i * 0.05 - (b - 2) * 0.12, 30, 0, 0.6, i * 0.2 - 0.5); });
    else [0, 1, 2, 3].forEach(i => this.ev(i * 3, 'idio', 'bowl', this.near(ch, [0, 2, 1, 3][i]!, 62), 0.5, 24, 0, 0.5, i * 0.3 - 0.45));
  }
}
