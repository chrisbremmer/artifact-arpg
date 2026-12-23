import type { Settings } from '../ui/contracts.ts';
import type { RunSave } from '../sim/world.ts';
import { BOONS } from '../sim/boons.ts';
/** Permanent progress. Every field only grows, so two devices can be merged by taking the larger. */
export interface Meta { deaths: number; bestRoom: number; kills: number; runs: number }
export interface Db { doc(p: string): { get(): Promise<{ exists: boolean; data(): unknown; metadata?: { fromCache?: boolean } }>; set(v: unknown): Promise<void> } }
interface Host { use(n: string): Promise<unknown>; hot?: { data?: unknown; ready?(f: (d: unknown) => void): void; snapshot(f: () => unknown): void } }
const host = (globalThis as { claude?: Host }).claude, KEY = 'kilnheart.v1';
export const DEFAULTS: Settings = { quality: 'auto', master: 0.8, music: 0.6, sfx: 0.9, shake: 1, damageNumbers: true, showFps: false };
const read = <T>(k: string): Partial<T> => { try { return JSON.parse(localStorage.getItem(k) ?? '{}') as Partial<T>; } catch { return {}; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage can be missing in the frame */ } };
const merge = (a: Meta, b: Partial<Meta>): Meta => { const n = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : 0); return { deaths: Math.max(a.deaths, n(b.deaths)), bestRoom: Math.max(a.bestRoom, n(b.bestRoom)), kills: Math.max(a.kills, n(b.kills)), runs: Math.max(a.runs, n(b.runs)) }; };

/** A stored run may come from an older build or be damaged: keep what still makes sense, or nothing. */
export function readRun(v: unknown): RunSave | null {
  const r = v as Partial<RunSave> | null; if (!r || typeof r !== 'object' || !Array.isArray(r.boons)) return null;
  const { seed, room, hp, grog, kills, runTime } = r; for (const n of [seed, room, hp, grog, kills, runTime]) if (typeof n !== 'number' || !isFinite(n) || n < 0) return null;
  if (!hp || !Number.isInteger(room)) return null;
  return { seed: seed!, room: room!, hp, grog: grog!, kills: kills!, runTime: runTime!, boons: r.boons.filter(b => b && Object.hasOwn(BOONS, b.id) && b.level > 0 && b.level < 20).map(b => ({ id: b.id, level: b.level })) };
}

export class Save {
  meta: Meta = merge({ deaths: 0, bestRoom: 0, kills: 0, runs: 0 }, read<Meta>(KEY + '.meta')); settings: Settings = { ...DEFAULTS, ...read<Settings>(KEY + '.settings') };
  db: Db | null = null; private doc = ''; private synced = false; private busy = false; private dirty = false;
  /** Resolves when the cloud copy has been merged; the game never waits for it. */
  async connect(onMeta: () => void) {
    if (!host?.use) return;
    try {
      const [db, user] = await Promise.all([host.use('db'), host.use('user')]) as [Db | null, { id(): Promise<string | null> } | null]; const id = await user?.id(); if (!db) return; this.db = db; if (!id) return;
      this.doc = `data/users/${id}/meta`; const s = await db.doc(this.doc).get(); if (!s.exists && s.metadata?.fromCache) return;
      if (s.exists) this.meta = merge(this.meta, s.data() as Partial<Meta>); this.synced = true; write(KEY + '.meta', this.meta); onMeta(); if (this.dirty) void this.push();
    } catch (e) { console.info('cloud save unavailable', e); }
  }
  store() { write(KEY + '.meta', this.meta); this.dirty = true; void this.push(); }
  /** The run in progress, on this device only. Phones close pages in the background without asking. */
  storeRun(run: RunSave | null) { write(KEY + '.run', run); }
  run(): RunSave | null { return readRun(read<RunSave>(KEY + '.run')); }
  storeSettings() { write(KEY + '.settings', this.settings); }
  private async push() { if (!this.synced || !this.db || this.busy) return; this.busy = true; this.dirty = false; try { await this.db.doc(this.doc).set({ ...this.meta }); } catch { this.dirty = true; } this.busy = false; if (this.dirty) setTimeout(() => void this.push(), 5000); }
}
/** A republish reloads open pages. The run in progress comes back at the start of its room. */
export const hot = {
  load: (): Promise<{ run?: RunSave } | null> => new Promise(r => { const h = host?.hot; if (!h) return r(null); if (h.ready) h.ready(d => r(d as { run?: RunSave } | null)); else r((h.data ?? null) as { run?: RunSave } | null); }),
  snapshot: (f: () => { run?: RunSave }) => host?.hot?.snapshot(f),
};
