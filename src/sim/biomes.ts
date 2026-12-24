// The shape of a run: which biome each room is in, who lives there, and what the floor does.
import type { Rng } from '../core/rng.ts';
import type { Biome, Room } from './types.ts';
import { ENEMIES } from './enemies/index.ts';
import { bossAt } from './bosses/plan.ts';

/** Rooms in a run, and in each biome. The last room of a biome belongs to its boss. */
export const ROOMS = 18, PER_BIOME = 6;
export const BIOMES: readonly Biome[] = ['breakage', 'glazeworks', 'longkiln'];
export const biomeAt = (index: number): Biome => BIOMES[Math.min(BIOMES.length - 1, Math.floor(index / PER_BIOME))]!;

/** from: first room of the run it appears in, where it opens the first wave. cost: its share of a wave, a Waster being 1. most: at once in one wave. pack: arrives in a group. */
interface Resident { def: string; weight: number; from: number; cost: number; most?: number; pack?: readonly [number, number] }
const R = (def: string, weight: number, from: number, cost: number, most = 9, pack?: readonly [number, number]): Resident => ({ def, weight, from, cost, most, ...(pack ? { pack } : {}) });
const CRAB = [4, 6] as const, CINDER = [2, 4] as const;
export const RESIDENTS: Record<Biome, readonly Resident[]> = {
  breakage: [R('waster', 5, 0, 1), R('slipjar', 4, 0, 1), R('crockling', 2.5, 1, 1.6, 6, CRAB), R('saggar', 2.5, 2, 1.4, 2), R('bellwarden', 1.5, 3, 1.4, 1)],
  glazeworks: [R('waster', 2, 6, 1), R('slipjar', 2, 6, 1), R('ladler', 3, 6, 1.2, 3), R('vatling', 3, 7, 1.2, 3), R('crockling', 2, 7, 1.6, 6, CRAB), R('platter', 2, 8, 1.3, 2), R('glasswight', 2.5, 9, 1.4, 2), R('saggar', 1.5, 9, 1.4, 2), R('tileback', 2, 10, 1.8, 2)],
  longkiln: [R('waster', 2, 12, 1), R('cinderling', 2.5, 12, 1.2, 6, CINDER), R('stoker', 2.5, 13, 1.6, 2), R('firedog', 2.5, 14, 2, 2), R('crockling', 1, 14, 1.6, 6, CRAB), R('ashmoth', 2.5, 15, 1.1, 4), R('conewarden', 1.5, 16, 1.7, 1), R('platter', 1, 15, 1.3, 2), R('tileback', 1, 15, 1.8, 2), R('bellwarden', 1, 16, 1.4, 1)],
};
/** Everyone a biome can hold, its boss included. */
export const castOf = (b: Biome): string[] => [...RESIDENTS[b].map(r => r.def).filter(d => ENEMIES[d]), bossAt(BIOMES.indexOf(b) * PER_BIOME + PER_BIOME - 1)!];
/** Too small to be worth a champion. */
const SMALL = new Set(['crockling', 'cinderling', 'vatling']);
/** Bodies in one wave, so that a crowd stays readable and fast. */
const BODIES = 14;

export function waves(g: Rng, i: number, biome: Biome): Room['waves'] {
  const w = (def: string, elite = false) => ({ def, elite });
  if (i === 0) return [[w('waster'), w('waster')], [w('slipjar'), w('waster'), w('waster'), w('waster')], [w('waster'), w('waster'), w('waster'), w('slipjar'), w('slipjar')]];
  // Whoever has not been built yet is left out.
  const home = RESIDENTS[biome].filter(r => r.from <= i && ENEMIES[r.def]), out: Room['waves'] = [], n = Math.min(4, 3 + Math.floor(i / 4)), news = home.filter(r => r.from === i);
  for (let k = 0; k < n; k++) {
    let left = Math.min(12, 2 + Math.min(i, 5) * 0.9 + Math.max(0, i - 7) * 0.84 + k), last = 0; const wave: Room['waves'][number] = [], count = new Map<string, number>();
    const add = (r: Resident) => { const p = r.pack ? g.int(r.pack[0], r.pack[1]) : 1; for (let q = 0; q < p && wave.length < BODIES; q++) wave.push(w(r.def)); count.set(r.def, (count.get(r.def) ?? 0) + p); left -= r.cost; };
    if (k === 0) for (const r of news) add(r);
    while (left > 0.4 && wave.length < BODIES && last++ < 40) {
      const pool = home.filter(r => r.cost <= left + 0.6 && (count.get(r.def) ?? 0) < (r.most ?? 9)); if (!pool.length) break;
      let t = g.range(0, pool.reduce((s, r) => s + r.weight, 0)), pick = pool[0]!; for (const r of pool) if ((t -= r.weight) <= 0) { pick = r; break; } add(pick);
    }
    if (i > 1 && k === n - 1) { let e = i > 6 ? 2 : 1; for (const s of wave) if (e && !SMALL.has(s.def)) { s.elite = true; e--; } }
    out.push(wave);
  }
  return out;
}

/** Lasting patches of floor. The Breakage has none: its only hazard is what gets spilled. */
export const HAZARDS: Record<Biome, { def: 'slick' | 'vent'; count: readonly [number, number]; r: readonly [number, number] } | null> = {
  breakage: null, glazeworks: { def: 'slick', count: [3, 5], r: [1.9, 2.9] }, longkiln: { def: 'vent', count: [3, 5], r: [1.15, 1.15] },
};
