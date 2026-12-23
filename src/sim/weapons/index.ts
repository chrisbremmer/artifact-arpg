import type { Input, WeaponId } from '../types.ts';
import type { World } from '../world.ts';
import { sherdblade } from './sherdblade.ts';
export interface Weapon {
  /** Begin a move. Called when a buffered press is allowed to act. */
  start(w: World, what: 'attack' | 'special' | 'dashslash'): void;
  /** Runs every step. Returns true while the weapon controls the hero. */
  step(w: World, inp: Input): boolean;
}
export const WEAPONS: Partial<Record<WeaponId, Weapon>> = { sherdblade };
