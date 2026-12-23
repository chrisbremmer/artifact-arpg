// createAudio(): the one object the game talks to. Baking starts immediately; sound starts at the first click or key.
import type { Audio } from './contracts.ts';
import { Bank } from './bank.ts';
import { Engine } from './engine.ts';
import { createSession } from './iphone.ts';

export interface AudioDebug { bank: Bank; engine: Engine | null; ctx: AudioContext | null; cost: { ms: number; max: number } }
export function createAudio(): Audio & { debug: AudioDebug } {
  const volumes = { master: 0.9, music: 0.7, sfx: 1 }, debug: AudioDebug = { bank: new Bank(), engine: null, ctx: null, cost: { ms: 0, max: 0 } };
  let why = '', failed = false, asleep = false; const session = createSession();
  const live = () => debug.engine && debug.ctx!.state === 'running' && !asleep ? debug.engine : null;
  /** Sound must never be able to break the game. */
  const safe = (f: () => void) => { try { f(); } catch (e) { if (!failed) { failed = true; why = String(e); console.warn('audio:', e); } } };
  /** The clock at the last tap that found the context running. If it has not moved by the next tap, the context is stuck. */
  let ticked = -1, tickedAt = 0, stuck = 0, rebuilt = 0;
  function make() {
    const AC = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) { failed = true; return; }
    debug.ctx = new AC({ latencyHint: 'interactive' }); debug.engine = new Engine(debug.ctx, debug.bank, volumes); ticked = -1; stuck = 0;
  }
  async function unlock() {
    if (!debug.ctx && !failed) safe(make);
    if (debug.ctx && debug.ctx.state !== 'running' && !asleep) await Promise.race([debug.ctx.resume().catch(() => {}), new Promise<void>(r => setTimeout(r, 400))]);   // resume() may never settle without a gesture
  }
  /** iPhones can leave a context interrupted for good, or running with a clock that stands still. A new one, made inside a tap, is the only cure. */
  function mend() {
    const c = debug.ctx; if (!c || !session) return; const now = performance.now();
    if (c.state === 'running') { if (ticked >= 0 && now - tickedAt < 250) return; if (c.currentTime !== ticked) { ticked = c.currentTime; tickedAt = now; stuck = 0; return; } }
    else if (!stuck) { stuck = now; return; } else if (now - stuck < 700) return;
    rebuilt++; void c.close().catch(() => {}); debug.ctx = debug.engine = null;
  }
  // Sound starts at the first touch of anything, not only at "start". The listeners stay: a phone call, Siri or a locked screen can stop the context later, and only a tap may start it again.
  // iPhones accept the end of a touch as permission, never its start, and a context first resumed without permission can stay interrupted, so there nothing happens until the finger lifts.
  const tap = () => { if (asleep) return; session?.claim(); mend(); if (debug.ctx?.state !== 'running') void unlock(); };
  if (typeof addEventListener === 'function') for (const n of session ? ['touchend', 'click', 'keydown'] as const : ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(n, tap, true);
  return {
    volumes, debug, unlock,
    onEvent(ev, world) { const e = live(); if (e) safe(() => e.onEvent(ev, world)); },
    update(world, dt) { const e = live(); if (!e) return; const t = performance.now(); safe(() => e.update(world, dt)); const c = performance.now() - t; debug.cost.ms += (c - debug.cost.ms) * 0.02; debug.cost.max = Math.max(debug.cost.max * 0.999, c); },
    clink(speed, x, y, z, size) { const e = live(); if (e) safe(() => e.clink(speed, x, y, z, size)); },
    ui(name) { const e = debug.engine; if (e && !asleep) safe(() => e.ui(name)); },   // also while the context is still waking up from this very click
    status: () => `${debug.ctx ? `${debug.ctx.state} at ${debug.ctx.currentTime.toFixed(1)} s, ${debug.ctx.sampleRate} Hz` : 'no context'}${why && ', failed: ' + why}, ${debug.bank.mode}, ${debug.bank.left} sounds left, ${debug.engine?.played ?? 0} played${session ? `, ${rebuilt} rebuilt, ${session.state()}` : ''}`,
    suspend() { asleep = true; session?.release(); void debug.ctx?.suspend().catch(() => {}); },
    resume() { asleep = false; if (debug.ctx) session?.claim(); void debug.ctx?.resume().catch(() => {}); },
  };
}
