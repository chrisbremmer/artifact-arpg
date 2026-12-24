// The far walls: the flank of a barrel vault, broken open overhead so the camera can look in. Brick shell, ribs, and what the bays hold.
import * as THREE from 'three';
import { Rng, hash2 } from '../../../core/rng.ts';
import type { PropDef } from '../../../sim/types.ts';
import { Geo, block, clamp01, curve, fbm, mix, mul, noise, smooth, tube, vec, type RGB } from '../geo.ts';
import { SET, type Layout, type Run } from '../layout.ts';
import type { Decor, Library } from '../props.ts';
import { Shell, pot } from '../pots.ts';
import { WARE, saggar } from './ware.ts';
import { RADIUS, SPRING, along, brick, face, wall, type Point } from './brick.ts';
import { ASH, DARK, FIREBRICK, GLASS, IRON, PALE, ROCK, SOOT, brickCol, sootAt, type BayKind, type Feature, type Theme } from './look.ts';

export interface Bay { run: Run; kind: BayKind; s0: number; s1: number; c: number; /** height of the wall here */ h: number; /** Arched opening: half width and springing height. */ open?: [number, number]; /** A hole torn or built into the wall: half width, height of its middle, half height, how ragged. */ rip?: [number, number, number, number] }
/** A mouth with fire behind it, in world space. dx, dz point into the room. */
export interface Mouth { x: number; y: number; z: number; dx: number; dz: number; /** 1 for a stoke-hole; more for the chamber's great fire. */ size: number }
export interface Walls { brick: Geo; /** iron, ware and glowing things */ clay: Geo; hang: Geo; sway: number[]; core: Geo; decor: Decor[]; mouths: Mouth[]; bays: Bay[]; /** Where the large feature stands. */ stage: Mouth | null }

const PIER = 0.9, ROW = 0.205, TALL = 3.6;
/** Half widths and springing heights of the arched openings. */
const OPEN: Partial<Record<BayKind, [number, number]>> = { stoke: [0.58, 0.72], ware: [1.3, 1.45], saggars: [1.3, 1.75], sealed: [1.05, 1.3], door: [1.3, 1.32] };
const P = { x: 0, z: 0 }, F: Point = { y: 0, n: 0, a: 0 };

export function vault(L: Layout, theme: Theme, lib: Library, seed: number): Walls {
  const W: Walls = { brick: new Geo(), clay: new Geo(), hang: new Geo(), sway: [], core: new Geo(), decor: [], mouths: [], bays: [], stage: null }, r = new Rng(hash2(seed, 11));
  let turn = r.int(0, theme.bays.length - 1), fires = 0; const all = [W.brick, W.clay, W.hang, W.core];
  const stage = greatWall(L);
  for (const run of L.runs) {
    if (!run.far) continue; for (const g of all) g.push(run.m);
    const clear = (s: number) => { L.world(run, s, -SET, P); return L.wallH(P.x, P.z); };
    /** Top of the shell: ragged, and lower where floor lies behind. */
    const top = (s: number) => { const h = clear(s); L.world(run, s, -SET, P); const y = Math.min(h < 4.6 ? h - 0.35 * Math.max(0, h - SPRING) : h, 4.55 + 0.75 * noise(P.x * 0.42, P.z * 0.42, seed % 61)); return stage?.run === run && theme.feature !== 'slide' && Math.abs(s - stage.c) < stage.w / 2 + 0.3 ? Math.max(y, Math.min(h, 4.5)) : y; };
    const door = L.room.doors.map(d => (run.ax === 'x' ? (Math.abs(d.x - run.x0) < 0.6 && d.z < run.z0 && d.z > run.z0 - run.len ? run.z0 - d.z : -1) : (Math.abs(d.z - run.z0) < 0.6 && d.x > run.x0 && d.x < run.x0 + run.len ? d.x - run.x0 : -1))).find(v => v >= 0);
    // Ribs stand at the ends, beside the door and every four metres or so.
    const S0 = run.a === 'in' ? -SET : 0, S1 = run.b === 'in' ? run.len + SET : run.len, piers: [number, number][] = [];
    if (run.a !== 'in') piers.push([0, PIER]); if (run.b !== 'in') piers.push([run.len - PIER, run.len]);
    if (door !== undefined) piers.push([door - 2.2 - PIER * 0.8, door - 2.2], [door + 2.2, door + 2.2 + PIER * 0.8]);
    piers.sort((a, b) => a[0] - b[0]); for (let i = piers.length - 1; i > 0; i--) if (piers[i]![0] < piers[i - 1]![1] + 0.35) { piers[i - 1]![1] = Math.max(piers[i]![1], piers[i - 1]![1]); piers.splice(i, 1); }
    const gaps: [number, number][] = []; let e = S0; for (const p of piers) { if (p[0] - e > 0.05) gaps.push([e, p[0]]); e = p[1]; } if (S1 - e > 0.05) gaps.push([e, S1]);
    const bays: Bay[] = [];
    if (stage?.run === run) { // the great bay takes its place first, and the gap round it is shared out as usual
      const { c, w } = stage, k = gaps.findIndex(([a, b]) => c > a && c < b);
      if (k >= 0) { const [a, b] = gaps[k]!, s0 = c - w / 2, s1 = c + w / 2, h = Math.min(clear(s0), clear(c), clear(s1)); gaps.splice(k, 1); if (s0 - a > 1.2) { piers.push([s0 - PIER, s0]); gaps.push([a, s0 - PIER]); } if (b - s1 > 1.2) { piers.push([s1, s1 + PIER]); gaps.push([s1 + PIER, b]); }
        const half = Math.min(2.3, w / 2 - 0.5, h - 1.75), b0: Bay = { run, kind: 'great', s0: s0 - a > 1.2 ? s0 : a, s1: b - s1 > 1.2 ? s1 : b, c, h }; if (theme.feature === 'rose') b0.rip = [half - 0.1, half + 0.25, half - 0.1, 0]; else if (theme.feature === 'slide') b0.rip = [half + 0.5, 1.6, 3.4, 0.3]; else b0.open = [half, 1.15]; bays.push(b0); }
    }
    for (const [a, b] of gaps) {
      const isDoor = door !== undefined && a < door && b > door, n = isDoor ? 1 : Math.max(1, Math.round((b - a + PIER) / 4.2)), bw = (b - a + PIER) / n;
      for (let k = 0; k < n; k++) {
        const s0 = a + k * bw, s1 = s0 + bw - PIER, c = isDoor ? door! : (s0 + s1) / 2, h = Math.min(clear(s0), clear(c), clear(s1)); if (k < n - 1) piers.push([s1, s1 + PIER]);
        let kind: BayKind = isDoor ? 'door' : h < TALL ? 'plain' : theme.bays[turn++ % theme.bays.length]!;
        if (kind === 'stoke' && ++fires > 5) kind = 'sealed'; if (!isDoor && OPEN[kind] && s1 - s0 < OPEN[kind]![0] * 2 + 0.7) kind = 'plain';
        bays.push({ run, kind, s0, s1, c, h, ...(OPEN[kind] ? { open: OPEN[kind]! } : {}), ...(kind === 'rock' ? { rip: [1.45, 1.9, 2.1, 0.34] as [number, number, number, number] } : {}) });
      }
    }
    shell(W.brick, new Rng(hash2(seed, Math.round(run.x0 * 31 + run.z0 * 7))), run, L, bays, piers, S0, S1, top);
    for (const b of bays) { { const q = new Rng(hash2(seed, W.bays.length * 31 + 5)); if (b.kind === 'great') great(W, q, b, theme.feature, L); else fill(W, q, b, lib, L); } W.bays.push(b); }
    for (const [a, b] of piers) {
      const corner = (a === 0 && run.a === 'out') || (b === run.len && run.b === 'out'); if (corner && run.ax === 'z') continue; // the x run builds the shared corner
      const q = new Rng(hash2(seed, Math.round(a * 97 + run.x0 * 13 + run.z0 * 7))), h = clear((a + b) / 2);
      if (corner) quoin(W.brick, q, Math.min(h, 4.9)); else rib(W.brick, q, a, b, h, theme.ribs, run, L);
      if (!corner && h > 5 && q.chance(theme.chains)) chain(W, q, (a + b) / 2 + q.range(-0.2, 0.2), 5.3, -SET + 1.35, q.range(1, 2.2), q.range(0, 6));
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
      const o = b.open; if (o) { const R = o[0] + 0.2, d = F.y - o[1]; if (d < 0) out.push([b.c - o[0] - 0.02, b.c + o[0] + 0.02]); else if (d < R) { const w = Math.sqrt(R * R - d * d); out.push([b.c - w, b.c + w]); } }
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
      const bay = bays.find(b => c > b.s0 && c < b.s1), rip = bay?.rip; if (rip && Math.hypot((c - bay.c) / rip[0], (y - rip[1]) / rip[2]) + noise(c * 1.6, y * 1.6, 5) * rip[3] < 1) continue;
      const q = wx(c, n), low = smooth(-0.1, 1.1, y), near = bay ? Math.min(1, Math.min(c - bay.s0, bay.s1 - c) / 0.6) : 1;
      let soot = sootAt(q.x, y, q.z), glass = 0, heat = 0;
      if (bay?.kind === 'stoke') { const d = Math.hypot((c - bay.c) * 1.3, Math.max(0, y - 1)); soot = Math.max(soot, 1 - d * 0.42); glass = smooth(1.5, 0.6, Math.abs(Math.hypot(c - bay.c, y - 0.9) - 1.1) + 0.5 * noise(c * 3, y * 0.7, 2)); }
      if (bay?.kind === 'stoke') heat = 0.75 * smooth(0.75, 0, Math.hypot(c - bay.c, Math.max(0, y - 0.72)) - 0.85);
      else if (bay?.kind === 'great' && bay.open) heat = smooth(1.15, 0, Math.hypot(c - bay.c, Math.max(0, y - bay.open[1])) - bay.open[0] - 0.25); else if (bay?.kind === 'great' && rip && !rip[3]) heat = 0.9 * smooth(0.9, 0, Math.hypot(c - bay.c, y - rip[1]) - rip[0] - 0.2);
      heat *= r.range(0.6, 1.1);
      let col = brickCol(r, soot * 0.9), rough = 0.88; col = mix(col, ASH, 0.6 * (1 - smooth(0, 0.8, y + 0.5 * noise(c * 1.1, 3, run.x0))) );
      if (glass > 0.3) { col = mix(col, GLASS, glass * 0.5); rough = 0.88 - 0.62 * glass; } // flying ash melts here and runs as green-brown glass
      const ao = (0.62 + 0.38 * low) * (0.66 + 0.34 * near) * (1 - 0.25 * smooth(0, 0.5, a));
      if (h - y < ROW * 2.2) { // the broken edge: whole bricks, because the camera sees over it
        if (r.chance(0.2)) continue; const loose = h - y < ROW && r.chance(0.4);
        g.at(c, y, n - 0.2, a + (loose ? r.range(-0.12, 0.12) : 0), loose ? r.range(-0.2, 0.2) : 0, loose ? r.range(-0.08, 0.08) : 0); block(g, r, w - 0.02, ROW - 0.018, 0.42, mix(col, ASH, h - y < ROW ? 0.35 : 0), { bevel: 0.03, wear: 1.4, rough, ao, skip: h > SPRING ? 0 : 16 }); g.pop();
      } else brick(g, r, wall, c - w / 2, c + w / 2, t, t + ROW, r.chance(0.05) ? r.range(-0.05, 0.05) : 0, col, rough, ao, heat);
    }
  }
  // Backing, so joints and missing bricks are dark, and the sheet that casts the shadow. Both follow the lean.
  const STEP = 0.7; for (let s = S0; s < S1 - 0.02; s += STEP) {
    const s1 = Math.min(S1, s + STEP), c = (s + s1) / 2, bay = bays.find(b => c > b.s0 - 0.3 && c < b.s1 + 0.3), o = bay?.open, rip = bay?.rip, h = Math.min(top(s), top(c), top(s1)) - 0.12, T = along(Math.max(0.1, h)); if (h < 0.3) continue;
    const from = o && Math.abs(c - bay.c) < o[0] + 0.55 ? along(o[1] + o[0] + 0.25) : bay && (rip || bay.kind === 'checker') && Math.abs(c - bay.c) < (rip ? rip[0] + 0.25 : 1.7) ? along(rip ? Math.min(6, rip[1] + rip[2] + 0.2) : 3) : -0.3;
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

/** The stretch of far wall with room for the chamber's large feature: tall, wide, clear of the door and as near the middle of the room as it comes. */
function greatWall(L: Layout): { run: Run; c: number; w: number } | null {
  let best: { run: Run; c: number; w: number } | null = null, top = -1e9; const { moon, doors } = L.room;
  for (const run of L.runs) {
    if (!run.far) continue; for (let c = 1.6; c < run.len - 1.6; c += 0.2) for (const w of [5.6, 4.8, 4]) {
      if (c - w / 2 < PIER || c + w / 2 > run.len - PIER) continue; let h = 99; for (const s of [-0.5, -0.25, 0, 0.25, 0.5]) { L.world(run, c + s * w, -SET, P); h = Math.min(h, L.wallH(P.x, P.z)); } if (h < 3.9) continue;
      L.world(run, c, 0, P); if (doors.some(d => Math.hypot(d.x - P.x, d.z - P.z) < w / 2 + 3.2)) continue; const v = w * 2.2 - Math.hypot(P.x - moon.x, P.z - moon.z) + Math.min(h, 5); if (v > top) { top = v; best = { run, c, w }; }
    }
  }
  return best;
}
/** Everything a Geo gained since `from` glows this much. */
const glowing = (g: Geo, from: number, k: (y: number) => number) => { for (let v = from; v < g.count; v++) g.s.a[v * 4 + 3] = k(g.p.a[v * 3 + 1]!); };
/** The large features. All of it stands in the wall or in the strip before it, never on the floor people walk on. */
function great(W: Walls, r: Rng, b: Bay, feature: Feature, L: Layout) {
  L.world(b.run, b.c, 0, P); W.stage = { x: P.x, y: 0, z: P.z, dx: b.run.ax === 'x' ? 1 : 0, dz: b.run.ax === 'x' ? 0 : 1, size: 1 };
  const { brick: g, clay, core } = W, n = -SET, c = b.c, pale = (y: number) => mix(mul(r.pick(FIREBRICK), r.range(0.75, 1)), SOOT, 0.2 + 0.25 * r.next() * smooth(0, 3, y));
  const mouth = (size: number, y: number, back: number) => { L.world(b.run, c, n - back, P); W.mouths.push({ x: P.x, y, z: P.z, dx: b.run.ax === 'x' ? 1 : 0, dz: b.run.ax === 'x' ? 0 : 1, size }); };
  const hot = (w: number, sp: number, at: number, depth: number, thick: number, count: number, heat: number) => { const from = g.count; surround(g, r, c, w, sp, at, depth, thick, count, y => mix(pale(y), SOOT, 0.15)); glowing(g, from, () => heat * r.range(0.8, 1.15)); };
  if (b.open) {
    const [w, sp] = b.open; hot(w, sp, n + 0.16, 0.66, 0.4, 19, feature === 'heart' ? 0.7 : 0.35); hot(w + 0.41, sp, n + 0.06, 0.5, 0.2, 23, feature === 'heart' ? 0.35 : 0.12);
    if (feature === 'furnace') { // the fire that all the others were lit from
      recess(core, c, w, sp, n - 0.3, n - 1.9, DARK, DARK, (y, deep) => (deep ? 1.15 : 0.3) * (1 - 0.3 * smooth(0.6, 3, y)));
      for (let k = 0; k < 26; k++) { const f = core.count, q = r.next(), s = c + (r.next() + r.next() - 1) * (w - 0.45); core.at(s, 0.14 + (1 - Math.abs(s - c) / w) * 0.75 * q, n - 0.5 - 1.1 * r.next(), r.range(-0.3, 0.3), r.range(-0.9, 0.9), r.range(-0.35, 0.35)); block(core, r, r.range(0.7, 1.25), 0.2, 0.21, SOOT, { bevel: 0.05, wear: 2 }); core.pop(); const v = r.range(0.1, 0.7); glowing(core, f, () => v); }
      for (let k = 0; k < 7; k++) { const u = (k + 0.5) / 7 * 2 - 1, H = 0.95 + 0.1 * Math.abs(u); clay.at(c + u * (w - 0.12), H / 2, n + 0.05, 0, 0, r.range(-0.05, 0.05)); block(clay, r, 0.085, H, 0.085, IRON, { bevel: 0.02, rough: 0.5 }); clay.pop(); } clay.at(c, 0.86, n + 0.05); block(clay, r, w * 2 - 0.05, 0.09, 0.1, mul(IRON, 1.3), { bevel: 0.02, rough: 0.45 }); clay.pop();
      mouth(2.6, 0.45, 0.9);
    } else if (feature === 'towers') { // a wall of firing-boxes, black against the fire they stand in
      recess(core, c, w, sp, n - 0.3, n - 1.6, DARK, DARK, (y, deep) => (deep ? 0.95 : 0.12) * (1 - 0.45 * smooth(0.4, 3.2, y)));
      const m = Math.max(4, Math.floor(w * 2 / 0.86)); for (let i = 0; i < m; i++) { const u = (i + 0.5) / m * 2 - 1, H = sp + Math.sqrt(Math.max(0, 1 - u * u)) * w - 0.2 - 1.1 * r.next() ** 2; let y = 0, x = c + u * (w - 0.1); while (y < H - 0.3) { const d = r.range(0.32, 0.42), s = saggar(0.4, d, r.range(0, 60), r.chance(0.6) ? r.range(0.3, 0.7) : 0); clay.at(x, y, n - 0.72 + r.range(-0.03, 0.03), 0, r.range(0, 6), r.range(-0.015, 0.015)); pot(clay, new Shell(s), 22, 5); clay.pop(); y += d + 0.012; x += r.range(-0.03, 0.03); } }
      mouth(2, 1.5, 0.2);
    } else if (feature === 'jar') { // one jar the size of a room, fused where it stood
      recess(core, c, w, sp, n - 0.3, n - 1.9, DARK, DARK, (y, deep) => (deep ? 0.75 : 0.1) * (1 - 0.6 * smooth(0.3, 3.2, y)));
      const k = Math.min((w - 0.35) / 0.55, 2.55), J = WARE.jarL[0]!, z = n - 0.72; clay.at(c, 0, z, 0.03, 2, -0.045, k); pot(clay, new Shell({ ...J, squash: 1 }), 64, 26); clay.pop();
      const R = (y: number) => { const v = y / k, p = J.prof; for (let i = 1; i < p.length; i++) if (v <= p[i]![1]) { const [r0, y0] = p[i - 1]!, [r1, y1] = p[i]!; return k * (r0 + (r1 - r0) * (v - y0) / Math.max(1e-4, y1 - y0)); } return k * p[p.length - 1]![0]; };
      for (let q = 0; q < 5; q++) { let a = r.range(0.7, 2.3), y = r.range(0.75, 1.25) * k; const pts: THREE.Vector3[] = [], N = 9; for (let i = 0; i <= N; i++) { pts.push(vec(c + Math.cos(a) * (R(y) + 0.005) + 0.045 * y, y, z + Math.sin(a) * (R(y) + 0.005) + 0.03 * y)); a += r.range(-0.17, 0.17); y = Math.max(0.12, y - r.range(0.06, 0.13) * k); } const f = core.count; tube(core, pts, t => 0.03 * Math.sin(Math.PI * Math.min(0.96, t + 0.04)), 5, DARK, { rough: 0.9 }); glowing(core, f, () => 0.95); }
      mouth(1.9, 2.1, 0.3);
    } else { // the heart: arch inside arch, each hotter than the last, and nothing left to burn
      recess(core, c, w, sp, n - 0.3, n - 0.8, DARK, DARK, (y, deep) => (deep ? 0.1 : 0.05)); const at = (k: number) => w - 0.46 * k;
      for (let k = 1; k < 4; k++) { const f = core.count; surround(core, r, c, at(k), sp - 0.12 * k, n - 0.02 - 0.15 * k, 0.4, 0.44, 13, () => DARK); glowing(core, f, () => [0, 0.16, 0.34, 0.62][k]! * r.range(0.8, 1.15)); }
      recess(core, c, at(3), sp - 0.36, n - 0.5, n - 0.95, DARK, DARK, (y, deep) => (deep ? 1.7 - 0.25 * y : 1)); mouth(3, 1.2, 0.2);
    }
  } else if (feature === 'rose') { // the great draught wheel: every flue in the hill breathes through it
    const R = b.rip![0], cy = b.rip![1]; { const f = g.count, N = 26; for (let k = 0; k < N; k++) { const a = k / N * 6.28319; g.at(c + Math.cos(a) * (R + 0.18), cy + Math.sin(a) * (R + 0.18), n - 0.12, 0, 0, a); block(g, r, 0.4, 6.28319 * (R + 0.18) / N - 0.02, 0.62, pale(1), { bevel: 0.035 }); g.pop(); } glowing(g, f, () => 0.3); }
    for (const [q0, q1, N, turn] of [[0.36, 0.8, 8, 0], [0.8, 1.28, 14, 0.5], [1.28, R, 20, 0]] as const) for (let k = 0; k < N; k++) { if (k & 1) continue; const a = (k + turn) / N * 6.28319, m = (q0 + q1) / 2; g.at(c + Math.cos(a) * m, cy + Math.sin(a) * m, n - 0.16 + r.range(-0.02, 0.02), 0, 0, a); block(g, r, q1 - q0 + 0.03, 6.28319 * m / N * 1.12, 0.36, mix(pale(1), SOOT, 0.25), { bevel: 0.035 }); g.pop(); }
    for (const q of [0.8, 1.28]) { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 40; i++) pts.push(vec(c + Math.cos(i / 40 * 6.28319) * q, cy + Math.sin(i / 40 * 6.28319) * q, n + 0.03)); tube(clay, pts, () => 0.045, 6, IRON, { rough: 0.5 }); }
    for (let k = 0; k < 4; k++) { clay.at(c, cy, n + 0.05, 0, 0, k * Math.PI / 4 + 0.2); block(clay, r, R * 2 + 0.1, 0.1, 0.07, mul(IRON, 1.2), { bevel: 0.02, rough: 0.5 }); clay.pop(); } clay.at(c, cy, n + 0.08, Math.PI / 2, 0, 0); pot(clay, new Shell({ prof: [[0, -0.1], [0.34, -0.1], [0.38, -0.04], [0.3, 0.06], [0.12, 0.12], [0.02, 0.13]], wall: 0.03, clay: mul(IRON, 1.4), glaze: null, line: 0, drip: 0, seed: 3 }), 28, 6); clay.pop();
    const mid = core.v(c, cy, n - 0.5, 0, 0, 1, DARK, 1, 0.9, 0, 1.2), rim: number[] = []; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.28319; rim.push(core.v(c + Math.cos(a) * (R + 0.1), cy + Math.sin(a) * (R + 0.1), n - 0.45, 0, 0, 1, DARK, 1, 0.9, 0, 0.55 - 0.2 * Math.sin(a))); } core.noShadow(() => { for (let i = 0; i < 28; i++) core.tri(mid, rim[i]!, rim[(i + 1) % 28]!); });
    mouth(2.2, cy - 0.1, -0.1);
  } else if (feature === 'slide') { // the hill broke in and a century of ash came with it, and daylight after it
    mouth(1.7, 1, 0.4);
    const X = b.rip![0] + 1.1, nx = 40, nz = 24, id: number[] = [], y = (s: number, t: number) => { const u = Math.abs(s) / X, w = 1 - u * u * (0.55 + 0.45 * t); return Math.max(0.02, (3.5 * (1 - t) ** 1.35 + 0.16 * (1 - t)) * Math.max(0, w) + (0.26 * noise((c + s) * 1.1, t * 2.2, 6) + 0.13 * noise((c + s) * 3.1, t * 5, 2) - 0.1 * Math.abs(noise((c + s) * 2.4, t * 0.8, 8))) * (1 - t) ** 0.6 * smooth(0, 0.3, w)); }; // runnels where it still trickles
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const s = (i / nx * 2 - 1) * X, t = j / nz, h = y(s, t), e = 0.05, gx = (y(s + e, t) - y(s - e, t)) / (2 * e), gz = (y(s, Math.min(1, t + e)) - y(s, Math.max(0, t - e))) / (2 * e * 2.1); id.push(clay.v(c + s, h, -2.1 + t * 2.1 - 0.12 * noise((c + s) * 1.7, 2, 4) * t, -gx, 1, -gz, mul(ASH, 0.8 + 0.3 * noise((c + s) * 2, h * 3, 3) + 0.14 * noise((c + s) * 7, h * 6, 1)), 0.75 + 0.25 * t, 0.95)); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; clay.quad(id[k]!, id[k + nx + 1]!, id[k + nx + 2]!, id[k + 1]!); }
    for (let k = 0; k < 34; k++) { const s = (r.next() + r.next() - 1) * X * 0.95, t = 0.15 + 0.75 * r.next(), big = k < 11, z = big ? r.range(0.5, 1.05) * (1.1 - 0.5 * t) : r.range(0.24, 0.42); g.at(c + s, y(s, t) + z * 0.12, -2.1 + t * 2.1, r.range(-0.6, 0.6), r.range(0, 6.3), r.range(-0.6, 0.6)); if (big) block(g, r, z, z * 0.7, z * 0.85, mix(mul(r.pick(ROCK), 1.3), ASH, 0.2), { bevel: 0.13 * z, wear: 2.4 }); else block(g, r, z * 1.5, 0.19, 0.24, mix(brickCol(r, 0.1), ASH, r.range(0, 0.4)), { bevel: 0.03, wear: 1.8 }); g.pop(); }
  }
}

const M4 = new THREE.Matrix4();
function fill(W: Walls, r: Rng, b: Bay, lib: Library, L: Layout) {
  const { brick: g, clay, core } = W, n = -SET, c = b.c, soot = (y: number) => brickCol(r, 0.25 + 0.2 * smooth(0.5, 3, y)), pale = (y: number) => mix(mul(r.pick(FIREBRICK), r.range(0.75, 1)), SOOT, 0.25 + 0.3 * r.next() * smooth(0, 2, y));
  /** A prop standing in the wall: scenery only. */
  const place = (def: PropDef, s: number, y: number, z: number, k = 1, dark = 1, rx = 0, rz = 0) => { M4.compose(vec(s, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, r.range(0, 6.28), rz)), vec(k, k, k)); const t = dark * r.range(0.85, 1.1); W.decor.push({ arch: lib.pick(def, r.int(1, 1e6)), m: new THREE.Matrix4().multiplyMatrices(b.run.m, M4), tint: [t * 1.03, t, t * 0.96] }); };
  const o = b.open;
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
  g.at(s, y - len - 0.24, n, 0, r.range(0.4, 1.2), 0); block(g, r, 0.36, 0.46, 0.05, mul(FIREBRICK[0]!, 0.55), { bevel: 0.018, rough: 0.6 }); g.pop();
  tube(g, curve([vec(s, y - len + 0.02, n), vec(s, y - len - 0.06, n)], 2), () => 0.03, 5, iron, { rough: 0.45 });
  for (let i = from; i < g.count; i++) { const k = clamp01((y - g.p.a[i * 3 + 1]!) / (len + 0.6)); W.sway.push(k * k * 0.09 * len, phase); }
}
