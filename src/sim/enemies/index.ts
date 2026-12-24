import type { Body, Strike, World } from '../world.ts';
import type { Things } from '../things.ts';
import { BOSSES } from '../bosses/index.ts';
import { bellwarden } from './bellwarden.ts';
import { ladler } from './ladler.ts';
import { glasswight } from './glasswight.ts';
import { vatling } from './vatling.ts';
import { glasswight } from './glasswight.ts';
import { ladler } from './ladler.ts';
import type { Body, Strike, World } from '../world.ts';
import type { Things } from '../things.ts';
import { BOSSES } from '../bosses/index.ts';
import { cinderling } from './cinderling.ts';
import { platter } from './platter.ts';
import { stoker } from './stoker.ts';
import { tileback } from './tileback.ts';
import { conewarden } from './conewarden.ts';
import { ashmoth } from './ashmoth.ts';
import { firedog } from './firedog.ts';
import { waster } from './waster.ts';
import { crockling } from './crockling.ts';
import { saggar } from './saggar.ts';
import { slipjar } from './slipjar.ts';
export interface EnemyDef extends Things {
  hp: number; radius: number; height: number; mass: number; poise: number;
  /** A boss's name. Bosses barely flinch, cannot be shoved, and get their own health bar. */
  boss?: string;
  init?(w: World, a: Body): void;
  think(w: World, a: Body): void;
  /** Poise broke (or, for light enemies, any solid hit). */
  stagger(w: World, a: Body, s: Strike): void;
  onDeath?(w: World, a: Body): void;
  /** Share of a blow's damage and knockback that gets through, asked for every blow, ember and wave included (never for burning). Poise damage always lands in full. */
  guard?(w: World, a: Body, s: Strike): number;
  /** Asked when a blow would kill. True: it stays at 1 health, and the knockback, flash and hit happen as usual. */
  spare?(w: World, a: Body, s: Strike): boolean;
  /** Crosses gaps in the floor, and patches of ground do not touch it. It still cannot leave the room. */
  flies?: boolean;
}
export const ENEMIES: Record<string, EnemyDef> = {
  waster,
  slipjar,
  saggar,
  crockling,
  bellwarden,
  ladler,
  glasswight,
  vatling,
  ...BOSSES,
  cinderling,
  stoker,
  platter,
  tileback,
  conewarden,
  ashmoth,
  firedog,
};
