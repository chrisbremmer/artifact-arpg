import { GROG_SEGS, MENDER_SEGS, PIP_SEGS, URN_SEGS } from '../../ui/hub/models.ts';
import { BELLWARDEN_SEGS } from './bellwarden.ts';
import { VATLING_SEGS } from './vatling.ts';
import { GLASSWIGHT_SEGS } from './glasswight.ts';
import { LADLER_SEGS } from './ladler.ts';
import type { Seg } from './mesher.ts';
import { BLOWPIPE_SEGS } from './blowpipe.ts';
import { CROCKLING_SEGS } from './crockling.ts';
import { CINDERLING_SEGS } from './cinderling.ts';
import { HERO_SEGS } from './hero.ts';
import { SAGGAR_SEGS } from './saggar.ts';
import { KNEADER_SEGS } from './kneader.ts';
import { MOTHER_SEGS } from './mother.ts';
import { UNBROKEN_SEGS } from './unbroken.ts';
import { SLIPJAR_SEGS } from './slipjar.ts';
import { PLATTER_SEGS } from './platter.ts';
import { STOKER_SEGS } from './stoker.ts';
import { CONEWARDEN_SEGS } from './conewarden.ts';
import { ASHMOTH_SEGS } from './ashmoth.ts';
import { FIREDOG_SEGS } from './firedog.ts';
import { TILEBACK_SEGS } from './tileback.ts';
import { WASTER_SEGS } from './waster.ts';
import { TONGS_SEGS } from './tongs.ts';
import { WHEEL_SEGS } from './wheel.ts';
export const MODELS: Record<string, Seg[]> = {
  hero: HERO_SEGS,
  waster: WASTER_SEGS,
  slipjar: SLIPJAR_SEGS,
  cinderling: CINDERLING_SEGS,
  stoker: STOKER_SEGS,
  platter: PLATTER_SEGS,
  tileback: TILEBACK_SEGS,
  conewarden: CONEWARDEN_SEGS,
  ashmoth: ASHMOTH_SEGS,
  firedog: FIREDOG_SEGS,
  saggar: SAGGAR_SEGS,
  crockling: CROCKLING_SEGS,
  bellwarden: BELLWARDEN_SEGS,
  ladler: LADLER_SEGS,
  glasswight: GLASSWIGHT_SEGS,
  vatling: VATLING_SEGS,
  tongs: TONGS_SEGS,
  wheel: WHEEL_SEGS,
  blowpipe: BLOWPIPE_SEGS,
  kneader: KNEADER_SEGS,
  mother: MOTHER_SEGS,
  unbroken: UNBROKEN_SEGS,
  mender: MENDER_SEGS,
  pip: PIP_SEGS,
  oldgrog: GROG_SEGS,
  voices: URN_SEGS,
};
