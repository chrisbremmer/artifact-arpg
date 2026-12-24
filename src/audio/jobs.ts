// The list of everything to bake. Separate from bank.ts because the worker must not import the file that starts it.
import { SFX, renderSfx } from './sfx.ts';
import { INST, renderInst } from './instruments.ts';
import { SR, cistern, type Sig } from './dsp.ts';

export interface Job { kind: 's' | 'i' | 'r'; name: string; key: number; v: number }
export interface Baked { job: Job; sr: number; ch: Sig[] }
/** Everything a later biome adds. Its reverb comes last, so once that is in, all is. */
function later(set: string): Job[] {
  const out: Job[] = [];
  for (const n in SFX) if (SFX[n]!.set === set) for (let v = 0; v < SFX[n]!.n; v++) out.push({ kind: 's', name: n, key: 0, v });
  for (const n in INST) if (INST[n]!.set === set) for (const key of INST[n]!.keys) for (let v = 0; v < INST[n]!.n; v++) out.push({ kind: 'i', name: n, key, v });
  if (IRS[set]) out.push({ kind: 'r', name: set, key: 0, v: 0 }); return out;
}
/** IRs, then what the title needs, then combat, then the rest. */
export function jobs(set = ''): Job[] {
  if (set) return later(set);
  const out: Job[] = [{ kind: 'r', name: 'hall', key: 0, v: 0 }, { kind: 'r', name: 'cistern', key: 0, v: 0 }];
  const inst = (l: string[]) => { for (const n of l) for (const key of INST[n]!.keys) for (let v = 0; v < INST[n]!.n; v++) out.push({ kind: 'i', name: n, key, v }); };
  const sfx = (l: string[]) => { for (const n of l) for (let v = 0; v < SFX[n]!.n; v++) out.push({ kind: 's', name: n, key: 0, v }); };
  const all = Object.keys(SFX).filter(n => !SFX[n]!.set), ui = all.filter(n => n.startsWith('ui')), late = ['heroDeath', 'deathBell', 'mend', 'door', 'column', 'air', 'fire', 'boon', 'offer'];
  sfx(ui); inst(['gong', 'bowl', 'boom', 'bow', 'flute', 'glass', 'choir']); sfx(all.filter(n => !ui.includes(n) && !late.includes(n))); sfx(late); inst(['dum', 'tom', 'tak', 'ghost', 'udu', 'shake', 'clack', 'rise', 'pluck', 'spic', 'horn']);
  return out;
}
/** The rooms: the music's hall, a stone cistern, a tiled workshop (short and bright), a brick vault (long and dark). */
const IRS: Record<string, () => Sig[]> = { hall: () => cistern(77, 4.6, 0.95, SR, 0.35), cistern: () => cistern(31, 2.7, 0.8), glazeworks: () => cistern(53, 1.9, 1.35, SR, 1.3), longkiln: () => cistern(91, 3.4, 0.45, SR, 0.8) };
export function runJob(j: Job): Baked {
  if (j.kind === 'r') return { job: j, sr: SR, ch: IRS[j.name]!() };
  if (j.kind === 's') return { job: j, sr: SFX[j.name]!.sr ?? SR, ch: renderSfx(j.name, j.v) };
  return { job: j, sr: INST[j.name]!.sr ?? SR, ch: renderInst(j.name, j.key, j.v) };
}
