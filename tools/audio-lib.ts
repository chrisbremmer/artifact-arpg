// Measuring helpers for sound: WAV writer, FFT, spectrogram PNG, loudness and spectral statistics.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { Svf, type Sig } from '../src/audio/dsp.ts';
const put = (p: string, b: Buffer) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, b); };
export function wav(path: string, ch: Sig[], sr: number) {
  const n = ch[0]!.length, c = ch.length, b = Buffer.alloc(44 + n * c * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40);
  for (let i = 0, o = 44; i < n; i++) for (const x of ch) { b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i]! * 32767))), o); o += 2; } put(path, b);
}
export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j]!, re[i]!]; [im[i], im[j]] = [im[j]!, im[i]!]; } }
  for (let l = 2; l <= n; l <<= 1) { const a = -2 * Math.PI / l, wr = Math.cos(a), wi = Math.sin(a), h = l >> 1; for (let i = 0; i < n; i += l) { let cr = 1, ci = 0; for (let k = i; k < i + h; k++) { const tr = re[k + h]! * cr - im[k + h]! * ci, ti = re[k + h]! * ci + im[k + h]! * cr; re[k + h] = re[k]! - tr; im[k + h] = im[k]! - ti; re[k]! += tr; im[k]! += ti; const q = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = q; } } }
}
export const mono = (ch: Sig[]) => { const o = new Float32Array(ch[0]!.length); for (const x of ch) for (let i = 0; i < o.length; i++) o[i]! += x[i]! / ch.length; return o; };
/** Power spectra per hop. */
export function stft(x: Sig, N = 2048, hop = 512): Float64Array[] {
  const out: Float64Array[] = [], w = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  for (let s = 0; s < Math.max(1, x.length - N / 2); s += hop) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (x[s + i] ?? 0) * w[i]!; fft(re, im); const p = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) p[i] = (re[i]! ** 2 + im[i]! ** 2) / (N * N * 0.0625 * 0.375 * 16); out.push(p); }
  return out;
}
const dB = (p: number) => 10 * Math.log10(p + 1e-14);
export function lufs(ch: Sig[], sr: number, win = 0.4): { integrated: number; short: number[] } {
  const hop = Math.round(sr * win / 4), n = Math.ceil(ch[0]!.length / hop), e = new Float64Array(n);
  for (const x of ch) { const hp = new Svf(38, 0.5, sr), sh = new Svf(1700, 0.71, sr); for (let i = 0; i < x.length; i++) { hp.run(x[i]!); sh.run(hp.hp); const y = hp.hp + 0.585 * sh.hp; e[(i / hop) | 0]! += y * y / hop; } }
  const b: number[] = []; for (let i = 0; i + 4 <= n; i++) b.push((e[i]! + e[i + 1]! + e[i + 2]! + e[i + 3]!) / 4); if (!b.length) b.push(e.reduce((a, c) => a + c, 0) / n);
  const g = (t: number) => { const k = b.filter(v => dB(v) - 0.69 > t); return k.length ? k.reduce((a, c) => a + c, 0) / k.length : 1e-14; };
  return { integrated: dB(g(dB(g(-70)) - 0.69 - 10)) - 0.69, short: b.map(v => dB(v) - 0.69) };
}
export function stats(ch: Sig[], sr: number) {
  let peak = 0, dc = 0, rms = 0, click = 0; const m = mono(ch);
  for (const x of ch) { let s = 0; for (let i = 0; i < x.length; i++) { const v = x[i]!; if (!Number.isFinite(v)) throw new Error('non-finite sample'); peak = Math.max(peak, Math.abs(v)); s += v; rms += v * v; } dc = Math.max(dc, Math.abs(s / x.length)); click = Math.max(click, Math.abs(x[0]!), Math.abs(x[x.length - 1]!)); }
  rms = Math.sqrt(rms / ch.length / m.length);
  const S = stft(m, 2048, 512), cen = S.map(p => { let a = 0, b = 0; for (let i = 1; i < p.length; i++) { a += p[i]! * i; b += p[i]!; } return b > 1e-12 ? a / b * sr / 2048 : 0; });
  const tot = new Float64Array(1024); for (const p of S) for (let i = 0; i < 1024; i++) tot[i]! += p[i]!;
  const edges = [0, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 20000], sum = tot.reduce((a, b) => a + b, 0), bands = edges.slice(1).map((e, k) => { let s = 0; for (let i = 0; i < 1024; i++) { const f = i * sr / 2048; if (f >= edges[k]! && f < e) s += tot[i]!; } return Math.round(dB(s / sum)); });
  let a = 0; for (let i = 0; i < 1024; i++) a += tot[i]! * i * sr / 2048;
  return { dur: +(m.length / sr).toFixed(2), peak: +(20 * Math.log10(peak + 1e-9)).toFixed(1), rms: +(20 * Math.log10(rms + 1e-9)).toFixed(1), crest: +(20 * Math.log10(peak / rms)).toFixed(1), dc: +dc.toExponential(1), ends: +click.toFixed(4), centroid: Math.round(a / sum), cen, bands };
}
const crc = (() => { const t = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; }); return (b: Buffer) => { let c = 0xffffffff; for (const v of b) c = t[(c ^ v) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
export function png(path: string, w: number, h: number, rgb: Uint8Array) {
  const raw = Buffer.alloc(h * (w * 3 + 1)); for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  const ch = (t: string, d: Buffer) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
  put(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', deflateSync(raw)), ch('IEND', Buffer.alloc(0))]));
}
/** Log-frequency (40 Hz to 16 kHz) spectrogram, 80 dB range, waveform strip below. Several sounds side by side. */
export function spectro(path: string, sounds: Sig[][], sr: number, W = 1200, H = 420) {
  const w = Math.floor(W / sounds.length), wave = 80, rgb = new Uint8Array(W * (H + wave) * 3);
  const px = (x: number, y: number, r: number, g: number, b: number) => { const i = (y * W + x) * 3; rgb[i] = r; rgb[i + 1] = g; rgb[i + 2] = b; };
  sounds.forEach((ch, k) => {
    const m = mono(ch), N = m.length > sr * 8 ? 4096 : 2048, S = stft(m, N, Math.max(64, Math.floor(m.length / w)));
    for (let x = 0; x < w - 2; x++) {
      const p = S[Math.min(S.length - 1, Math.floor(x / w * S.length))]!;
      for (let y = 0; y < H; y++) { const f = 40 * 400 ** (1 - y / H), i = f / sr * N, a = Math.floor(i), v = p[a]! * (1 - i + a) + (p[a + 1] ?? 0) * (i - a), u = Math.max(0, Math.min(1, (dB(v) + 95) / 75)); px(k * w + x, y, 255 * Math.min(1, u * 1.8), 255 * Math.max(0, u * 1.7 - 0.6), 255 * Math.max(0, Math.min(1, u < 0.4 ? u * 1.6 : 1.1 - u * 1.2 + Math.max(0, u - 0.8) * 5))); }
      let lo = 0, hi = 0; for (let i = Math.floor(x / w * m.length); i < (x + 1) / w * m.length; i++) { lo = Math.min(lo, m[i]!); hi = Math.max(hi, m[i]!); }
      for (let y = Math.floor(wave / 2 - hi * wave / 2); y <= wave / 2 - lo * wave / 2; y++) px(k * w + x, H + Math.max(0, Math.min(wave - 1, y)), 230, 160, 80);
    }
    for (const f of [100, 1000, 10000]) { const y = Math.round(H * (1 - Math.log(f / 40) / Math.log(400))); for (let x = 0; x < w - 2; x += 6) px(k * w + x, y, 120, 160, 200); }
  });
  png(path, W, H + wave, rgb);
}
