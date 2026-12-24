import type { Rig } from '../rigs.ts';
// It does not touch the ground: below the waist it is one long drop. The plate stands behind the head; p0 to p5 are its pieces, once it has any.
const ring = Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => ['p' + i, ['base', 0, 2.2, -0.3]])) as Rig;
export const unbroken: Rig = {
  base: [null, 0, 0, 0], hips: ['base', 0, 1.24, 0], tail: ['hips', 0, 0, 0], chest: ['hips', 0, 0.26, 0], halo: ['chest', 0, 0.74, -0.3], head: ['chest', 0, 0.76, 0.03], face: ['head', 0, 0.2, 0.06],
  armR: ['chest', -0.47, 0.5, 0], foreR: ['armR', 0, -0.5, 0], handR: ['foreR', 0, -0.48, 0], blade: ['handR', 0, -0.1, 0.02],
  armL: ['chest', 0.47, 0.5, 0], foreL: ['armL', 0, -0.5, 0], handL: ['foreL', 0, -0.48, 0], ...ring,
};
