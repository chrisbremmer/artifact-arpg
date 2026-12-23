// Bone layouts shared by the sculptor and the runtime, one file per character in rigs/. [parent, x, y, z] in the parent's space;
// characters face +z, their left is +x.
import { cinderling } from './rigs/cinderling.ts';
import { hero } from './rigs/hero.ts';
import { slipjar } from './rigs/slipjar.ts';
import { platter } from './rigs/platter.ts';
import { stoker } from './rigs/stoker.ts';
import { tileback } from './rigs/tileback.ts';
import { waster } from './rigs/waster.ts';
export type Rig = Record<string, [string | null, number, number, number]>;
export const RIGS: Record<string, Rig> = {
  hero,
  waster,
  slipjar,
  cinderling,
  stoker,
  platter,
  tileback,
};
/** Rest position of a bone in model space (the rest pose has no rotations). */
export function restOf(rig: Rig, bone: string): [number, number, number] { let x = 0, y = 0, z = 0; for (let b: string | null = bone; b;) { const r: Rig[string] = rig[b]!; x += r[1]; y += r[2]; z += r[3]; b = r[0]; } return [x, y, z]; }
