import type { Rig } from '../rigs.ts';
/** Arms and legs run along -y. The poker and the andiron hang from the hands but are aimed on their own; both stand along +y. */
export const firedog: Rig = {
  hips: [null, 0, 0.94, 0], chest: ['hips', 0, 0.16, 0], head: ['chest', 0, 0.56, 0.1], jaw: ['head', 0, 0.0, 0.08], tail: ['hips', 0, 0.06, -0.2],
  upL: ['chest', 0.39, 0.4, 0], foreL: ['upL', 0, -0.32, 0], handL: ['foreL', 0, -0.3, 0], dog: ['handL', 0, 0, 0], upR: ['chest', -0.39, 0.4, 0], foreR: ['upR', 0, -0.32, 0], handR: ['foreR', 0, -0.3, 0], poker: ['handR', 0, 0, 0],
  thighL: ['hips', 0.17, -0.06, 0], shinL: ['thighL', 0, -0.42, 0], toeL: ['shinL', 0, -0.4, 0], thighR: ['hips', -0.17, -0.06, 0], shinR: ['thighR', 0, -0.42, 0], toeR: ['shinR', 0, -0.4, 0],
};
