import type { GlazeId } from '../../sim/types.ts';
import type { SoundKit } from './index.ts';
/** What a glaze adds to any weapon's swing. */
export function glaze(k: SoundKit, g: GlazeId | null, heavy: boolean): void {
  if (g === 'oxblood') k.play('edgeFire', heavy ? 1.3 : 0.9, k.vary(0.1) * (heavy ? 0.85 : 1.05), k.HIGH); else if (g === 'cobalt') k.play('charged', 0.9, k.vary(0.1), k.LOW);
}
