// Reads a Room grid and works out where architecture goes. The camera looks towards -x,-z, so tile edges facing
// +x/+z from the void (far edges) carry walls and edges where the floor ends towards +x/+z (near edges) drop away.
import * as THREE from 'three';
import type { Room } from '../../sim/types.ts';
import { noise } from './geo.ts';

/** Walls stand this far back from the walkable edge. The strip in front holds piers, heaps and shelves. */
export const SET = 0.9;
export const TAN = 1.19; // tan(camera pitch)
export interface Run {
  /** 'x': face points to +x and s runs towards -z. 'z': face points to +z and s runs towards +x. */
  ax: 'x' | 'z'; len: number; far: boolean; m: THREE.Matrix4; x0: number; z0: number;
  /** What meets each end. in: inner corner, out: outer corner shared with another visible face, end: nothing. */
  a: 'in' | 'out' | 'end'; b: 'in' | 'out' | 'end';
}
export interface Layout {
  room: Room; runs: Run[]; floor: (x: number, z: number) => boolean; water: (x: number, z: number) => boolean;
  paved: (x: number, z: number) => boolean; dist: (x: number, z: number) => number; wallH: (x: number, z: number) => number;
  box: [number, number, number, number]; world: (r: Run, s: number, n: number, out: { x: number; z: number }) => void;
}
export function layout(room: Room): Layout {
  const { w, d, ox, oz, grid } = room, T = (i: number, j: number) => (i < 0 || j < 0 || i >= w || j >= d ? 0 : grid[j * w + i]!), runs: Run[] = [];
  const floor = (x: number, z: number) => T(Math.floor(x - ox), Math.floor(z - oz)) > 0, water = (x: number, z: number) => T(Math.floor(x - ox), Math.floor(z - oz)) === 2;
  const add = (ax: 'x' | 'z', line: number, k0: number, k1: number, far: boolean) => {
    const m = new THREE.Matrix4(); let a: Run['a'], b: Run['b'], x0: number, z0: number;
    if (ax === 'x') {
      x0 = ox + line; z0 = oz + k1; m.makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)).setPosition(x0, 0, z0);
      if (far) { a = T(line, k1) ? 'out' : 'end'; b = T(line, k0 - 1) ? 'end' : 'in'; } else { a = T(line - 1, k1) ? 'in' : 'out'; b = T(line - 1, k0 - 1) ? 'in' : 'end'; }
    } else {
      x0 = ox + k0; z0 = oz + line; m.setPosition(x0, 0, z0);
      if (far) { a = T(k0 - 1, line) ? 'end' : 'in'; b = T(k1, line) ? 'out' : 'end'; } else { a = T(k0 - 1, line - 1) ? 'in' : 'end'; b = T(k1, line - 1) ? 'in' : 'out'; }
    }
    runs.push({ ax, len: k1 - k0, far, m, x0, z0, a, b });
  };
  for (const far of [true, false]) {
    const hit = (bk: number, fr: number) => (far ? !bk && !!fr : !!bk && !fr);
    for (let i = 0; i <= w; i++) for (let j = 0, k = -1; j <= d; j++) { const h = j < d && hit(T(i - 1, j), T(i, j)); if (h && k < 0) k = j; if (!h && k >= 0) { add('x', i, k, j, far); k = -1; } }
    for (let j = 0; j <= d; j++) for (let i = 0, k = -1; i <= w; i++) { const h = i < w && hit(T(i, j - 1), T(i, j)); if (h && k < 0) k = i; if (!h && k >= 0) { add('z', j, k, i, far); k = -1; } }
  }
  const M = 10, X0 = ox - M, Z0 = oz - M, X1 = ox + w + M, Z1 = oz + d + M, rim: [number, number][] = [];
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) if (T(i, j) && !(T(i - 1, j) && T(i + 1, j) && T(i, j - 1) && T(i, j + 1))) rim.push([ox + i, oz + j]);
  const dist = (x: number, z: number) => { if (floor(x, z)) return 0; let b = 1e9; for (const [i, j] of rim) { const dx = Math.max(i - x, 0, x - i - 1), dz = Math.max(j - z, 0, z - j - 1), q = dx * dx + dz * dz; if (q < b) b = q; } return Math.sqrt(b); };
  /** Tallest a wall may be here without hiding floor behind it, with a ragged top. */
  const wallH = (x: number, z: number) => {
    let lim = 99; for (let k = 0.6; k < 9; k += 0.3) if (floor(x - k * 0.7071, z - k * 0.7071)) { lim = (k - 1.7) * TAN; break; }
    const top = 5.9 + noise(x * 0.35, z * 0.35, 4) * 0.9; return lim < 1.3 ? 0.28 : Math.min(top, lim) + noise(x * 1.3, z * 1.3) * 0.25;
  };
  return { room, runs, floor, water, dist, wallH, box: [X0, Z0, X1, Z1],
    paved: (x, z) => floor(x, z) || floor(x + SET, z) || floor(x, z + SET) || floor(x + SET, z + SET),
    world: (r, s, n, out) => { if (r.ax === 'x') { out.x = r.x0 + n; out.z = r.z0 - s; } else { out.x = r.x0 + s; out.z = r.z0 + n; } } };
}
