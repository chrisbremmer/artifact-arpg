import type { Rig } from '../rigs.ts';
/** A hand on two fingers. f*: curled over the coal, bones run up; th: the thumb; leg/shin/toe: the two it runs on, bones run down. */
export const cinderling: Rig = {
  palm: [null, 0, 0.36, 0], coal: ['palm', 0, 0.13, 0.01], stump: ['palm', 0, 0.0, -0.13],
  f0: ['palm', 0.125, 0.04, -0.09], g0: ['f0', 0, 0.16, 0], f1: ['palm', 0.0, 0.05, -0.145], g1: ['f1', 0, 0.18, 0], f2: ['palm', -0.125, 0.04, -0.08], g2: ['f2', 0, 0.155, 0],
  th: ['palm', 0.12, 0.02, 0.11], ti: ['th', 0, 0.12, 0],
  legL: ['palm', 0.085, -0.05, 0.03], shinL: ['legL', 0, -0.17, 0], toeL: ['shinL', 0, -0.17, 0], legR: ['palm', -0.085, -0.05, 0.03], shinR: ['legR', 0, -0.17, 0], toeR: ['shinR', 0, -0.17, 0],
};
