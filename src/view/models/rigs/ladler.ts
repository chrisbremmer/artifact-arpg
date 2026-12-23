import type { Rig } from '../rigs.ts';
export const ladler: Rig = {
  hub: [null, 0, 0.7, 0], yoke: ['hub', 0, 0.1, 0], bowl: ['yoke', 0, 0.5, 0], melt: ['bowl', 0, 0.09, 0], tail: ['bowl', 0, 0.02, -0.38], bob: ['tail', 0, 0.3, -0.62],
  leg0: ['hub', 0.14, 0, 0.09], shin0: ['leg0', 0, -0.44, 0], toe0: ['shin0', 0, -0.46, 0], leg1: ['hub', -0.14, 0, 0.09], shin1: ['leg1', 0, -0.44, 0], toe1: ['shin1', 0, -0.46, 0], leg2: ['hub', 0, 0, -0.16], shin2: ['leg2', 0, -0.44, 0], toe2: ['shin2', 0, -0.46, 0],
};
