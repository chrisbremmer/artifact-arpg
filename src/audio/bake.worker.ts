import { jobs, runJob } from './jobs.ts';
self.onmessage = (e: MessageEvent<string>) => { for (const j of jobs(e.data)) { const b = runJob(j); (self as unknown as Worker).postMessage(b, b.ch.map(c => c.buffer as ArrayBuffer)); } };
