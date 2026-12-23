import type { Seg } from './mesher.ts';
import { CROCKLING_SEGS } from './crockling.ts';
import { HERO_SEGS } from './hero.ts';
import { SAGGAR_SEGS } from './saggar.ts';
import { BELLWARDEN_SEGS } from './bellwarden.ts';
import { SLIPJAR_SEGS } from './slipjar.ts';
import { WASTER_SEGS } from './waster.ts';
export const MODELS: Record<string, Seg[]> = { hero: HERO_SEGS, waster: WASTER_SEGS, slipjar: SLIPJAR_SEGS, saggar: SAGGAR_SEGS, crockling: CROCKLING_SEGS, bellwarden: BELLWARDEN_SEGS };
