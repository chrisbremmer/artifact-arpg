// Picks the view for a character. Each character lives in its own file, fetched when a run first needs it: together they are most of the game's size.
import type { CharacterFactory } from '../contracts.ts';
import { createCrockling } from './crockling.ts';
import { createCinderling } from './cinderling.ts';
import { createHero } from './hero.ts';
import { createPlatter } from './platter.ts';
import { createSaggar } from './saggar.ts';
import { createKneader } from './kneader.ts';
import { createSlipjar } from './slipjar.ts';
import { createStoker } from './stoker.ts';
import { createTileback } from './tileback.ts';
import { createConewarden } from './conewarden.ts';
import { createAshmoth } from './ashmoth.ts';
import { createFiredog } from './firedog.ts';
import { createWaster } from './waster.ts';
import { createStandin } from './standin.ts';
const VIEWS: Record<string, CharacterFactory> = {
  hero: createHero,
  waster: createWaster,
  slipjar: createSlipjar,
  cinderling: createCinderling,
  stoker: createStoker,
  platter: createPlatter,
  tileback: createTileback,
  conewarden: createConewarden,
  ashmoth: createAshmoth,
  firedog: createFiredog,
  kneader: createKneader,
  saggar: createSaggar,
  crockling: createCrockling,
import { createStandin } from './standin.ts';
const VIEWS: Record<string, () => Promise<CharacterFactory>> = {
  hero: () => import('./hero.ts').then(m => m.createHero),
  waster: () => import('./waster.ts').then(m => m.createWaster),
  slipjar: () => import('./slipjar.ts').then(m => m.createSlipjar),
  saggar: () => import('./saggar.ts').then(m => m.createSaggar),
  crockling: () => import('./crockling.ts').then(m => m.createCrockling),
  kneader: () => import('./kneader.ts').then(m => m.createKneader),
  cinderling: () => import('./cinderling.ts').then(m => m.createCinderling),
  stoker: () => import('./stoker.ts').then(m => m.createStoker),
};
const got: Record<string, CharacterFactory> = {};
export const isReady = (def: string) => def in got;
/** Fetch these characters. One that cannot be fetched after three tries plays as a plain shape, so a bad connection never ends a run. */
export async function prepare(defs: Iterable<string>): Promise<void> {
  await Promise.all([...defs].filter(d => !got[d]).map(async d => {
    for (let n = 0; n < 3 && !got[d]; n++) try { got[d] = (await VIEWS[d]?.()) ?? createStandin; } catch (e) { if (n === 2) { console.warn('no model for ' + d, e); got[d] = createStandin; } else await new Promise(r => setTimeout(r, 400 * (n + 1))); }
  }));
}
/** prepare() must have finished for this character. */
export const createCharacter: CharacterFactory = (def, seed, ctx) => (got[def] ?? createStandin)(def, seed, ctx);
