import type { Seg } from './mesher.ts';
import { CINDERLING_SEGS } from './cinderling.ts';
import { HERO_SEGS } from './hero.ts';
import { SLIPJAR_SEGS } from './slipjar.ts';
import { PLATTER_SEGS } from './platter.ts';
import { STOKER_SEGS } from './stoker.ts';
import { TILEBACK_SEGS } from './tileback.ts';
import { WASTER_SEGS } from './waster.ts';
export const MODELS: Record<string, Seg[]> = { hero: HERO_SEGS, waster: WASTER_SEGS, slipjar: SLIPJAR_SEGS, cinderling: CINDERLING_SEGS, stoker: STOKER_SEGS, platter: PLATTER_SEGS, tileback: TILEBACK_SEGS };
