// A boss room: one broad open floor, pots along the edge to be thrown through, four braziers to fight around.
import { Rng } from '../../core/rng.ts';
import { Tile, type Biome, type Prop, type PropDef, type Room } from '../types.ts';

const RADIUS = { jarS: 0.28, jarM: 0.4, jarL: 0.58, urn: 0.48, plates: 0.34, brazier: 0.5 } as const, HP = { jarS: 1, jarM: 1, jarL: 20, urn: 14, plates: 1, brazier: 9999 } as const;
export function bossRoom(seed: number, index: number, biome: Biome, boss: string): Room {
  const g = new Rng(seed), W = g.int(25, 27), D = g.int(23, 25), ox = -Math.floor(W / 2), oz = -Math.floor(D / 2), grid = new Uint8Array(W * D);
  // An octagon with uneven corners.
  const cut = [g.int(3, 5), g.int(5, 7), g.int(3, 6), g.int(3, 6)];
  for (let j = 1; j < D - 1; j++) for (let i = 1; i < W - 1; i++) { const a = i - 1, b = W - 2 - i, c = j - 1, d = D - 2 - j; if (a + c >= cut[0]! && b + d >= cut[1]! && a + d >= cut[2]! && b + c >= cut[3]!) grid[j * W + i] = Tile.Floor; }
  const side = g.chance(0.5), door = side ? { x: 0.5, z: oz + 1, facing: 0 } : { x: ox + 1, z: 0.5, facing: Math.PI / 2 }, entry = side ? { x: 0.5, z: 8, facing: Math.PI } : { x: 9, z: 0.5, facing: -Math.PI / 2 };
  const room: Room = { biome, boss, seed, index, w: W, d: D, ox, oz, grid, pillars: [], props: [], doors: [{ ...door, open: false, reward: null, taken: false }], entry, moon: { x: side ? 0.5 : -1.5, z: side ? -1.5 : 0.5, r: 5 }, hazards: [], waves: [[{ def: boss, elite: false }]], wave: -1, cleared: false };
  const floor = (x: number, z: number) => { const i = Math.floor(x - ox), j = Math.floor(z - oz); return i >= 0 && j >= 0 && i < W && j < D && grid[j * W + i]; };
  let id = 1; const put = (def: keyof typeof RADIUS, x: number, z: number, lit = false) => {
    const r = RADIUS[def]; for (let a = 0; a < 8; a++) if (!floor(x + Math.cos(a * 0.785) * (r + 0.12), z + Math.sin(a * 0.785) * (r + 0.12))) return;
    if (Math.hypot(x - door.x, z - door.z) < r + 2.4 || Math.hypot(x - entry.x, z - entry.z) < r + 1.9 || room.props.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r + 0.02)) return;
    room.props.push({ id: id++, def: def as PropDef, x, z, r, facing: g.range(0, 6.28), seed: g.int(1, 1e6), hp: HP[def], broken: false, lit, solid: true, shake: 0 } satisfies Prop);
  };
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) put('brazier', room.moon.x + sx * g.range(5.6, 6.4), room.moon.z + sz * g.range(5, 5.8), true);
  // Pots gather along the wall, never on the open floor.
  for (let k = 0, n = 0; k < 500 && n < 13; k++) {
    const x = g.range(ox + 1, ox + W - 1), z = g.range(oz + 1, oz + D - 1); let edge = false; for (let a = 0; a < 8; a++) if (!floor(x + Math.cos(a * 0.785) * 1.5, z + Math.sin(a * 0.785) * 1.5)) edge = true; if (!edge || !floor(x, z)) continue;
    const was = room.props.length; put(g.pick(['jarL', 'urn', 'jarL'] as const), x, z); if (room.props.length === was) continue; n++;
    for (let c = g.int(1, 4); c--;) { const a = g.range(0, 6.28), d = g.range(0.8, 1.4); put(g.pick(['jarS', 'jarM', 'plates', 'jarS'] as const), x + Math.cos(a) * d, z + Math.sin(a) * d); }
  }
  return room;
}
