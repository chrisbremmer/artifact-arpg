// Bone layouts shared by the sculptor and the runtime, one file per character in rigs/. [parent, x, y, z] in the parent's space;
// characters face +z, their left is +x.
import { mender, oldgrog, pip, voices } from '../../ui/hub/rigs.ts';
import { vatling } from './rigs/vatling.ts';
import { glasswight } from './rigs/glasswight.ts';
import { ladler } from './rigs/ladler.ts';
import { bellwarden } from './rigs/bellwarden.ts';
import { crockling } from './rigs/crockling.ts';
import { blowpipe } from './rigs/blowpipe.ts';
import { cinderling } from './rigs/cinderling.ts';
import { hero } from './rigs/hero.ts';
import { saggar } from './rigs/saggar.ts';
import { kneader } from './rigs/kneader.ts';
import { mother } from './rigs/mother.ts';
import { unbroken } from './rigs/unbroken.ts';
import { slipjar } from './rigs/slipjar.ts';
import { platter } from './rigs/platter.ts';
import { tongs } from './rigs/tongs.ts';
import { stoker } from './rigs/stoker.ts';
import { conewarden } from './rigs/conewarden.ts';
import { ashmoth } from './rigs/ashmoth.ts';
import { firedog } from './rigs/firedog.ts';
import { tileback } from './rigs/tileback.ts';
import { waster } from './rigs/waster.ts';
import { wheel } from './rigs/wheel.ts';
export type Rig = Record<string, [string | null, number, number, number]>;
export const RIGS: Record<string, Rig> = {
  hero,
  waster,
  slipjar,
  saggar,
  crockling,
  bellwarden,
  ladler,
  glasswight,
  vatling,
  tongs,
  wheel,
  blowpipe,
  cinderling,
  stoker,
  platter,
  tileback,
  conewarden,
  ashmoth,
  firedog,
  kneader,
  mother,
  unbroken,
  mender,
  pip,
  oldgrog,
  voices,
};
/** Rest position of a bone in model space (the rest pose has no rotations). */
export function restOf(rig: Rig, bone: string): [number, number, number] { let x = 0, y = 0, z = 0; for (let b: string | null = bone; b;) { const r: Rig[string] = rig[b]!; x += r[1]; y += r[2]; z += r[3]; b = r[0]; } return [x, y, z]; }
