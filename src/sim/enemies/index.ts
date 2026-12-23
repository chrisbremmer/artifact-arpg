import type { Body, Strike, World } from '../world.ts';
import { waster } from './waster.ts';
import { crockling } from './crockling.ts';
import { saggar } from './saggar.ts';
import { slipjar } from './slipjar.ts';
export interface EnemyDef {
  hp: number; radius: number; height: number; mass: number; poise: number;
  init?(w: World, a: Body): void;
  think(w: World, a: Body): void;
  /** Poise broke (or, for light enemies, any solid hit). */
  stagger(w: World, a: Body, s: Strike): void;
  onDeath?(w: World, a: Body): void;
}
export const ENEMIES: Record<string, EnemyDef> = { waster, slipjar, saggar, crockling };
