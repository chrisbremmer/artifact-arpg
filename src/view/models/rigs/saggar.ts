import type { Rig } from '../rigs.ts';
export const saggar: Rig = {
  hips: [null, 0, 0.46, 0], box: ['hips', 0, 0.04, 0], lid: ['box', 0, 1.14, -0.46], door: ['box', 0, 0.1, 0.47], ware: ['box', 0, 0.09, 0.02],
  armR: ['box', -0.62, 0.8, 0.12], foreR: ['armR', 0, -0.34, 0], handR: ['foreR', 0, -0.34, 0], armL: ['box', 0.62, 0.8, 0.12], foreL: ['armL', 0, -0.34, 0], handL: ['foreL', 0, -0.34, 0],
  thighL: ['hips', 0.28, 0.02, 0], footL: ['thighL', 0, -0.26, 0], thighR: ['hips', -0.28, 0.02, 0], footR: ['thighR', 0, -0.26, 0],
};
