import type { Rig } from '../rigs.ts';
/** No legs: it glides on its hem. mA..mC the tall middle cone, lA..lB and rA..rB its neighbours; each joint can bend. */
export const conewarden: Rig = {
  robe: [null, 0, 0.5, 0], chest: ['robe', 0, 0.44, 0], mA: ['chest', 0, 0.12, 0.03], mB: ['mA', 0, 0.4, 0], mC: ['mB', 0, 0.36, 0], lA: ['chest', 0.27, 0.05, -0.02], lB: ['lA', 0, 0.32, 0], rA: ['chest', -0.27, 0.05, -0.02], rB: ['rA', 0, 0.32, 0],
  upL: ['chest', 0.32, -0.04, 0.04], foreL: ['upL', 0, -0.28, 0], handL: ['foreL', 0, -0.3, 0], upR: ['chest', -0.32, -0.04, 0.04], foreR: ['upR', 0, -0.28, 0], handR: ['foreR', 0, -0.3, 0],
};
