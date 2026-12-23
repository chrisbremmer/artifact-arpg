import type { Input, WeaponId } from '../types.ts';
import type { World } from '../world.ts';
import { blowpipe } from './blowpipe.ts';
import { sherdblade } from './sherdblade.ts';
import { tongs } from './tongs.ts';
import { wheel } from './wheel.ts';
export interface Weapon {
  /** How far each button usefully reaches, in metres. Touch aiming looks for targets this far out; bots close in to a little less. */
  range: { attack: number; special: number };
  /** Is the special worth pressing right now? Bots ask; without it they press now and then. */
  ripe?(w: World): boolean;
  /** Begin a move. Called when a buffered press is allowed to act. */
  start(w: World, what: 'attack' | 'special' | 'dashslash'): void;
  /** Runs every step the hero is free to act. Returns true while the weapon controls the hero. */
  step(w: World, inp: Input): boolean;
  /** Runs every step after projectiles have moved, whatever the hero is doing: things that are out of the hand, or held in it. */
  tick?(w: World, inp: Input): void;
}
export const WEAPONS: Record<WeaponId, Weapon> = { sherdblade, tongs, wheel, blowpipe };
