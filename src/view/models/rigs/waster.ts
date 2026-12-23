import type { Rig } from '../rigs.ts';
export const waster: Rig = {
  hips: [null, 0, 0.6, 0], chest: ['hips', 0, 0.2, 0], hump: ['chest', -0.03, 0.52, -0.2], crown: ['hump', -0.03, 0.42, -0.06], head: ['chest', 0.09, 0.66, 0.37], jaw: ['head', 0, -0.05, -0.04],
  plates: ['chest', 0.44, 0.6, 0.02],
  armR: ['chest', -0.5, 0.6, 0.04], foreR: ['armR', 0, -0.4, 0], armL: ['chest', 0.48, 0.46, 0.08], foreL: ['armL', 0, -0.32, 0], handL: ['foreL', 0, -0.32, 0],
  thighL: ['hips', 0.25, -0.06, 0], footL: ['thighL', 0, -0.32, 0], thighR: ['hips', -0.25, -0.06, 0], footR: ['thighR', 0, -0.32, 0],
};
