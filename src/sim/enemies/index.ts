import type { Body, Strike, World } from '../world.ts';
import { waster } from './waster.ts';
import { slipjar } from './slipjar.ts';
import { BOSSES } from '../bosses/index.ts';
export interface EnemyDef {
  hp: number; radius: number; height: number; mass: number; poise: number;
  /** A boss's name. Bosses barely flinch, cannot be shoved, and get their own health bar. */
  boss?: string;
  init?(w: World, a: Body): void;
  think(w: World, a: Body): void;
  /** Poise broke (or, for light enemies, any solid hit). */
  stagger(w: World, a: Body, s: Strike): void;
  onDeath?(w: World, a: Body): void;
}
export const ENEMIES: Record<string, EnemyDef> = { waster, slipjar, ...BOSSES };
