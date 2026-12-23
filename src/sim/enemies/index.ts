import type { Body, Strike, World } from '../world.ts';
import { cinderling } from './cinderling.ts';
import { stoker } from './stoker.ts';
import { waster } from './waster.ts';
import { slipjar } from './slipjar.ts';
export interface EnemyDef {
  hp: number; radius: number; height: number; mass: number; poise: number;
  init?(w: World, a: Body): void;
  think(w: World, a: Body): void;
  /** Poise broke (or, for light enemies, any solid hit). */
  stagger(w: World, a: Body, s: Strike): void;
  /** Asked when a blow would kill. True: it stays at 1 health and the blow only throws it. */
  spare?(w: World, a: Body, s: Strike): boolean;
  onDeath?(w: World, a: Body): void;
}
export const ENEMIES: Record<string, EnemyDef> = { waster, slipjar, cinderling, stoker };
