import type { Rig } from '../rigs.ts';
/** A moth in the air. Wings reach out along x from hinges on its back and lie flat; turning one about z beats it. */
export const ashmoth: Rig = {
  body: [null, 0, 1.25, 0], tailA: ['body', 0, -0.02, -0.16], tailB: ['tailA', 0, -0.02, -0.22], head: ['body', 0, 0.05, 0.2], antL: ['head', 0.06, 0.1, 0.06], antR: ['head', -0.06, 0.1, 0.06],
  foreL: ['body', 0.08, 0.12, 0.08], foreR: ['body', -0.08, 0.12, 0.08], hindL: ['body', 0.08, 0.09, -0.08], hindR: ['body', -0.08, 0.09, -0.08], legs: ['body', 0, -0.12, 0.04],
};
