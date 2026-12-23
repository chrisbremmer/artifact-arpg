import { test } from 'node:test'; import assert from 'node:assert/strict';
(globalThis as { __BUILD__?: string }).__BUILD__ = 'test';
import { PlayReport } from '../src/core/report.ts';
test('a phone saves its frame times every half minute, and a visitor who cannot write is no problem', async () => {
  const docs: Record<string, any> = {}; const r = new PlayReport(() => ({ doc: (p: string) => ({ get: async () => ({ exists: false, data: () => null }), set: async (v: unknown) => { docs[p] = v; throw new Error('read only'); } }) }), () => ({ sound: 'ok' }));
  for (let i = 0; i < 3700; i++) r.frame(i % 20 ? 1 / 120 : 1 / 30, 2); await new Promise(q => setTimeout(q, 5)); const [d] = Object.values(docs); assert.equal(Object.keys(docs).length, 1); assert.equal(d.p50, 8.3); assert.equal(d.p99, 33.3); assert.equal(d.sound, 'ok'); assert.ok(Math.abs(d.secs - 30) < 0.1);
});
