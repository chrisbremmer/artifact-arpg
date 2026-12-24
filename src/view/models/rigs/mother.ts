import type { Rig } from '../rigs.ts';
// Everything hangs from the waist. Each coat of glaze has bones of its own, so a coat can swing late, and come off whole.
export const mother: Rig = {
  base: [null, 0, 0, 0], skirt: ['base', 0, 1.32, 0], tierB: ['skirt', 0, -0.03, 0], tierA: ['tierB', 0, 0.03, 0],
  torso: ['base', 0, 1.32, 0], bodice: ['torso', 0, 0.46, 0], mantle: ['torso', 0, 0.62, 0], head: ['torso', 0, 1.02, 0.03], hair: ['head', 0, 0.3, -0.07],
  armR: ['torso', -0.37, 0.64, 0], foreR: ['armR', 0, -0.56, 0], sleeveR: ['foreR', 0, -0.05, 0], handR: ['foreR', 0, -0.54, 0], ladle: ['handR', 0, -0.13, 0.03],
  armL: ['torso', 0.37, 0.64, 0], foreL: ['armL', 0, -0.56, 0], sleeveL: ['foreL', 0, -0.05, 0], handL: ['foreL', 0, -0.54, 0],
  // What was under it all along.
  pot: ['base', 0, 0, 0], pawR: ['pot', -0.5, 0.46, 0.12], pawL: ['pot', 0.5, 0.46, 0.12],
};
