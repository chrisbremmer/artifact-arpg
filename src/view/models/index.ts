import type { Seg } from './mesher.ts';
import { HERO_SEGS } from './hero.ts';
import { KNEADER_SEGS } from './kneader.ts';
import { SLIPJAR_SEGS } from './slipjar.ts';
import { WASTER_SEGS } from './waster.ts';
export const MODELS: Record<string, Seg[]> = { hero: HERO_SEGS, waster: WASTER_SEGS, slipjar: SLIPJAR_SEGS, kneader: KNEADER_SEGS };
