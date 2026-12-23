// Reads the score as notes: ranges, semitone clashes between sustained parts, bar-to-bar repetition. node --experimental-strip-types tools/audio-score.ts [style] [boss phase 0-2]
import { Score, type Mood } from '../src/audio/score.ts';
import { STYLES } from '../src/audio/styles.ts';
import { INST } from '../src/audio/instruments.ts';
interface N { l: string; i: string; m: number; v: number; t: number; d: number }
const id = process.argv[2] ?? 'breakage', boss = STYLES[id]!.phases;
for (const mood of (boss ? ['combat'] : ['title', 'explore', 'tension', 'combat', 'resolve', 'dead']) as Mood[]) {
  const ns: N[] = [], bars: number[] = [], s = new Score({ note: (l, i, m, v, t, d) => ns.push({ l, i, m, v, t, d }) }, 5); s.place(id); s.phase = +(process.argv[3] ?? 0); s.heat = 0.6; s.to(mood); let b = 0, len = mood === 'resolve' ? 10 : 300;
  for (let t = 0; t < len; t += 1 / 60) { s.tick(t, t + 0.22); if (s.bars !== b) { b = s.bars; bars.push(ns.length); } }
  let far = 0; for (const n of ns) { const k = INST[n.i]!; far = Math.max(far, k.keys[0] === 60 && k.keys.length === 1 ? 0 : Math.min(...k.keys.map(q => Math.abs(q - n.m)))); }
  const sus = ns.filter(n => ['low', 'pad', 'lead', 'brass'].includes(n.l)), clash = new Map<string, number>(); let tot = 0;
  for (let i = 0; i < sus.length; i++) for (let j = i + 1; j < sus.length; j++) { const a = sus[i]!, c = sus[j]!, o = Math.min(a.t + a.d, c.t + c.d) - Math.max(a.t, c.t); if (o < 0.3) continue; tot += o; const iv = Math.abs(a.m - c.m); if (iv === 1 || iv === 13) { const k = [a.l + a.m, c.l + c.m].sort().join('/'); clash.set(k, (clash.get(k) ?? 0) + o); } }
  const sig = new Set<string>(); bars.forEach((x, i) => sig.add(ns.slice(x, bars[i + 1] ?? ns.length).map(n => n.i + n.m).join()));
  console.log(mood.padEnd(8), 'notes/s', (ns.length / len).toFixed(1), 'max repitch', far, 'bars', bars.length, 'distinct', sig.size, 'clash s', [...clash].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => k + ':' + v.toFixed(1)).join(' '), 'of', tot.toFixed(0));
}
