// Picks the view for a character. Each character lives in its own file, fetched when a run first needs it: together they are most of the game's size.
import type { CharacterFactory } from '../contracts.ts';
import { createStandin } from './standin.ts';
const VIEWS: Record<string, () => Promise<CharacterFactory>> = {
  waster: () => import('./waster.ts').then(m => m.createWaster),
  slipjar: () => import('./slipjar.ts').then(m => m.createSlipjar),
  saggar: () => import('./saggar.ts').then(m => m.createSaggar),
  crockling: () => import('./crockling.ts').then(m => m.createCrockling),
  bellwarden: () => import('./bellwarden.ts').then(m => m.createBellwarden),
  ladler: () => import('./ladler.ts').then(m => m.createLadler),
  glasswight: () => import('./glasswight.ts').then(m => m.createGlasswight),
  vatling: () => import('./vatling.ts').then(m => m.createVatling),
  kneader: () => import('./kneader.ts').then(m => m.createKneader),
  mother: () => import('./mother.ts').then(m => m.createMother),
  unbroken: () => import('./unbroken.ts').then(m => m.createUnbroken),
  cinderling: () => import('./cinderling.ts').then(m => m.createCinderling),
  stoker: () => import('./stoker.ts').then(m => m.createStoker),
  hero: () => import('./hero.ts').then(m => m.createHero),
  platter: () => import('./platter.ts').then(m => m.createPlatter),
  tileback: () => import('./tileback.ts').then(m => m.createTileback),
  firedog: () => import('./firedog.ts').then(m => m.createFiredog),
  ashmoth: () => import('./ashmoth.ts').then(m => m.createAshmoth),
  conewarden: () => import('./conewarden.ts').then(m => m.createConewarden),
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
