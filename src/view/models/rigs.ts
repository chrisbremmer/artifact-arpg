// Bone layouts shared by the sculptor and the runtime, one file per character in rigs/. [parent, x, y, z] in the parent's space;
// characters face +z, their left is +x.
import { crockling } from './rigs/crockling.ts';
import { hero } from './rigs/hero.ts';
import { bellwarden } from './rigs/bellwarden.ts';
import { saggar } from './rigs/saggar.ts';
import { slipjar } from './rigs/slipjar.ts';
import { waster } from './rigs/waster.ts';
export type Rig = Record<string, [string | null, number, number, number]>;
export const RIGS: Record<string, Rig> = {
  hero,
  waster,
  slipjar,
  saggar,
  crockling,
  bellwarden,
};
/** Rest position of a bone in model space (the rest pose has no rotations). */
export function restOf(rig: Rig, bone: string): [number, number, number] { let x = 0, y = 0, z = 0; for (let b: string | null = bone; b;) { const r: Rig[string] = rig[b]!; x += r[1]; y += r[2]; z += r[3]; b = r[0]; } return [x, y, z]; }
