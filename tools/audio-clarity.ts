// Can each cue be heard when the fight is busy, and can each event be told from the others? Numbers only: ears still decide.
// node --experimental-strip-types tools/audio-clarity.ts [mix [early|storm|bell|deep|last|mother|glass2|unbroken|boss|kiln|glass]|cues]      CHROMIUM=/path/to/chrome when Playwright's own browser is missing
//
// mix:  plays the same bot fight once per sound group with the others muted, then asks, for every cue that played, how much of it rises
//       above the sum of everything else (24 bands, 11 ms steps, 4 dB allowance for masking). 1 = all of it, 0 = buried. Names what buries it.
// cues: plays every event alone, several times, and compares their shapes in time and pitch with loudness removed. A pair scoring near 1
//       differs no more than two takes of the same event do.
import { cpus } from 'node:os';
import { openBench } from './audio-bench.ts';
import { stft, mono } from './audio-lib.ts';
import { SFX } from '../src/audio/sfx.ts';
import type { Sig } from '../src/audio/dsp.ts';
import type { Shot } from '../dev/audio.ts';
const SR = 48000, HOP = 512, N = 2048, B = 24, edge = Array.from({ length: B + 1 }, (_, i) => 50 * (15000 / 50) ** (i / B)), dB = (p: number) => 10 * Math.log10(p + 1e-14);
/** Energy per band per step. The bands are at least one bin wide. */
const bands = (ch: Sig[]): Float64Array[] => stft(mono(ch), N, HOP).map(p => Float64Array.from({ length: B }, (_, b) => { const a = Math.max(1, Math.round(edge[b]! * N / SR)), z = Math.max(a + 1, Math.round(edge[b + 1]! * N / SR)); let s = 0; for (let i = a; i < z; i++) s += p[i]!; return s; }));
const q = (a: number[], u: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * u))] ?? NaN;
const mode = process.argv[2] ?? 'all', pool = await Promise.all(Array.from({ length: Math.max(1, Math.min(4, cpus().length)) }, () => openBench()));

if (mode !== 'cues') {
  const FIGHTS: Record<string, Shot> = {
    early: { sec: 24, bot: 3, dice: 9 },
    storm: { sec: 24, bot: 5, dice: 9, room: 8, boons: ['slowburn', 'flashover', 'livewire', 'castiron', 'staticcling'] },
    bell: { sec: 24, bot: 5, dice: 9, room: 4 }, deep: { sec: 24, bot: 3, dice: 9, room: 10 }, last: { sec: 24, bot: 10, dice: 9, room: 16 },
    glass2: { sec: 24, bot: 6, dice: 9, room: 10, weapon: 'tongs' },
    unbroken: { sec: 60, bot: 3, dice: 9, room: 17, weapon: 'tongs' },
    mother: { sec: 24, bot: 3, dice: 9, room: 11, weapon: 'tongs' },
    boss: { sec: 24, bot: 3, dice: 9, room: 5, weapon: 'tongs' }, kiln: { sec: 24, bot: 5, dice: 9, room: 14, weapon: 'wheel' }, glass: { sec: 24, bot: 4, dice: 9, room: 9, weapon: 'blowpipe' },
  };
  const FAM: [string, RegExp][] = [['breaking', /^(break|plates|crate|column)/], ['warnings', /^(wind|rush|falling)|\.(wind|tear|roar|whirl|rattle|draw|heave|sift|chant|ladle|voice|mark|ring|rise|still)$/], ['weapon', /^(tongs|wheel|blowpipe)\./], ['foes', /\./], ['blows', /^(hitL|hitH|collide|propHit)$/], ['air', /^(whoosh|dash(Fire|Spark)?$)/], ['clay', /^(slipSpit|splat|hitClay|squelch|bat|lid)/], ['arcs', /^(arc|charged|zap)/], ['fire', /^(spit|hitEmber|crescent|ignite|burn|baked|emberHome|charge|fizzle|edgeFire|flare)/], ['hurt', /^hurt/], ['crit', /^crit/], ['slamHero', /^slamHero/], ['slamFoe', /^slamFoe/], ['shocks', /^(stagger|crash|flashover|iron)/], ['steps', /^step/], ['last', /^last/]], fam = (n: string) => FAM.find(f => f[1].test(n))?.[0] ?? 'other';
  for (const [name, shot] of Object.entries(FIGHTS)) if (mode === 'all' || !process.argv[3] || process.argv[3] === name) {
    const full = await pool[0]!.shot({ ...shot, log: true }), names = [...new Set(full.cues.map(c => c[1]))], groups = [...new Set(names.map(fam))], stems = new Map<string, Float64Array[]>();
    const todo: [string, Shot][] = [['music', { ...shot, sfx: 0 }], ...groups.map((g): [string, Shot] => [g, { ...shot, music: 0, only: names.filter(n => fam(n) === g) }])];
    await Promise.all(pool.map(async b => { for (let t; (t = todo.shift());) stems.set(t[0], bands((await b.shot(t[1])).ch)); }));
    const sum = stems.get('music')!.map((f, t) => f.map((_, b) => { let s = 0; for (const x of stems.values()) s += x[t]?.[b] ?? 0; return s; }));
    console.log(`\n== ${name}: ${full.cues.length} sounds in ${shot.sec} s, dropped ${(full.stats as { dropped: number }).dropped}`);
    console.log('cue            n  clear: median  worst tenth   buried by');
    const rows: [string, number, number, number, string][] = [];
    for (const g of new Set(names)) {
      const X = stems.get(fam(g))!, sc: number[] = [], blame = new Map<string, number>();
      for (const [t, n] of full.cues) if (n === g) {
        const a = Math.max(0, Math.round((t * SR - N / 2) / HOP)), z = Math.min(X.length, a + (/^wind|\.(wind|tear|whirl|rattle|draw|heave|sift|chant|ladle|voice|mark|ring|rise|still)$/.test(g) ? 60 : 24)); let pk = 1e-14; for (let i = a; i < z; i++) for (let b = 0; b < B; b++) pk = Math.max(pk, X[i]![b]!);
        let w = 0, ok = 0; for (let i = a; i < z; i++) for (let b = 0; b < B; b++) { const e = X[i]![b]!; if (e < pk * 0.0032 || e < 1e-9) continue; const k = e ** 0.3, rest = sum[i]![b]! - e; w += k; if (e > rest * 0.4) ok += k; else { let m = 0, who = ''; for (const [o, y] of stems) if (y !== X && y[i]![b]! > m) { m = y[i]![b]!; who = o; } blame.set(who, (blame.get(who) ?? 0) + k); } }
        if (w) sc.push(ok / w);
      }
      const tot = [...blame.values()].reduce((a, b) => a + b, 0); if (sc.length) rows.push([g, sc.length, q(sc, 0.5), q(sc, 0.1), [...blame].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${Math.round(v / tot * 100)}%`).join(', ')]);
    }
    for (const r of rows.sort((a, b) => a[3] - b[3])) console.log(r[0].padEnd(12), String(r[1]).padStart(3), r[2].toFixed(2).padStart(10), r[3].toFixed(2).padStart(12), '    ', r[4]);
    // Who fills each region in the loudest quarter of the fight, and how far it empties between blows
    const lev = sum.map(f => f.reduce((a, b) => a + b, 0)), hot = lev.map((l, i) => [l, i] as const).sort((a, b) => b[0] - a[0]).slice(0, lev.length >> 2).map(x => x[1]);
    for (const [lo, hi] of [[50, 120], [120, 300], [300, 700], [700, 2000], [2000, 6000]] as const) {
      const bs = Array.from({ length: B }, (_, b) => b).filter(b => Math.sqrt(edge[b]! * edge[b + 1]!) >= lo && Math.sqrt(edge[b]! * edge[b + 1]!) < hi), of = (x: Float64Array[], i: number) => bs.reduce((a, b) => a + (x[i]?.[b] ?? 0), 0), all = hot.reduce((a, i) => a + of(sum, i), 0), run = sum.map((_, i) => dB(of(sum, i)));
      console.log(`${lo}-${hi} Hz`.padEnd(13), 'mean', dB(all / hot.length).toFixed(0), 'swing p10-p90', (q(run, 0.9) - q(run, 0.1)).toFixed(0) + ' dB ', [...stems].map(([k, x]) => [k, hot.reduce((a, i) => a + of(x, i), 0) / all] as const).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(', '));
    }
  }
}
if (mode !== 'mix') {
  const names = (await pool[0]!.events()).filter(n => n !== 'heroDeath').concat(Object.keys(SFX).filter(n => n.includes('.') && !SFX[n]!.loop).map(n => 'sfx:' + n)), TAKES = 3, GAP = 2, F = 5, T = 13, prints: Float64Array[][] = [];
  const at = (k: number) => 1 + k * GAP, parts = await Promise.all(pool.map((b, p) => { const mine = names.filter((_, i) => i % pool.length === p); return b.shot({ sec: at(mine.length * TAKES) + 1, music: 0, dice: 4 + p, quiet: true, ev: mine.flatMap((n, i) => Array.from({ length: TAKES }, (_, k): [number, string] => [at(i * TAKES + k), n])) }); })), S = parts.map(r => bands(r.ch));
  for (let i = 0; i < names.length; i++) prints.push(Array.from({ length: TAKES }, (_, k) => {
    const a = Math.round(at(Math.floor(i / pool.length) * TAKES + k) * SR / HOP), out = new Float64Array(T * B); let pk = -200; for (let t = 0; t < T; t++) for (let b = 0; b < B; b++) { let e = 0; for (let j = 0; j < F; j++) e += S[i % pool.length]![a + t * F + j]?.[b] ?? 0; pk = Math.max(pk, out[t * B + b] = dB(e / F)); }
    return out.map(v => Math.max(0, v - pk + 36));   // 36 dB below its own peak counts as silence
  }));
  const dist = (a: Float64Array, b: Float64Array) => { let s = 0, n = 0; for (let i = 0; i < a.length; i++) if (a[i]! || b[i]!) { s += (a[i]! - b[i]!) ** 2; n++; } return Math.sqrt(s / Math.max(1, n)); };
  const self = prints.map(p => (dist(p[0]!, p[1]!) + dist(p[1]!, p[2]!) + dist(p[0]!, p[2]!)) / 3), pairs: [number, string][] = [];
  const silent = names.filter((_, i) => prints[i]!.every(p => p.every(v => v === 36 || v === 0)) ); if (silent.length) console.log('SILENT', silent.join(' '));
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) { let d = 0; for (const a of prints[i]!) for (const b of prints[j]!) d += dist(a, b) / TAKES ** 2; pairs.push([d / ((self[i]! + self[j]!) / 2 + 1), `${names[i]} / ${names[j]}`]); }
  pairs.sort((a, b) => a[0] - b[0]); console.log(`\n== ${names.length} events, closest pairs (1 = no more different than two takes of one event)`); for (const [d, n] of pairs.slice(0, 60)) console.log(d.toFixed(2), n);
}
for (const b of pool) await b.close();
