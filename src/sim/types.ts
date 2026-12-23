// CONTRACT between the simulation and everything that presents it.
// Ground plane is x/z, y is up, 1 unit = 1 m. `facing` is radians: direction = (sin f, cos f), so a three.js object
// modelled facing +Z gets rotation.y = facing. Time is in seconds.

export type Biome = 'breakage' | 'glazeworks' | 'longkiln';
export type GlazeId = 'oxblood' | 'cobalt' | 'tenmoku' | 'celadon' | 'ash' | 'lustre' | 'raku';
export type WeaponId = 'sherdblade' | 'tongs' | 'wheel' | 'blowpipe';

/** Player intent for one step. Pressed flags are edges; held flags are levels. */
export interface Input {
  mx: number; mz: number;          // world-space move, length <= 1
  ax: number; az: number;          // aim point on the ground, world space
  attack: boolean; attackHeld: boolean;
  special: boolean; specialHeld: boolean;
  ember: boolean; dash: boolean; interact: boolean;
}

// ---------- Actors ----------
export type StatusId = 'scorch' | 'charged' | 'crazed' | 'slowed' | 'staggered' | 'hurried';
export interface Status { id: StatusId; t: number; stacks: number; tick: number }

/**
 * What the body is doing. The view chooses the pose from `move` and `t/dur`; it never needs to guess timing.
 * `hitAt` lists the normalised times (0..1) when the move connects, so animation peaks land on the hit.
 */
export interface Move { name: string; t: number; dur: number; hitAt: readonly number[]; n: number /* increments on every new move */ }

export interface Actor {
  id: number;
  kind: 'hero' | 'enemy';
  def: string;                     // 'hero', 'waster', 'slipjar', ...
  x: number; y: number; z: number;
  px: number; pz: number; py: number; pfacing: number;   // previous step, for interpolation
  vx: number; vy: number; vz: number;
  facing: number;
  radius: number; height: number; mass: number;
  hp: number; maxHp: number;
  poise: number; maxPoise: number;
  move: Move;
  speed: number;                   // current ground speed, for the run cycle
  statuses: Status[];
  flash: number;                   // seconds of hit flash left
  hitstop: number;                 // this actor is frozen while > 0
  dead: boolean;
  spawnT: number;                  // counts down while the actor is arriving; it cannot act or be hit
  elite: boolean;
  seed: number;                    // for visual variety
  /** An ember lodged in this body lights it from inside. */
  embered: boolean;
}

export interface Hero extends Actor {
  weapon: WeaponId;
  dashes: number; maxDashes: number; dashCd: number;
  emberOut: number;                // 0 = fire is home (bright), 1 = thrown (dim)
  charge: number;                  // special charge 0..1
  invuln: number;
  seams: number;                   // gold seams earned: one per death, permanent
  boons: BoonInst[];
  aimX: number; aimZ: number;
  grog: number;
  combo: number;
}

// ---------- Things in the world ----------
export interface Projectile {
  id: number; def: string;         // 'slip' (lobbed wet clay), 'ember', 'crescent' (fire wave), ...
  owner: number; hostile: boolean;
  x: number; y: number; z: number; px: number; py: number; pz: number;
  vx: number; vy: number; vz: number;
  radius: number; t: number; life: number;
  glaze: GlazeId | null;
  dead: boolean;
  /** Def of whoever sent it, '' for the hero. */ src: string;
}
export type TeleShape = 'circle' | 'cone' | 'line' | 'ring';
/** Ground warning. fill = t/dur; the hit lands exactly at fill 1. Direction is `facing`. */
export interface Telegraph { id: number; owner: number; shape: TeleShape; x: number; z: number; facing: number; r: number; r2: number; angle: number; len: number; width: number; t: number; dur: number; /** Seconds it stays up, full, after dur: a rush is on its way along it. */ hold: number; hostile: boolean }
export interface Zone { id: number; /** Shared ones: slip, baked, fire, slick, molten, vent. Others belong to an enemy, weapon or boon. */ def: string; x: number; z: number; r: number; t: number; life: number; seed: number; /** Def of whoever left it. */ src?: string }
export type PropDef = 'jarS' | 'jarM' | 'jarL' | 'crate' | 'urn' | 'brazier' | 'shelf' | 'plates' | 'column';
export interface Prop { id: number; def: PropDef; x: number; z: number; r: number; facing: number; seed: number; hp: number; broken: boolean; lit: boolean; solid: boolean; shake: number }
export interface Pickup { id: number; def: 'grog' | 'mend' | 'ember'; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; dead: boolean; value: number }

// ---------- Rooms ----------
export const Tile = { Void: 0, Floor: 1, Water: 2 } as const;
export interface Door { x: number; z: number; facing: number; open: boolean; reward: GlazeId | 'grog' | null; taken: boolean }
export interface Room {
  biome: Biome; seed: number; index: number;
  /** The boss that waits here (its def id), or null in an ordinary room. */
  boss: string | null;
  /** Tiles are 1 m squares. Tile (i,j) covers x in [ox+i, ox+i+1], z in [oz+j, oz+j+1]. grid[j*w+i]. */
  w: number; d: number; ox: number; oz: number; grid: Uint8Array;
  pillars: { x: number; z: number; r: number }[];
  props: Prop[]; doors: Door[];
  entry: { x: number; z: number; facing: number };
  /** Where the moon breaks through the roof. The brightest cool spot in the room. */
  moon: { x: number; z: number; r: number };
  /** Lasting patches of floor, the same for the whole visit: the biome's scenery draws them. */
  hazards: { def: 'slick' | 'vent'; x: number; z: number; r: number; /** Colour of a slick; when a vent breathes (see VENT in things.ts). */ seed: number }[];
  waves: { def: string; elite: boolean }[][]; wave: number; cleared: boolean;
}

// ---------- Boons ----------
export type Rarity = 'raw' | 'glazed' | 'gilded';
export interface BoonInst { id: string; rarity: Rarity; level: number }
export interface BoonOffer { id: string; name: string; glaze: GlazeId; slot: 'attack' | 'special' | 'ember' | 'dash' | 'passive'; rarity: Rarity; text: string; replaces?: string }

// ---------- Events: everything the view, audio and UI react to ----------
export type HitKind = 'light' | 'heavy' | 'ember' | 'wave' | 'arc' | 'burn' | 'slam' | 'clay' | 'collide' | /** Done by a glaze on its own. */ 'glaze';
export type SimEvent =
  | { e: 'swing'; id: number; move: string; x: number; z: number; facing: number; reach: number; arc: number; dir: 1 | -1 | 0; heavy: boolean; glaze: GlazeId | null }
  /** nx,nz: direction the blow travels. */
  | { e: 'hit'; id: number; by: number; /** On the hero's own hits: def of the enemy or ground that did it. */ src?: string; x: number; y: number; z: number; nx: number; nz: number; dmg: number; kind: HitKind; crit: boolean; kill: boolean; glaze: GlazeId | null; hero: boolean; /** Most of it was stopped by a guard. */ blocked?: boolean }
  | { e: 'death'; id: number; def: string; x: number; y: number; z: number; nx: number; nz: number; force: number; kind: HitKind; elite: boolean }
  | { e: 'heroDeath'; x: number; z: number; nx: number; nz: number; force: number }
  | { e: 'dash'; id: number; x: number; z: number; nx: number; nz: number; dur: number; glaze: GlazeId | null }
  | { e: 'propHit'; id: number; x: number; z: number; nx: number; nz: number; force: number }
  | { e: 'propBreak'; id: number; def: PropDef; x: number; z: number; nx: number; nz: number; force: number }
  | { e: 'ignite'; id: number; x: number; z: number }
  | { e: 'shoot'; id: number; def: string; x: number; y: number; z: number; vx: number; vy: number; vz: number }
  | { e: 'impact'; def: string; x: number; y: number; z: number; nx: number; nz: number; r: number }
  | { e: 'slam'; x: number; z: number; r: number; hostile: boolean; glaze: GlazeId | null }
  | { e: 'arc'; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; glaze: GlazeId }
  | { e: 'windup'; id: number; def: string; move: string; x: number; z: number; dur: number }
  | { e: 'spawn'; id: number; def: string; x: number; z: number; dur: number }
  | { e: 'status'; id: number; status: StatusId; x: number; z: number; on: boolean }
  | { e: 'zone'; def: Zone['def']; x: number; z: number; r: number }
  | { e: 'pickup'; def: Pickup['def']; x: number; z: number; value: number }
  | { e: 'step'; id: number; x: number; z: number; surface: 'stone' | 'slip' | 'water' | 'ash'; heavy: boolean }
  | { e: 'charge'; stage: 'start' | 'full' | 'cancel' }
  | { e: 'emberHome' } | { e: 'dashReady' } | { e: 'denied'; what: 'dash' | 'ember' }
  | { e: 'wave'; n: number; of: number } | { e: 'cleared' }
  | { e: 'offer'; offers: BoonOffer[] } | { e: 'boon'; id: string; glaze: GlazeId }
  | { e: 'room'; index: number }
  /** The third boss is broken: the run is won. */
  | { e: 'won' }
  /** Anything only one enemy, weapon or boon does. name: '<owner>.<what>'. Look and sound live in that owner's content files. */
  | { e: 'fx'; name: string; id: number; x: number; y: number; z: number; nx: number; nz: number; r: number; glaze?: GlazeId | null }
  /** n: the phase that begins, counted from 0. */
  | { e: 'boss'; id: number; def: string; stage: 'enter' | 'phase' | 'down'; n: number };

export type Phase = 'fight' | 'offer' | 'exit' | 'dead' | 'won';
export interface WorldView {
  time: number; hero: Hero; actors: Actor[] /* enemies only */; projectiles: Projectile[]; telegraphs: Telegraph[];
  zones: Zone[]; pickups: Pickup[]; room: Room; phase: Phase; offers: BoonOffer[]; kills: number; runTime: number;
  /** 0..1, how hard the fight is right now. Music follows it. */
  heat: number;
}
