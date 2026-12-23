import type { Rig } from '../rigs.ts';
/** Two halves per hand, each turning on its rivet. Space of a pair: origin in the fist, +y to the tips, z the way the jaws open. */
export const RIVET = 0.17;
export const tongs: Rig = { Ra: [null, 0, 0, 0], Rb: [null, 0, 0, 0], La: [null, 0, 0, 0], Lb: [null, 0, 0, 0] };
