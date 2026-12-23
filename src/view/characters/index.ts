// Picks the view for a character. Each character lives in its own file.
import type { CharacterFactory } from '../contracts.ts';
import { createCinderling } from './cinderling.ts';
import { createHero } from './hero.ts';
import { createPlatter } from './platter.ts';
import { createSlipjar } from './slipjar.ts';
import { createStoker } from './stoker.ts';
import { createTileback } from './tileback.ts';
import { createWaster } from './waster.ts';
import { createStandin } from './standin.ts';
const VIEWS: Record<string, CharacterFactory> = { hero: createHero, waster: createWaster, slipjar: createSlipjar, cinderling: createCinderling, stoker: createStoker, platter: createPlatter, tileback: createTileback, kneader: createStandin };
export const createCharacter: CharacterFactory = (def, seed, ctx) => { const make = VIEWS[def]; if (!make) throw new Error('no view for ' + def); return make(def, seed, ctx); };
