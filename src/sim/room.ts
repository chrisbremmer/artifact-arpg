import { Rng, hash2 } from '../core/rng.ts';
import { HAZARDS, biomeAt, waves } from './biomes.ts';
import { bossAt } from './bosses/plan.ts';
import { bossRoom } from './bosses/arena.ts';
import { Tile, type Prop, type PropDef, type Room } from './types.ts';

export const tileAt = (r: Room, x: number, z: number) => {
  const i = Math.floor(x - r.ox), j = Math.floor(z - r.oz);
  return i < 0 || j < 0 || i >= r.w || j >= r.d ? Tile.Void : r.grid[j * r.w + i]!;
};
const RADIUS: Record<PropDef, number> = { jarS: 0.28, jarM: 0.4, jarL: 0.58, crate: 0.5, urn: 0.48, brazier: 0.5, shelf: 0.7, plates: 0.34, column: 0.55 };
const HP: Record<PropDef, number> = { jarS: 1, jarM: 1, jarL: 20, crate: 16, urn: 14, brazier: 9999, shelf: 18, plates: 1, column: 45 };

/** Rooms are built from overlapping blocks, then checked: every walkable tile and the exit must be reachable. */
/** `classic`: the first room's biome and crowd at any depth. The performance test uses it, so its results stay comparable. */
export function generateRoom(seed: number, index: number, classic = false): Room {
  const boss = classic ? null : bossAt(index); if (boss) return bossRoom(hash2(seed, index * 97), index, biomeAt(index), boss);
  for (let k = 0; ; k++) { const r = tryRoom(hash2(seed, index * 97 + k * 7919), index, classic); if (r) return r; }
}

function tryRoom(seed: number, index: number, classic: boolean): Room | null {
  const g = new Rng(seed), W = g.int(20, 25) + 2, D = g.int(18, 22) + 2;
  const grid = new Uint8Array(W * D), fill = (x0: number, z0: number, x1: number, z1: number, v: number) => {
    for (let j = Math.max(1, z0); j < Math.min(D - 1, z1); j++) for (let i = Math.max(1, x0); i < Math.min(W - 1, x1); i++) grid[j * W + i] = v;
  };
  fill(1, 1, W - 1, D - 1, Tile.Floor);
  // Bite the corners so no room is a box. The far corner (small x, small z) stays the grandest.
  const bite = (cx: 0 | 1, cz: 0 | 1, bw: number, bd: number) => fill(cx ? W - 1 - bw : 1, cz ? D - 1 - bd : 1, cx ? W - 1 : 1 + bw, cz ? D - 1 : 1 + bd, Tile.Void);
  bite(1, 1, g.int(4, 8), g.int(3, 7)); bite(0, 1, g.int(2, 6), g.int(2, 5)); bite(1, 0, g.int(2, 6), g.int(2, 6));
  if (g.chance(0.5)) bite(0, 0, g.int(2, 4), g.int(2, 4));
  if (index > 0 && g.chance(0.4)) { const px = g.int(8, W - 12), pz = g.int(8, D - 11); fill(px, pz, px + g.int(2, 4), pz + g.int(2, 3), Tile.Void); }
  // A shallow pool, never blocking.
  const wx = g.int(4, W - 9), wz = g.int(4, D - 8), wr = g.range(1.8, 3.2);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) if (grid[j * W + i] === Tile.Floor && Math.hypot(i - wx - 1, (j - wz - 1) * 1.2) < wr) grid[j * W + i] = Tile.Water;

  const ox = -Math.floor(W / 2), oz = -Math.floor(D / 2);
  const room: Room = { biome: classic ? 'breakage' : biomeAt(index), boss: null, seed, index, w: W, d: D, ox, oz, grid, pillars: [], props: [], doors: [], entry: { x: 0, z: 0, facing: Math.PI }, moon: { x: 0, z: 0, r: 4.5 }, hazards: [], waves: [], wave: -1, cleared: false };
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= W || j >= D ? 0 : grid[j * W + i]!);
  const clear = (x: number, z: number, r: number) => { for (let a = 0; a < 8; a++) if (!tileAt(room, x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r)) return false; return !!tileAt(room, x, z); };

  // Door on a far wall (-x or -z side), entry near the opposite side.
  const doorSide = g.chance(0.5), cand: { x: number; z: number; facing: number }[] = [];
  if (doorSide) { for (let i = 4; i < W - 4; i++) { let j = 1; while (j < D - 1 && !at(i, j)) j++; if (j < D / 2 && [-2, -1, 1, 2].every(k => at(i + k, j) && !at(i + k, j - 1))) cand.push({ x: ox + i + 0.5, z: oz + j, facing: 0 }); } }
  else for (let j = 4; j < D - 4; j++) { let i = 1; while (i < W - 1 && !at(i, j)) i++; if (i < W / 2 && [-2, -1, 1, 2].every(k => at(i, j + k) && !at(i - 1, j + k))) cand.push({ x: ox + i, z: oz + j + 0.5, facing: Math.PI / 2 }); }
  if (!cand.length) return null;
  const door = g.pick(cand);
  room.doors.push({ ...door, open: false, reward: null, taken: false });
  let best = -1;
  for (let k = 0; k < 60; k++) { const x = g.range(ox + 3, ox + W - 3), z = g.range(oz + 3, oz + D - 3); if (!clear(x, z, 1.8)) continue; const s = Math.hypot(x - door.x, z - door.z) + x * 0.35 + z * 0.35; if (s > best) { best = s; room.entry = { x, z, facing: Math.atan2(door.x - x, door.z - z) }; } }
  if (best < 9) return null;
  room.moon = { x: ox + W * g.range(0.36, 0.56), z: oz + D * g.range(0.34, 0.54), r: g.range(3.8, 5) };

  const far = (x: number, z: number, r: number) => Math.hypot(x - room.entry.x, z - room.entry.z) > r && Math.hypot(x - door.x, z - door.z) > r;
  const free = (x: number, z: number, r: number, gap: number) => room.pillars.every(p => Math.hypot(p.x - x, p.z - z) > p.r + r + gap) && room.props.every(p => Math.hypot(p.x - x, p.z - z) > p.r + r + Math.min(gap, 0.02));
  // Pillars in rough mirrored pairs read as architecture rather than noise.
  const pr = 0.75;
  for (let k = 0, n = g.int(1, 3); k < n; k++) { const dx = g.range(3.5, 7.5), dz = g.range(-6, 6); for (const s of [-1, 1]) { const x = room.moon.x + dx * s, z = room.moon.z + dz * (g.chance(0.8) ? 1 : -1); if (clear(x, z, 2.3) && far(x, z, 3.4) && free(x, z, pr, 2.2)) room.pillars.push({ x, z, r: pr }); } }

  let id = 1;
  const put = (def: PropDef, x: number, z: number) => {
    const r = RADIUS[def]; if (!clear(x, z, r + 0.12) || !far(x, z, r + 1.9) || !free(x, z, r, 0.7)) return false;
    room.props.push({ id: id++, def, x, z, r, facing: g.range(0, 6.28), seed: g.int(1, 1e6), hp: HP[def], broken: false, lit: false, solid: true, shake: 0 } satisfies Prop); return true;
  };
  for (let k = 0, n = 0; k < 80 && n < 4; k++) { const x = g.range(ox + 2, ox + W - 2), z = g.range(oz + 2, oz + D - 2); if (Math.hypot(x - room.moon.x, z - room.moon.z) > 5 && room.props.every(p => Math.hypot(p.x - x, p.z - z) > 7) && put('brazier', x, z)) n++; }
  // Pottery gathers along walls and around pillars, in clusters led by one large piece.
  const edge = (x: number, z: number) => !clear(x, z, 1.7);
  for (let k = 0, n = 0; k < 400 && n < 11; k++) {
    const x = g.range(ox + 1, ox + W - 1), z = g.range(oz + 1, oz + D - 1);
    if (!edge(x, z) && !room.pillars.some(p => Math.hypot(p.x - x, p.z - z) < 1.9)) continue;
    if (!put(g.pick(['jarL', 'jarL', 'urn', 'crate', 'shelf', 'column'] as const), x, z)) continue; n++;
    for (let c = g.int(2, 5); c--;) { const a = g.range(0, 6.28), d = g.range(0.75, 1.5); put(g.pick(['jarS', 'jarM', 'jarM', 'plates', 'jarS', 'crate'] as const), x + Math.cos(a) * d, z + Math.sin(a) * d); }
  }
  if (!reachable(room)) return null;
  room.waves = classic ? classicWaves(g, index) : waves(g, index, room.biome);
  // Hazards draw from their own numbers, so a layout never depends on them.
  const hz = HAZARDS[room.biome], q = new Rng(hash2(seed, 0x4a2));
  if (hz) for (let k = 0, n = q.int(hz.count[0], hz.count[1]); k < 60 && room.hazards.length < n; k++) {
    const x = q.range(ox + 3, ox + W - 3), z = q.range(oz + 3, oz + D - 3), r = q.range(hz.r[0], hz.r[1]);
    if (clear(x, z, r + 0.3) && far(x, z, r + 2.2) && room.pillars.every(p => Math.hypot(p.x - x, p.z - z) > p.r + r + 0.3) && room.props.every(p => Math.hypot(p.x - x, p.z - z) > p.r + r) && room.hazards.every(p => Math.hypot(p.x - x, p.z - z) > p.r + r + 1.6)) room.hazards.push({ def: hz.def, x, z, r, seed: q.int(0, 1e6) });
  }
  return room;
}

function classicWaves(g: Rng, i: number): Room['waves'] {
  const w = (d: string, elite = false) => ({ def: d, elite });
  const out: Room['waves'] = [], n = Math.min(4, 3 + Math.floor(i / 4));
  for (let k = 0; k < n; k++) {
    const count = Math.min(12, 2 + Math.floor(i * 0.9) + k), wave = [];
    for (let c = 0; c < count; c++) wave.push(w(g.chance(0.58) ? 'waster' : 'slipjar', i > 1 && k === n - 1 && c < (i > 6 ? 2 : 1)));
    out.push(wave);
  }
  return out;
}

/** Flood fill with pillars and unbreakable props blocked. */
function reachable(r: Room): boolean {
  const seen = new Uint8Array(r.w * r.d), q: number[] = [], blocked = (i: number, j: number) => {
    const x = r.ox + i + 0.5, z = r.oz + j + 0.5; if (!r.grid[j * r.w + i]) return true;
    return r.pillars.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 0.35) || r.props.some(p => p.def === 'brazier' && Math.hypot(p.x - x, p.z - z) < p.r + 0.3);
  };
  const s = Math.floor(r.entry.z - r.oz) * r.w + Math.floor(r.entry.x - r.ox); q.push(s); seen[s] = 1; let n = 0;
  while (q.length) { const c = q.pop()!, i = c % r.w, j = (c / r.w) | 0; n++; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const k = (j + b) * r.w + i + a; if (!seen[k] && !blocked(i + a, j + b)) { seen[k] = 1; q.push(k); } } }
  let floor = 0; for (let j = 0; j < r.d; j++) for (let i = 0; i < r.w; i++) if (!blocked(i, j)) floor++;
  const d = r.doors[0]!, di = Math.floor(d.x + Math.sin(d.facing) * 0.6 - r.ox), dj = Math.floor(d.z + Math.cos(d.facing) * 0.6 - r.oz);
  return n === floor && !!seen[dj * r.w + di] && floor > 200;
}
