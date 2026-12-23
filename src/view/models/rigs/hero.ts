import type { Rig } from '../rigs.ts';
export const hero: Rig = {
  hips: [null, 0, 0.98, 0], spine: ['hips', 0, 0.06, 0], chest: ['spine', 0, 0.15, 0], neck: ['chest', 0, 0.305, -0.005], head: ['neck', 0, 0.05, 0.012],
  pauldron: ['chest', 0.215, 0.245, 0], cap: ['chest', -0.215, 0.245, 0],
  armL: ['chest', 0.215, 0.225, 0], foreL: ['armL', 0, -0.275, 0], handL: ['foreL', 0, -0.265, 0],
  armR: ['chest', -0.215, 0.225, 0], foreR: ['armR', 0, -0.275, 0], handR: ['foreR', 0, -0.265, 0],
  thighL: ['hips', 0.095, -0.05, 0], shinL: ['thighL', 0, -0.43, 0], footL: ['shinL', 0, -0.415, 0],
  thighR: ['hips', -0.095, -0.05, 0], shinR: ['thighR', 0, -0.43, 0], footR: ['shinR', 0, -0.415, 0],
  weapon: ['handR', 0, -0.092, 0],
};
