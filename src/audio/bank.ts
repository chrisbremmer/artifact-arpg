// Turns the recipes into AudioBuffers at load: in a worker when there is one, else in slices on the main thread.
import { SFX } from './sfx.ts';
import { INST } from './instruments.ts';
import { jobs, runJob, type Baked } from './jobs.ts';

export class Bank {
  sfx = new Map<string, AudioBuffer[]>();
  inst = new Map<string, { keys: number[]; bufs: AudioBuffer[][] }>();
  ir = new Map<string, AudioBuffer>();
  ready: Promise<void>; onIr: (() => void) | null = null; ms = 0; mode = 'none'; left = 0;
  private list = jobs();
  constructor() {
    for (const n in SFX) this.sfx.set(n, []);
    for (const n in INST) this.inst.set(n, { keys: INST[n]!.keys, bufs: INST[n]!.keys.map(() => []) });
    this.left = this.list.length; const t0 = performance.now();
    this.ready = (typeof AudioBuffer === 'undefined' ? Promise.resolve() : this.viaWorker().catch(() => this.sliced())).then(() => { this.ms = performance.now() - t0; });
  }
  private add(b: Baked) {
    const buf = new AudioBuffer({ length: b.ch[0]!.length, numberOfChannels: b.ch.length, sampleRate: b.sr }); b.ch.forEach((c, i) => buf.copyToChannel(c as Float32Array<ArrayBuffer>, i));
    const { kind, name, key, v } = b.job; this.left--;
    if (kind === 'r') { this.ir.set(name, buf); this.onIr?.(); } else if (kind === 's') this.sfx.get(name)![v] = buf; else { const s = this.inst.get(name)!; s.bufs[s.keys.indexOf(key)]![v] = buf; }
  }
  private done = 0;
  private viaWorker(): Promise<void> {
    this.mode = 'worker';
    return new Promise((ok, no) => {
      const w = new Worker(new URL('./bake.worker.ts', import.meta.url), { type: 'module' });
      // Building the first room can hold this thread for longer than the wait, with finished sounds queued behind it. So look once more, after the queue has had its turn, before giving up on the worker.
      let dog: ReturnType<typeof setTimeout>; const watch = () => { dog = setTimeout(() => { dog = setTimeout(fail, 1500); }, 8000); }, fail = () => { clearTimeout(dog); w.terminate(); no(new Error('no worker')); };
      w.onerror = fail; watch();
      w.onmessage = (e: MessageEvent<Baked>) => { clearTimeout(dog); this.add(e.data); if (++this.done === this.list.length) { w.terminate(); ok(); } else watch(); };   // jobs come back in order, so a stall can resume from `done`
    });
  }
  private async sliced(): Promise<void> {
    this.mode = 'sliced';
    while (this.done < this.list.length) { const t = performance.now(); do { this.add(runJob(this.list[this.done]!)); this.done++; } while (this.done < this.list.length && performance.now() - t < 6); await new Promise(r => setTimeout(r, 8)); }
  }
}
