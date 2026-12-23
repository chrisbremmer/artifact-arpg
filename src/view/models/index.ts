import type { Seg } from './mesher.ts';
import { BLOWPIPE_SEGS } from './blowpipe.ts';
import { CROCKLING_SEGS } from './crockling.ts';
import { CINDERLING_SEGS } from './cinderling.ts';
import { HERO_SEGS } from './hero.ts';
import { SAGGAR_SEGS } from './saggar.ts';
import { KNEADER_SEGS } from './kneader.ts';
import { SLIPJAR_SEGS } from './slipjar.ts';
import { TONGS_SEGS } from './tongs.ts';
import { WASTER_SEGS } from './waster.ts';
import { WHEEL_SEGS } from './wheel.ts';
export const MODELS: Record<string, Seg[]> = {
  hero: HERO_SEGS,
  waster: WASTER_SEGS,
  slipjar: SLIPJAR_SEGS,
  saggar: SAGGAR_SEGS,
  crockling: CROCKLING_SEGS,
  tongs: TONGS_SEGS,
  wheel: WHEEL_SEGS,
  blowpipe: BLOWPIPE_SEGS,
};
import { STOKER_SEGS } from './stoker.ts';
import { WASTER_SEGS } from './waster.ts';
export const MODELS: Record<string, Seg[]> = { hero: HERO_SEGS, waster: WASTER_SEGS, slipjar: SLIPJAR_SEGS, cinderling: CINDERLING_SEGS, stoker: STOKER_SEGS };
export const MODELS: Record<string, Seg[]> = { hero: HERO_SEGS, waster: WASTER_SEGS, slipjar: SLIPJAR_SEGS, kneader: KNEADER_SEGS };
