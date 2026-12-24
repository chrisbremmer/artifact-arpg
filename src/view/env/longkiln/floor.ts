// Underfoot: fire-bricks in three bonds, the ash that lies over them, and the round hearth under the chimney.
import { Rng, hash2 } from '../../../core/rng.ts';
import { Geo, area, centroid, clamp01, clipPoly, fbm, hex, inset, mix, mul, noise, roughen, slab, smooth, type P2, type RGB } from '../geo.ts';
import { SET, type Layout } from '../layout.ts';
import type { Dish } from '../masonry.ts';
import type { Mouth } from './vault.ts';
import { ASH, BRICKS, FIREBRICK, PALE, ashAt, type Theme } from './look.ts';

/** Ash as it lies underfoot: far darker than ash on a ledge, or the hero's fire turns it into a sheet of cream that no warning shows on. */
const LAID: RGB = [ASH[0] * 0.34, ASH[1] * 0.36, ASH[2] * 0.42], BED = mul(LAID, 0.5);
/** Brick showing through ash: always pale enough for a red warning to stand out, never as pale as the hero. */
const paver = (r: Rng, x: number, z: number, t: Theme): RGB => mul(mix(mix(r.pick(BRICKS), r.pick(FIREBRICK), r.chance(0.22) ? 0.7 : 0.2), ASH, 0.6 + 0.34 * ashAt(x, z, t)), r.range(0.66, 0.98) * (0.9 + 0.2 * fbm(x * 0.3, z * 0.3, 2)));

export function paving(g: Geo, L: Layout, theme: Theme, seed: number, heart: Dish | null) {
  const r = new Rng(hash2(seed, 41)), { room } = L, X0 = room.ox - 2, X1 = room.ox + room.w + 1, Z0 = room.oz - 2, Z1 = room.oz + room.d + 1;
  const lay = (p: P2[]) => {
    let c = centroid(p); if (!L.paved(c[0], c[1]) || L.water(c[0], c[1])) return;
    if (heart) { const dx = c[0] - heart.x, dz = c[1] - heart.z, l = Math.hypot(dx, dz) || 1; if (l < heart.r + 1) p = clipPoly(p, -dx / l, -dz / l, -(dx * heart.x + dz * heart.z) / l - heart.r - 0.02); if (p.length < 3) return; }
    for (const v of room.hazards) { const dx = c[0] - v.x, dz = c[1] - v.z, l = Math.hypot(dx, dz) || 1, R = v.r * 0.86; if (l < R * 0.8) return; if (l < R + 1) p = clipPoly(p, -dx / l, -dz / l, -(dx * v.x + dz * v.z) / l - R); if (p.length < 3) return; }
    if (ashAt(c[0], c[1], theme) > 0.97 || r.chance(0.012)) return; // buried, or gone
    p = inset(p, r.range(0.012, 0.022)); if (p.length < 3 || Math.abs(area(p)) < 0.03) return; c = centroid(p); const col = paver(r, c[0], c[1], theme);
    slab(g, roughen(p, 0.62, 0.014, r), col, { top: r.range(-0.014, 0.008), depth: 0.12, bevel: r.range(0.026, 0.042), tiltX: r.range(-0.012, 0.012), tiltZ: r.range(-0.012, 0.012), rough: 0.86, edge: mix(col, ASH, 0.5) });
  };
  const rect = (x: number, z: number, w: number, d: number): P2[] => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
  if (theme.floor === 'running') { let k = 0; for (let z = Z0; z < Z1; z += 0.52, k++) for (let x = X0 - (k % 2) * 0.55; x < X1; x += 1.1) lay(rect(x, z, 1.1, 0.52)); }
  else if (theme.floor === 'basket') { const S = 1.26; for (let j = 0; Z0 + j * S < Z1; j++) for (let i = 0; X0 + i * S < X1; i++) for (let k = 0; k < 2; k++) lay((i + j) & 1 ? rect(X0 + i * S, Z0 + j * S + k * S / 2, S, S / 2) : rect(X0 + i * S + k * S / 2, Z0 + j * S, S / 2, S)); }
  else { // herringbone, two to one, along the room's diagonal so it runs up the screen
    const w = 0.54, q = Math.SQRT1_2, R = Math.hypot(X1 - X0, Z1 - Z0) / 2 + 2, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, turn = (p: P2[]): P2[] => p.map(([x, z]) => [cx + (x - z) * q, cz + (x + z) * q]), n = Math.ceil(R / w);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const m = (((i - j) % 4) + 4) % 4; if (m === 0) lay(turn(rect(i * w, j * w, 2 * w, w))); else if (m === 2) lay(turn(rect(i * w, (j - 1) * w, w, 2 * w))); }
  }
}

/** Height of the ash surface. It drowns the joints, covers the bricks in places and banks against walls and columns. */
export function ashBed(g: Geo, L: Layout, theme: Theme, heart: Dish | null, mouths: Mouth[]) {
  const { room } = L, st = 0.36, X0 = room.ox - 1.2, Z0 = room.oz - 1.2, nx = Math.round((room.w + 2.4) / st), nz = Math.round((room.d + 2.4) / st), id = new Int32Array((nx + 1) * (nz + 1)).fill(-1), doors = room.doors;
  const h = (x: number, z: number) => {
    if (L.water(x, z)) return -0.09 + 0.07 * noise(x * 0.8, z * 0.8, 3); let y = -0.045 + 0.068 * ashAt(x, z, theme) + 0.008 * noise(x * 2.1, z * 2.1, 1);
    if (heart) { const d = Math.hypot(x - heart.x, z - heart.z); if (d < heart.r + 0.1) y = Math.min(y, -0.035 + 0.05 * smooth(0.35, 0.95, ashAt(x + 5, z, theme)) * smooth(0.4, 1, d / heart.r)); }
    if (!L.floor(x, z) && (L.floor(x + SET, z) || L.floor(x, z + SET) || L.floor(x + SET, z + SET))) { let e = 0; for (let k = 0.1; k <= SET; k += 0.1) if (!L.floor(x + k, z) && !L.floor(x, z + k)) e = k; let clear = 1; for (const d of doors) clear = Math.min(clear, smooth(1.4, 2.3, Math.hypot(x - d.x, z - d.z))); for (const m of mouths) clear = Math.min(clear, smooth(0.7, 1.3, Math.hypot(x - m.x, z - m.z) / (0.7 + 0.45 * m.size)));
      y += smooth(0, SET, e) * (0.42 + (0.55 + 0.9 * theme.ash) * smooth(-0.4, 0.5, fbm(x * 0.45, z * 0.45, 9))) * clear; }
    else { // a skirt of drift where the floor meets a wall, thin enough to walk through
      let d = 9; for (let k = 0.2; k < 1.3; k += 0.2) if (!L.floor(x - k, z) || !L.floor(x, z - k)) { d = k; break; } if (d < 9) y += 0.07 * smooth(1.3, 0.1, d) * smooth(-0.4, 0.3, fbm(x * 0.5, z * 0.5, 13)); }
    for (const v of room.hazards) y = Math.min(y, -0.08 + 0.2 * smooth(v.r * 0.85, v.r * 1.15, Math.hypot(x - v.x, z - v.z)));
    for (const p of room.pillars) { const d = Math.hypot(x - p.x, z - p.z) - p.r; if (d < 0.9) y += 0.26 * smooth(0.8, 0, d) * (0.7 + 0.3 * noise(x * 1.9, z * 1.9, 6)); }
    return y;
  };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = X0 + i * st, z = Z0 + j * st; if (!L.paved(x, z) && !L.paved(x - st, z) && !L.paved(x, z - st) && !L.paved(x - st, z - st)) continue; const e = 0.18, y = h(x, z), k = ashAt(x, z, theme); id[j * (nx + 1) + i] = g.v(x, y, z, -(h(x + e, z) - h(x - e, z)) / (2 * e) * 1.6, 1, -(h(x, z + e) - h(x, z - e)) / (2 * e) * 1.6, mul(mix(mix(BED, LAID, smooth(-0.045, 0.01, y)), mul(ASH, 1.15), smooth(0.03, 0.2, y)), 0.86 + 0.14 * k), y < -0.03 ? 0.6 : 1, 0.95); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i, a = id[k]!, b = id[k + nx + 1]!, c = id[k + nx + 2]!, d = id[k + 1]!, x = X0 + (i + 0.5) * st, z = Z0 + (j + 0.5) * st; if (a >= 0 && b >= 0 && c >= 0 && d >= 0 && L.paved(x, z)) g.quad(a, b, c, d); }
}

const INK = hex('#241a18'), BONE = hex('#9c8f7c'), IRON = hex('#5c3322'), MOSS = hex('#4c4a34');
/** The round hearth. Three kinds: glazed dragon scales, rings of brick, or the ghosts of saggars that stood there for a century. */
export function hearth(clay: Geo, stone: Geo, d: Dish, theme: Theme, seed: number, vents: readonly { x: number; z: number; r: number }[]) {
  const r = new Rng(hash2(seed, 907)), R = d.r; clay.at(d.x, 0, d.z); stone.at(d.x, 0, d.z);
  /** Nothing is laid over a vent. */
  const open = (p: P2[]) => { const c = centroid(p); return vents.every(v => Math.hypot(c[0] + d.x - v.x, c[1] + d.z - v.z) > v.r * 0.95); };
  /** Soot and spilt glaze from a century of firings. */
  const stain = (p: P2[]) => { const c = centroid(p); return 0.5 + 0.5 * smooth(-0.35, 0.35, fbm(c[0] * 0.55 + d.x, c[1] * 0.55, seed % 53)); };
  const wedge = (g: Geo, q0: number, q1: number, a0: number, a1: number, col: RGB, gl: number, top = 0) => { const n = Math.max(1, Math.round((a1 - a0) * q1 / 0.22)), p: P2[] = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([Math.cos(a) * q1, Math.sin(a) * q1]); } for (let i = q0 > 0.05 ? n : 0; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; p.push([Math.cos(a) * q0, Math.sin(a) * q0]); } if (!open(p)) return; const q = inset(p, 0.011); if (q.length > 2) slab(g, q, mul(col, stain(p)), { top, depth: 0.1, bevel: 0.026, rough: gl ? 0.3 : 0.84, glaze: gl, tiltX: r.range(-0.008, 0.008), tiltZ: r.range(-0.008, 0.008) }); };
  const ring = (g: Geo, q0: number, q1: number, n: number, col: () => RGB, gl = 0, gone = 0.03) => { const o = r.range(0, 6); for (let k = 0; k < n; k++) if (!r.chance(gone)) wedge(g, q0, q1, o + k / n * 6.28319, o + (k + 1) / n * 6.28319, col(), gl, r.range(-0.008, 0.01)); };
  const old = (c: RGB, k = 0.3) => mul(mix(c, ASH, k * r.range(0.5, 1.5)), r.range(0.82, 1.08)), fb = () => old(r.pick(FIREBRICK), 0.45), br = () => old(r.pick(BRICKS), 0.45);
  ring(stone, R - 0.34, R, Math.round(R * 11), fb);
  if (theme.heart === 'rings') { const cols = [br, fb, br, br, fb]; let q = R - 0.36, k = 0; while (q > 0.62) { const w = Math.min(k % 2 ? 0.26 : 0.5, q - 0.5); ring(stone, q - w, q, Math.max(8, Math.round(q * (k % 2 ? 7 : 13))), cols[k++ % 5]!); q -= w + 0.012; } ring(clay, 0.05, q, 5, () => old(INK, 0.2), 1, 0); }
  else if (theme.heart === 'marks') {
    // Square setters with pale rings burnt into them where the stacks stood.
    const S = 0.86, spots: P2[] = []; for (let k = 0; k < 300 && spots.length < 9; k++) { const a = r.range(0, 6.28), q = Math.sqrt(r.next()) * (R - 0.95), p: P2 = [Math.cos(a) * q, Math.sin(a) * q]; if (spots.every(s => Math.hypot(s[0] - p[0], s[1] - p[1]) > 1.05)) spots.push(p); }
    const n = Math.ceil(R / S); for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { let p: P2[] = [[i * S, j * S], [(i + 1) * S, j * S], [(i + 1) * S, (j + 1) * S], [i * S, (j + 1) * S]]; for (let k = 0; k < 20 && p.length > 2; k++) { const a = k / 20 * 6.2832; p = clipPoly(p, Math.cos(a), Math.sin(a), R - 0.36); } if (p.length < 3) continue; const q = inset(p, 0.012), col = fb(); if (q.length > 2 && open(p) && !r.chance(0.04)) slab(stone, q, mul(col, 0.8 * stain(p)), { top: r.range(-0.006, 0.004), depth: 0.1, bevel: 0.03, rough: 0.85 }); }
    for (const [x, z] of spots) { const q = r.range(0.4, 0.5), N = 26, gap = r.range(0, 6), prev: number[] = []; for (let k = 0; k <= N; k++) { const a = gap + k / N * 5.6, row = [q - 0.055, q, q + 0.055].map((s, i) => clay.v(x + Math.cos(a) * s, i === 1 ? 0.019 : 0.004, z + Math.sin(a) * s, Math.cos(a) * (i - 1) * 0.6, 1, Math.sin(a) * (i - 1) * 0.6, mul(k % 7 ? MOSS : INK, r.range(0.8, 1.2)), 1, 0.3, 1)); if (k) for (let i = 0; i < 2; i++) clay.quad(prev[i]!, row[i]!, row[i + 1]!, prev[i + 1]!); prev.splice(0, 3, ...row); } }
  } else {
    // Overlapping scales, each ring turned half a scale against the next, darkest towards the eye.
    const n = 20, W = R - 0.36, K = 7; for (let k = 0; k < K; k++) { const q1 = W * Math.pow(1 - k / K, 0.9), q0 = Math.max(0.42, W * Math.pow(1 - (k + 1) / K, 0.9) - 0.02), m = k > 4 ? 10 : n; if (q1 <= q0 + 0.05) break; for (let i = 0; i < m; i++) {
      if (r.chance(0.05)) continue; const mid = (i + (k & 1) * 0.5) / m * 6.28319, hw = Math.PI / m, tip = q1 - q0, p: P2[] = []; for (let u = 0; u <= 6; u++) { const v = u / 6 * 2 - 1, a = mid + v * hw, q = q0 + tip * (0.42 + 0.58 * Math.sqrt(1 - v * v * 0.98)); p.push([Math.cos(a) * q, Math.sin(a) * q]); } p.push([Math.cos(mid + hw) * q0, Math.sin(mid + hw) * q0], [Math.cos(mid - hw) * q0, Math.sin(mid - hw) * q0]);
      const base = [BONE, IRON, INK, MOSS, INK, IRON, BONE][k]!, col = old(r.chance(0.14) ? IRON : base, 0.28), q = inset(p, 0.012), c = centroid(p); if (q.length > 2 && open(p)) slab(clay, q, mul(col, stain(p)), { top: 0.006, depth: 0.09, bevel: 0.03, rough: 0.3, glaze: r.chance(0.12) ? 0 : 1, tiltX: c[0] * 0.012, tiltZ: c[1] * 0.012, edge: mix(col, PALE, 0.3) }); } }
    ring(clay, 0.02, 0.4, 5, () => old(BONE, 0.2), 1, 0);
  }
  clay.pop(); stone.pop();
}
