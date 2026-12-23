import { BELLWARDEN_SEGS } from './bellwarden.ts';
import { GLASSWIGHT_SEGS } from './glasswight.ts';
import { LADLER_SEGS } from './ladler.ts';
import { GROG_SEGS, MENDER_SEGS, PIP_SEGS, URN_SEGS } from '../../ui/hub/models.ts';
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
import { STOKER_SEGS } from './stoker.ts';
export const MODELS: Record<string, Seg[]> = {
  hero: HERO_SEGS,
  waster: WASTER_SEGS,
  slipjar: SLIPJAR_SEGS,
  saggar: SAGGAR_SEGS,
  crockling: CROCKLING_SEGS,
  bellwarden: BELLWARDEN_SEGS,
  ladler: LADLER_SEGS,
  glasswight: GLASSWIGHT_SEGS,
  tongs: TONGS_SEGS,
  wheel: WHEEL_SEGS,
  blowpipe: BLOWPIPE_SEGS,
  cinderling: CINDERLING_SEGS,
  stoker: STOKER_SEGS,
  kneader: KNEADER_SEGS,
  mender: MENDER_SEGS,
  pip: PIP_SEGS,
  oldgrog: GROG_SEGS,
  voices: URN_SEGS,
};
