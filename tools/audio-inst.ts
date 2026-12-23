// Bakes and measures the instruments. node --experimental-strip-types tools/audio-inst.ts [names]
import { INST, renderInst } from '../src/audio/instruments.ts';
import { SR } from '../src/audio/dsp.ts';
import { stats, spectro, wav } from './audio-lib.ts';
const names = process.argv[2]?.split(',') ?? Object.keys(INST), sheet: Float32Array[][] = []; let total = 0, mb = 0;
for (const k of names) {
  const s = INST[k]!, sr = s.sr ?? SR, t0 = performance.now(), all = s.keys.flatMap(m => Array.from({ length: s.n }, (_, v) => renderInst(k, m, v))), ms = performance.now() - t0; total += ms;
  mb += all.reduce((a, c) => a + c.length * c[0]!.length * 4, 0) / 1e6; const mid = all[all.length >> 1]!, a = stats(mid, sr); wav(`shots/audio/inst/${k}.wav`, mid, sr);
  console.log(k.padEnd(7), String(all.length).padStart(3), ms.toFixed(0).padStart(5) + 'ms', a.dur, 'peak', a.peak, 'crest', a.crest, 'cent', a.centroid, 'bands', a.bands.join(' '), a.dc > 2e-3 ? 'DC' : '', a.ends > 0.002 ? 'ENDS' : '');
  sheet.push(mid.map(x => { const n = Math.min(x.length, sr * 3), y = new Float32Array(Math.floor(n * 32000 / sr)); for (let i = 0; i < y.length; i++) y[i] = x[Math.floor(i * sr / 32000)]!; return y; }));
}
console.log('ms', total.toFixed(0), 'MB', mb.toFixed(0)); spectro('shots/audio/inst.png', sheet, 32000, 1600, 420);
