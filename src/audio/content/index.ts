// Sounds that belong to one enemy, boss, weapon, glaze or biome. One file each, one import and one entry here.
// The key is the owner's id: the part before the dot in 'fx' names, projectile and zone defs ('ladler.pour'), or the def itself.
// Imported by the sound-baking worker too: no DOM, no three.js.
import type { Actor, SimEvent, WorldView } from '../../sim/types.ts';
import type { Sfx } from '../recipe.ts';
import { floor } from './floor.ts';
import { kneader } from './kneader.ts';
import { saggar } from './saggar.ts';
import { crockling } from './crockling.ts';
import { cinderling } from './cinderling.ts';
import { stoker } from './stoker.ts';
import { tongs } from './tongs.ts';
import { wheel } from './wheel.ts';
import { blowpipe } from './blowpipe.ts';
import { bellwarden } from './bellwarden.ts';
import { ladler } from './ladler.ts';
import { platter } from './platter.ts';
import { tileback } from './tileback.ts';
import { firedog } from './firedog.ts';
import { ashmoth } from './ashmoth.ts';
import { conewarden } from './conewarden.ts';
import { celadon } from './celadon.ts';
import { glasswight } from './glasswight.ts';
import { vatling } from './vatling.ts';
import { unbroken } from './unbroken.ts';
import { mother } from './mother.ts';
import { lustre } from './lustreGlaze.ts';
import { ash, raku, oxblood, cobalt, tenmoku } from './glazes.ts';

export interface SoundKit {
  /** x, z in the world, or NaN for at the listener. rate shifts pitch and speed. */
  play(name: string, gain?: number, rate?: number, prio?: number, x?: number, z?: number, delay?: number, wet?: number): unknown;
  /** A warning tied to one actor's move: its peak (0.8 s in) lands after `dur` seconds, and it stops if the actor leaves `move`. With move '', id is a projectile and it stops when that is gone. For the later blows of an attack that has several. */
  warn(sound: string, id: number, move: string, dur: number, x: number, z: number, gain?: number): void;
  /** The boss's music breaks off, and only a thin thread of it comes back. For a last phase that is small and sad. */
  hush(): void;
  /** Voice priorities: WARN and HURT are never dropped or ducked. */
  LOW: number; MID: number; HIGH: number; WARN: number; HURT: number;
  /** How many of these came just before, each within `gap` seconds of the last: 0 for the first. For things that go off in chains. */
  chain(name: string, gap: number): number;
  /** 1, give or take k. */ vary(k: number): number;
  /** Music steps back: to this level, for `hold` seconds, returning over `rel`. */ duck(to: number, hold: number, rel: number): void;
}
export interface ContentSound {
  /** Where this owner lives, if it never appears in the first biome: one later biome only, or both ('late'). Its sounds are then baked when a run gets near, not at load. */
  set?: 'glazeworks' | 'longkiln' | 'late';
  /** Recipes, named '<owner>.<what>'. Baked at load, so keep them short and few: at most 5 sounds, 12 takes in all. */
  sfx?: Record<string, Sfx>;
  /** The warning for each attack, by the `move` of its windup event: a recipe whose peak sits 0.8 s in. It is stretched to land on the blow, and stops if the actor leaves `during` (default: the same move). */
  windup?: Record<string, { sound: string; during?: string }>;
  /** Called once when an actor begins a move, by the move's name. For a weapon, the actor is the hero. For what no event announces. */
  moves?: Record<string, (k: SoundKit, a: Actor, w: WorldView) => void>;
  /** A looping recipe that sounds while level(w) is above 0. Called every frame: allocate nothing. */
  held?: { sound: string; level(w: WorldView): number; rate?(w: WorldView): number };
  /** How it breaks. Default: a big fired body. */ body?: 'wet' | 'small' | 'glass' | 'huge';
  /** Events about this owner; for a weapon also the hero's swings, for the boss of the room also hostile slams. An actor's own swings, statuses and the hits it takes reach it too. Return true to replace the usual sound; otherwise both play. */
  on?: { [K in SimEvent['e']]?: (k: SoundKit, ev: Extract<SimEvent, { e: K }>, w: WorldView) => boolean | void };
}
export const CONTENT_SOUND: Record<string, ContentSound> = {
  ...floor,
  kneader,
  saggar,
  crockling,
  cinderling,
  stoker,
  tongs,
  wheel,
  blowpipe,
  bellwarden,
  ladler,
  platter,
  tileback,
  firedog,
  ashmoth,
  conewarden,
  celadon,
  glasswight,
  vatling,
  unbroken,
  mother,
  lustre,
  ash,
  raku,
  oxblood,
  cobalt,
  tenmoku,
};
