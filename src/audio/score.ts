// The score. Original music, composed here as data and arranged bar by bar, so it can change with the fight and never repeats exactly.
//
// Home is D on a five-note ceramic scale (D E F A Bb) with a restless bass under it. The theme is five notes: D A Bb F E.
// It rises a fifth, leans on the flat sixth, and falls to the second, which never quite resolves. Only clearing a room lets it end (F# E D).
import { Rng } from '../core/rng.ts';

export type Layer = 'low' | 'pad' | 'idio' | 'lead' | 'ost' | 'perc' | 'brass';
/** What the score asks for. Times in seconds on the audio clock. */
export interface Out { note(layer: Layer, inst: string, midi: number, vel: number, t: number, dur: number, atk: number, rel: number, pan: number): void }

import { STYLES, type Chapter, type Chord, type Kit, type Style, type Tune } from './styles.ts';
export type { Mood } from './styles.ts';
import type { Mood } from './styles.ts';
interface Ev { s: number; l: Layer; i: string; m: number; v: number; d: number; a: number; r: number; p: number }
const vel = (c: string) => (c.charCodeAt(0) - 48) / 9;

const HOME = STYLES.breakage!.chords;
export class Score {
  mood: Mood = 'off'; want: Mood = 'off'; heat = 0; bars = 0;
  private out: Out; private r: Rng; private t = 0; private step = 0; private len = 12; private sixteenth = 0.1; private bpm = 58;
  private evs: Ev[] = []; private at = 0;
  private pos: Partial<Record<Mood, number>> = {}; private bar = 0; private st: Style = STYLES.breakage!; private next: Style | null = null; /** 0..2: how far a boss fight has gone. Later phases play more, and faster. */ phase = 0; private chap: Chapter = STYLES.breakage!.chapters.A!; private five = false; private phrase = 0; private melody = 'none'; private beat = 0; private walk = 2; private dwell = 0; private first = true;
  constructor(out: Out, seed = 1) { this.out = out; this.r = new Rng(seed); }

  /** Whose music plays. It changes on a bar line; a new place starts its form from the top. */
  place(id: string) { const s = STYLES[id] ?? STYLES.breakage!; if (s === this.st) { this.next = null; return; } this.next = s; if (this.mood === 'off') this.settle(); }
  get styleId() { return (this.next ?? this.st).id; }
  private settle(): boolean { if (!this.next) return false; this.st = this.next; this.next = null; this.pos = {}; return true; }
  /** Ask for a mood. It takes over on a bar line; going up in intensity is led in by a fill. */
  to(m: Mood) {
    if (m === this.want) return; this.want = m;
    if (this.mood === 'off') return;
    if (m === 'resolve') { this.len = Math.min(this.len, Math.ceil((this.step + 1) / this.st.beat) * this.st.beat); return; }   // relief must not wait: cut to the next half bar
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
    const was = this.mood, moved = this.want !== 'resolve' && !(this.mood === 'resolve' && this.bar < 3) && this.settle(), st = this.st;
    if (this.want !== this.mood && !(this.mood === 'resolve' && this.bar < 3) && !(this.mood === 'combat' && this.want !== 'resolve' && this.dwell < 4)) {
      this.mood = this.want; this.dwell = 0; const keep = was !== 'off' && was !== 'title' && was !== 'dead' && was !== 'resolve' && this.mood !== 'resolve' && this.bar < 5 && !moved;   // finish the running progression if it has bars left
      if (keep) { this.bar++; this.dress(); } else { this.bar = 0; this.chapter(); }
      if (this.mood === 'combat') this.bpm = st.tempo.combat; if (this.mood === 'resolve') this.bpm = 66;
    } else if (moved) { this.bar = 0; this.chapter(); this.bpm = st.tempo[this.mood];
    } else if (++this.bar >= (this.mood === 'resolve' ? 5 : 8)) { this.bar = 0; if (this.mood === 'resolve') { this.mood = this.want = 'explore'; } this.chapter(); }
    if (this.first) { this.bar = 0; this.first = false; }
    this.bpm += (this.tempo() - this.bpm) * 0.4; this.sixteenth = 60 / this.bpm / (this.mood === 'resolve' ? 6 : st.beat);
    this.len = this.mood === 'resolve' ? 12 : this.mood === 'combat' && this.five ? 20 : st.bar;
    if (this.mood === 'resolve') this.resolve(); else this.compose(st.chords[this.chap.ch[this.bar >> 1]!]!, this.bar, was !== this.mood);
    this.sort();
  }
  private tempo() { return this.st.tempo[this.mood] * (this.mood === 'combat' ? 1 + 0.055 * this.phase : 1); }
  private chapter() {
    const m = this.mood, st = this.st, f = (st.phases && m === 'combat' ? st.phases[this.phase] : st.form[m === 'dead' ? 'explore' : m]) ?? 'A', i = this.pos[m] ?? 0; this.pos[m] = i + 1; this.chap = st.chapters[f[i % f.length]!]!; this.phrase = i; this.dress();
  }
  /** Choose who plays what for this stretch. */
  private dress() {
    const m = this.mood, i = this.phrase, r = this.r, st = this.st, t = st.tunes[m]; this.five = !!st.five && m === 'combat' && i % 4 === 2; this.beat = r.int(0, st.beats.length - 1);
    this.melody = t ? t[i % t.length]! : 'none'; if (st.phases && this.phase && this.melody === 'none') this.melody = t!.find(q => q !== 'none') ?? 'none';
  }
  /** Nearest pitch of a pool degree inside a register. */
  private near(ch: Chord, deg: number, lo: number): number { const pc = ch.pool[((deg % 5) + 5) % 5]!; return lo + ((pc - lo) % 12 + 12) % 12; }

  private compose(ch: Chord, bar: number, fresh: boolean) {
    const m = this.mood, r = this.r, L = this.len, st = this.st, B = st.beat, combat = m === 'combat', tense = m === 'tension', first = !(bar & 1) || fresh, two = L * (bar & 1 ? 1 : 2), warm = this.heat, arc = combat ? 1 : [0.7, 0.75, 0.85, 0.95, 1.15, 1.1, 0.9, 0.7][bar]!;   // quiet music breathes over eight bars
    // ---- ground: bows, one note per chord, always overlapping
    if (first) {
      const hold = two + 3; this.ev(0, 'low', st.low, ch.bass, combat ? 0.7 : 0.85 * arc, hold, m === 'title' ? 1.4 : combat ? 0.12 : 0.9, 1.4, -0.1);
      if (ch.bass > 40 && !combat) this.ev(0, 'low', st.low, ch.bass - 12, 0.5 * arc, hold, 1.2, 1.4, 0.1);
      if (!tense) this.ev(1, 'low', st.low, ch.bass + 7, 0.42 * arc, hold, 1.6, 1.5, 0.35);
    }
    // ---- voices: swell in for alternate chords when exploring, stand their ground in a fight
    const sing = m === 'title' ? bar >= 4 || this.phrase > 0 : m === 'explore' ? this.phrase % 3 !== 0 || bar >= 4 : m === 'tension' ? bar >= 4 : m === 'combat';
    if (first && sing) ch.pad.forEach((n, i) => { if (combat && (n - ch.bass === 13 || (i === 0 && ch.pad.some(q => Math.abs(q - n - 12) < 2)))) return;   // under drums and blows a low semitone is only mud; the tune keeps the tension
      if (m === 'explore' && this.phrase % 2 && i === 3) return; this.ev(i * 0.2, 'pad', st.pad, combat && i === 0 ? n + 12 : n, (combat ? 0.85 : (tense ? 0.45 : 0.64) * arc) * (i === 3 ? 0.75 : 1), two + 2, combat ? 0.35 : 1.5, combat ? 0.7 : 1.7, [-0.4, 0.4, -0.15, 0.2][i]!); });
    // ---- struck pots
    if (m === 'title' || m === 'dead') {
      const arp = m === 'dead' ? '0...........' : ['0.2.1.3.4.3.', '0.1.2.4.3.2.', '0..2.1..3.2.'][this.phrase % 3]!;
      for (let i = 0; i < L; i++) if (arp[i] && arp[i] !== '.' && (m === 'title' ? this.phrase || bar > 1 || i === 0 : bar % 2 === 0)) { const d = +arp[i]!, n = this.near(ch, d, d > 2 ? 69 : 57); this.ev(i, 'idio', m === 'dead' ? 'glass' : 'bowl', m === 'dead' ? n + 12 : n, (i ? 0.4 : 0.6) * (m === 'dead' ? 0.6 : 1), 24, 0, 0.5, d * 0.28 - 0.5); }
    } else if (m === 'explore') {
      const c = r.pick(st.cells); for (let i = 0; i < c.length; i++) if (c[i] !== '.') { this.walk += r.pick([-2, -1, -1, 1, 1, 2]); this.walk = Math.max(-3, Math.min(6, this.walk)); const n = this.near(ch, this.walk, this.walk > 3 ? 74 : this.walk < 0 ? 50 : 62); const gl = r.chance(0.25); this.ev(i, 'idio', gl ? st.arp[1] : st.arp[0], gl && n < 62 ? n + 12 : n, r.range(0.35, 0.75), 24, 0, 0.5, r.range(-0.6, 0.6)); if (r.chance(0.18)) this.ev(i + 1.1, 'idio', st.arp[0], this.near(ch, this.walk + 1, 74), 0.3, 24, 0, 0.5, r.range(-0.6, 0.6)); }
    }
    if (tense || combat) {
      const p = L === 20 ? '0.2.1.3.2.1.0.2.3.4.' : st.pluck[(this.phrase + (bar >> 2)) % st.pluck.length]!; for (let i = 0; i < L; i++) if (p[i] !== '.' && (tense || !(this.phrase & 1) || bar > 3)) { const d = +p[i]!; this.ev(i, 'idio', st.pluckBy, this.near(ch, d, d > 2 ? 74 : 62), (i ? 0.42 : 0.6) * (tense ? 0.8 : 0.9), 10, 0, 0.2, d * 0.25 - 0.5); }
      // bowed sixteenths: chord root, fifth and a neighbour, never the same bar twice
      const o = combat ? (L === 20 ? st.five!.ost[bar >> 2]! : st.ost[(this.phrase + (bar >> 1)) % st.ost.length]!) : st.ostTense, b = ch.bass < 40 ? ch.bass + 12 : ch.bass, up = [0, 7, 12, r.pick([13, 10, 15])];
      for (let i = 0; i < L; i++) if (o[i] && o[i] !== '.') { const d = +o[i]!, acc = i % B === 0 || (L === 20 && i > 11 && i % 4 === 0); this.ev(i, 'ost', 'spic', this.fit(ch, b + up[d]!), (acc ? 0.95 : 0.55 + 0.12 * d) * (combat ? 1 : 0.72), 3.4, 0, 0.05, d * 0.15 - 0.2); }
    }
    // ---- drums
    if (combat) {
      const fill = bar === 7 || (bar === 3 && r.chance(0.5)); this.kit(fill && L !== 20 ? st.fill : L === 20 && st.five ? st.five.beats[(this.beat + (bar >> 2)) % 2]! : st.beats[(this.beat + (bar >> 2)) % st.beats.length]!, 0.74 + 0.26 * warm); if (st.phases && this.phase && !fill) this.kit(st.more![this.phase - 1]!, 0.8 + 0.2 * warm);
      if (fresh) { this.ev(0, 'perc', 'boom', 60, 1); this.ev(0, 'perc', 'gong', 38, 0.8, 60); }
      if (first && (bar % 4 === 0 || fresh)) { this.ev(0, 'brass', 'horn', this.fit(ch, ch.bass < 41 ? ch.bass + 12 : ch.bass), 0.8, L * 1.4, 0.05, 0.6, -0.25); this.ev(0, 'brass', 'horn', ch.pad.some(q => Math.abs(q - ch.bass - 19) === 1) ? ch.bass + 24 : ch.bass + 19, 0.55, L * 1.4, 0.05, 0.6, 0.25); }
    } else if (tense) this.kit(st.tense[(this.beat + (bar >> 1)) % st.tense.length]!, 0.95 + 0.4 * warm);
    else if (bar === 0) { this.ev(0, 'perc', 'gong', 38, m === 'title' ? 0.6 : 0.36, 80); if (m === 'title') this.ev(0, 'perc', 'boom', 60, 0.5); }
    else if (m === 'explore' && bar === 5) { this.ev(L - 3, 'perc', st.murmur, 60, 0.3); this.ev(L - 1, 'perc', st.murmur, 60, 0.42); }
    // ---- the tune
    if (this.melody !== 'none' && m !== 'dead') for (const [b, s, d, n] of this.chap.tune) if (b === bar) {
      const w = L === 20 && st.five ? (s < 6 ? s * 2 : 12 + Math.round((s - 6) * 4 / 3)) : s, long = L === 20 && st.five ? d * 1.7 : d, g = this.melody;
      if (g === 'flute' || g === 'bottle' || g === 'reed') this.ev(w, 'lead', g, combat ? n + 12 > 84 ? n : n + 12 : n, combat ? 1 : 0.8, long, s ? 0.05 : 0.09, 0.22, 0.1);
      else if (g === 'horn') { this.ev(w, 'brass', 'horn', n - 12, combat ? 1 : 0.5, long, 0.04, 0.3, -0.15); if (combat && (this.phrase > 2 || this.phase > 1)) this.ev(w, 'brass', 'horn', n - 12 > 58 ? n - 24 : n - 12, 0.4, long, 0.04, 0.3, 0.3); }
      else { const q = g === 'bowl' && n > 76 ? n : n + 12; this.ev(w, 'lead', g, q, 0.85, long + 1, 0, 0.9, 0.15); if (g === 'glass' && d > 5) this.ev(w + 3, 'lead', 'glass', q, 0.28, long, 0, 0.9, -0.5); }   // glass answers itself
    }
    // The theme's head, far away, at the end of quiet stretches without a tune
    if ((m === 'explore' || m === 'dead') && this.melody === 'none' && bar === 6 && st.head.includes(this.chap.ch[3]!)) st.motif.forEach((n, i) => this.ev([0, 3, 5, 6, 9][i]!, 'lead', 'glass', n, 0.42 - i * 0.03, [4, 3, 2, 4, 14][i]!, 0, 1.1, 0.5 - i * 0.2));
  }
  /** Moves a passing note onto the chord's colours when it would grind against them. */
  private fit(ch: Chord, n: number): number { const pc = n % 12; if (ch.pool.includes(pc)) return n; return ch.pool.includes((pc + 11) % 12) ? n - 1 : ch.pool.includes((pc + 1) % 12) ? n + 1 : n; }

  /** The only place the theme comes home: Bb, C, then D major. Five bars. */
  private resolve() {
    const b = this.bar, ch = [HOME.Bb!, HOME.C6!, HOME.D!, HOME.D!, HOME.D!][b]!, hold = b === 2 ? 40 : 14;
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
