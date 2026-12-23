import type { Input, WeaponId } from '../types.ts';
import type { World } from '../world.ts';
import type { Things } from '../things.ts';
import { sherdblade } from './sherdblade.ts';
export interface Weapon extends Things {
  /** A new run, or a room just entered: forget everything in flight. Per-run state belongs in w.hero.ai. */
  reset?(w: World): void;
  /** Runs every step after the projectiles have moved, whatever the hero is doing, hit-stop included: for a weapon that lives away from the hand. */
  tick?(w: World, inp: Input): void;
  /** How far attack and special reach, in metres, for touch aiming and bots. */
  range?: { attack: number; special: number };
  /** Begin a move. Called when a buffered press is allowed to act. */
  start(w: World, what: 'attack' | 'special' | 'dashslash'): void;
  /** Runs every step. Returns true while the weapon controls the hero. */
  step(w: World, inp: Input): boolean;
}
export const WEAPONS: Partial<Record<WeaponId, Weapon>> = { sherdblade };
