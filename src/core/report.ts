import type { Db } from './save.ts';
/** What a phone could not tell us otherwise: frame times and sound state from real play, saved to the owner's records twice a minute. Handhelds only. */
export class PlayReport {
  private ms = new Float32Array(4096); private n = 0; private t = 0; private cpu = 0; private id = 'p' + Date.now(); private part = 0;
  private db: () => Db | null; private info: () => Record<string, unknown>;
  constructor(db: () => Db | null, info: () => Record<string, unknown>) { this.db = db; this.info = info; }
  /** One frame of play. frameMs is in seconds. */
  frame(frameS: number, cpuMs: number) { if (frameS > 1) return; if (this.n < this.ms.length) this.ms[this.n++] = frameS * 1000; this.cpu += cpuMs; if ((this.t += frameS) >= 30) this.send(); }
  send() {
    const n = this.n, db = this.db(); if (n < 120 || !db) return; const a = this.ms.slice(0, n).sort(), q = (p: number) => +a[Math.min(n - 1, Math.floor(n * p))]!.toFixed(1);
    const doc = { v: 1, build: __BUILD__, when: new Date().toISOString(), secs: +this.t.toFixed(1), frames: n, p50: q(0.5), p95: q(0.95), p99: q(0.99), cpu: +(this.cpu / n).toFixed(2), ...this.info() }; this.n = 0; this.t = this.cpu = 0;
    if (this.part < 40) db.doc(`bench/${this.id}-${this.part++}`).set(doc).catch(() => { /* a visitor may not write here */ });
  }
}
