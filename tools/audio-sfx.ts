// Bakes effects in Node and measures them. node --experimental-strip-types tools/audio-sfx.ts [name,name] [--png]
import { SFX, renderSfx } from '../src/audio/sfx.ts';
import { SR } from '../src/audio/dsp.ts';
import { wav, stats, spectro } from './audio-lib.ts';
const pick = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2].split(',') : Object.keys(SFX);
let total = 0, sec = 0;
console.log('name          n   ms  dur  peak crest cent  start>end centroid        bands <60 120 250 500 1k 2k 4k 8k 20k');
for (const k of pick) {
  const s = SFX[k]!, sr = s.sr ?? SR, t0 = performance.now(), v = Array.from({ length: s.n }, (_, i) => renderSfx(k, i)), ms = (performance.now() - t0) / s.n; total += ms * s.n;
  sec += v.reduce((a, c) => a + c[0]!.length * c.length, 0) / SR; const st = v.map(c => stats(c, sr)), a = st[0]!, n = a.cen.length, q = [0.05, 0.3, 0.6, 0.9].map(u => Math.round(a.cen[Math.floor(u * n)]!));
  console.log(k.padEnd(12), String(s.n).padStart(2), ms.toFixed(0).padStart(4), a.dur.toFixed(2), String(Math.max(...st.map(x => x.peak))).padStart(5), String(a.crest).padStart(5), String(a.centroid).padStart(5), q.join('>').padEnd(22), a.bands.join(' '), a.dc > 2e-3 ? 'DC ' + a.dc : '', !s.loop && a.ends > 0.002 ? 'ENDS ' + a.ends : '');
  wav(`shots/audio/sfx/${k}.wav`, v[0]!, sr); if (process.argv.includes('--png')) spectro(`shots/audio/sfx/${k}.png`, v.slice(0, 3), sr);
}
console.log('bake ms', total.toFixed(0), 'mono-seconds', sec.toFixed(0), 'MB', (sec * SR * 4 / 1e6).toFixed(0));
// --sheet a,b,c: first variation of each side by side.
const si = process.argv.indexOf('--sheet'); if (si > 0) { const n = process.argv[si + 1]!.split(','); spectro('shots/audio/sheet.png', n.map(k => { const c = renderSfx(k, 0), sr = SFX[k]!.sr ?? SR; return c.map(x => x.slice(0, sr * 2.4)); }), SR, 1500, 420); }
