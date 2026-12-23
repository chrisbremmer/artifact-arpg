// Pure signal building blocks. No Web Audio here, so the same code bakes in a worker, on the main thread or in Node for measuring.
import { Rng } from '../core/rng.ts';
export const SR = 48000;
export type Sig = Float32Array;
/** Breakpoints as a flat list: t0, v0, t1, v1, ... */
export type Pts = readonly number[];
/** One resonance: frequency (Hz), amplitude, time to fall 60 dB (s). */
export type Mode = [f: number, a: number, t60: number];

export const sig = (sec: number, sr = SR): Sig => new Float32Array(Math.ceil(sec * sr));
export const db = (d: number) => 10 ** (d / 20);
export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

export function at(p: Pts, t: number): number {
  const n = p.length;
  if (t <= p[0]!) return p[1]!;
  for (let i = 2; i < n; i += 2) if (t < p[i]!) { const u = (t - p[i - 2]!) / (p[i]! - p[i - 2]!); return p[i - 1]! + (p[i + 1]! - p[i - 1]!) * u; }
  return p[n - 1]!;
}
/** Same, but moves evenly in pitch. For frequencies. */
export function atLog(p: Pts, t: number): number {
  const n = p.length;
  if (t <= p[0]!) return p[1]!;
  for (let i = 2; i < n; i += 2) if (t < p[i]!) { const u = (t - p[i - 2]!) / (p[i]! - p[i - 2]!); return p[i - 1]! * (p[i + 1]! / p[i - 1]!) ** u; }
  return p[n - 1]!;
}

/** Strikes a set of resonances. Each is a two-pole recursion, so a mode costs two multiplies per sample. */
export function strike(out: Sig, t0: number, gain: number, modes: readonly Mode[], sr = SR): void {
  const s0 = Math.max(0, Math.round(t0 * sr));
  for (const [f, a, t60] of modes) {
    if (f > sr * 0.46 || f < 10) continue;
    const g = a * gain; if (Math.abs(g) < 1e-5) continue;
    const w = 2 * Math.PI * f / sr, r = Math.exp(-6.908 / (t60 * sr)), k = 2 * r * Math.cos(w), r2 = r * r;
    const n = Math.min(out.length, s0 + Math.ceil(t60 * sr * Math.max(0.2, 1 + Math.log10(Math.abs(g)) / 3)));   // stop near -60 dB absolute
    let y1 = 0, y2 = -g * Math.sin(w) / r;   // sine phase: starts from zero, no click
    for (let i = s0; i < n; i++) { const y = k * y1 - r2 * y2; out[i]! += y; y2 = y1; y1 = y; }
  }
}

/** Topology-preserving state variable filter: stable under fast sweeps. */
export class Svf {
  a = 0; b = 0; g = 0; k = 0; d = 0; lp = 0; bp = 0; hp = 0; sr: number;
  constructor(f: number, q: number, sr = SR) { this.sr = sr; this.set(f, q); }
  set(f: number, q: number) { this.g = Math.tan(Math.PI * Math.min(f, this.sr * 0.47) / this.sr); this.k = 1 / q; this.d = 1 / (1 + this.g * (this.g + this.k)); }
  run(x: number): void {
    const v1 = (this.a + this.g * (x - this.b)) * this.d, v2 = this.b + this.g * v1;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
    this.bp = v1 * this.k; this.lp = v2; this.hp = x - this.k * v1 - v2;
  }
}
export function filter(x: Sig, type: 'lp' | 'bp' | 'hp', f: number, q = 0.707, sr = SR): Sig {
  const s = new Svf(f, q, sr); for (let i = 0; i < x.length; i++) { s.run(x[i]!); x[i] = s[type]; } return x;
}

export interface NoiseOpts { type?: 'lp' | 'bp' | 'hp'; f: Pts; q?: number; amp: Pts; /** Turbulence: random slow gain, 0..1, and its rate in Hz. */ rough?: number; rate?: number }
/** Noise through a swept filter with a swept gain: air, fire, water, dust. */
export function noise(out: Sig, r: Rng, t0: number, dur: number, o: NoiseOpts, sr = SR): void {
  const s0 = Math.max(0, Math.round(t0 * sr)), n = Math.min(out.length - s0, Math.round(dur * sr)), type = o.type ?? 'bp', q = o.q ?? 1;
  const f = new Svf(atLog(o.f, 0), q, sr), H = 32, rough = o.rough ?? 0, step = (o.rate ?? 30) * H / sr;
  let seed = (r.next() * 4294967296) | 1, g = at(o.amp, 0), ph = 1, ra = 1, rb = 1;
  for (let i = 0; i < n; i += H) {
    const t = (i + H) / sr; f.set(atLog(o.f, t), q);
    if ((ph += step) >= 1) { ph %= 1; ra = rb; rb = r.next(); }
    const u = ph * ph * (3 - 2 * ph), g1 = at(o.amp, t) * (1 - rough + rough * 1.6 * (ra + (rb - ra) * u)), dg = (g1 - g) / H;
    for (let j = 0, e = Math.min(H, n - i); j < e; j++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      f.run(seed / 2147483648); g += dg; out[s0 + i + j]! += f[type] * g;
    }
    g = g1;
  }
}
/** Sine with swept pitch and gain. drive > 0 adds harmonics so sub weight survives small speakers. */
export function tone(out: Sig, t0: number, dur: number, f: Pts, amp: Pts, drive = 0, sr = SR): void {
  const s0 = Math.max(0, Math.round(t0 * sr)), n = Math.min(out.length - s0, Math.round(dur * sr)), k = drive ? 1 / Math.tanh(drive) : 1;
  let ph = 0, w = 0, g = 0;
  for (let i = 0; i < n; i++) {
    if (!(i & 15)) { w = 2 * Math.PI * atLog(f, i / sr) / sr; g = at(amp, i / sr); }
    ph += w; const s = Math.sin(ph); out[s0 + i]! += g * (drive ? Math.tanh(s * drive) * k : s);
  }
}
/** Thump: pitch falls exponentially from f0 to f1. */
export function thump(out: Sig, t0: number, f0: number, f1: number, fall: number, t60: number, gain: number, drive = 0, sr = SR): void {
  const s0 = Math.round(t0 * sr), n = Math.min(out.length - s0, Math.ceil(t60 * 1.1 * sr)), kd = Math.exp(-6.908 / (t60 * sr)), kf = Math.exp(-1 / (fall * sr)), k = drive ? 1 / Math.tanh(drive) : 1;
  let ph = 0, e = gain, d = f0 - f1; const atk = 0.0015 * sr;
  for (let i = 0; i < n; i++) { ph += 2 * Math.PI * (f1 + d) / sr; d *= kf; e *= kd; const s = Math.sin(ph), g = i < atk ? i / atk : 1; out[s0 + i]! += e * g * (drive ? Math.tanh(s * drive) * k : s); }
}
/** A bubble: a sine whose pitch rises as it nears the surface. Many of them are water. */
export function bubble(out: Sig, t0: number, f: number, rise: number, t60: number, gain: number, sr = SR): void {
  const s0 = Math.round(t0 * sr), n = Math.min(out.length - s0, Math.ceil(t60 * sr)), kd = Math.exp(-6.908 / (t60 * sr)), atk = 0.002 * sr;
  let ph = 0, e = gain;
  for (let i = 0; i < n; i++) { ph += 2 * Math.PI * f * (1 + rise * i / n) / sr; e *= kd; out[s0 + i]! += Math.sin(ph) * e * (i < atk ? i / atk : 1); }
}
/** Band-limited sawtooth step (PolyBLEP). ph in 0..1, dt = f/sr. */
export function saw(ph: number, dt: number): number {
  let v = 2 * ph - 1;
  if (ph < dt) { const t = ph / dt; v -= t + t - t * t - 1; } else if (ph > 1 - dt) { const t = (ph - 1) / dt; v -= t * t + t + t + 1; }
  return v;
}

// ---------- Ceramics ----------
export interface Clay {
  f: number;          // lowest mode, Hz
  n?: number;         // mode count
  ring?: number;      // t60 of the lowest mode, s
  damp?: number;      // higher = highs die sooner (earthenware 1.3, porcelain 0.5)
  hard?: number;      // contact hardness: roll-off frequency of the strike, Hz
  shell?: number;     // 1 = bowl or jar (even flexural series, split pairs), 0 = flat shard (irregular)
  split?: number;     // asymmetry: relative detune of mode pairs. This is what makes pots shimmer.
}
const PLATE = [1, 1.73, 2.33, 3.91, 4.11, 6.3, 6.71, 8.6, 9.9, 12.1], SHELL = [1, 2.57, 4.71, 7.42, 10.6, 14.2, 18.4];
/** Resonances of a fired pot or shard, a little different every call. */
export function clay(r: Rng, c: Clay): Mode[] {
  const { f, n = 7, ring = 0.3, damp = 1, hard = 5000, shell = 1, split = 0.012 } = c, out: Mode[] = [];
  const R = shell ? SHELL : PLATE, wob = shell ? 0.035 : 0.09;
  for (let i = 0; i < n && i < R.length; i++) {
    const fi = f * (i ? R[i]! * r.range(1 - wob, 1 + wob) : 1), a = (i ? r.range(0.35, 1) : 0.9) * Math.exp(-fi / hard) / (1 + i * 0.12), t = ring / (1 + damp * (fi / f - 1) * 0.35) * r.range(0.75, 1.25);
    if (shell && i < 5) { const s = split * r.range(0.4, 1.2); out.push([fi * (1 - s), a * 0.6, t], [fi * (1 + s), -a * r.range(0.3, 0.6), t * r.range(0.8, 1.1)]); } else out.push([fi, a, t]);
  }
  return out;
}
/** The first two milliseconds of a hard contact: what makes a hit feel solid. */
export function tick(out: Sig, r: Rng, t0: number, f: number, ms: number, gain: number, sr = SR): void {
  noise(out, r, t0, ms * 0.004, { type: 'bp', f: [0, f, ms * 0.004, f * 0.6], q: 0.8, amp: [0, gain, ms * 0.001, gain * 0.35, ms * 0.004, 0] }, sr);
}

// ---------- Finishing ----------
/** Loudest 50 ms in dB, weighted towards what small speakers reproduce (K shelf, lows off below 110 Hz). Sounds are balanced on this, not on peak. */
export function loudness(ch: readonly Sig[], sr = SR, win = 0.05): number {
  const W = Math.round(win * sr), hop = W >> 1, bins = new Float64Array(Math.ceil(ch[0]!.length / hop) + 2);
  for (const x of ch) {
    const hp = new Svf(110, 0.6, sr), sh = new Svf(1700, 0.71, sr);
    for (let i = 0; i < x.length; i++) { hp.run(x[i]!); sh.run(hp.hp); const y = hp.hp + 0.585 * sh.hp; bins[(i / hop) | 0]! += y * y; }
  }
  let m = 1e-12; for (let i = 0; i < bins.length - 1; i++) m = Math.max(m, bins[i]! + bins[i + 1]!);
  return 10 * Math.log10(m / Math.min(W, ch[0]!.length) / ch.length);
}
export function drive(x: Sig, amt: number): Sig { const k = 1 / Math.tanh(amt); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i]! * amt) * k; return x; }
/** DC removal, click-free ends, loudness target, soft ceiling. */
export function finish(ch: Sig[], target: number, o: { sr?: number; hp?: number; tail?: number; head?: number } = {}): Sig[] {
  const sr = o.sr ?? SR, tail = (o.tail ?? 0.03) * sr, head = (o.head ?? 0.0003) * sr;
  for (const x of ch) { filter(x, 'hp', o.hp ?? 24, 0.6, sr); const n = x.length; for (let i = 0; i < head; i++) x[i]! *= i / head; for (let i = 0; i < tail && i < n; i++) x[n - 1 - i]! *= i / tail; }
  const g = db(target - loudness(ch, sr));
  for (const x of ch) for (let i = 0; i < x.length; i++) { const v = x[i]! * g, a = Math.abs(v); x[i] = a < 0.6 ? v : Math.sign(v) * (0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36)); }
  return ch;
}
/** Constant-power placement of a mono event into a stereo pair. */
export const panL = (p: number) => Math.cos((p + 1) * Math.PI / 4), panR = (p: number) => Math.sin((p + 1) * Math.PI / 4);
/** Makes a buffer loop without a seam: the end is folded over the start with equal power. */
export function loopFold(ch: Sig[], fold: number, sr = SR): Sig[] {
  const f = Math.round(fold * sr);
  return ch.map(x => { const n = x.length - f, y = x.slice(0, n); for (let i = 0; i < f; i++) { const u = i / f * Math.PI / 2; y[i] = x[i]! * Math.sin(u) + x[n + i]! * Math.cos(u); } return y; });
}
export function reverse(x: Sig): Sig { return x.reverse(); }

/** Stone cistern impulse: discrete early reflections off near walls, then a dense tail whose highs die first. */
export function cistern(seed: number, rt: number, bright: number, sr = SR, early = 1): Sig[] {
  const r = new Rng(seed), n = Math.ceil(rt * 1.15 * sr), out = [new Float32Array(n), new Float32Array(n)];
  for (const x of out) {
    // Tail: four noise bands with their own decay times.
    const bands: [number, number, number][] = [[180, 0.9, 1.1], [600, 1, 1], [2000, 0.62 * bright, 0.62], [5200, 0.34 * bright, 0.32]];
    for (const [f, a, k] of bands) {
      const s = new Svf(f, 0.6, sr), d = Math.exp(-6.908 / (rt * k * sr)), pre = Math.round(0.018 * sr); let e = a, sd = (r.next() * 4294967296) | 1;
      for (let i = pre; i < n; i++) { sd ^= sd << 13; sd ^= sd >>> 17; sd ^= sd << 5; s.run(sd / 2147483648); e *= d; const on = Math.min(1, (i - pre) / (0.05 * sr)); x[i]! += s.bp * e * on; }
    }
    // Early: about 14 taps between 7 and 90 ms, each a short dark blip, denser with time.
    for (let k = 0; k < 14; k++) {
      const t = 0.007 + 0.085 * ((k + r.next() * 0.9) / 14) ** 1.25, g = early * r.range(0.6, 1.3) * 2.6 * Math.exp(-t * 16) * (r.chance(0.5) ? 1 : -1), i0 = Math.round(t * sr), a = Math.exp(-2 * Math.PI * r.range(1800, 5200) / sr);
      for (let i = 0, y = 1 - a; i < 200 && i0 + i < n; i++) { x[i0 + i]! += g * y * 3; y *= a; }
    }
    filter(x, 'hp', 90, 0.6, sr);
    let e = 0; for (const v of x) e += v * v; const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) x[i]! *= g;   // unit energy
  }
  return out;
}
