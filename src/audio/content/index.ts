// Sounds that belong to one enemy, boss, weapon, glaze or biome. One file each, one import and one entry here.
// The key is the owner's id: the part before the dot in 'fx' names, projectile and zone defs ('ladler.pour'), or the def itself.
// Imported by the sound-baking worker too: no DOM, no three.js.
import type { SimEvent, WorldView } from '../../sim/types.ts';
import type { Sfx } from '../recipe.ts';
import { floor } from './floor.ts';

export interface SoundKit {
  /** x, z in the world, or NaN for at the listener. rate shifts pitch and speed. */
  play(name: string, gain?: number, rate?: number, prio?: number, x?: number, z?: number, delay?: number, wet?: number): unknown;
  /** Voice priorities: WARN and HURT are never dropped or ducked. */
  LOW: number; MID: number; HIGH: number; WARN: number; HURT: number;
  /** 1, give or take k. */ vary(k: number): number;
  /** Music steps back: to this level, for `hold` seconds, returning over `rel`. */ duck(to: number, hold: number, rel: number): void;
}
export interface ContentSound {
  /** The biome this owner lives in ('glazeworks', 'longkiln'), if it never appears before it. Its sounds are then baked when a run gets near, not at load. */
  set?: 'glazeworks' | 'longkiln';
  /** Recipes, named '<owner>.<what>'. Baked at load, so keep them short and few: at most 5 sounds, 12 takes in all. */
  sfx?: Record<string, Sfx>;
  /** The warning for each attack, by the `move` of its windup event: a recipe whose peak sits 0.8 s in. It is stretched to land on the blow, and stops if the actor leaves `during` (default: the same move). */
  windup?: Record<string, { sound: string; during?: string }>;
  /** Events about this owner. Return true to replace the usual sound; otherwise both play. */
  on?: { [K in SimEvent['e']]?: (k: SoundKit, ev: Extract<SimEvent, { e: K }>, w: WorldView) => boolean | void };
}
export const CONTENT_SOUND: Record<string, ContentSound> = {
  ...floor,
};
