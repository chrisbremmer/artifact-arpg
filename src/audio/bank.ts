// Turns the recipes into AudioBuffers at load: in a worker when there is one, else in slices on the main thread.
import { SFX } from './sfx.ts';
import { INST } from './instruments.ts';
import { jobs, runJob, type Baked, type Job } from './jobs.ts';

export class Bank {
  sfx = new Map<string, AudioBuffer[]>();
  inst = new Map<string, { keys: number[]; bufs: AudioBuffer[][] }>();
  ir = new Map<string, AudioBuffer>();
  ready: Promise<void>; onIr: (() => void) | null = null; ms = 0; mode = 'none'; left = 0;
  /** Later biomes' sounds: asked for, and all in. */
  private asked = new Set<string>(); private whole = new Set<string>(); private queue: Promise<void>;
  constructor() {
    for (const n in SFX) this.sfx.set(n, []);
    for (const n in INST) this.inst.set(n, { keys: INST[n]!.keys, bufs: INST[n]!.keys.map(() => []) });
    const t0 = performance.now(); this.ready = this.queue = this.bake('').then(() => { this.ms = performance.now() - t0; });
  }
  has(set: string): boolean { return !set || this.whole.has(set); }
  /** Bakes a later biome's sounds in the background, once. */
  want(set: string): Promise<void> {
    if (!set || this.asked.has(set)) return this.queue; this.asked.add(set);
    return this.queue = this.queue.then(() => this.asked.has(set) ? this.bake(set) : undefined).then(() => { if (this.asked.has(set)) this.whole.add(set); else this.empty(set); });
  }
  /** Lets go of them. Notes already sounding play on. */
  drop(set: string): void { if (this.asked.delete(set) && this.whole.delete(set)) this.empty(set); }
  get sets(): string[] { return [...this.asked]; }
  private empty(set: string) { if (this.asked.has(set)) return; for (const n in SFX) if (SFX[n]!.set === set) this.sfx.set(n, []); for (const n in INST) if (INST[n]!.set === set) this.inst.get(n)!.bufs = INST[n]!.keys.map(() => []); this.ir.delete(set); }
  private bake(set: string): Promise<void> {
    if (typeof AudioBuffer === 'undefined') return Promise.resolve();
    const list = jobs(set), at = { done: 0 }; this.left += list.length; return this.viaWorker(set, list, at).catch(() => this.sliced(list, at));
  }
  private add(b: Baked) {
    const buf = new AudioBuffer({ length: b.ch[0]!.length, numberOfChannels: b.ch.length, sampleRate: b.sr }); b.ch.forEach((c, i) => buf.copyToChannel(c as Float32Array<ArrayBuffer>, i));
    const { kind, name, key, v } = b.job; this.left--;
    if (kind === 'r') { this.ir.set(name, buf); this.onIr?.(); } else if (kind === 's') this.sfx.get(name)![v] = buf; else { const s = this.inst.get(name)!; s.bufs[s.keys.indexOf(key)]![v] = buf; }
  }
  private viaWorker(set: string, list: Job[], at: { done: number }): Promise<void> {
    this.mode = 'worker';
    return new Promise((ok, no) => {
      const w = new Worker(new URL('./bake.worker.ts', import.meta.url), { type: 'module' });
      // Building the first room can hold this thread for longer than the wait, with finished sounds queued behind it. So look once more, after the queue has had its turn, before giving up on the worker.
      let dog: ReturnType<typeof setTimeout>; const watch = () => { dog = setTimeout(() => { dog = setTimeout(fail, 1500); }, 8000); }, fail = () => { clearTimeout(dog); w.terminate(); no(new Error('no worker')); };
      w.onerror = fail; watch();
      w.onmessage = (e: MessageEvent<Baked>) => { clearTimeout(dog); this.add(e.data); if (++at.done === list.length) { w.terminate(); ok(); } else watch(); };   // jobs come back in order, so a stall can resume from at.done
      w.postMessage(set);
    });
  }
  private async sliced(list: Job[], at: { done: number }): Promise<void> {
    this.mode = 'sliced';
    while (at.done < list.length) { const t = performance.now(); do { this.add(runJob(list[at.done]!)); at.done++; } while (at.done < list.length && performance.now() - t < 6); await new Promise(r => setTimeout(r, 8)); }
  }
}
