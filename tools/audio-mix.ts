// Renders the real engine offline in Chromium and measures it. Builds the bench page itself, so nobody's hot reload can interrupt a render.
// node --experimental-strip-types tools/audio-mix.ts [shot,shot]   (CHROMIUM=/path/to/chrome when Playwright's own browser is missing)
import { filter } from '../src/audio/dsp.ts';
import { openBench } from './audio-bench.ts';
import { wav, stats, spectro, lufs } from './audio-lib.ts';
import type { Shot } from '../dev/audio.ts';
const every = (n: string, t0: number, t1: number, dt: number): [number, string][] => { const o: [number, string][] = []; for (let t = t0; t < t1; t += dt) o.push([+t.toFixed(3), n]); return o; };
const fight: [number, string][] = [...every('step', 0, 24, 0.31), ...every('slash1', 1, 22, 2.2), ...every('light', 1.1, 22, 2.2), ...every('slash2', 1.25, 22, 2.2), ...every('light', 1.36, 22, 2.2), ...every('slam', 1.5, 22, 2.2), ...every('heavy', 1.72, 22, 2.2), ...every('slamHero', 1.72, 22, 2.2), ...every('windWaster', 2.3, 22, 3.1), ...every('slamFoe', 3.02, 22, 3.1), ...every('dash', 2.8, 22, 3.1), ...every('windSlip', 3.6, 22, 4.2), ...every('spitClay', 4.15, 22, 4.2), ...every('splat', 4.95, 22, 4.2), ...every('killWaster', 6, 22, 5), ...every('jar', 4, 22, 6), ...every('crit', 5.76, 22, 4.4), ...every('ember', 7, 22, 6), ...every('emberHit', 7.2, 22, 6), [12, 'hurt'], [19, 'hurt'], ...every('stepHeavy', 0.2, 22, 0.55)];
const SHOTS: Record<string, Shot> = {
  title: { sec: 40, title: true, sfx: 0 }, explore: { sec: 34, heat: [[0, 0]], sfx: 0 }, tension: { sec: 30, heat: [[0, 0.2]], sfx: 0 }, combat: { sec: 34, heat: [[0, 0.8]], sfx: 0 }, combatLong: { sec: 58, heat: [[0, 1]], sfx: 0 },
  arc: { sec: 44, heat: [[0, 0], [8, 0], [9, 0.2], [16, 0.25], [17, 0.8], [30, 0.7], [31, 0], [44, 0]], ev: [[31, 'cleared']], sfx: 0.0001 }, death: { sec: 24, heat: [[0, 0.8], [6, 0.8]], ev: [[6, 'heroDeath'], [19, 'ui:mend']], revive: 20 },
  fight: { sec: 25, heat: [[0, 0.7]], ev: fight }, fightSfx: { sec: 25, heat: [[0, 0.7]], ev: fight, music: 0 }, fightMusic: { sec: 25, heat: [[0, 0.7]], ev: fight, sfx: 0 }, low: { sec: 12, heat: [[0, 0.5]], hp: 18 }, charge: { sec: 4, ev: [[0.5, 'chargeStart'], [1.12, 'chargeFull'], [1.7, 'crescent']], charge: [0.5, 1.7], music: 0 },
  pause: { sec: 5, ev: [[0.5, 'chargeHold']], charge: [0.5, 4.5], pause: [2, 3.5], music: 0, quiet: true },
  bot: { sec: 90, bot: 3 }, bot2: { sec: 60, bot: 8 }, botSfx: { sec: 60, bot: 3, music: 0 },
  stress: { sec: 6, heat: [[0, 1]], ev: [...every('slamHero', 1, 4, 0.05), ...every('killElite', 1, 4, 0.07), ...every('arc', 1, 4, 0.03), ...every('hurt', 1, 4, 0.3), ...every('windWaster', 1, 4, 0.25)] },
};
for (const b of ['glazeworks', 'longkiln'] as const) for (const m of ['explore', 'tension', 'combat', 'fight', 'arc'] as const) SHOTS[b + '-' + m] = { ...SHOTS[m]!, biome: b };
for (const b of ['glazeworks', 'longkiln'] as const) SHOTS[b + '-air'] = { sec: 20, biome: b, music: 0 };
for (const [b, biome] of [['kneader', 'breakage'], ['lustre', 'glazeworks'], ['unbroken', 'longkiln']] as const) for (const phase of [0, 1, 2]) SHOTS[b + phase] = { sec: 34, heat: [[0, 0.7]], sfx: 0, biome, boss: b, phase };
SHOTS['glazeworks-bot'] = { sec: 60, bot: 3, room: 7 }; SHOTS['longkiln-bot'] = { sec: 60, bot: 3, room: 13 }; SHOTS['boss-bot'] = { sec: 60, bot: 3, room: 5, boons: ['slowburn', 'flashover', 'livewire'] };
for (const m of ['title', 'explore', 'tension', 'combat']) for (const l of ['low', 'pad', 'idio', 'lead', 'ost', 'perc', 'brass']) SHOTS[m + '.' + l] = { ...SHOTS[m]!, solo: l };   // one layer alone
SHOTS.early = { sec: 40, bot: 3, dice: 9 }; SHOTS.storm = { sec: 40, bot: 5, dice: 9, room: 8, boons: ['slowburn', 'flashover', 'livewire', 'castiron', 'staticcling'] };
const pick = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2].split(',') : Object.keys(SHOTS).filter(k => !/[.-]|\d$/.test(k)), bench = await openBench();
if (pick[0] === 'cues') {   // does each cue stand clear of the combat music? Loudest 50 ms above 400 Hz, against the music's typical and loud moments
  pick.shift(); const names = (await bench.events()).filter(n => n !== 'heroDeath'), get = async (s: Shot) => (await bench.shot(s)).ch.map(x => filter(x, 'hp', 400));
  const mus = lufs(await get({ sec: 25, heat: [[0, 0.8]], sfx: 0 }), 48000, 0.05).short.sort((a, b) => a - b), mid = mus[mus.length >> 1]!, top = mus[Math.floor(mus.length * 0.95)]!; console.log('music median', mid.toFixed(1), '95%', top.toFixed(1));
  const c = await get({ sec: names.length * 3 + 1, ev: names.map((n, i) => [1 + i * 3, n]), music: 0 }); console.log(names.map((n, i) => n + ' ' + (Math.max(...lufs(c.map(x => x.slice((1 + i * 3) * 48000, (3.4 + i * 3) * 48000)), 48000, 0.05).short) - mid).toFixed(0)).join('  '));
}
for (const k of pick) {
  const r = await bench.shot(SHOTS[k]!), ch = r.ch, a = stats(ch, 48000), l = lufs(ch, 48000);
  let jump = 0, at = 0; for (const x of ch) for (let i = 1; i < x.length; i++) { const d = Math.abs(x[i]! - x[i - 1]!); if (d > jump) { jump = d; at = i / 48000; } } let c = 0, e1 = 0, e2 = 0; for (let i = 0; i < ch[0]!.length; i++) { c += ch[0]![i]! * ch[1]![i]!; e1 += ch[0]![i]! ** 2; e2 += ch[1]![i]! ** 2; }
  const n = l.short.length, seg = Array.from({ length: 12 }, (_, i) => Math.max(...l.short.slice(Math.floor(i * n / 12), Math.floor((i + 1) * n / 12))).toFixed(0));
  console.log(k.padEnd(10), 'LUFS', l.integrated.toFixed(1), 'peak', a.peak, 'crest', a.crest, 'dc', a.dc, 'cent', a.centroid, 'corr', (c / Math.sqrt(e1 * e2)).toFixed(2), 'maxstep', jump.toFixed(2) + '@' + at.toFixed(2), '\n   bands', a.bands.join(' '), '\n   loudness/time', seg.join(' '), '\n  ', JSON.stringify(r.stats));
  wav(`shots/audio/${k}.wav`, ch, 48000); spectro(`shots/audio/${k}.png`, [ch], 48000, 1500, 460);
}
await bench.close();
