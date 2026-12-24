import type { Rig } from '../rigs.ts';
/** The plate turns about the hub's z axis; everything else hangs on the hub. */
export const platter: Rig = {
  hub: [null, 0, 0.86, 0], plate: ['hub', 0, 0, 0.06], eye: ['hub', 0, 0.02, 0.12], pack: ['hub', 0, -0.02, -0.12], armL: ['hub', 0.2, 0.04, -0.06], armR: ['hub', -0.2, 0.04, -0.06],
  thighL: ['hub', 0.19, -0.34, -0.12], shinL: ['thighL', 0, -0.24, 0], toeL: ['shinL', 0, -0.24, 0], thighR: ['hub', -0.19, -0.34, -0.12], shinR: ['thighR', 0, -0.24, 0], toeR: ['shinR', 0, -0.24, 0],
};
