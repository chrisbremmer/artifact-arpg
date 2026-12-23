import type { Seg } from './mesher.ts';
import { HERO_SEGS } from './hero.ts';
import { SLIPJAR_SEGS } from './slipjar.ts';
import { WASTER_SEGS } from './waster.ts';
import { GROG_SEGS, MENDER_SEGS, PIP_SEGS, URN_SEGS } from '../../ui/hub/models.ts';
export const MODELS: Record<string, Seg[]> = { hero: HERO_SEGS, waster: WASTER_SEGS, slipjar: SLIPJAR_SEGS, mender: MENDER_SEGS, pip: PIP_SEGS, oldgrog: GROG_SEGS, voices: URN_SEGS };
