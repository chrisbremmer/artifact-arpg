// What stands in the Long Kiln and breaks: saggars, warped wood-fired ware, stacked fire-bricks, trays of cones. Same prop ids as every biome, so the simulation does not care.
import * as THREE from 'three';
import { Rng } from '../../../core/rng.ts';
import { Geo, block, hex, mix, mul, tube, vec, type RGB } from '../geo.ts';
import { CLAYS, Shell, fracture, pot, type Glaze, type PotSpec } from '../pots.ts';
import { Kit, Library, coals, putPots, type Arch } from '../props.ts';
import { ASH, DARK, FIREBRICK, IRON, PALE, SOOT } from './look.ts';

/** Glazes that a wood fire makes by itself: ash melted to glass, white shino, iron black, scorched orange. */
const RUN: Glaze = { base: hex('#6f6a34'), deep: hex('#2c2c14'), edge: hex('#b08a50'), rough: 0.2 }, SHINO: Glaze = { base: hex('#c4b29a'), deep: hex('#8c6a50'), edge: hex('#b5643c'), rough: 0.34 };
const TEMMOKU: Glaze = { base: hex('#241612'), deep: hex('#0b0706'), edge: hex('#8a4a22'), rough: 0.14 }, SCORCH: Glaze = { base: hex('#94502a'), deep: hex('#4a2214'), edge: hex('#d09058'), rough: 0.36 }, SALT: Glaze = { base: hex('#7c766c'), deep: hex('#4a4540'), edge: hex('#a89a84'), rough: 0.3 };
const BODY = hex('#8a5538'), BURNT = hex('#5e3626'), GREY = hex('#75675a'), ink = hex('#1c1615');
type P = [number, number][];
const S = (prof: P, wall: number, clay: RGB, glaze: Glaze | null, line: number, drip: number, seed: number, x: Partial<PotSpec> = {}): PotSpec => ({ prof, wall, clay, glaze, line, drip, seed, ...x });
/** Shouldered jars, flasks and tea bowls, each a little collapsed (squash) by the heat. */
export const WARE = {
  jarS: [
    S([[0, 0], [0.09, 0], [0.1, 0.03], [0.17, 0.06], [0.215, 0.15], [0.22, 0.24], [0.235, 0.27]], 0.02, BODY, SHINO, 0.34, 0.14, 1.7, { squash: 0.9 }),
    S([[0, 0], [0.12, 0], [0.13, 0.02], [0.17, 0.12], [0.175, 0.24], [0.13, 0.33], [0.06, 0.38], [0.055, 0.5], [0.085, 0.54]], 0.015, BURNT, RUN, 0.5, 0.26, 5.2, { squash: 1.1 }),
    S([[0, 0], [0.13, 0], [0.14, 0.02], [0.145, 0.3], [0.15, 0.36], [0.135, 0.38], [0.14, 0.41]], 0.018, GREY, SCORCH, 0.62, 0.2, 8.4, { ribs: { n: 9, amp: 0.012, from: 0.35, to: 0.85 } }),
  ],
  jarM: [
    S([[0, 0], [0.19, 0], [0.2, 0.03], [0.28, 0.26], [0.36, 0.5], [0.34, 0.63], [0.2, 0.72], [0.17, 0.77], [0.22, 0.83]], 0.026, BODY, RUN, 0.6, 0.3, 3.9, { squash: 0.93 }),
    S([[0, 0], [0.24, 0], [0.26, 0.03], [0.33, 0.2], [0.35, 0.4], [0.3, 0.55], [0.31, 0.6]], 0.026, BURNT, TEMMOKU, 0.4, 0.22, 7.1, { handles: [{ n: 3, from: 0.68, to: 0.84, out: 0.06, r: 0.026 }] }),
    S([[0, 0], [0.16, 0], [0.18, 0.03], [0.34, 0.24], [0.37, 0.4], [0.3, 0.58], [0.13, 0.68], [0.12, 0.74], [0.16, 0.78]], 0.024, GREY, SALT, 0.45, 0.2, 11.3, { squash: 1.08, bands: [{ at: 0.52, w: 0.014, col: ink }] }),
  ],
  jarL: [
    S([[0, 0], [0.26, 0], [0.28, 0.04], [0.4, 0.38], [0.53, 0.78], [0.55, 0.98], [0.42, 1.14], [0.27, 1.2], [0.25, 1.28], [0.35, 1.36]], 0.04, BURNT, RUN, 0.62, 0.34, 6.6, { squash: 0.94 }),
    S([[0, 0], [0.3, 0], [0.32, 0.04], [0.47, 0.34], [0.54, 0.66], [0.47, 0.96], [0.3, 1.08], [0.32, 1.17]], 0.042, BODY, SCORCH, 0.55, 0.26, 9.9, { handles: [{ n: 4, from: 0.74, to: 0.86, out: 0.07, r: 0.034, at: 0.4 }] }),
  ],
  urn: [
    S([[0, 0], [0.22, 0], [0.24, 0.04], [0.3, 0.3], [0.33, 0.7], [0.3, 0.92], [0.16, 1.04], [0.12, 1.2], [0.2, 1.3]], 0.032, GREY, TEMMOKU, 0.5, 0.2, 2.4, { ribs: { n: 16, amp: 0.018, from: 0.25, to: 0.6 } }),
    S([[0, 0], [0.28, 0], [0.29, 0.05], [0.44, 0.3], [0.46, 0.56], [0.36, 0.78], [0.2, 0.86], [0.18, 1.0], [0.25, 1.07]], 0.034, BODY, SHINO, 0.4, 0.16, 12.8, { squash: 0.92, handles: [{ n: 2, from: 0.7, to: 0.93, out: 0.13, r: 0.034 }] }),
  ],
} satisfies Record<'jarS' | 'jarM' | 'jarL' | 'urn', PotSpec[]>;

/** One firing-box: a drum of coarse clay with a rolled rim, scorched, and glassy where ash ran down it. */
export const saggar = (R: number, H: number, seed: number, melt: number): PotSpec => ({ prof: [[0, 0], [R * 0.97, 0], [R, 0.02], [R * 0.985, H * 0.4], [R * 0.99, H - 0.09], [R * 1.045, H - 0.075], [R * 1.045, H - 0.015], [R * 1.01, H]], wall: 0.05, clay: mul(mix(CLAYS[1]!, FIREBRICK[1]!, (seed * 0.37) % 1 * 0.6 + 0.2), 0.8), glaze: melt > 0 ? RUN : null, line: 1 - melt, drip: 0.3, seed, squash: 1 });

/** A bung: saggars stacked on wads of clay, not quite straight. */
function bung(r: Rng, n: number): Arch {
  const k = new Kit(); let y = 0, x = 0, z = 0; for (let i = 0; i < n; i++) { const H = r.range(0.3, 0.38), R = r.range(0.4, 0.44), s = r.range(0, 30); k.pot(saggar(R, H, s, i === n - 1 ? 0.25 : r.chance(0.5) ? 0.4 : 0), x, y, z, 1, r.range(0, 6), r, i === n - 1 ? 5 : 4); y += H + 0.012; x += r.range(-0.035, 0.035); z += r.range(-0.035, 0.035); }
  // The top one holds what it was made to protect.
  k.pot(WARE.jarS[0]!, x + 0.06, y - 0.22, z, 0.95, 1, r, 3, 0.12); return { ...k, mass: 34 };
}
const fire = (r: Rng): RGB => mix(mul(r.pick(FIREBRICK), r.range(0.8, 1.08)), SOOT, r.chance(0.2) ? 0.35 : 0.06);
/** Fire-bricks laid crosswise, the top course half taken. */
function bricks(r: Rng): Arch {
  const k = new Kit(), L = 0.76, w = 0.23, h = 0.135; for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) { if (j === 4 && i === r.int(0, 2)) continue; const o = (i - 1) * (w + 0.02), a = r.range(-0.05, 0.05); k.part(g => { g.at(j & 1 ? o : r.range(-0.02, 0.02), h * (j + 0.5), j & 1 ? r.range(-0.02, 0.02) : o, 0, a + (j & 1 ? Math.PI / 2 : 0)); block(g, r, L, h - 0.008, w, fire(r), { bevel: 0.02, wear: 1.4, rough: 0.88 }); g.pop(); }, 0.06); }
  k.part(g => { g.at(0.05, h * 5 + 0.05, 0.02, 0, 0.7, 0.16); block(g, r, 0.5, h, w, fire(r), { bevel: 0.022, wear: 2 }); g.pop(); }, 0.06); return { ...k, mass: 16 };
}
/** Kiln furniture: thin bats on props, bent like wet card, ware fused where it slid. */
function rack(r: Rng): Arch {
  const k = new Kit(), W = 1.2, D = 0.46; let y = 0; for (let j = 0; j < 3; j++) {
    const H = [0.14, 0.52, 0.46][j]!; for (const sx of [-0.46, 0, 0.46]) for (const sz of j ? [-0.14, 0.14] : [0]) k.part(g => { g.at(sx, y + H / 2, sz, 0, r.range(-0.2, 0.2), r.range(-0.03, 0.03)); block(g, r, 0.09, H, 0.09, fire(r), { bevel: 0.016 }); g.pop(); }, 0.05); y += H; const sag = 0.02 + 0.03 * j, Y = y;
    for (const s of [-1, 1]) k.part(g => { g.at(s * W / 4, Y + 0.02, 0); block(g, r, W / 2 - 0.01, 0.045, D, fire(r), { bevel: 0.014, nx: 5, bend: p => { const x = (p.x + s * W / 4) / (W / 2); p.y -= sag * (x * x) * (s > 0 ? 1.6 : 0.7); } }); g.pop(); }, 0.045); y += 0.045;
    for (let i = 0; i < 4; i++) { if (r.chance(0.15)) continue; const sp = r.pick(WARE.jarS), x = (i - 1.5) * 0.29; k.pot({ ...sp, seed: sp.seed + i + j * 5 }, x, Y + 0.035 - sag * (x / 0.6) ** 2, r.range(-0.05, 0.05), r.range(0.66, 0.82), r.range(0, 6), r, 3, r.range(-0.1, 0.1)); }
  }
  return { ...k, mass: 14 };
}
/** Pyrometric cones: they bend one after another as the heat climbs, and tell the potter when to stop. */
function cones(r: Rng): Arch {
  const k = new Kit(); k.part(g => { g.at(0, 0.05, 0); block(g, r, 0.62, 0.1, 0.24, mul(FIREBRICK[1]!, 0.8), { bevel: 0.025, wear: 1.6 }); g.pop(); });
  for (let i = 0; i < 3; i++) { const bend = 1.5 - i * 0.62, x = (i - 1) * 0.19, H = 0.36; k.part(g => { const from = g.count, pts: THREE.Vector3[] = []; let px = x, py = 0.09, a = 0.12; for (let u = 0; u <= 7; u++) { pts.push(vec(px, py, 0)); a += bend * (u / 7) * 0.42; px += Math.sin(a) * H / 7; py = Math.max(0.03, py + Math.cos(a) * H / 7); } tube(g, pts, t => 0.062 * (1 - 0.8 * t), 6, t => mix(PALE, hex('#c08a50'), t), { rough: 0.6 }); for (let v = from; v < g.count; v++) g.s.a[v * 4 + 3] = 0.42 * Math.min(1, Math.max(0, (g.p.a[v * 3 + 1]! - 0.1) / 0.2)); }, 0.05); }
  return { ...k, mass: 4 };
}
/** Bowls that slumped into each other. Nobody will ever get them apart. */
function fusedBowls(r: Rng): Arch { const k = new Kit(); let y = 0; for (let i = 0; i < 5; i++) { const sp = WARE.jarS[0]!; k.pot({ ...sp, glaze: [SHINO, RUN, TEMMOKU, SCORCH, SHINO][i]!, seed: i * 3.3 + r.range(0, 9) }, r.range(-0.03, 0.03), y, r.range(-0.03, 0.03), 1.25 - i * 0.05, r.range(0, 6), r, 3, r.range(-0.13, 0.13)); y += 0.09; } return { ...k, mass: 5 }; }
/** Fire-basket: a saggar on three stout feet, sides knocked out for the draught. */
function firebox(): Arch {
  const g = new Geo(), r = new Rng(12); g.at(0, 0.3, 0); pot(g, new Shell({ prof: [[0, 0], [0.34, 0], [0.38, 0.04], [0.43, 0.3], [0.44, 0.52], [0.49, 0.55], [0.48, 0.62]], wall: 0.05, clay: mul(CLAYS[1]!, 0.62), glaze: RUN, line: 0.8, drip: 0.25, seed: 4 }), 36, 12); g.pop();
  for (let k = 0; k < 3; k++) { const a = k / 3 * 6.2832 + 0.5; g.at(Math.cos(a) * 0.3, 0.17, Math.sin(a) * 0.3, 0, -a); block(g, r, 0.2, 0.34, 0.24, mul(FIREBRICK[1]!, 0.7), { bevel: 0.04, wear: 1.6 }); g.pop(); }
  const hoop: THREE.Vector3[] = []; for (let i = 0; i <= 30; i++) hoop.push(vec(Math.cos(i / 30 * 6.2832) * 0.455, 0.72, Math.sin(i / 30 * 6.2832) * 0.455)); tube(g, hoop, () => 0.022, 6, IRON, { rough: 0.5 }); g.at(0, 0.06, 0); coals(g, new Rng(4), 0); g.pop(); return { whole: g, pieces: [], mass: 60 };
}

let made: Library | null = null;
export function ware(): Library {
  if (made) return made; const L = (made = new Library()), r = new Rng(6173); putPots(L, r, WARE, [SCORCH, TEMMOKU, SHINO, SALT, RUN]);
  for (let i = 0; i < 2; i++) { L.put('crate', bricks(r)); L.put('shelf', rack(r)); L.put('plates', cones(r)); L.put('plates', fusedBowls(r)); } for (const n of [3, 4, 5]) L.put('column', bung(r, n)); L.put('brazier', firebox()); return L;
}

/** A column of the room: saggars stacked to the vault for one enormous firing, and what is left of them. */
export function saggarColumn(g: Geo, p: { x: number; z: number; r: number }, r: Rng): void {
  const top = r.range(4.2, 5.6), lean = r.range(0, 6.28); let y = -0.02, k = 0; g.at(p.x, 0, p.z);
  while (y < top) { const H = r.range(0.44, 0.56), R = (p.r - 0.04) * r.range(0.93, 1.0), off = 0.05 * Math.min(1, y / 2), last = y + H >= top; g.at(Math.cos(lean) * off * y * 0.3 + r.range(-0.03, 0.03), y, Math.sin(lean) * off * y * 0.3 + r.range(-0.03, 0.03), last ? 0.1 : 0, r.range(0, 6), 0);
    const sp = { ...saggar(R, H, r.range(0, 60), r.chance(0.6) ? r.range(0.25, 0.75) : 0), wall: 0.07 }; sp.clay = mix(sp.clay, ASH, last ? 0.5 : k === 0 ? 0.35 : 0.12);
    if (last) fracture(new Shell(sp), r, 9, 30, 8, 0.08).forEach((q, i) => { if (i % 4 === 3) return; g.at(q.c.x, q.c.y, q.c.z); g.add(q.geo); g.pop(); }); else pot(g, new Shell(sp), 34, 9, );
    g.pop(); y += H + 0.02; k++; }
  g.at(0, top / 2 - 0.2, 0); block(g, r, p.r * 1.1, top - 0.5, p.r * 1.1, DARK, { bevel: 0.2 }); g.pop();
  { // choked with ash, heaped in the middle
    const R = p.r * 0.97, N = 18, y0 = top - 0.12, col = (k: number) => mul(ASH, k * r.range(0.92, 1.08)), mid = g.v(0, y0 + 0.16, 0, 0, 1, 0, col(1.15), 1, 0.95), rows = [0.55, 1].map((q, k) => Array.from({ length: N }, (_, i) => { const a = i / N * 6.28319; return g.v(Math.cos(a) * R * q, y0 + (k ? -0.06 : 0.11 + r.range(-0.02, 0.02)), Math.sin(a) * R * q, Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35, col(k ? 0.7 : 1.05), k ? 0.7 : 1, 0.95); }));
    for (let i = 0; i < N; i++) { const n = (i + 1) % N; g.tri(mid, rows[0]![n]!, rows[0]![i]!); g.quad(rows[0]![i]!, rows[0]![n]!, rows[1]![n]!, rows[1]![i]!); }
  }
  g.pop();
}
