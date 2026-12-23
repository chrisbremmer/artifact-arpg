// createAudio(): the one object the game talks to. Baking starts immediately; sound starts at the first click or key.
import type { Audio } from './contracts.ts';
import { Bank } from './bank.ts';
import { Engine } from './engine.ts';

export interface AudioDebug { bank: Bank; engine: Engine | null; ctx: AudioContext | null; cost: { ms: number; max: number } }
export function createAudio(): Audio & { debug: AudioDebug } {
  const volumes = { master: 0.9, music: 0.7, sfx: 1 }, debug: AudioDebug = { bank: new Bank(), engine: null, ctx: null, cost: { ms: 0, max: 0 } };
  let failed = false, asleep = false;
  const live = () => debug.engine && debug.ctx!.state === 'running' && !asleep ? debug.engine : null;
  /** Sound must never be able to break the game. */
  const safe = (f: () => void) => { try { f(); } catch (e) { if (!failed) { failed = true; console.warn('audio:', e); } } };
  async function unlock() {
    if (!debug.ctx && !failed) safe(() => {
      const AC = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) { failed = true; return; }
      debug.ctx = new AC({ latencyHint: 'interactive' }); debug.engine = new Engine(debug.ctx, debug.bank, volumes);
    });
    if (debug.ctx && debug.ctx.state !== 'running' && !asleep) await Promise.race([debug.ctx.resume().catch(() => {}), new Promise<void>(r => setTimeout(r, 400))]);   // resume() may never settle without a gesture
  }
  // The title theme should start at the first touch of anything, not only at "start".
  if (typeof addEventListener === 'function') { const go = () => { void unlock().then(() => { if (debug.ctx?.state === 'running') for (const n of ['pointerdown', 'keydown', 'touchend'] as const) removeEventListener(n, go, true); }); }; for (const n of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(n, go, true); }
  return {
    volumes, debug, unlock,
    onEvent(ev, world) { const e = live(); if (e) safe(() => e.onEvent(ev, world)); },
    update(world, dt) { const e = live(); if (!e) return; const t = performance.now(); safe(() => e.update(world, dt)); const c = performance.now() - t; debug.cost.ms += (c - debug.cost.ms) * 0.02; debug.cost.max = Math.max(debug.cost.max * 0.999, c); },
    clink(speed, x, y, z, size) { const e = live(); if (e) safe(() => e.clink(speed, x, y, z, size)); },
    ui(name) { const e = debug.engine; if (e && !asleep) safe(() => e.ui(name)); },   // also while the context is still waking up from this very click
    suspend() { asleep = true; void debug.ctx?.suspend().catch(() => {}); },
    resume() { asleep = false; void debug.ctx?.resume().catch(() => {}); },
  };
}
