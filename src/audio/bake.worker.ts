import { jobs, runJob } from './jobs.ts';
for (const j of jobs()) { const b = runJob(j); (self as unknown as Worker).postMessage(b, b.ch.map(c => c.buffer as ArrayBuffer)); }
