// The far walls: the flank of a barrel vault, broken open overhead so the camera can look in. Brick shell, ribs, and what the bays hold.
import * as THREE from 'three';
import { Rng, hash2 } from '../../../core/rng.ts';
import type { PropDef } from '../../../sim/types.ts';
import { Geo, block, clamp01, curve, fbm, mix, mul, noise, smooth, tube, vec, type RGB } from '../geo.ts';
import { SET, type Layout, type Run } from '../layout.ts';
import type { Decor, Library } from '../props.ts';
import { RADIUS, SPRING, along, brick, face, wall, type Point } from './brick.ts';
import { ASH, DARK, FIREBRICK, GLASS, IRON, PALE, ROCK, SOOT, brickCol, sootAt, type BayKind, type Theme } from './look.ts';

export interface Bay { run: Run; kind: BayKind; s0: number; s1: number; c: number; /** height of the wall here */ h: number }
/** A mouth with fire behind it, in world space. dx, dz point into the room. */
export interface Mouth { x: number; y: number; z: number; dx: number; dz: number; size: number }
export interface Walls { brick: Geo; /** iron, ware and glowing things */ clay: Geo; hang: Geo; sway: number[]; core: Geo; decor: Decor[]; mouths: Mouth[]; bays: Bay[] }

const PIER = 0.9, ROW = 0.205, TALL = 3.6;
/** Half widths and springing heights of the arched openings. */
const OPEN: Partial<Record<BayKind, [number, number]>> = { stoke: [0.58, 0.72], ware: [1.3, 1.45], saggars: [1.3, 1.75], sealed: [1.05, 1.3], door: [1.3, 1.32] };
const P = { x: 0, z: 0 }, F: Point = { y: 0, n: 0, a: 0 };

export function vault(L: Layout, theme: Theme, lib: Library, seed: number): Walls {
  const W: Walls = { brick: new Geo(), clay: new Geo(), hang: new Geo(), sway: [], core: new Geo(), decor: [], mouths: [], bays: [] }, r = new Rng(hash2(seed, 11));
  let turn = r.int(0, theme.bays.length - 1), fires = 0; const all = [W.brick, W.clay, W.hang, W.core];
  for (const run of L.runs) {
    if (!run.far) continue; for (const g of all) g.push(run.m);
    const clear = (s: number) => { L.world(run, s, -SET, P); return L.wallH(P.x, P.z); };
    /** Top of the shell: ragged, and lower where floor lies behind. */
    const top = (s: number) => { const h = clear(s); L.world(run, s, -SET, P); return Math.min(h < 4.6 ? h - 0.35 * Math.max(0, h - SPRING) : h, 4.55 + 0.75 * noise(P.x * 0.42, P.z * 0.42, seed % 61)); };
    const door = L.room.doors.map(d => (run.ax === 'x' ? (Math.abs(d.x - run.x0) < 0.6 && d.z < run.z0 && d.z > run.z0 - run.len ? run.z0 - d.z : -1) : (Math.abs(d.z - run.z0) < 0.6 && d.x > run.x0 && d.x < run.x0 + run.len ? d.x - run.x0 : -1))).find(v => v >= 0);
    // Ribs stand at the ends, beside the door and every four metres or so.
    const S0 = run.a === 'in' ? -SET : 0, S1 = run.b === 'in' ? run.len + SET : run.len, piers: [number, number][] = [];
    if (run.a !== 'in') piers.push([0, PIER]); if (run.b !== 'in') piers.push([run.len - PIER, run.len]);
    if (door !== undefined) piers.push([door - 2.2 - PIER * 0.8, door - 2.2], [door + 2.2, door + 2.2 + PIER * 0.8]);
    piers.sort((a, b) => a[0] - b[0]); for (let i = piers.length - 1; i > 0; i--) if (piers[i]![0] < piers[i - 1]![1] + 0.35) { piers[i - 1]![1] = Math.max(piers[i]![1], piers[i - 1]![1]); piers.splice(i, 1); }
    const gaps: [number, number][] = []; let e = S0; for (const p of piers) { if (p[0] - e > 0.05) gaps.push([e, p[0]]); e = p[1]; } if (S1 - e > 0.05) gaps.push([e, S1]);
    const bays: Bay[] = [];
    for (const [a, b] of gaps) {
      const isDoor = door !== undefined && a < door && b > door, n = isDoor ? 1 : Math.max(1, Math.round((b - a + PIER) / 4.2)), bw = (b - a + PIER) / n;
      for (let k = 0; k < n; k++) {
        const s0 = a + k * bw, s1 = s0 + bw - PIER, c = isDoor ? door! : (s0 + s1) / 2, h = Math.min(clear(s0), clear(c), clear(s1)); if (k < n - 1) piers.push([s1, s1 + PIER]);
        let kind: BayKind = isDoor ? 'door' : h < TALL ? 'plain' : theme.bays[turn++ % theme.bays.length]!;
        if (kind === 'stoke' && ++fires > 5) kind = 'sealed'; if (!isDoor && OPEN[kind] && s1 - s0 < OPEN[kind]![0] * 2 + 0.7) kind = 'plain';
        bays.push({ run, kind, s0, s1, c, h });
      }
    }
    shell(W.brick, new Rng(hash2(seed, Math.round(run.x0 * 31 + run.z0 * 7))), run, L, bays, piers, S0, S1, top);
    for (const b of bays) { fill(W, new Rng(hash2(seed, W.bays.length * 31 + 5)), b, lib, L); W.bays.push(b); }
    for (const [a, b] of piers) {
      const corner = (a === 0 && run.a === 'out') || (b === run.len && run.b === 'out'); if (corner && run.ax === 'z') continue; // the x run builds the shared corner
      const q = new Rng(hash2(seed, Math.round(a * 97 + run.x0 * 13 + run.z0 * 7))), h = clear((a + b) / 2);
      if (corner) quoin(W.brick, q, Math.min(h, 4.9)); else rib(W.brick, q, a, b, h, theme.ribs, run, L);
      if (!corner && h > 5 && q.chance(theme.chains)) chain(W, q, (a + b) / 2 + q.range(-0.7, 0.7), q.range(4.5, 5.4), -SET + q.range(0.9, 1.6), q.range(1, 2.3), q.range(0, 6));
    }
    for (const g of all) g.pop();
  }
  return W;
}

/** Courses of brick over the whole run, minus ribs and openings, with a dark backing and a coarse sheet for shadows. */
function shell(g: Geo, r: Rng, run: Run, L: Layout, bays: Bay[], piers: [number, number][], S0: number, S1: number, top: (s: number) => number) {
  const wx = (s: number, n: number) => { L.world(run, s, n, P); return P; };
  /** At a corner two vaults meet along a mitre that leans with them. */
  const lo = (n: number) => (run.a === 'in' ? n : run.a === 'out' ? -n : S0), hi = (n: number) => (run.b === 'in' ? run.len - n : run.b === 'out' ? run.len + n : S1);
  const holes = (t: number): [number, number][] => { // openings cut at this height
    const out: [number, number][] = []; face(t, F);
    for (const b of bays) {
      const o = OPEN[b.kind]; if (o) { const R = o[0] + 0.2, d = F.y - o[1]; if (d < 0) out.push([b.c - o[0] - 0.02, b.c + o[0] + 0.02]); else if (d < R) { const w = Math.sqrt(R * R - d * d); out.push([b.c - w, b.c + w]); } }
      if (b.kind === 'checker' && F.y > 0.55 && F.y < 2.75) out.push([b.c - 1.02, b.c + 1.02]);
    }
    return out;
  };
  let tMax = 0; for (let s = S0; s <= S1; s += 0.4) tMax = Math.max(tMax, along(top(s)));
  for (let t = -0.06, odd = 0; t < tMax; t += ROW, odd ^= 1) {
    face(t + ROW / 2, F); const y = F.y, n = F.n, a = F.a; let segs: [number, number][] = [[lo(n), hi(n)]];
    const cuts: [number, number][] = [...piers.map(([p, q]): [number, number] => [p + 0.1, q - 0.1]), ...holes(t + ROW / 2)];
    for (const [p, q] of cuts) segs = segs.flatMap(([u, v]): [number, number][] => (p >= v || q <= u ? [[u, v]] : [...(p > u ? [[u, p] as [number, number]] : []), ...(q < v ? [[q, v] as [number, number]] : [])]));
    for (const [u, v] of segs) for (let s = u, first = true; v - s > 0.05; first = false) {
      let w = first && odd ? r.range(0.24, 0.34) : r.range(0.54, 0.7); if (v - s - w < 0.2) w = v - s;
      const c = s + w / 2, h = top(c); s += w; if (y > h) continue;
      const bay = bays.find(b => c > b.s0 && c < b.s1), rock = bay?.kind === 'rock' && Math.hypot((c - bay.c) / 1.45, (y - 1.9) / 2.1) + noise(c * 1.6, y * 1.6, 5) * 0.34 < 1; if (rock) continue;
      const q = wx(c, n), low = smooth(-0.1, 1.1, y), near = bay ? Math.min(1, Math.min(c - bay.s0, bay.s1 - c) / 0.6) : 1;
      let soot = sootAt(q.x, y, q.z), glass = 0;
      if (bay?.kind === 'stoke') { const d = Math.hypot((c - bay.c) * 1.3, Math.max(0, y - 1)); soot = Math.max(soot, 1 - d * 0.42); glass = smooth(1.5, 0.6, Math.abs(Math.hypot(c - bay.c, y - 0.9) - 1.1) + 0.5 * noise(c * 3, y * 0.7, 2)); }
      let col = brickCol(r, soot * 0.9), rough = 0.88; col = mix(col, ASH, 0.6 * (1 - smooth(0, 0.8, y + 0.5 * noise(c * 1.1, 3, run.x0))) );
      if (glass > 0.3) { col = mix(col, GLASS, glass * 0.5); rough = 0.88 - 0.62 * glass; } // flying ash melts here and runs as green-brown glass
      const ao = (0.62 + 0.38 * low) * (0.66 + 0.34 * near) * (1 - 0.25 * smooth(0, 0.5, a));
      if (h - y < ROW * 2.2) { // the broken edge: whole bricks, because the camera sees over it
        if (r.chance(0.2)) continue; const loose = h - y < ROW && r.chance(0.4);
        g.at(c, y, n - 0.2, a + (loose ? r.range(-0.12, 0.12) : 0), loose ? r.range(-0.2, 0.2) : 0, loose ? r.range(-0.08, 0.08) : 0); block(g, r, w - 0.02, ROW - 0.018, 0.42, mix(col, ASH, h - y < ROW ? 0.35 : 0), { bevel: 0.03, wear: 1.4, rough, ao, skip: h > SPRING ? 0 : 16 }); g.pop();
      } else brick(g, r, wall, c - w / 2, c + w / 2, t, t + ROW, r.chance(0.05) ? r.range(-0.05, 0.05) : 0, col, rough, ao);
    }
  }
  // Backing, so joints and missing bricks are dark, and the sheet that casts the shadow. Both follow the lean.
  const STEP = 0.7; for (let s = S0; s < S1 - 0.02; s += STEP) {
    const s1 = Math.min(S1, s + STEP), c = (s + s1) / 2, bay = bays.find(b => c > b.s0 - 0.3 && c < b.s1 + 0.3), o = bay && OPEN[bay.kind], h = Math.min(top(s), top(c), top(s1)) - 0.12, T = along(Math.max(0.1, h)); if (h < 0.3) continue;
    const from = o && Math.abs(c - bay.c) < o[0] + 0.55 ? along(o[1] + o[0] + 0.25) : bay && (bay.kind === 'checker' || bay.kind === 'rock') && Math.abs(c - bay.c) < 1.7 ? along(bay.kind === 'rock' ? 4.2 : 3) : -0.3;
    for (let k = 0, m = 4; k < m; k++) {
      const t0 = Math.max(from, -0.3 + (T + 0.3) * k / m), t1 = -0.3 + (T + 0.3) * (k + 1) / m; if (t1 <= t0) continue; const id: number[] = [], sh: number[] = [];
      for (const [x, t] of [[s, t0], [s1, t0], [s1, t1], [s, t1]] as const) { face(t, F); const sx = Math.max(lo(F.n), Math.min(hi(F.n), x)), y = F.y, n = F.n; id.push(g.v(sx, y + Math.sin(F.a) * 0.06, n - 0.065, 0, -Math.sin(F.a), Math.cos(F.a), DARK, 0.2, 0.95)); sh.push(g.shadowV(sx, y + 0.1, n - 0.16)); }
      g.noShadow(() => g.quad(id[0]!, id[1]!, id[2]!, id[3]!)); g.shadowQuad(sh[0]!, sh[1]!, sh[2]!, sh[3]!);
    }
  }
}

/** One rib of the vault: a plinth, a brick shaft, then wedge stones leaning out over the room until they broke. */
function rib(g: Geo, r: Rng, s0: number, s1: number, h: number, reach: number, run: Run, L: Layout) {
  const c = (s0 + s1) / 2, w = s1 - s0, D = 0.62, out = 0.36; L.world(run, c, 0, P); const px = P.x, pz = P.z, col = (y: number) => mix(brickCol(r, sootAt(px, y, pz) * 0.8), FIREBRICK[r.int(0, 3)]!, 0.32);
  if (h < 1.2) { g.at(c, 0.16, -SET + 0.1); block(g, r, w, 0.5, D, mix(col(0), ASH, 0.4), { bevel: 0.06, wear: 1.6 }); g.pop(); return; }
  g.at(c, 0.14, -SET + out - D / 2 + 0.1); block(g, r, w + 0.16, 0.42, D + 0.2, mix(col(0), ASH, 0.45), { bevel: 0.07, wear: 1.3, skip: 16 }); g.pop();
  const lim = h < 4.8 ? along(Math.max(0.6, h - 0.3)) : SPRING + RADIUS * reach * r.range(0.7, 1.12); let t = 0.35, k = 0;
  while (t < lim) {
    const d = r.range(0.36, 0.46), last = t + d >= lim; face(t + d / 2, F); const cs = Math.cos(F.a), sn = Math.sin(F.a), split = k++ % 2 ? 0.62 : 0.38, off = out - D / 2 - 0.02 * (k & 1), j = last ? r.range(-0.08, 0.08) : 0;
    for (const [u, v] of [[0, split], [split, 1]] as const) { if (last && r.chance(0.4)) continue; g.at(s0 + (u + v) / 2 * w, F.y - sn * off, F.n + cs * off, F.a + j, j, 0);
      const dust = smooth(0.35, 0.9, F.a); block(g, r, (v - u) * w - 0.016, d - 0.018, D, mix(col(F.y), PALE, dust * 0.35), { bevel: 0.045, wear: last ? 2.2 : 1, rough: 0.84, ao: 0.7 + 0.3 * smooth(0, 1.2, F.y), skip: F.a < 0.05 ? 16 : 0 }); g.pop(); }
    t += d;
  }
  // An impost where the rib starts to lean.
  if (h > 3.2) { face(SPRING - 0.1, F); g.at(c, F.y, F.n + out - D / 2 + 0.05); block(g, r, w + 0.14, 0.17, D + 0.12, mix(col(2), FIREBRICK[1]!, 0.5), { bevel: 0.045, skip: 16 }); g.pop(); }
}
/** Square stack on a corner that sticks out into the room. */
function quoin(g: Geo, r: Rng, h: number) {
  g.at(0.5, 0, -0.5); let y = -0.05, k = 0; const H = Math.max(0.4, h);
  while (y < H) { const d = r.range(0.34, 0.44), w = k === 0 ? 1.14 : 0.96; for (const q of [-1, 1]) { if (y + d > H && r.chance(0.5)) continue; const x = k & 1; g.at(x ? 0 : q * w / 4, y + d / 2, x ? q * w / 4 : 0); block(g, r, x ? w : w / 2 - 0.016, d - 0.018, x ? w / 2 - 0.016 : w, mix(mix(brickCol(r, 0.3 * smooth(0.5, 4, y)), FIREBRICK[0]!, 0.3), ASH, k ? 0 : 0.4), { bevel: 0.05, wear: y + 2 * d > H ? 2 : 1, ao: 0.75 + 0.25 * smooth(0, 1, y) }); g.pop(); } y += d; k++; }
  g.pop();
}

/** Ring of wedge bricks round an opening, on jambs. */
function surround(g: Geo, r: Rng, c: number, W: number, spring: number, n: number, depth: number, thick: number, count: number, col: (y: number) => RGB) {
  for (let k = 0; k < count; k++) {
    const da = Math.PI / count, a = (k + 0.5) * da, len = da * (W + thick / 2), key = k === (count - 1) / 2; g.at(c + Math.cos(a) * (W + thick / 2), spring + Math.sin(a) * (W + thick / 2), n - depth / 2 + (key ? 0.04 : r.range(-0.012, 0.02)), 0, 0, a);
    block(g, r, thick * (key ? 1.2 : 1), len - 0.014, depth, col(spring + W), { bevel: 0.032, skip: 16, bend: p => { p.y *= 1 + p.x / (W + thick / 2); } }); g.pop();
  }
  for (const sd of [-1, 1]) for (let y = 0; y < spring - 0.02;) { const h = Math.min(spring - y, r.range(0.26, 0.36)); g.at(c + sd * (W + thick / 2), y + h / 2, n - depth / 2 + r.range(-0.012, 0.02)); block(g, r, thick, h - 0.014, depth, col(y), { bevel: 0.032, skip: 16 }); g.pop(); y += h; }
}
/** Inside of an opening: jambs, soffit and back, as smooth sheets that darken inwards or glow. */
function recess(g: Geo, c: number, W: number, spring: number, n0: number, n1: number, col: RGB, back: RGB, fire: (y: number, deep: number) => number = () => 0) {
  const N = 12, at = (i: number): [number, number, number, number] => { if (i === 0) return [c + W, -0.05, -1, 0]; if (i === N + 2) return [c - W, -0.05, 1, 0]; const a = (i - 1) / N * Math.PI; return [c + Math.cos(a) * W, spring + Math.sin(a) * W, -Math.cos(a), -Math.sin(a)]; };
  let p: number[] | null = null; const mid = g.v(c, spring * 0.6, n1, 0, 0, 1, back, 0.6, 0.9, 0, fire(spring * 0.6, 1)); let q0 = -1;
  g.noShadow(() => { for (let i = 0; i <= N + 2; i++) { const [x, y, nx, ny] = at(i), a = g.v(x, y, n0, nx, ny, 0.15, col, 0.55, 0.9, 0, fire(y, 0)), b = g.v(x, y, n1, nx, ny, 0.15, col, 0.3, 0.9, 0, fire(y, 1)), q = g.v(x, y, n1, 0, 0, 1, back, 0.45, 0.9, 0, fire(y, 1)); if (p) { g.quad(p[0]!, p[1]!, b, a); g.tri(mid, q0, q); } p = [a, b]; q0 = q; }
    const s = [[c - W, n0], [c + W, n0], [c + W, n1], [c - W, n1]].map(([x, z]) => g.v(x!, 0.02, z!, 0, 1, 0, col, 0.4, 0.9, 0, fire(0, z === n1 ? 1 : 0))); g.quad(s[0]!, s[1]!, s[2]!, s[3]!); });
}

const M4 = new THREE.Matrix4();
function fill(W: Walls, r: Rng, b: Bay, lib: Library, L: Layout) {
  const { brick: g, clay, core } = W, n = -SET, c = b.c, soot = (y: number) => brickCol(r, 0.25 + 0.2 * smooth(0.5, 3, y)), pale = (y: number) => mix(mul(r.pick(FIREBRICK), r.range(0.75, 1)), SOOT, 0.25 + 0.3 * r.next() * smooth(0, 2, y));
  /** A prop standing in the wall: scenery only. */
  const place = (def: PropDef, s: number, y: number, z: number, k = 1, dark = 1, rx = 0, rz = 0) => { M4.compose(vec(s, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, r.range(0, 6.28), rz)), vec(k, k, k)); const t = dark * r.range(0.85, 1.1); W.decor.push({ arch: lib.pick(def, r.int(1, 1e6)), m: new THREE.Matrix4().multiplyMatrices(b.run.m, M4), tint: [t * 1.03, t, t * 0.96] }); };
  const o = OPEN[b.kind];
  if (b.kind === 'stoke') {
    const [w, sp] = o!; surround(g, r, c, w, sp, n + 0.09, 0.5, 0.27, 9, y => mix(pale(y), SOOT, 0.35)); recess(core, c, w, sp, n - 0.3, n - 1.35, DARK, DARK, (y, deep) => (deep ? 1 : 0.16) * (1 - 0.35 * smooth(0.3, 1.3, y)));
    for (let k = 0; k < 9; k++) { const f = core.count; core.at(c + r.range(-0.4, 0.4), 0.1 + r.range(0, 0.12), n - r.range(0.45, 1.1), r.range(-0.3, 0.3), r.range(-0.7, 0.7), r.range(-0.3, 0.3)); block(core, r, r.range(0.35, 0.6), 0.11, 0.12, SOOT, { bevel: 0.03, wear: 2 }); core.pop(); for (let v = f; v < core.count; v++) core.s.a[v * 4 + 3] = r.range(0.15, 0.75); } // billets burnt to coal
    // Iron lip and a door left hanging open.
    clay.at(c, 0.02, n + 0.16); block(clay, r, w * 2 + 0.5, 0.09, 0.42, IRON, { bevel: 0.02, rough: 0.5 }); clay.pop(); const side = r.chance(0.5) ? 1 : -1;
    clay.at(c + side * (w + 0.1), 0, n + 0.12, 0, side * r.range(0.35, 0.7), 0); for (let k = 0; k < 3; k++) { clay.at(side * (0.12 + k * 0.23), 0.56 + 0.02 * k, 0); block(clay, r, 0.22, 1.06 - 0.13 * k * k * 0.5, 0.05, mul(IRON, 1.15), { bevel: 0.014, rough: 0.55 }); clay.pop(); } for (const y of [0.3, 0.82]) { clay.at(side * 0.33, y, 0.04); block(clay, r, 0.74, 0.08, 0.04, mul(IRON, 1.6), { bevel: 0.014, rough: 0.45 }); clay.pop(); } clay.pop();
    L.world(b.run, c, n - 0.55, P); W.mouths.push({ x: P.x, y: 0.75, z: P.z, dx: b.run.ax === 'x' ? 1 : 0, dz: b.run.ax === 'x' ? 0 : 1, size: 1 });
  } else if (b.kind === 'ware') {
    const [w, sp] = o!; surround(g, r, c, w, sp, n + 0.07, 0.46, 0.27, 15, soot); recess(g, c, w, sp, n - 0.3, n - 1.0, mul(soot(1), 0.6), mul(soot(1), 0.4)); const N = n - 0.52;
    // Kiln shelves on props. They sagged in the heat and took the ware with them.
    for (const [y, k] of [[0.12, 1], [0.92, 0.98], [1.68, 0.9]] as const) { const sag = r.range(0.02, 0.07) * (y > 0.5 ? 1 : 0), W2 = w * 2 * k - 0.1; g.at(c, y, N); block(g, r, W2, 0.085, 0.72, mul(r.pick(FIREBRICK), 0.85), { bevel: 0.022, nx: 6, bend: p => { p.y -= sag * (1 - (2 * p.x / W2) ** 2); } }); g.pop();
      for (const s of [-0.82, 0.05, 0.86]) if (y > 0.5) { g.at(c + s * w * k * 0.95, y - 0.4, N + 0.05); block(g, r, 0.11, 0.7, 0.11, mul(r.pick(FIREBRICK), 0.7), { bevel: 0.02 }); g.pop(); }
      const m = y > 1.5 ? 4 : y > 0.5 ? 5 : 3; for (let i = 0; i < m; i++) { const u = (i + 0.5) / m * 2 - 1, big = m === 3; place(big ? 'jarM' : 'jarS', c + u * (W2 / 2 - 0.22), y + 0.04 - sag * (1 - u * u), N + r.range(-0.06, 0.1), big ? r.range(0.66, 0.74) : r.range(0.92, 1.1), 1, r.range(-0.07, 0.07), r.range(-0.12, 0.12)); } }
  } else if (b.kind === 'saggars') {
    const [w, sp] = o!; surround(g, r, c, w, sp, n + 0.07, 0.46, 0.27, 15, soot); recess(g, c, w, sp, n - 0.3, n - 1.15, mul(soot(1), 0.5), mul(soot(1), 0.3));
    for (let i = 0; i < 3; i++) place('column', c + (i - 1) * 0.86, -0.02, n - 0.62 + (i === 1 ? -0.06 : 0.06), r.range(0.82, 0.95), r.range(0.8, 1), 0, r.range(-0.03, 0.03));
    if (r.chance(0.6)) place('column', b.s0 + 0.3, 0, n + 0.42, 0.7, 1, 0, 0.06);
  } else if (b.kind === 'checker') {
    // A chequer of bricks with the draught glowing behind it: hottest low down.
    const cols = 7, rows = 8, cw = 2.04 / cols, ch = 2.2 / rows, y0 = 0.55; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if ((i + j) & 1 || i === 0 || i === cols - 1) { g.at(c - 1.02 + (i + 0.5) * cw, y0 + (j + 0.5) * ch, n - 0.12 + r.range(-0.02, 0.03)); block(g, r, cw + 0.015, ch - 0.012, 0.34, mix(pale(0), SOOT, 0.2 + 0.4 * j / rows), { bevel: 0.03, skip: 16 }); g.pop(); }
    for (const y of [y0 - 0.08, y0 + 2.27]) { g.at(c, y, n - 0.05); block(g, r, 2.4, 0.16, 0.42, mix(pale(0), SOOT, 0.3), { bevel: 0.035, nx: 6, skip: 16 }); g.pop(); }
    const q = [[-1.1, 0.45, 0.62], [1.1, 0.45, 0.62], [1.1, 2.85, 0.03], [-1.1, 2.85, 0.03]].map(([x, y, f]) => core.v(c + x!, y!, n - 0.42, 0, 0, 1, DARK, 1, 0.9, 0, f! * 0.8)); core.noShadow(() => core.quad(q[0]!, q[1]!, q[2]!, q[3]!));
  } else if (b.kind === 'sealed') {
    // A doorway bricked up for the firing and never opened again. Someone left a mark in slip.
    const [w, sp] = o!; surround(g, r, c, w, sp, n + 0.08, 0.46, 0.27, 11, soot); const mark = r.int(0, 2); let odd = 0;
    for (let y = 0; y < sp + w; y += 0.23, odd ^= 1) { const d = Math.max(0, y + 0.12 - sp), hw = d < w ? Math.sqrt(w * w - d * d) : 0; for (let s = c - hw; c + hw - s > 0.05;) { let q = odd && s === c - hw ? 0.25 : r.range(0.42, 0.52); if (c + hw - s - q < 0.16) q = c + hw - s; const x = s + q / 2 - c, v = y + 0.12 - 1.25, R = Math.hypot(x, v), a = Math.atan2(v, x), ink = mark === 0 ? Math.abs(R - 0.5) < 0.12 || R < 0.14 : mark === 1 ? Math.abs(R - 0.2 - 0.075 * (a + Math.PI)) < 0.11 : Math.abs(Math.abs(x) - 0.45 + 0.3 * Math.abs(v)) < 0.12;
      brick(g, r, wall, s, s + q, y, y + 0.23, -0.16 + r.range(-0.015, 0.015), ink ? mul(PALE, r.range(0.9, 1.1)) : mix(pale(y), SOOT, 0.25), 0.9, 0.75); s += q; } }
  } else if (b.kind === 'rock') {
    // The hill has come through. Boulders behind the wound, bricks and rubble below it.
    for (let k = 0; k < 15; k++) { const a = r.range(0, 6.28), q = Math.sqrt(r.next()), s = c + Math.cos(a) * q * 1.35, y = 1.75 + Math.sin(a) * q * 1.9, z = r.range(0.8, 1.35); g.at(s, y, n - 0.55 - 0.12 * y + r.range(-0.1, 0.15), r.range(-0.5, 0.5), r.range(-0.6, 0.6), r.range(-0.6, 0.6)); block(g, r, z, z * r.range(0.6, 0.9), z * 0.8, mul(r.pick(ROCK), r.range(0.8, 1.2)), { bevel: 0.14 * z, wear: 2.4, ao: 0.75, rough: 0.8 }); g.pop(); }
    for (let k = 0; k < 26; k++) { const s = c + (r.next() + r.next() - 1) * 1.9, q = r.next(), big = r.chance(0.25), z = big ? r.range(0.32, 0.5) : 1; g.at(s, 0.08 + (1 - q) * 0.55 * (1 - Math.abs(s - c) / 2.2), n + 0.12 + q * 0.72, r.range(-0.6, 0.6), r.range(0, 6.3), r.range(-0.6, 0.6)); if (big) block(g, r, z, z * 0.7, z * 0.8, mul(r.pick(ROCK), 1.1), { bevel: 0.07, wear: 2.2 }); else block(g, r, r.range(0.28, 0.46), 0.17, 0.22, mix(brickCol(r, 0.2), ASH, r.range(0, 0.4)), { bevel: 0.026, wear: 1.8 }); g.pop(); }
  } else if (b.kind === 'plain' && b.h > TALL && b.s1 - b.s0 > 1.8) {
    // Spy-holes: clay rings with the plug left out, for looking at the cones.
    for (const [s, y] of [[-0.45, 1.5], [0.4, 1.82]] as const) { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 14; i++) pts.push(vec(c + s + Math.cos(i / 14 * 6.2832) * 0.15, y + Math.sin(i / 14 * 6.2832) * 0.15, n + 0.03)); tube(clay, pts, () => 0.045, 6, mul(FIREBRICK[0]!, 0.7), { rough: 0.85 }); const m = core.v(c + s, y, n + 0.025, 0, 0, 1, DARK, 1, 0.9, 0, 0.8), q = pts.map(p => core.v(p.x, p.y, n + 0.02, 0, 0, 1, DARK, 1, 0.9, 0, 0.25)); core.noShadow(() => { for (let i = 0; i < 14; i++) core.tri(m, q[i]!, q[i + 1]!); }); }
    if (r.chance(0.7)) place('jarL', b.s0 + 0.7, 0, n + 0.5, 0.8, 0.9, 0, 0.05); place('jarM', b.s1 - 0.55, 0, n + 0.42, 0.95);
  } else if (b.kind === 'door') surround(g, r, c, 1.3, 1.32, n + 0.1, 0.62, 0.36, 15, y => mix(pale(y), brickCol(r, 0.1), 0.35));
}

/** Chain with a damper plate on the end, hung from the vault. */
function chain(W: Walls, r: Rng, s: number, y: number, n: number, len: number, phase: number) {
  const g = W.hang, from = g.count, LINK = 0.15, count = Math.round(len / LINK), iron = mul(IRON, 1.25);
  for (let k = 0; k < count; k++) { const cy = y - k * LINK - 0.08, tw = (k & 1) * 1.57 + r.range(-0.2, 0.2), p: THREE.Vector3[] = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * 6.2832; p.push(vec(s + Math.cos(a) * 0.045 * Math.cos(tw), cy + Math.sin(a) * 0.1, n + Math.cos(a) * 0.045 * Math.sin(tw))); } tube(g, p, () => 0.018, 4, iron, { rough: 0.45 }); }
  g.at(s, y - len - 0.3, n, 0, r.range(0, 3), 0); block(g, r, 0.5, 0.6, 0.06, mul(iron, 0.9), { bevel: 0.018, rough: 0.55 }); g.pop();
  tube(g, curve([vec(s, y - len + 0.02, n), vec(s, y - len - 0.06, n)], 2), () => 0.03, 5, iron, { rough: 0.45 });
  for (let i = from; i < g.count; i++) { const k = clamp01((y - g.p.a[i * 3 + 1]!) / (len + 0.6)); W.sway.push(k * k * 0.09 * len, phase); }
}
export { fbm };
