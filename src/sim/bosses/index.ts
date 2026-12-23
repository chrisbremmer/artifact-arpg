// Every boss, as ordinary enemy definitions made by script.ts from the data in each boss's own file.
// Reach these through ENEMIES; importing this file before the world would start the import circle at the wrong end.
import type { EnemyDef } from '../enemies/index.ts';
import { boss, type BossDef } from './script.ts';
import { kneader } from './kneader.ts';

export const LIST: BossDef[] = [
  kneader,
];
export const BOSSES: Record<string, EnemyDef> = Object.fromEntries(LIST.map(b => [b.id, boss(b)]));
