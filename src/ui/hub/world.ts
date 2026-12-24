// The Mending Room as a World: one fixed room, nothing to fight, and people in it who cannot be walked through. Movement, blows, pots, fire and
// touch controls are the ones from a run, so a weapon feels here exactly as it will out there.
import { setMove, World, type HeroBody } from '../../sim/world.ts';
import { plainSetup } from '../../sim/rules.ts';
import { Tile, type Input, type Prop, type PropDef, type Room, type WeaponId } from '../../sim/types.ts';

export type StationId = 'mender' | 'pip' | 'grog' | 'urn' | 'cones' | 'door';
export interface Station {
  id: StationId; x: number; z: number; facing: number;
  /** Solid circles, in metres from the middle of the room. */ solid: { x: number; z: number; r: number }[];
  /** Where the hero stands to be spoken to, and from how far. */ at: { x: number; z: number; r: number };
}
const W = 17, D = 16, OX = -9, OZ = -8;
/** The seed only dresses the walls. This one leaves the walls behind the stations plain. */
export const HUB_SEED = 11;
export const DOOR = { x: 2.5, z: OZ + 1, facing: 0 };
export const STATIONS: Station[] = [
  { id: 'mender', x: -5.5, z: -4.6, facing: Math.PI / 4, solid: [{ x: -4.7, z: -3.8, r: 0.75 }, { x: -5.4, z: -3.0, r: 0.6 }, { x: -3.9, z: -4.5, r: 0.6 }, { x: -5.9, z: -5, r: 1 }], at: { x: -3.6, z: -2.7, r: 1.5 } },
  { id: 'pip', x: -6.1, z: 0.4, facing: Math.PI / 2, solid: [{ x: -7.3, z: -0.5, r: 0.7 }, { x: -7.3, z: 0.5, r: 0.7 }, { x: -7.3, z: 1.5, r: 0.7 }, { x: -5.6, z: 1.5, r: 0.3 }], at: { x: -5.0, z: 0.7, r: 1.6 } },
  { id: 'grog', x: -5.9, z: 3.7, facing: 1.15, solid: [{ x: -5.9, z: 3.7, r: 0.8 }, { x: -5.0, z: 4.1, r: 0.55 }, { x: -4.65, z: 3.3, r: 0.4 }, { x: -5.35, z: 4.85, r: 0.4 }], at: { x: -3.7, z: 4.6, r: 1.6 } },
  { id: 'urn', x: 5.3, z: -0.6, facing: 0.35, solid: [{ x: 5.3, z: -0.6, r: 0.8 }], at: { x: 4.6, z: 0.5, r: 1.7 } },
  { id: 'cones', x: -1.1, z: -6.0, facing: 0, solid: [{ x: -1.8, z: -6.2, r: 0.5 }, { x: -1.1, z: -6.2, r: 0.5 }, { x: -0.4, z: -6.2, r: 0.5 }], at: { x: -1.1, z: -4.9, r: 1.35 } },
  { id: 'door', x: DOOR.x, z: DOOR.z, facing: DOOR.facing, solid: [], at: { x: DOOR.x, z: DOOR.z + 1.5, r: 1.9 } },
];
export const station = (id: StationId) => STATIONS.find(s => s.id === id)!;

/** The tea table, there from the first win on. */
export const TABLE = { x: -1.9, z: 2.1, r: 0.62 };
/** Def, x, z. The two braziers stay cold until someone lights them. */
const PROPS: [PropDef, number, number][] = [
  ['brazier', 0.65, -5.6], ['brazier', 4.4, -5.6],
  ['jarM', -7.3, 2.6], ['jarS', -7.3, 5.3], ['jarL', 6.2, -5.7], ['jarM', 6.2, -4.5], ['jarS', 5.5, -5.1],
  ['jarS', -2.4, 5.9], ['jarM', -1.7, 6.2], ['crate', 6.3, 1.9], ['jarS', 5.6, 2.3], ['plates', 6.2, -2.3], ['jarS', 1.6, 6.2], ['jarM', 2.4, 5.8],
];
const RADIUS: Partial<Record<PropDef, number>> = { jarS: 0.28, jarM: 0.4, jarL: 0.58, crate: 0.5, plates: 0.34, brazier: 0.5 }, HP: Partial<Record<PropDef, number>> = { jarS: 1, jarM: 1, jarL: 20, crate: 16, plates: 1, brazier: 9999 };

export function hubRoom(): Room {
  const grid = new Uint8Array(W * D), fill = (x0: number, z0: number, x1: number, z1: number, v: number) => { for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) grid[(j - OZ) * W + i - OX] = v; };
  fill(-8, -7, 7, 7, Tile.Floor); fill(4, 3, 7, 7, Tile.Void); fill(-8, 6, -4, 7, Tile.Void);
  const props = PROPS.map(([def, x, z], i): Prop => ({ id: i + 1, def, x, z, r: RADIUS[def]!, facing: i * 1.7, seed: 1 + i * 7919, hp: HP[def]!, broken: false, lit: false, solid: true, shake: 0 }));
  return { biome: 'breakage', seed: HUB_SEED, index: 0, w: W, d: D, ox: OX, oz: OZ, grid, pillars: [], props, doors: [{ ...DOOR, open: true, reward: null, taken: false }], entry: { x: 1.8, z: 1.9, facing: -2.4 }, moon: { x: 1.9, z: 1.2, r: 3 }, waves: [], wave: -1, cleared: true, boss: null, hazards: [] };
}

export class HubWorld extends World {
  /** Set once the hero has walked through the door. */ left = false;
  private table: boolean;
  constructor(o: { seams: number; weapon: WeaponId; table?: boolean }) {
    super(HUB_SEED, { seams: o.seams, setup: plainSetup(HUB_SEED, o.weapon) }); this.room = hubRoom(); this.table = !!o.table; this.flow = new Float32Array(this.room.w * this.room.d);
    const h = this.hero, e = this.room.entry; h.x = h.px = e.x; h.z = h.pz = e.z; h.facing = h.pfacing = e.facing; setMove(h, 'idle', 1);
    this.phase = 'exit'; this.events.length = 0;
  }
  /** Runs at the end of every step: people and furniture push back, and the door is a way out rather than a next room. */
  override flowRoom() {
    this.heat = 0; const h: HeroBody = this.hero; this.pickups.length = 0; // nothing here is worth pocketing
    const push = (c: { x: number; z: number; r: number }) => { const dx = h.x - c.x, dz = h.z - c.z, d = Math.hypot(dx, dz), r = c.r + h.radius; if (d < r) { const k = d > 1e-4 ? r / d : 0; h.x = c.x + (k ? dx * k : r); h.z = c.z + dz * k; } };
    for (const s of STATIONS) for (const c of s.solid) push(c); if (this.table) push(TABLE);
    if (Math.hypot(DOOR.x - h.x, DOOR.z + 0.5 - h.z) < 0.95) this.left = true;
  }
  /** A flying Ember that reaches this spot stops there. True when it did. */
  catchEmber(x: number, z: number, r: number): boolean { for (const p of this.projectiles) if (p.def === 'ember' && !p.dead && p.t < 0.9 && Math.hypot(p.x - x, p.z - z) < r) { p.vx = p.vz = 0; return true; } return false; }
  stand(x: number, z: number, facing: number) { const h = this.hero; h.x = h.px = x; h.z = h.pz = z; h.facing = h.pfacing = facing; }
}
export const createHubWorld = (o: { seams: number; weapon: WeaponId }) => new HubWorld(o);
export type { Input };
