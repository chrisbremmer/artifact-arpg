// Bones of the people in the Mending Room. Same rules as src/view/models/rigs/: [parent, x, y, z] in the parent's space, faces +z, left is +x.
import type { Rig } from '../../view/models/rigs.ts';
export const mender: Rig = {
  body: [null, 0, 0, 0], hood: ['body', 0, 1.62, 0.1],
  armL: ['body', 0.36, 1.36, 0.16], foreL: ['armL', 0, -0.42, 0], handL: ['foreL', 0, -0.44, 0],
  armR: ['body', -0.36, 1.36, 0.16], foreR: ['armR', 0, -0.42, 0], handR: ['foreR', 0, -0.44, 0], brush: ['handR', 0, -0.2, 0],
};
export const pip: Rig = {
  body: [null, 0, 0.5, 0], lid: ['body', 0, 0.185, -0.125],
  legL: ['body', 0.11, -0.16, 0], shinL: ['legL', 0, -0.15, 0], footL: ['shinL', 0, -0.15, 0],
  legR: ['body', -0.11, -0.16, 0], shinR: ['legR', 0, -0.15, 0], footR: ['shinR', 0, -0.15, 0],
};
export const oldgrog: Rig = {
  body: [null, 0, 0, 0], lid: ['body', 0, 1.06, -0.3], sack: ['body', 0, 0.62, 0],
  armL: ['body', 0.5, 0.74, 0.14], foreL: ['armL', 0, -0.32, 0], fistL: ['foreL', 0, -0.32, 0],
  armR: ['body', -0.5, 0.74, 0.14], foreR: ['armR', 0, -0.32, 0], fistR: ['foreR', 0, -0.32, 0], pestle: ['fistR', 0, -0.05, 0],
};
export const voices: Rig = { body: [null, 0, 0, 0], lid: ['body', 0, 1.62, 0] };
