import type { Rig } from '../rigs.ts';
export const glasswight: Rig = {
  base: [null, 0, 0, 0], stem: ['base', 0, 0.09, 0], waist: ['stem', 0, 0.6, 0], chest: ['waist', 0, 0.44, 0], head: ['chest', 0, 0.62, 0.03],
  armR: ['chest', -0.2, 0.36, 0], foreR: ['armR', 0, -0.4, 0], armL: ['chest', 0.2, 0.36, 0], foreL: ['armL', 0, -0.4, 0],
};
