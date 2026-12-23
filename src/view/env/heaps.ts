// The mountain of discarded pottery: silt slopes, thousands of instanced sherds, half-buried giants.
import * as THREE from 'three';
import { Rng, hash2 } from '../../core/rng.ts';
import { Geo, block, fbm, hex, mix, mul, noise, smooth, type RGB } from './geo.ts';
import { EXTRA_LAYER } from '../engine.ts';
import { SET, TAN, type Layout } from './layout.ts';
import { CLAYS, GLAZES, Shell, fracture, type PotSpec } from './pots.ts';
import { rubble, type Bay } from './masonry.ts';

const SILT = hex('#3a312c');
/** Tints for loose sherds: mostly bare clay, some glaze. */
export const TINTS: RGB[] = [...CLAYS, ...CLAYS.map(c => mul(c, 0.75)), hex('#6b6a68'), hex('#4c4a50'), GLAZES.slate!.base, GLAZES.slate!.base, GLAZES.celadon!.base, GLAZES.celadon!.deep, GLAZES.cobalt!.base, GLAZES.bone!.base, GLAZES.bone!.base, GLAZES.honey!.base, GLAZES.tenmoku!.base, GLAZES.bone!.deep, GLAZES.moss!.base].map(c => mix(c, hex('#5a5450'), 0.32));

/** Loose shapes: curved pieces cut from real pots, so they have thickness and throwing curvature. White where tinted. */
function sherdShapes(gu: number, gt: number): THREE.BufferGeometry[] {
  const mk = (prof: [number, number][], wall: number, seed: number): PotSpec => ({ prof, wall: wall * 1.25, clay: [0.92, 0.9, 0.88], glaze: null, line: 1, drip: 0, seed });
  const r = new Rng(77), out: THREE.BufferGeometry[] = [];
  const bowls: [PotSpec, number, number[]][] = [
    [mk([[0, 0], [0.16, 0], [0.19, 0.03], [0.33, 0.25], [0.36, 0.5], [0.24, 0.72], [0.2, 0.78], [0.25, 0.84]], 0.03, 1), 9, [0, 1, 2, 3, 4, 5]],
    [mk([[0, 0], [0.12, 0], [0.13, 0.03], [0.2, 0.08], [0.25, 0.2], [0.25, 0.32]], 0.022, 2), 5, [0, 1, 2]],
    [mk([[0, 0], [0.2, 0], [0.22, 0.02], [0.3, 0.05], [0.34, 0.07]], 0.02, 3), 4, [0, 1]],
  ];
  for (const [sp, n, take] of bowls) { const ps = fracture(new Shell(sp), r, n, gu, gt, 0.03); for (const i of take) { const p = ps[i]; if (p) { const c = p.geo.c.a; for (let k = 0; k < p.geo.count; k++) { if (p.geo.s.a[k * 4 + 1]! > 0.9) { c[k * 3] = 1.7; c[k * 3 + 1] = 1.45; c[k * 3 + 2] = 1.25; } p.geo.s.a[k * 4] = Math.max(0.8, p.geo.s.a[k * 4]!); } out.push(p.geo.build()); } } }
  return out;
}
/** Each shape twice: as cut, then with flat faces, for chips a few pixels wide and for the dark foot of the slopes. */
let shapes: THREE.BufferGeometry[] | null = null;
const CHIP = 0.5, CELL = 11;

export interface Heaps { meshes: THREE.InstancedMesh[]; ground: Geo; clay: Geo; stone: Geo; spots: { x: number; z: number; y: number }[] }
/** Surface height of the slope outside the floor. d: metres from the walkable edge. */
export const slope = (x: number, z: number, d: number) => { const m = smooth(-0.15, 0.55, fbm(x * 0.23 + 9, z * 0.23, 3)); return Math.min(-0.16 - 0.1 * d, -1.5 + 1.35 * m - (0.2 + 0.45 * (1 - m)) * d + 0.16 * noise(x * 1.1, z * 1.1, 6)); };
/** Height of the drift banked against a wall. n from -SET (wall) to 0 (walkable edge). */
export function drift(b: Bay, s: number, n: number): number {
  const t = smooth(0, 1, (-n - 0.04) / (SET - 0.04)), k = b.kind, base = k === 'breach' ? 1.5 : k === 'door' ? 0 : k === 'niche' || k === 'pots' ? 0.34 : k === 'drain' ? 0.22 : 0.62;
  const w = k === 'breach' ? 1 - 0.55 * smooth(0.3, 1.9, Math.abs(s - b.c)) : 1; return t * base * w * (0.75 + 0.5 * noise(s * 0.9 + b.run.x0, b.run.z0 * 1.3, 2)) + 0.012;
}

export function heaps(L: Layout, bays: Bay[], mat: THREE.Material, seed: number, gaps: [number, number][] = []): Heaps {
  const r = new Rng(hash2(seed, 71)), ground = new Geo(), clay = new Geo(), stone = new Geo(), spots: Heaps['spots'] = [];
  shapes ??= [...sherdShapes(7, 4), ...sherdShapes(3, 1)]; const half = shapes.length / 2;
  type It = { m: THREE.Matrix4; c: RGB }; const cells = new Map<number, It[][]>();
  const P = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3();
  /** Lay a sherd on a surface with normal N: mostly flat, sometimes on edge. */
  const drop = (x: number, y: number, z: number, scale: number, lum: number, wild: number) => {
    Q.setFromUnitVectors(U, N.normalize()); E.set((r.next() + r.next() - 1) * wild, r.range(0, 6.283), (r.next() + r.next() - 1) * wild, 'YXZ'); Q.multiply(Q2.setFromEuler(E)); if (r.chance(0.5)) Q.multiply(Q2.set(1, 0, 0, 0));
    // Pieces come out of the fracture upright; lay them down first.
    Q.multiply(Q2.setFromAxisAngle(S.set(1, 0, 0), Math.PI / 2 * (r.chance(0.8) ? 1 : 0.4))); const c = mul(r.pick(TINTS), r.range(0.7, 1.15) * lum);
    const at = Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); let lists = cells.get(at); if (!lists) cells.set(at, (lists = shapes!.map(() => [])));
    // Five shapes to a square, a different five next door: turned and tinted at random, nobody can tell, and it halves the draws.
    const plain = scale < CHIP || lum < 0.55, n = r.int(0, plain ? 2 : 4); lists[((at % half + half) * 3 + n * 2) % half + (plain ? half : 0)]!.push({ m: new THREE.Matrix4().compose(P.set(x, y, z), Q, S.setScalar(scale)), c });
  };
  const [X0, Z0, X1, Z1] = L.box;
  const hidden = (x: number, z: number) => { for (let k = 0.4; k < 6; k += 0.35) if (L.floor(x + k * 0.7071, z + k * 0.7071)) return L.wallH(x + (k - 0.8) * 0.7071, z + (k - 0.8) * 0.7071) > k * TAN + 0.4; return false; };
  // Slopes falling away beyond the near edges.
  const st = 0.5, nx = Math.round((X1 - X0) / st), nz = Math.round((Z1 - Z0) / st), id = new Int32Array((nx + 1) * (nz + 1)).fill(-1), D = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = X0 + i * st, z = Z0 + j * st, d = L.dist(x, z), k = j * (nx + 1) + i; D[k] = d; if (d > 8.5 || (d === 0 && L.dist(x + 0.3, z + 0.3) === 0 && L.dist(x - 0.3, z - 0.3) === 0) || hidden(x, z)) continue; const y = d === 0 ? -1.2 : slope(x, z, d), e = 0.4; const sx = (slope(x + e, z, d) - slope(x - e, z, d)) / (2 * e), sz = (slope(x, z + e, d) - slope(x, z - e, d)) / (2 * e); id[k] = ground.v(x, y, z, -sx, 1, -sz, mul(SILT, smooth(-4.5, -0.3, y)), smooth(0, 0.7, d) * 0.6, 0.75); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i, a = id[k]!, b = id[k + nx + 1]!, c = id[k + nx + 2]!, d = id[k + 1]!; if (a >= 0 && b >= 0 && c >= 0 && d >= 0) ground.quad(a, b, c, d); }
  for (let k = 0; k < 15000; k++) {
    const x = r.range(X0, X1), z = r.range(Z0, Z1), i = Math.round((x - X0) / st), j = Math.round((z - Z0) / st), g = j * (nx + 1) + i; if (id[g]! < 0) continue;
    const d = L.dist(x, z); if (d < 0.42 || d > 7.5 || !r.chance(1.15 - d * 0.13)) continue; const y = slope(x, z, d), e = 0.3; N.set(-(slope(x + e, z, d) - slope(x - e, z, d)) / (2 * e), 1, -(slope(x, z + e, d) - slope(x, z - e, d)) / (2 * e));
    drop(x, y + r.range(-0.02, 0.06), z, r.chance(0.07) ? r.range(1.8, 3) : r.range(0.75, 1.5), 0.25 + 0.75 * smooth(-3.8, -0.4, y), 0.9);
    if (d > 1.6 && d < 3.4 && y > -1.2 && spots.length < 60) spots.push({ x, z, y });
  }
  // Drifts against the far walls.
  const w = { x: 0, z: 0 };
  for (const b of bays) {
    if (b.h < 1.2) continue; const ext = 0.55, cols = Math.max(2, Math.round((b.s1 - b.s0 + ext * 2) / 0.3)), rows = 6; if (b.kind === 'door') continue;
    ground.push(b.run.m); const g: number[][] = [];
    for (let j = 0; j <= rows; j++) { const n = -SET * 1.05 + (SET * 1.05 - 0.02) * j / rows; g.push([]); for (let i = 0; i <= cols; i++) { const s = b.s0 - ext + (b.s1 - b.s0 + ext * 2) * i / cols, e = 0.1; g[j]!.push(ground.v(s, drift(b, s, n) - 0.05, n, -(drift(b, s + e, n) - drift(b, s - e, n)) / (2 * e), 1, -(drift(b, s, n + e) - drift(b, s, n - e)) / (2 * e), SILT, 0.55, 0.6)); } }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) ground.quad(g[j]![i]!, g[j + 1]![i]!, g[j + 1]![i + 1]!, g[j]![i + 1]!); ground.pop();
    const count = Math.round((b.s1 - b.s0 + ext * 2) * (b.kind === 'breach' ? 85 : b.kind === 'plain' ? 46 : 30));
    for (let k = 0; k < count; k++) {
      const s = r.range(b.s0 - ext, b.s1 + ext), n = -SET + (SET + 0.12) * Math.pow(r.next(), 1.25), e = 0.08, y = drift(b, s, Math.min(n, -0.03)); L.world(b.run, s, n, w); const dn = -(drift(b, s, n + e) - drift(b, s, n - e)) / (2 * e); if (b.run.ax === 'x') N.set(dn, 1, 0); else N.set(0, 1, dn);
      drop(w.x, y + r.range(-0.02, 0.05), w.z, n > -0.2 ? r.range(0.4, 0.8) : r.chance(0.08) ? r.range(1.5, 2.2) : r.range(0.65, 1.35), 1, n > -0.25 ? 0.35 : 1);
    }
    if (b.kind === 'breach') { // the wound itself: pottery packed behind the wall, spilling
      for (let k = 0; k < 230; k++) { const a = r.range(0, 6.28), q = Math.sqrt(r.next()), s = b.c + Math.cos(a) * q * b.w * 1.1, y = 1.95 + Math.sin(a) * q * 1.95, n = -SET - 0.62 + 0.45 * (1 - y / 3.9) + r.range(-0.06, 0.1); if (y < 0.7) continue; L.world(b.run, s, n, w); if (b.run.ax === 'x') N.set(1, 0.7, 0); else N.set(0, 0.7, 1); drop(w.x, y, w.z, r.range(0.8, 1.9), 0.45 + 0.3 * (1 - q), 1); }
      for (let k = 0; k < 9; k++) { const s = b.c + r.range(-1.3, 1.3), n = -SET + r.range(0.12, 0.6); L.world(b.run, s, n, w); rubble(stone, r, w.x, drift(b, s, n) + 0.04, w.z, r.range(0.28, 0.5)); }
    }
  }
  // A dusting of small chips lying flat along the walls and near edges of the floor.
  for (let k = 0; k < 2600; k++) { const x = r.range(L.room.ox, L.room.ox + L.room.w), z = r.range(L.room.oz, L.room.oz + L.room.d); if (!L.floor(x, z) || L.water(x, z)) continue; const near = !L.floor(x + 0.9, z) || !L.floor(x, z + 0.9) || !L.floor(x - 0.9, z) || !L.floor(x, z - 0.9); if (!r.chance(near ? 0.75 : 0.05 + 0.12 * smooth(0.1, 0.6, noise(x * 0.5, z * 0.5, 8)))) continue; N.set(0, 1, 0); drop(x, 0.008, z, r.range(0.18, 0.48), 0.9, 0.12); }
  for (const [x, z] of gaps) for (let k = 0; k < 16; k++) { N.set(0, 1, 0); drop(x + r.range(-0.4, 0.4), -0.02, z + r.range(-0.4, 0.4), r.range(0.25, 0.5), 0.85, 0.2); }
  giants(clay, L, r, id, nx, X0, Z0, st);
  // One draw per shape and square of ground, so the camera skips the slopes it is not looking at.
  const meshes: THREE.InstancedMesh[] = [], c = new THREE.Color();
  for (const lists of cells.values()) lists.forEach((l, i) => {
    if (!l.length) return; const m = new THREE.InstancedMesh(shapes![i]!, mat, l.length); l.forEach((it, k) => { m.setMatrixAt(k, it.m); m.setColorAt(k, c.setRGB(it.c[0], it.c[1], it.c[2])); });
    m.receiveShadow = true; m.computeBoundingSphere(); m.name = 'sherds'; m.layers.set(EXTRA_LAYER); meshes.push(m);
  });
  return { meshes, ground, clay, stone, spots };
}

/** Storage jars taller than a man, half sunk in the slope, their walls broken open. */
function giants(g: Geo, L: Layout, r: Rng, id: Int32Array, nx: number, X0: number, Z0: number, st: number) {
  const specs: PotSpec[] = [
    { prof: [[0, 0], [0.4, 0.05], [0.95, 0.9], [1.15, 1.9], [0.95, 2.7], [0.5, 3.15], [0.42, 3.4], [0.42, 3.7], [0.6, 3.85]], wall: 0.09, clay: CLAYS[0]!, glaze: GLAZES.iron!, line: 0.62, drip: 0.18, seed: 3.1, bands: [{ at: 0.52, w: 0.012, col: hex('#d8c8a8') }, { at: 0.56, w: 0.006, col: hex('#1c1a20') }], handles: [{ n: 2, from: 0.7, to: 0.93, out: 0.35, r: 0.09 }] },
    { prof: [[0, 0], [0.7, 0], [0.8, 0.08], [1.1, 0.8], [1.3, 1.6], [1.2, 2.3], [0.85, 2.7], [0.95, 2.95]], wall: 0.11, clay: CLAYS[3]!, glaze: GLAZES.slate!, line: 0.55, drip: 0.2, seed: 8.2, ribs: { n: 26, amp: 0.04, from: 0.35, to: 0.55 } },
  ];
  const put: [number, number][] = []; let n = 0;
  for (let k = 0; k < 600 && n < 7; k++) {
    const x = r.range(X0 + 2, L.box[2] - 2), z = r.range(Z0 + 2, L.box[3] - 2), d = L.dist(x, z); if (d < 1.5 || d > 3.6 || id[Math.round((z - Z0) / st) * (nx + 1) + Math.round((x - X0) / st)]! < 0 || put.some(p => Math.hypot(p[0] - x, p[1] - z) < 5)) continue;
    // Only where floor lies behind it (towards -x,-z): it frames the view from below.
    if (!L.floor(x - d - 1.2, z) && !L.floor(x, z - d - 1.2)) continue;
    const sp = specs[n % 2]!, ps = fracture(new Shell({ ...sp, seed: sp.seed + n }), r, 15, 46, 22, 0.1), hole = new THREE.Vector3(r.range(-1, 1), r.range(1.6, 3), r.range(-1, 1)), y = Math.min(slope(x, z, d), -0.9) - 0.75;
    g.at(x, y, z, r.range(0.7, 1.25), r.range(0, 6.28), r.range(-0.2, 0.2)); const sorted = ps.sort((a, b) => a.c.distanceTo(hole) - b.c.distanceTo(hole)); sorted.forEach((p, i) => { if (i < 3) return; g.at(p.c.x, p.c.y, p.c.z); g.add(p.geo, [0.8, 0.8, 0.8], 0.9); g.pop(); }); g.pop(); put.push([x, z]); n++;
  }
}
export { block };
