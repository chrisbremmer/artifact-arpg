// What stands on the floor of the Glazeworks and breaks: pale pots dipped in colour, a vat, a pigment bin, a drying rack, tiles, pipe, a glaze burner.
import { Rng } from '../../../core/rng.ts';
import type { PropDef } from '../../../sim/types.ts';
import { Geo, block, curve, hex, mix, mul, noise, tube, vec, type RGB } from '../geo.ts';
import { Shell, fracture, pot, type Glaze, type PotSpec } from '../pots.ts';
import { Kit, Library, coals, putPots, type Arch } from '../props.ts';
import { BISQUE, BONE, COPPER, DADO, EMERALD, HUES, INDIGO, MILK, OCHRE, PLUM, TARNISH, TILE, WOOD } from './palette.ts';
import { collar } from './walls.ts';

const S = (prof: PotSpec['prof'], wall: number, clay: number, glaze: Glaze | null, line: number, seed: number, x: Partial<PotSpec> = {}): PotSpec => ({ prof, wall, clay: BISQUE[clay]!, glaze, line, drip: 0.26, seed, ...x });
const P = PLUM.pot, E = EMERALD.pot, O = OCHRE.pot;
/** Shapes for a workshop, not a hoard: bottles, beakers and lidded jars, each dipped to the shoulder and left to run. */
const SHAPES = {
  jarS: [
    S([[0, 0], [0.13, 0], [0.145, 0.02], [0.16, 0.2], [0.17, 0.34], [0.19, 0.4]], 0.018, 0, P, 0.52, 1.7),
    S([[0, 0], [0.12, 0], [0.13, 0.02], [0.2, 0.1], [0.2, 0.2], [0.09, 0.32], [0.055, 0.42], [0.055, 0.52], [0.085, 0.55]], 0.015, 2, E, 0.5, 4.4),
    S([[0, 0], [0.1, 0], [0.11, 0.03], [0.2, 0.12], [0.26, 0.22], [0.27, 0.27]], 0.018, 1, O, 0.46, 7.1),
    S([[0, 0], [0.14, 0], [0.15, 0.02], [0.18, 0.18], [0.16, 0.33], [0.12, 0.37], [0.13, 0.42]], 0.018, 3, INDIGO, 0.48, 2.9),
  ],
  jarM: [
    S([[0, 0], [0.19, 0], [0.21, 0.03], [0.32, 0.22], [0.34, 0.42], [0.22, 0.6], [0.11, 0.7], [0.09, 0.86], [0.14, 0.92]], 0.022, 0, E, 0.5, 3.1),
    S([[0, 0], [0.2, 0], [0.22, 0.02], [0.27, 0.22], [0.29, 0.5], [0.3, 0.66], [0.33, 0.72]], 0.026, 2, P, 0.5, 5.2),
    S([[0, 0], [0.18, 0], [0.19, 0.03], [0.3, 0.16], [0.37, 0.36], [0.33, 0.54], [0.22, 0.62], [0.24, 0.68]], 0.024, 1, O, 0.44, 8.3, { handles: [{ n: 2, from: 0.74, to: 0.95, out: 0.07, r: 0.026 }] }),
    S([[0, 0], [0.2, 0], [0.21, 0.03], [0.25, 0.3], [0.31, 0.6], [0.29, 0.76], [0.18, 0.86], [0.2, 0.92]], 0.024, 3, MILK, 0.5, 12.6),
  ],
  jarL: [
    S([[0, 0], [0.27, 0], [0.3, 0.04], [0.44, 0.34], [0.53, 0.7], [0.5, 0.98], [0.32, 1.14], [0.27, 1.2], [0.33, 1.28]], 0.038, 0, P, 0.48, 6.4, { handles: [{ n: 4, from: 0.74, to: 0.86, out: 0.065, r: 0.034, at: 0.3 }] }),
    S([[0, 0], [0.22, 0], [0.24, 0.04], [0.4, 0.26], [0.49, 0.54], [0.44, 0.82], [0.22, 1.06], [0.13, 1.24], [0.12, 1.5], [0.2, 1.58]], 0.034, 2, E, 0.46, 9.9),
    S([[0, 0], [0.3, 0], [0.32, 0.04], [0.42, 0.4], [0.47, 0.84], [0.49, 1.08], [0.55, 1.16]], 0.042, 1, O, 0.5, 14.7),
  ],
  urn: [],
};
/** Archetypes to stand on racks: ids in the library. */
export const dipped = { jarS: ['jarS0', 'jarS1', 'jarS2', 'jarS4', 'jarS5', 'jarS6', 'jarS3'], jarM: ['jarM1', 'jarM2', 'jarM4', 'jarM6'] };

const plank = (r: Rng, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rz = 0) => (g: Geo) => { g.at(x, y, z, 0, ry, rz + r.range(-0.012, 0.012)); block(g, r, w, h, d, mul(r.pick(WOOD), r.range(0.85, 1.2)), { bevel: 0.013, wear: 1.3, rough: 0.8 }); g.pop(); };
const metal = (r: Rng): RGB => mul(mix(COPPER, TARNISH, r.range(0.2, 0.6)), 0.7);
/** Vat of liquid glaze: what is in it is on the floor once it breaks. */
function vat(r: Rng, i: number): Arch {
  const hue = HUES[i]!, k = new Kit(), R = 0.47, H = 0.82, sp: PotSpec = { prof: [[0, 0], [0.4, 0], [0.42, 0.04], [0.455, 0.36], [R, 0.68], [0.5, 0.76], [0.5, H]], wall: 0.055, clay: BISQUE[(i + 1) % 4]!, glaze: hue.pot, line: 0.66, drip: 0.62, seed: 5 + i * 7 };
  k.pot(sp, 0, 0, 0, 1, 0, r, 14); const col = metal(r);
  for (const [y, q] of [[0.16, 0.437], [0.56, 0.468]] as const) k.part(g => { collar(g, y, q, 0.065, 0.026, col, 28); });
  k.part(g => { const a = 0.5; tube(g, [vec(0.1, 0.55, 0.05), vec(Math.cos(a) * 0.62, 1.2, Math.sin(a) * 0.62)], () => 0.026, 7, WOOD[1]!); }); // stirring paddle
  // The surface: glass over colour, brightest at the rim. Drawn on the whole vat only.
  const g = k.whole, keep = g.noRings; g.noRings = true; const c = g.v(0, 0.715, 0, 0, 1, 0, mix(hue.base, hue.deep, 0.35), 1, 0.12, 1), rows = [0.25, 0.4, 0.445].map((q, j) => Array.from({ length: 24 }, (_, n) => { const u = Math.cos(n / 24 * 6.28319), v = Math.sin(n / 24 * 6.28319); return g.v(u * q, 0.715 + (j === 2 ? 0.02 : 0), v * q, j === 2 ? -u * 0.5 : 0.1 * noise(u * 2, v * 2, q), 1, j === 2 ? -v * 0.5 : 0, mix(hue.base, j < 2 && noise(u * 3 + q * 9, v * 3, 4) > 0.25 ? hue.vein : hue.deep, j === 2 ? 0 : 0.3), 1, 0.12, 1); }));
  g.noShadow(() => { for (let n = 0; n < 24; n++) { const m = (n + 1) % 24; g.tri(c, rows[0]![m]!, rows[0]![n]!); for (let j = 0; j < 2; j++) g.quad(rows[j]![n]!, rows[j]![m]!, rows[j + 1]![m]!, rows[j + 1]![n]!); } }); g.noRings = keep;
  return { whole: k.whole, pieces: k.pieces, mass: 26 };
}
/** Open bin with a heap of ground pigment and a scoop. */
function bin(r: Rng, i: number): Arch {
  const k = new Kit(), S2 = 0.76, H = 0.5, col = mul(HUES[i % 3]!.base, 1.15); for (const x of [-1, 1]) for (const z of [-1, 1]) k.part(plank(r, 0.09, H + 0.05, 0.09, x * (S2 / 2 - 0.02), H / 2 + 0.02, z * (S2 / 2 - 0.02)));
  for (let j = 0; j < 3; j++) { const y = 0.11 + j * 0.165; for (const s of [-1, 1]) { k.part(plank(r, S2 - 0.04, 0.148, 0.04, 0, y, s * S2 / 2)); k.part(plank(r, 0.04, 0.148, S2 - 0.04, s * S2 / 2, y, 0)); } }
  k.part(g => { const N = 20, M = 7, keep = g.noRings; g.noRings = true; const h = (x: number, z: number) => 0.4 + 0.24 * Math.max(0, 1 - Math.hypot(x - 0.04, z + 0.03) / 0.36) + 0.02 * noise(x * 14, z * 14, i), ib = g.idx.length, b = g.count, rows = Array.from({ length: M }, (_, q) => Array.from({ length: N }, (_, n) => { const a = n / N * 6.28319, c = Math.cos(a), s = Math.sin(a), e = (q + 1) / M * 0.345 / Math.max(Math.abs(c), Math.abs(s)), x = c * e, z = s * e; return g.v(x, h(x, z), z, 0, 1, 0, mul(col, 0.8 + 0.3 * noise(x * 9, z * 9, 2)), 1, 0.95); })), t = g.v(0, h(0, 0), 0, 0, 1, 0, mul(col, 1.1), 1, 0.95); for (let n = 0; n < N; n++) { const m = (n + 1) % N; g.tri(t, rows[0]![m]!, rows[0]![n]!); for (let q = 0; q < M - 1; q++) g.quad(rows[q]![n]!, rows[q]![m]!, rows[q + 1]![m]!, rows[q + 1]![n]!); } g.relax(b, ib); g.noRings = keep; });
  k.pot({ prof: [[0, 0], [0.05, 0], [0.09, 0.05], [0.1, 0.13]], wall: 0.012, clay: BISQUE[2]!, glaze: null, line: 1, drip: 0, seed: 4 }, 0.17, 0.5, 0.14, 1, 1, r, 2, 0.9);
  for (let q = 0; q < 5; q++) k.part(g => { g.at(r.range(-0.2, 0.2), 0.3, r.range(-0.2, 0.2), r.range(0, 3), r.range(0, 3)); block(g, r, 0.16, 0.11, 0.13, col, { bevel: 0.04, wear: 2, rough: 0.95 }); g.pop(); });
  return { ...k, mass: 11 };
}
function rack(r: Rng): Arch {
  const k = new Kit(), W = 1.16, D = 0.42, H = 1.5, c = metal(r); for (const x of [-1, 1]) k.part(g => { for (const z of [-1, 1]) tube(g, [vec(x * W / 2, 0, z * D / 2), vec(x * W / 2, H, z * D / 2)], () => 0.026, 7, c); for (const y of [0.12, 0.62, 1.12, H - 0.02]) tube(g, [vec(x * W / 2, y, -D / 2), vec(x * W / 2, y, D / 2)], () => 0.021, 6, c); });
  for (const y of [0.16, 0.66, 1.16]) for (const z of [-0.14, 0, 0.14]) k.part(plank(r, W + 0.1, 0.035, 0.115, 0, y, z)); let i = r.int(0, 3);
  for (const y of [0.18, 0.68, 1.18]) for (const x of [-0.38, -0.02, 0.35]) { if (r.chance(0.14)) continue; const sp = SHAPES.jarS[i++ % 4]!; k.pot({ ...sp, seed: sp.seed + i * 3.7, glaze: r.pick([P, E, O, MILK]), clay: r.pick(BISQUE) }, x + r.range(-0.03, 0.03), y, r.range(-0.03, 0.03), r.range(0.66, 0.82), r.range(0, 6), r, 3); }
  return { ...k, mass: 14 };
}
/** Tiles, glazed and stacked to cool. */
function stack(r: Rng): Arch { const k = new Kit(), cols: RGB[] = [TILE, BONE, INDIGO.base, P.base, E.base, O.base, TILE]; let y = 0; for (let i = 0; i < 9; i++) { const h = r.range(0.042, 0.055), c = mul(r.pick(cols), 0.95), a = r.range(-0.12, 0.12) + (i > 5 ? r.range(-0.4, 0.4) : 0), x = r.range(-0.02, 0.02), z = r.range(-0.02, 0.02), y1 = y; k.part(g => { g.at(x, y1 + h / 2, z, 0, a); g.noRings = true; block(g, r, 0.42, h, 0.42, c, { bevel: 0.016, rough: 0.2, glaze: 0.9, wear: 1.1 }); g.pop(); }); y += h + 0.002; } return { ...k, mass: 7 }; }
/** A length of fired pipe stood on end, chipped at the top, with glaze crusted down it. */
function pipe(r: Rng, v: number): Arch {
  const H = [1.35, 1.05, 1.7][v]!, sp: PotSpec = { prof: [[0.38, 0], [0.5, 0], [0.52, 0.05], [0.52, 0.2], [0.44, 0.26], [0.42, 0.34], [0.42, H - 0.08], [0.44, H]], wall: 0.09, clay: mix(BISQUE[v]!, hex('#6a5c70'), 0.4), glaze: [INDIGO, P, E][v]!, line: 0.6, drip: 0.5, seed: 3 + v * 5 }, all = fracture(new Shell(sp), r, 17, 40, 14, 0.07), keep = all.filter(p => !(p.c.y > H * 0.86 && r.chance(0.4))), whole = new Geo();
  for (const p of keep) { whole.at(p.c.x, p.c.y, p.c.z); whole.add(p.geo); whole.pop(); } return { whole, pieces: keep, mass: 40 };
}
/** Glaze burner: a squat fire-pot in a copper cradle. It is the brazier here, so coals sit where flames expect them. */
function burner(r: Rng): Arch {
  const g = new Geo(), c = metal(r); pot(g, new Shell({ prof: [[0, 0], [0.34, 0], [0.38, 0.05], [0.3, 0.16], [0.27, 0.3], [0.34, 0.5], [0.44, 0.68], [0.46, 0.84], [0.5, 0.9]], wall: 0.05, clay: mix(BISQUE[1]!, DADO, 0.35), glaze: INDIGO, line: 0.72, drip: 0.4, seed: 21 }), 36, 16);
  for (const [y, q] of [[0.27, 0.275], [0.74, 0.46]] as const) collar(g, y, q, 0.07, 0.03, c, 30); for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283 + 0.4, x = Math.cos(a), z = Math.sin(a); tube(g, curve([vec(x * 0.47, 0.8, z * 0.47), vec(x * 0.55, 0.55, z * 0.55), vec(x * 0.4, 0.26, z * 0.4), vec(x * 0.52, 0.03, z * 0.52)], 14), () => 0.03, 7, c); }
  coals(g, new Rng(4), 0); return { whole: g, pieces: [], mass: 50 };
}
class Works extends Library { override pick(def: PropDef, seed: number) { return def === 'urn' ? 'urn' + ((seed % 3) + 3) % 3 : super.pick(def, seed); } }
let own: Library | null = null;
/** The Glazeworks' props. A vat's colour follows its seed, as the slick it spills does. */
export function works(): Library {
  if (own) return own; const L = (own = new Works()), r = new Rng(7177);
  putPots(L, r, SHAPES, [MILK, O, P, E, INDIGO], ['jarS', 'jarM', 'jarL']); for (let i = 0; i < 3; i++) L.put('urn', vat(r, i)); for (let i = 0; i < 3; i++) L.put('crate', bin(r, i));
  L.put('shelf', rack(r)); L.put('shelf', rack(r)); L.put('plates', stack(r)); L.put('plates', stack(r)); for (let v = 0; v < 3; v++) L.put('column', pipe(r, v)); L.put('brazier', burner(r)); return L;
}
