import type { Rig } from '../rigs.ts';
/** t0..t2 the ridge from neck to rump, t3..t5 its left side, t6..t8 its right side, t9 over the tail. */
export const tileback: Rig = {
  body: [null, 0, 0.47, 0], head: ['body', 0, 0.0, 0.66], jaw: ['head', 0, -0.05, 0.02], tail: ['body', 0, 0.02, -0.74],
  t0: ['body', 0, 0.3, 0.36], t1: ['body', 0, 0.35, 0.02], t2: ['body', 0, 0.3, -0.34], t3: ['body', 0.33, 0.2, 0.3], t4: ['body', 0.38, 0.22, -0.04], t5: ['body', 0.33, 0.18, -0.38], t6: ['body', -0.33, 0.2, 0.3], t7: ['body', -0.38, 0.22, -0.04], t8: ['body', -0.33, 0.18, -0.38], t9: ['body', 0, 0.16, -0.64],
  legA: ['body', 0.36, -0.08, 0.36], footA: ['legA', 0, -0.2, 0], toeA: ['footA', 0, -0.2, 0], legB: ['body', 0.36, -0.08, -0.4], footB: ['legB', 0, -0.2, 0], toeB: ['footB', 0, -0.2, 0], legC: ['body', -0.36, -0.08, -0.4], footC: ['legC', 0, -0.2, 0], toeC: ['footC', 0, -0.2, 0], legD: ['body', -0.36, -0.08, 0.36], footD: ['legD', 0, -0.2, 0], toeD: ['footD', 0, -0.2, 0],
};
