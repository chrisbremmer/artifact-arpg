import type { Rig } from '../rigs.ts';
/** Bellows on legs. The top board and three folds all turn about one hinge behind the nozzle. */
export const stoker: Rig = {
  base: [null, 0, 0.74, 0], fold0: ['base', 0, 0.05, 0.5], fold1: ['base', 0, 0.08, 0.5], fold2: ['base', 0, 0.11, 0.5], lid: ['base', 0, 0.14, 0.5], nozzle: ['base', 0, 0.02, 0.5],
  thighL: ['base', 0.36, -0.04, -0.1], shinL: ['thighL', 0, -0.36, 0], toeL: ['shinL', 0, -0.34, 0], thighR: ['base', -0.36, -0.04, -0.1], shinR: ['thighR', 0, -0.36, 0], toeR: ['shinR', 0, -0.34, 0],
};
