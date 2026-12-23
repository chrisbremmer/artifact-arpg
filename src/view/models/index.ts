import type { Seg } from './mesher.ts';
import { BLOWPIPE_SEGS } from './blowpipe.ts';
import { HERO_SEGS } from './hero.ts';
import { SLIPJAR_SEGS } from './slipjar.ts';
import { TONGS_SEGS } from './tongs.ts';
import { WASTER_SEGS } from './waster.ts';
import { WHEEL_SEGS } from './wheel.ts';
export const MODELS: Record<string, Seg[]> = { hero: HERO_SEGS, waster: WASTER_SEGS, slipjar: SLIPJAR_SEGS, tongs: TONGS_SEGS, wheel: WHEEL_SEGS, blowpipe: BLOWPIPE_SEGS };
