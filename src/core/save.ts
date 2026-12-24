import type { Settings } from '../ui/contracts.ts';
import type { RunSave } from '../sim/world.ts';
import { readSetup } from '../sim/rules.ts';
import { BOONS } from '../sim/boons/index.ts';
import { adopt, mergeStory, readStory, type Story } from '../story/state.ts';
/** The older record of progress. Only read, so that players who have one keep it. */
interface Meta { deaths: number; bestRoom: number; kills: number; runs: number }
export interface Db { doc(p: string): { get(): Promise<{ exists: boolean; data(): unknown; metadata?: { fromCache?: boolean } }>; set(v: unknown): Promise<void> } }
interface Host { use(n: string): Promise<unknown>; hot?: { data?: unknown; ready?(f: (d: unknown) => void): void; snapshot(f: () => unknown): void } }
const host = (globalThis as { claude?: Host }).claude, KEY = 'kilnheart.v1';
export const DEFAULTS: Settings = { quality: 'auto', master: 0.8, music: 0.6, sfx: 0.9, shake: 1, damageNumbers: true, showFps: false, shareSpeed: false };
const read = <T>(k: string): Partial<T> => { try { return JSON.parse(localStorage.getItem(k) ?? '{}') as Partial<T>; } catch { return {}; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage can be missing in the frame */ } };
const oldMeta = (v: unknown): Meta => { const m = (v && typeof v === 'object' ? v : {}) as Partial<Meta>, n = (q: unknown) => (typeof q === 'number' && isFinite(q) && q > 0 ? q : 0); return { deaths: n(m.deaths), bestRoom: n(m.bestRoom), kills: n(m.kills), runs: n(m.runs) }; };

/** A stored run may come from an older build or be damaged: keep what still makes sense, or nothing. */
export function readRun(v: unknown): RunSave | null {
  const r = v as Partial<RunSave> | null; if (!r || typeof r !== 'object' || !Array.isArray(r.boons)) return null;
  const { seed, room, hp, grog, kills, runTime } = r; for (const n of [seed, room, hp, grog, kills, runTime]) if (typeof n !== 'number' || !isFinite(n) || n < 0) return null;
  if (!hp || !Number.isInteger(room)) return null;
  const n = (q: unknown) => (typeof q === 'number' && q > 0 && q < 99 ? Math.floor(q) : 0);
  return { seed: seed!, setup: readSetup(r.setup, seed!), used: { revives: n(r.used?.revives), rerolls: n(r.used?.rerolls) }, room: room!, hp, grog: grog!, kills: kills!, runTime: runTime!, boons: r.boons.filter(b => b && Object.hasOwn(BOONS, b.id) && b.level > 0 && b.level < 20).map(b => ({ id: b.id, level: b.level })) };
}

/** The last run kept, and when. `run` is null once it has ended, so another copy of it cannot come back. */
export interface Kept { at: number; run: RunSave | null }
export function readKept(v: unknown): Kept { const k = v as Partial<Kept> | null; return k && typeof k === 'object' && typeof k.at === 'number' && isFinite(k.at) ? { at: k.at, run: readRun(k.run) } : { at: 0, run: null }; }
/** Saves one document at a time, always the latest value, and tries again after a failure. */
const sender = (put: () => Promise<void> | null) => {
  let busy = false, dirty = false;
  const go = async (): Promise<void> => { dirty = true; if (busy) return; const p = put(); if (!p) return; busy = true; dirty = false; try { await p; } catch { dirty = true; await new Promise(r => setTimeout(r, 5000)); } busy = false; if (dirty) void go(); };
  return { go, waiting: () => dirty };
};

export class Save {
  /** Where progress goes: the player is told honestly. */
  get where(): 'cloud' | 'device' | 'nowhere' { if (this.db && this.home) return 'cloud'; try { return localStorage.getItem(KEY + '.settings') !== null || (localStorage.setItem(KEY + '.probe', '1'), localStorage.getItem(KEY + '.probe') === '1') ? 'device' : 'nowhere'; } catch { return 'nowhere'; } }
  /** Everything remembered between runs. */
  story: Story = adopt(readStory(read(KEY + '.story')), oldMeta(read(KEY + '.meta'))); settings: Settings = { ...DEFAULTS, ...read<Settings>(KEY + '.settings') };
  db: Db | null = null; private home = ''; private kept = readKept(read<Kept>(KEY + '.run'));
  private sendStory = sender(() => (this.db && this.home ? this.db.doc(this.home + 'story').set(structuredClone(this.story)) : null));
  private sendRun = sender(() => (this.db && this.home ? this.db.doc(this.home + 'run').set({ ...this.kept }) : null));
  /** Resolves when the cloud copy has been merged. `onNews` hears whether a newer run came with it. */
  async connect(onNews: (run: boolean) => void) {
    if (!host?.use) return;
    try {
      const [db, user] = await Promise.all([host.use('db'), host.use('user')]) as [Db | null, { id(): Promise<string | null> } | null]; const id = await user?.id(); if (!db) return; this.db = db; if (!id) return;
      const home = `data/users/${id}/`, [m, r, t] = await Promise.all([db.doc(home + 'meta').get(), db.doc(home + 'run').get(), db.doc(home + 'story').get()]); if ([m, r, t].some(s => !s.exists && s.metadata?.fromCache)) return;
      if (t.exists) this.story = mergeStory(this.story, readStory(t.data())); if (m.exists) adopt(this.story, oldMeta(m.data())); write(KEY + '.story', this.story);
      const cloud = r.exists ? readKept(r.data()) : readKept(null), newer = cloud.at > this.kept.at, mine = this.kept.at > cloud.at; if (newer) { this.kept = cloud; write(KEY + '.run', cloud); }
      this.home = home; onNews(newer); if (this.sendStory.waiting()) void this.sendStory.go(); if (mine) void this.sendRun.go();
    } catch (e) { console.info('cloud save unavailable', e); }
  }
  store() { write(KEY + '.story', this.story); void this.sendStory.go(); }
  /** Keep the run in progress. Phones close pages in the background without asking, and may forget this device's copy too, so it also goes to the cloud. */
  storeRun(run: RunSave | null) { if (!run && !this.kept.run) return; this.kept = { at: Date.now(), run }; write(KEY + '.run', this.kept); void this.sendRun.go(); }
  run(): RunSave | null { return this.kept.run; }
  storeSettings() { write(KEY + '.settings', this.settings); }
}
/** A republish reloads open pages. The run in progress comes back at the start of its room. */
export const hot = {
  load: (): Promise<{ run?: RunSave } | null> => new Promise(r => { const h = host?.hot; if (!h) return r(null); if (h.ready) h.ready(d => r(d as { run?: RunSave } | null)); else r((h.data ?? null) as { run?: RunSave } | null); }),
  snapshot: (f: () => { run?: RunSave }) => host?.hot?.snapshot(f),
};
