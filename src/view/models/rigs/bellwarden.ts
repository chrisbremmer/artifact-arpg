import type { Rig } from '../rigs.ts';
export const bellwarden: Rig = {
  hips: [null, 0, 0.8, 0], chest: ['hips', 0, 0.08, 0], head: ['chest', 0, 0.6, 0.02], bell: ['chest', 0, 0.36, 0.02],
  armR: ['chest', -0.15, 0.46, 0], foreR: ['armR', 0, -0.4, 0], handR: ['foreR', 0, -0.4, 0], armL: ['chest', 0.15, 0.46, 0], foreL: ['armL', 0, -0.4, 0], handL: ['foreL', 0, -0.4, 0],
  thighL: ['hips', 0.12, 0, 0], shinL: ['thighL', 0, -0.4, 0], footL: ['shinL', 0, -0.42, 0], thighR: ['hips', -0.12, 0, 0], shinR: ['thighR', 0, -0.4, 0], footR: ['shinR', 0, -0.42, 0],
};
