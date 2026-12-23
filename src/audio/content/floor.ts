// The floor's own dangers. Built from sounds the game already has.
import type { ContentSound } from './index.ts';

export const floor: Record<string, ContentSound> = {
  vent: { on: { fx(k, e) { if (e.name === 'vent.warn') k.play('chargeStart', 0.7, 0.6 * k.vary(0.05), k.MID, e.x, e.z, 0, 0.4); else { k.play('flashover', 0.75, 1.15 * k.vary(0.06), k.HIGH, e.x, e.z, 0, 0.4); k.play('flare', 1, k.vary(0.08), k.MID, e.x, e.z); } return true; } } },
  slick: { on: { zone(k, e) { k.play('splat', 0.7, 1.25 * k.vary(0.08), k.MID, e.x, e.z); return true; } } },
  molten: { on: { zone(k, e) { const n = k.chain('molten', 0.15); if (n < 3) k.play('flare', 0.9 / (1 + 0.4 * n), 0.85 * k.vary(0.08), k.LOW, e.x, e.z); return true; } } },
  revive: { on: { fx(k) { k.play('rekindle', 1, 1, k.HURT, NaN, NaN, 0, 0.5); return true; } } },
};
