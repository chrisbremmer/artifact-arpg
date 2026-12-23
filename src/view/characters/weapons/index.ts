// The hero's weapons besides the Sherdblade, which is part of the hero's own sculpt. One file each: poses and how the thing moves.
import type { WeaponId } from '../../../sim/types.ts';
import type { ViewCtx } from '../../contracts.ts';
import { BlowpipeArm } from './blowpipe.ts';
import type { Arm } from './kit.ts';
import { TongsArm } from './tongs.ts';
import { WheelArm } from './wheel.ts';
export type { Arm } from './kit.ts';
export function createArm(id: WeaponId, seed: number, ctx: ViewCtx): Arm | null {
  return id === 'tongs' ? new TongsArm(seed, ctx) : id === 'wheel' ? new WheelArm(seed, ctx) : id === 'blowpipe' ? new BlowpipeArm(seed, ctx) : null;
}
