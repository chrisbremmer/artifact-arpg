import type { Rig } from '../rigs.ts';
export const slipjar: Rig = {
  body: [null, 0, 0, 0], lid: ['body', 0, 0.99, -0.3], clay: ['body', 0, 0.72, 0], glob: ['clay', 0, 0.06, 0.27],
  strand0: ['body', -0.2, 0.95, 0.22], strand1: ['body', -0.05, 0.95, 0.29], strand2: ['body', 0.13, 0.95, 0.26], strand3: ['body', 0.27, 0.95, 0.1],
  leg0: ['body', 0.27, 0.2, 0.25], tib0: ['leg0', 0, -0.32, 0], toe0: ['tib0', 0, -0.44, 0],
  leg1: ['body', 0.27, 0.2, -0.25], tib1: ['leg1', 0, -0.32, 0], toe1: ['tib1', 0, -0.44, 0],
  leg2: ['body', -0.27, 0.2, -0.25], tib2: ['leg2', 0, -0.32, 0], toe2: ['tib2', 0, -0.44, 0],
  leg3: ['body', -0.27, 0.2, 0.25], tib3: ['leg3', 0, -0.32, 0], toe3: ['tib3', 0, -0.44, 0],
};
