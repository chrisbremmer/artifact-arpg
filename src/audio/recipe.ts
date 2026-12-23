import type { Rng } from '../core/rng.ts';
import type { Sig } from './dsp.ts';
/** One sound: n takes of it, each made from its own random numbers. */
export interface Sfx { /** Baked only when a run nears this biome. Absent: at load. */ set?: string; n: number; /** loudest 50 ms, dB */ db: number; hp?: number; tail?: number; sr?: number; loop?: number; make(r: Rng, v: number): Sig[] }
