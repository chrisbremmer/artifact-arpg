// Picks the view for a character. Each character lives in its own file.
import { createLadler } from './ladler.ts';
import { createBellwarden } from './bellwarden.ts';
import type { CharacterFactory } from '../contracts.ts';
import { createCrockling } from './crockling.ts';
import { createCinderling } from './cinderling.ts';
import { createHero } from './hero.ts';
import { createSaggar } from './saggar.ts';
import { createKneader } from './kneader.ts';
import { createSlipjar } from './slipjar.ts';
import { createStoker } from './stoker.ts';
import { createWaster } from './waster.ts';
import { createStandin } from './standin.ts';
const VIEWS: Record<string, CharacterFactory> = {
  hero: createHero,
  waster: createWaster,
  slipjar: createSlipjar,
  saggar: createSaggar,
  crockling: createCrockling,
  bellwarden: createBellwarden,
  ladler: createLadler,
  kneader: createKneader,
  cinderling: createCinderling,
  stoker: createStoker,
};
export const createCharacter: CharacterFactory = (def, seed, ctx) => { const make = VIEWS[def]; if (!make) throw new Error('no view for ' + def); return make(def, seed, ctx); };
