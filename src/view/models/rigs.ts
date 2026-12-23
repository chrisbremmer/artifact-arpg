// Bone layouts shared by the sculptor and the runtime. [parent, x, y, z] in the parent's space; characters face +z, their left is +x.
export type Rig = Record<string, [string | null, number, number, number]>;
export const RIGS: Record<string, Rig> = {
  hero: {
    hips: [null, 0, 0.98, 0], spine: ['hips', 0, 0.06, 0], chest: ['spine', 0, 0.15, 0], neck: ['chest', 0, 0.305, -0.005], head: ['neck', 0, 0.05, 0.012],
    pauldron: ['chest', 0.215, 0.245, 0], cap: ['chest', -0.215, 0.245, 0],
    armL: ['chest', 0.215, 0.225, 0], foreL: ['armL', 0, -0.275, 0], handL: ['foreL', 0, -0.265, 0],
    armR: ['chest', -0.215, 0.225, 0], foreR: ['armR', 0, -0.275, 0], handR: ['foreR', 0, -0.265, 0],
    thighL: ['hips', 0.095, -0.05, 0], shinL: ['thighL', 0, -0.43, 0], footL: ['shinL', 0, -0.415, 0],
    thighR: ['hips', -0.095, -0.05, 0], shinR: ['thighR', 0, -0.43, 0], footR: ['shinR', 0, -0.415, 0],
    weapon: ['handR', 0, -0.092, 0],
  },
  waster: {
    hips: [null, 0, 0.6, 0], chest: ['hips', 0, 0.2, 0], hump: ['chest', -0.03, 0.52, -0.2], crown: ['hump', -0.03, 0.42, -0.06], head: ['chest', 0.09, 0.66, 0.37], jaw: ['head', 0, -0.05, -0.04],
    plates: ['chest', 0.44, 0.6, 0.02],
    armR: ['chest', -0.5, 0.6, 0.04], foreR: ['armR', 0, -0.4, 0], armL: ['chest', 0.48, 0.46, 0.08], foreL: ['armL', 0, -0.32, 0], handL: ['foreL', 0, -0.32, 0],
    thighL: ['hips', 0.25, -0.06, 0], footL: ['thighL', 0, -0.32, 0], thighR: ['hips', -0.25, -0.06, 0], footR: ['thighR', 0, -0.32, 0],
  },
  slipjar: {
    body: [null, 0, 0, 0], lid: ['body', 0, 0.99, -0.3], clay: ['body', 0, 0.72, 0], glob: ['clay', 0, 0.06, 0.27],
    strand0: ['body', -0.2, 0.95, 0.22], strand1: ['body', -0.05, 0.95, 0.29], strand2: ['body', 0.13, 0.95, 0.26], strand3: ['body', 0.27, 0.95, 0.1],
    leg0: ['body', 0.27, 0.2, 0.25], tib0: ['leg0', 0, -0.32, 0], toe0: ['tib0', 0, -0.44, 0],
    leg1: ['body', 0.27, 0.2, -0.25], tib1: ['leg1', 0, -0.32, 0], toe1: ['tib1', 0, -0.44, 0],
    leg2: ['body', -0.27, 0.2, -0.25], tib2: ['leg2', 0, -0.32, 0], toe2: ['tib2', 0, -0.44, 0],
    leg3: ['body', -0.27, 0.2, 0.25], tib3: ['leg3', 0, -0.32, 0], toe3: ['tib3', 0, -0.44, 0],
  },
};
/** Rest position of a bone in model space (the rest pose has no rotations). */
export function restOf(rig: Rig, bone: string): [number, number, number] { let x = 0, y = 0, z = 0; for (let b: string | null = bone; b;) { const r: Rig[string] = rig[b]!; x += r[1]; y += r[2]; z += r[3]; b = r[0]; } return [x, y, z]; }
