// Enemies are made of whole pots stuck to each other. A pot is sculpted upright in its own space, then placed on a bone; its
// throwing rings, glaze line and fractures follow its own axis however it lies. Bake-time only.
import type { Brush, Paint, Seg } from './mesher.ts';
import { ceramic, rgb, set, tint, type Look, type RGB } from './paint.ts';
import { at, clamp, euler, fbm, grow, jag, noise, poly, smin, smooth, table, type P2, type P3, type Sdf } from './sdf.ts';

/** Map a bone-space point (or direction) into a placed shape's own space. */
export function into(pos: P3, rot: P3) {
  const m = euler(rot);
  return {
    point: (x: number, y: number, z: number): P3 => { x -= pos[0]; y -= pos[1]; z -= pos[2]; return [m[0]! * x + m[3]! * y + m[6]! * z, m[1]! * x + m[4]! * y + m[7]! * z, m[2]! * x + m[5]! * y + m[8]! * z]; },
    dir: (x: number, y: number, z: number): P3 => [m[0]! * x + m[3]! * y + m[6]! * z, m[1]! * x + m[4]! * y + m[7]! * z, m[2]! * x + m[5]! * y + m[8]! * z],
    out: (x: number, y: number, z: number): P3 => [m[0]! * x + m[1]! * y + m[2]! * z + pos[0], m[3]! * x + m[4]! * y + m[5]! * z + pos[1], m[6]! * x + m[7]! * y + m[8]! * z + pos[2]],
  };
}
export interface PotDef {
  name: string; bone: string; pos?: P3; rot?: P3;
  /** Everything here is in the pot's own space. */
  solid: Sdf; wall?: number; cuts?: Sdf[]; extra?: Sdf; box: [P3, P3]; look: Look;
  h?: number; tris: number; sherds?: number;
  /** Largest error one collapse may make; raise it for busy shapes that stall above `tris`. */
  cap?: number;
  /** Bone-space shapes that press into this pot. `open` ones share its cavity; all of them shade it where they touch. */
  open?: Sdf[]; near?: Sdf[];
  /** Runs after the glaze, in the pot's own space: painted bands, soot, fire. */
  after?: (b: Brush) => void;
}
/** How far a brush's normal agrees with the surface of `f` nearest to it: 1 along it, 0 across it. */
function facing(f: Sdf, b: Brush): number {
  const e = 0.004, { x, y, z } = b, X = f(x + e, y, z) - f(x - e, y, z), Y = f(x, y + e, z) - f(x, y - e, z), Z = f(x, y, z + e) - f(x, y, z - e);
  return (X * b.nx + Y * b.ny + Z * b.nz) / (Math.hypot(X, Y, Z) || 1);
}
export function pot(d: PotDef): Seg {
  const pos = d.pos ?? [0, 0, 0], rot = d.rot ?? [0, 0, 0], q = into(pos, rot), put = (f: Sdf) => at(f, pos, rot), lo: P3 = [1e9, 1e9, 1e9], hi: P3 = [-1e9, -1e9, -1e9];
  for (let i = 0; i < 8; i++) { const c = q.out(d.box[i & 1]![0], d.box[i >> 1 & 1]![1], d.box[i >> 2]![2]); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k]!, c[k]!); hi[k] = Math.max(hi[k]!, c[k]!); } }
  const base = ceramic(d.look), touch = [...d.open ?? [], ...d.near ?? []];
  const paint: Paint = b => {
    const { x, y, z, nx, ny, nz } = b; if (touch.length && b.skin !== 'inner') { let m = 1; for (const f of touch) m = Math.min(m, f(x, y, z)); b.ao *= 0.3 + 0.7 * smooth(-0.005, 0.11, m); }
    [b.x, b.y, b.z] = q.point(x, y, z); [b.nx, b.ny, b.nz] = q.dir(nx, ny, nz);
    // A big flat triangle on a round pot sinks below the glaze. It is only a fracture if it also faces away from the glazed side.
    if (b.skin !== 'outer' && facing(d.solid, b) > 0.6) b.skin = 'outer';
    base(b);
    // Embers in the hollow: brightest deep inside, dying towards every opening, broken into coals.
    if (b.skin === 'inner') { const up = ny; let m = 1; for (const c of d.cuts ?? []) m = Math.min(m, Math.abs(c(b.x, b.y, b.z))); const c = 0.5 + 0.9 * fbm(b.x * 11, b.y * 11, b.z * 11, 3); b.fire = (d.look.fire ?? 0) * (0.3 + 0.7 * smooth(0, 0.2, m)) * clamp(0.28 + 0.4 * c + 0.3 * Math.max(0, up), 0, 0.85); tint(b, 0.55); }
    d.after?.(b); b.x = x; b.y = y; b.z = z; b.nx = nx; b.ny = ny; b.nz = nz;
  };
  if (base.dip) { const f = base.dip; paint.dip = (x, y, z) => { const p = q.point(x, y, z); return f(p[0], p[1], p[2]); }; }
  return { name: d.name, bone: d.bone, group: 'body', solid: put(d.solid), wall: d.wall, cuts: [...(d.cuts ?? []).map(put), ...(d.open ?? []).map(f => grow(f, -0.022))], extra: d.extra && put(d.extra), box: [lo, hi], h: d.h ?? 0.0075, tris: d.tris, sherds: d.sherds, cap: d.cap ?? 4e-7, paint };
}

// ---------- Shards of plates and jars ----------
export interface Shard { pos: P3; rot: P3; pts: P2[]; /** Radius of the vessel it broke from. */ R: number; t?: number; face: RGB; back?: RGB; band?: RGB; seed: number }
const EDGE = rgb('#d9ae84');
export function shard(s: Shard): Sdf {
  const o = jag(s.pts, 0.008, 0.045, s.seed), xs = o.map(p => p[0]), ys = o.map(p => p[1]), f = table(poly(o), Math.min(...xs) - 0.03, Math.min(...ys) - 0.03, Math.max(...xs) + 0.03, Math.max(...ys) + 0.03, 0.004), t = s.t ?? 0.014;
  return at((x, y, z) => { const a = f(x, y), b = Math.abs(z + (x * x + 0.35 * y * y) / (2 * s.R)) - t; return -smin(-a, -b * 0.92, 0.006); }, s.pos, s.rot);
}
/** Paints each point as whichever shard it lies on: glazed faces, sandy broken edges. */
export function shardPaint(list: Shard[], rest?: { solid: Sdf; paint: Paint }, near: Sdf[] = []): Paint {
  const f = list.map(shard), q = list.map(s => into(s.pos, s.rot));
  return b => {
    let k = 0, m = 1e9; for (let i = 0; i < f.length; i++) { const d = f[i]!(b.x, b.y, b.z); if (d < m) { m = d; k = i; } }
    if (near.length) { let n = 1; for (const g of near) n = Math.min(n, g(b.x, b.y, b.z)); b.ao *= 0.3 + 0.7 * smooth(-0.005, 0.1, n); }
    if (rest && rest.solid(b.x, b.y, b.z) < m) { rest.paint(b); return; }
    const s = list[k]!, n = q[k]!.dir(b.nx, b.ny, b.nz), p = q[k]!.point(b.x, b.y, b.z), big = fbm(b.x * 7 + s.seed, b.y * 7, b.z * 7, 3), fine = noise(b.x * 80, b.y * 80, b.z * 80);
    if (Math.abs(n[2]) < 0.72) { set(b, EDGE); tint(b, 0.92 + 0.16 * fine); b.rough = 0.95; b.glaze = 0; return; }
    set(b, n[2] > 0 ? s.face : s.back ?? s.face); tint(b, 1 + 0.35 * big); if (s.band && n[2] > 0) { const r = Math.hypot(p[0] * 0.7, p[1] + 0.35); set(b, s.band, smooth(0.012, 0.006, Math.abs(r - 0.5)) + smooth(0.007, 0.003, Math.abs(r - 0.465))); }
    tint(b, 0.55 + 0.45 * clamp(b.ao * 1.3)); b.rough = 0.2; b.glaze = 1;
  };
}

// ---------- Slag ----------
/** Glassy clinker that welds pots together: fills the joints between `parts` and nothing else. */
export function slag(parts: Sdf[], k: number, seed: number): Sdf {
  const all: Sdf = (x, y, z) => { let d = 1e9; for (const p of parts) d = Math.min(d, p(x, y, z)); return d; };
  return (x, y, z) => { const u = all(x, y, z); if (u > k * 0.6 || u < -0.06) return Math.max(u, 0.02); let s = parts[0]!(x, y, z); for (let i = 1; i < parts.length; i++) s = smin(s, parts[i]!(x, y, z), k); const lump = 0.012 * noise(x * 9 + seed, y * 9, z * 9) + 0.005 * noise(x * 24, y * 24 + seed, z * 24); return Math.max(s + 0.004 + lump, 0.017 - (u - s), -u - 0.03); };
}
export const slagPaint: Paint = b => {
  const big = fbm(b.x * 8, b.y * 8, b.z * 8, 3), run = noise(b.x * 22, b.y * 5, b.z * 22); set(b, rgb('#4a3020')); set(b, rgb('#2f4a42'), smooth(0.02, 0.35, big)); set(b, rgb('#8a5a2c'), smooth(0.15, 0.55, run) * 0.6 + smooth(0.2, 0.6, b.curv) * 0.4);
  tint(b, 0.5 + 0.6 * b.ao); b.rough = 0.22; b.glaze = 1; b.fire = 0;
};
