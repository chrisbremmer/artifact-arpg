// Effects that belong to one enemy, boss, weapon or glaze. One file each, one import and one entry here.
// The key is the owner's id: the part before the dot in 'fx' names, projectile and zone defs ('ladler.pour'), or the def itself.
import type * as THREE from 'three';
import type { GlazeId, Projectile, SimEvent, WorldView, Zone } from '../../../sim/types.ts';
import type { RGB } from '../shared.ts';
import { ladler } from './ladler.ts';
import { bellwarden } from './bellwarden.ts';
import { glasswight } from './glasswight.ts';
import { vatling } from './vatling.ts';
import { glasswight } from './glasswight.ts';
import { ladler } from './ladler.ts';
import { bellwarden } from './bellwarden.ts';
import type * as THREE from 'three';
import type { GlazeId, Projectile, SimEvent, WorldView, Zone } from '../../../sim/types.ts';
import type { RGB } from '../shared.ts';
import { crockling } from './crockling.ts';
import { floor } from './floor.ts';
import { cobalt } from './cobalt.ts';
import { oxblood } from './oxblood.ts';
import { tenmoku } from './tenmoku.ts';
import { ash } from './ash.ts';
import { raku } from './raku.ts';
import { celadon } from './celadon.ts';
import { lustre } from './lustre.ts';
import { platter } from './platter.ts';
import { saggar } from './saggar.ts';
import { kneader } from './kneader.ts';
import { mother } from './mother.ts';
import { blowpipe } from './blowpipe.ts';
import { wheel } from './wheel.ts';
import { cinderling } from './cinderling.ts';
import { stoker } from './stoker.ts';
import { tileback } from './tileback.ts';
import { conewarden } from './conewarden.ts';
import { ashmoth } from './ashmoth.ts';
import { firedog } from './firedog.ts';

export interface Pal { hot: RGB; mid: RGB; rim: RGB; hex: string }
/** Building blocks. Positions in metres; (nx, ny, nz) is the way the matter flies; everything is pooled, so call freely. */
export interface FxKit {
  PAL: Record<GlazeId, Pal>; /** The hero's fire. */ HERO: Pal; /** Enemy warnings only. */ DANGER: Pal;
  DUST: RGB; SMOKE: RGB; CLAY: RGB; TERRA: RGB; PALE: RGB; CERAMIC: RGB; SLATE: RGB;
  /** A palette from three colours: heart, body, edge. */ pal(hot: string, mid: string, rim: string): Pal; rgb(hex: THREE.ColorRepresentation, k?: number): RGB;
  R(): number; /** Random between a and b. */ rr(a: number, b: number): number;
  /** In per-frame drawing: how many to spawn now for this many a second. */ every(rate: number): number;
  light(x: number, y: number, z: number, hex: THREE.ColorRepresentation, i: number, r: number, life: number): void;
  sparks(x: number, y: number, z: number, nx: number, ny: number, nz: number, n: number, speed: number, spread: number, c: Pal, size?: number, life?: number): void;
  star(x: number, y: number, z: number, size: number, c: Pal, life?: number): void;
  chips(x: number, y: number, z: number, nx: number, ny: number, nz: number, n: number, speed: number, spread: number, c: RGB, size?: number, heat?: number): void;
  smoke(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, c: RGB, op?: number, grow?: number): void;
  dustRing(x: number, z: number, r: number, n: number, speed: number, c: RGB, op?: number, size?: number): void;
  embers(x: number, y: number, z: number, n: number, speed: number, up: number, c?: Pal, spread?: number, life?: number): void;
  flames(x: number, y: number, z: number, vx: number, vy: number, vz: number, n: number, size: number, life: number, spread: number, c?: Pal): void;
  fireball(x: number, y: number, z: number, r: number, c: Pal, n?: number): void;
  /** A tongue of fire from a point along (dx, dz), `len` metres long. Call every frame while it burns, with n from every(). */
  jet(x: number, y: number, z: number, dx: number, dz: number, len: number, n: number, c?: Pal, size?: number): void;
  drops(x: number, y: number, z: number, nx: number, ny: number, nz: number, n: number, speed: number, spread: number, size?: number, c?: RGB): void;
  flakes(x: number, y: number, z: number, n: number, speed: number, up: number, spread?: number): void;
  motes(x: number, y: number, z: number, n: number, r: number, inward: number, c: Pal, life?: number): void;
  bolt(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, width: number, life: number, c: Pal, forks?: number): void;
  ringMark(x: number, z: number, r: number, c: Pal, life?: number, white?: number): void;
  crackMark(x: number, z: number, r: number, c: RGB, k?: number, life?: number): void;
  clayMark(x: number, z: number, r: number, life?: number, delay?: number): void;
  sootMark(x: number, z: number, r: number, c?: RGB, life?: number): void;
  slam(x: number, z: number, r: number, c: Pal, k: number, dust: RGB): void;
  /** For this frame only: a soft pool of light, or a shadow, on the floor. */ pool(x: number, z: number, r: number, c: RGB): void; shadow(x: number, z: number, r: number, k: number): void;
  /** For this frame only: a flying lump of wet clay, a coal, a sherd of pot. */
  glob(x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, hex?: string): void; coal(x: number, y: number, z: number, fx: number, fz: number, r: number, tail: number, seed: number): void; sherd(x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number, hex: string): void;
}
export interface ContentFx {
  /** Colour of the chips that fly off this body. */
  body?: string;
  /** Events about this owner. Return true to replace the usual effect; otherwise both are shown. */
  on?: { [K in SimEvent['e']]?: (k: FxKit, ev: Extract<SimEvent, { e: K }>, w: WorldView) => boolean | void };
  /** Drawn every frame, at the interpolated position, flying along (fx, fz). null: its owner's own view draws it. */
  projectile?: Record<string, ((k: FxKit, q: Projectile, x: number, y: number, z: number, fx: number, fz: number) => void) | null>;
  zone?: Record<string, (k: FxKit, z: Zone, w: WorldView) => void>;
}
export const CONTENT_FX: Record<string, ContentFx> = {
  ...floor,
  oxblood,
  cobalt,
  tenmoku,
  ash,
  raku,
  celadon,
  lustre,
  saggar,
  kneader,
  mother,
  crockling,
  bellwarden,
  ladler,
  glasswight,
  vatling,
  ...wheel,
  ...blowpipe,
  cinderling,
  stoker,
  platter,
  tileback,
  conewarden,
  ashmoth,
  firedog,
};
