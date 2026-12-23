import type { Rig } from '../rigs.ts';
// No legs: a slumped skirt of clay that drags, and two arms it walks on.
export const kneader: Rig = {
  base: [null, 0, 0, 0], belly: ['base', 0, 0.62, 0], chest: ['belly', 0, 0.78, 0.06], load: ['chest', 0, 0.62, -0.5], head: ['chest', 0, 0.72, 0.62], mask: ['head', 0, 0.02, 0.24],
  armR: ['chest', -1.02, 0.4, 0.12], foreR: ['armR', 0, -0.82, 0], handR: ['foreR', 0, -0.84, 0], fingR: ['handR', 0, -0.4, 0.04], tipR: ['fingR', 0, -0.27, 0], thumbR: ['handR', 0.24, -0.1, -0.04],
  armL: ['chest', 1.02, 0.4, 0.12], foreL: ['armL', 0, -0.82, 0], handL: ['foreL', 0, -0.84, 0], fingL: ['handL', 0, -0.4, 0.04], tipL: ['fingL', 0, -0.27, 0], thumbL: ['handL', -0.24, -0.1, -0.04],
};
