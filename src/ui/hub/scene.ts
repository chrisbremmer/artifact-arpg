// What stands in the Mending Room besides pots: the slab, the rack, the counter, the cones, and the four who use them. Everything is built once,
// from the scenery's own builders and materials, and shown or hidden with the room.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import pipePack from '../../gen/blowpipe.ts';
import heroPack from '../../gen/hero.ts';
import tongsPack from '../../gen/tongs.ts';
import wheelPack from '../../gen/wheel.ts';
import type { Pack } from '../../view/models/format.ts';
import { loadModel } from '../../view/models/load.ts';
import { RIGS } from '../../view/models/rigs.ts';
import { Rng } from '../../core/rng.ts';
import type { WeaponId } from '../../sim/types.ts';
import type { LightHandle, ViewCtx } from '../../view/contracts.ts';
import { stillCeramic } from '../../view/materials.ts';
import { block, castLow, curve, Geo, hex, mul, tube, vec, type RGB } from '../../view/env/geo.ts';
import { stoneMat } from '../../view/env/mats.ts';
import { CATALOGUE, fracture, GLAZES, pot, Shell } from '../../view/env/pots.ts';
import { CONES, PRINTS, WEAPON_CARDS, type Story } from '../../story/index.ts';
import { Mender, OldGrog, Pip, Voices, type Mood, type Person } from './people.ts';
import type { Mood as Light } from '../../view/contracts.ts';
import { station, type StationId } from './world.ts';

const STONE = hex('#5d6470'), WOOD = hex('#33261d'), IRON = hex('#2b2a32'), BONE = hex('#d8ccb2'), PALE = hex('#f1ece2'), TAU = Math.PI * 2;
const POWDERS: RGB[] = ['#a4512e', '#d8ccb2', '#28509c', '#7a2f1a', '#6b6a68'].map(hex);
type Speaker = Exclude<StationId, 'cones' | 'door'>;

/** Home: lamplight in the air instead of the Breakage's blue, and one cool shaft left on the slab so that gold still has something to shine against. */
export const HOME: Light = { moon: '#a9b8e8', moonK: 2.3, sky: '#6a5346', ground: '#35241a', fill: 1.15, mist: [0.05, 0.031, 0.017], shade: [1.1, 1, 0.88], lift: [0.004, 0.0022, 0.001], air: '#5c4634', dry: false };
export interface HubScene {
  people: { mender: Mender; pip: Pip; grog: OldGrog; urn: Voices }; root: THREE.Group;
  show(on: boolean): void; /** Match what stands on racks and shelves to the story. */ dress(s: Story): void;
  update(m: Mood, speaking: Speaker | null): void; /** Where a speech mark or a prompt belongs. */ head(id: StationId, out: THREE.Vector3): THREE.Vector3;
}

const place = (g: Geo, id: StationId) => { const s = station(id); return g.push(new THREE.Matrix4().makeRotationY(s.facing).setPosition(s.x, 0, s.z)); };
/** Local point of a station (x to its left, z in front) in the room. */
export const near = (id: StationId, x: number, z: number) => { const s = station(id), c = Math.cos(s.facing), k = Math.sin(s.facing); return { x: s.x + x * c + z * k, z: s.z - x * k + z * c }; };

/** A bowl of powder, heaped. */
function bowl(g: Geo, x: number, y: number, z: number, r: number, col: RGB, clay: RGB, seed: number, heap = 0.7) {
  g.at(x, y, z); pot(g, new Shell({ prof: [[0, 0], [r * 0.45, 0], [r * 0.5, 0.012], [r * 0.85, r * 0.35], [r, r * 0.72]], wall: r * 0.1, clay, glaze: seed % 2 ? GLAZES.bone! : null, line: 0.4, drip: 0.1, seed }), 22, 7);
  const rim: number[] = [], mid: number[] = [], h = r * 0.55, top = g.v(0, h + r * heap, 0, 0, 1, 0, mul(col, 1.15), 1, 0.96); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, c = Math.cos(a), s = Math.sin(a), w = 1 + 0.12 * Math.sin(k * 2.7 + seed); rim.push(g.v(c * r * 0.86, h, s * r * 0.86, c * 0.5, 1, s * 0.5, mul(col, 0.7), 0.6, 0.96)); mid.push(g.v(c * r * 0.4 * w, h + r * heap * 0.62, s * r * 0.4 * w, c, 1, s, col, 0.95, 0.96)); }
  for (let k = 0; k < 14; k++) { const j = (k + 1) % 14; g.quad(rim[k]!, mid[k]!, mid[j]!, rim[j]!); g.tri(top, mid[j]!, mid[k]!); } g.pop();
}
/** A pyrometric cone: a thin leaning pyramid on a clay foot. */
function pyro(col: RGB, fire: number): THREE.BufferGeometry {
  const g = new Geo(), h = 0.4; g.noRings = true; const b: number[] = []; for (let f = 0; f < 3; f++) { const a = f / 3 * TAU, c = (f + 1) / 3 * TAU, m = (a + c) / 2, nx = Math.cos(m), nz = Math.sin(m), q = (k: number, y: number, sc: number) => g.v(Math.cos(k) * 0.085 * sc, y, Math.sin(k) * 0.085 * sc, nx, 0.2, nz, mul(col, 0.9 + 0.25 * y / h), 0.6 + y, 0.7, 0, fire * (0.25 + 1.8 * y)); b.push(q(a, 0, 1), q(c, 0, 1), q(c, h, 0.2), q(a, h, 0.2)); g.quad(b[f * 4]!, b[f * 4 + 3]!, b[f * 4 + 2]!, b[f * 4 + 1]!); }
  g.tri(g.v(0.017, h, 0, 0, 1, 0, col), g.v(-0.0085, h, -0.0147, 0, 1, 0, col), g.v(-0.0085, h, 0.0147, 0, 1, 0, col, 1, 0.7, 0, fire)); return g.build(true);
}
/** How each weapon hangs from its peg: turned so its broad side shows, from the sculpt the hero carries. */
const HANG: Record<WeaponId, { pack: Pack; rig: string; only?: RegExp; at: [x: number, y: number, scale: number, up: boolean, bones?: string][] }> = {
  sherdblade: { pack: heroPack, rig: 'hero', only: /^(blade|tang|goldBlade|goldLash)$/, at: [[0.06, 1.36, 0.86, false]] },
  tongs: { pack: tongsPack, rig: 'tongs', at: [[-0.17, 1.28, 1.05, false, 'R'], [0.17, 1.28, 1.05, false, 'L']] },
  wheel: { pack: wheelPack, rig: 'wheel', at: [[0, 1.02, 0.86, true]] },
  blowpipe: { pack: pipePack, rig: 'blowpipe', at: [[0, 1.08, 0.98, false]] },
};
/** One still mesh out of a baked weapon, laid out like the rest of the furniture. */
function hang(id: WeaponId, slot: THREE.Matrix4): THREE.BufferGeometry {
  const h = HANG[id], m = loadModel(h.rig, h.pack, RIGS[h.rig]!), out: THREE.BufferGeometry[] = [], T = new THREE.Matrix4(), P = new THREE.Vector3(), N = new THREE.Vector3(), R = new THREE.Matrix3();
  for (const [x, y, k, up, side] of h.at) {
    T.makeRotationFromEuler(new THREE.Euler(up ? 0 : Math.PI, Math.PI / 2, 0, 'XYZ')).scale(new THREE.Vector3(k, k, k)).setPosition(x, y, 0).premultiply(slot); R.getNormalMatrix(T);
    for (const q of m.parts) {
      if ((h.only && !h.only.test(q.name)) || (side && m.bones[q.bone]![0] !== side)) continue; const from = q.geo, n = from.attributes.position!.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), surf = new Float32Array(n * 4), c = from.attributes.color!, f = from.attributes.aSurf!;
      for (let i = 0; i < n; i++) { P.fromBufferAttribute(from.attributes.position!, i).applyMatrix4(T).toArray(pos, i * 3); N.fromBufferAttribute(from.attributes.normal!, i).applyMatrix3(R).normalize().toArray(nor, i * 3); col[i * 3] = c.getX(i); col[i * 3 + 1] = c.getY(i); col[i * 3 + 2] = c.getZ(i); surf.set([f.getX(i), f.getY(i), f.getZ(i), f.getW(i)], i * 4); }
      const g = new THREE.BufferGeometry(), A = (name: string, a: Float32Array, w: number) => g.setAttribute(name, new THREE.BufferAttribute(a, w)); A('position', pos, 3); A('normal', nor, 3); A('color', col, 3); A('aSurf', surf, 4); A('aRest', (from.attributes.aRest!.array as Float32Array).slice(), 3); g.setIndex(Array.from(from.index!.array as Uint16Array).slice(0, from.drawRange.count)); out.push(g);
    }
  }
  return mergeGeometries(out);
}

export function createScene(ctx: ViewCtx): HubScene {
  const { engine, mats } = ctx, root = new THREE.Group(), r = new Rng(404); root.name = 'hub'; engine.scene.add(root);
  const M = { stone: stoneMat(false), clay: stillCeramic({ seed: 12 }), glow: stillCeramic({ seed: 13 }), cone: stillCeramic({ seed: 14, bare: true }), hot: stillCeramic({ seed: 15 }) }; M.glow.u.fire.value.set('#ffa838').multiplyScalar(1.5); M.hot.u.fire.value.set('#ff8a2a').multiplyScalar(1.4);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, cast = true, to: THREE.Object3D = root) => { const o = new THREE.Mesh(g, m); if (cast) castLow(o); o.receiveShadow = true; to.add(o); return o; };
  const stone = new Geo(), clay = new Geo(), glow = new Geo();
  const plank = (w: number, h: number, d: number, x: number, y: number, z: number, col = WOOD, rx = 0, ry = 0, rz = 0) => { clay.at(x, y, z, rx, ry, rz); block(clay, r, w, h, d, mul(col, r.range(0.8, 1.15)), { bevel: 0.014, wear: 1.3, rough: 0.8 }); clay.pop(); };

  // ---------- The slab. One stone on two stones, a pot half way back to being a pot, and gold in a bowl ----------
  for (const g of [stone, clay, glow]) place(g, 'mender');
  stone.at(0, 0.8, 1.0); block(stone, r, 2.0, 0.17, 0.86, mul(STONE, 1.15), { bevel: 0.04, wear: 1.6, rough: 0.5 }); stone.pop(); for (const s of [-1, 1]) { stone.at(s * 0.68, 0.36, 1.0, 0, s * 0.05); block(stone, r, 0.4, 0.74, 0.62, mul(STONE, 0.85), { bevel: 0.05, wear: 1.8 }); stone.pop(); }
  const TOP = 0.89;
  { // the piece in hand: half a jar on its side, seams already gold
    const sh = new Shell({ ...CATALOGUE.jarS[0]!, prof: CATALOGUE.jarS[0]!.prof.map(([a, b]) => [a * 0.82, b * 0.82]) as [number, number][] }), ps = fracture(sh, new Rng(9), 9); let n = 0;
    clay.at(0.1, TOP + 0.13, 0.98, 0, 0.5, 1.45); for (const p of ps) if (p.c.x < 0.05 && n < 6) { n++; clay.at(p.c.x * 1.03, p.c.y, p.c.z * 1.03); clay.add(p.geo); clay.pop(); } clay.pop(); n = 0;
    for (const p of ps) if (p.c.x >= 0.05 && n < 4) { clay.at(0.58 + n * 0.13, TOP + 0.03, 0.78 + (n % 2) * 0.3, 1.5 + n * 0.2, n * 1.9, 0); clay.add(p.geo); clay.pop(); n++; }
  }
  bowl(clay, -0.46, TOP, 1.02, 0.1, hex('#5a3a12'), hex('#3c241a'), 4, 0); { const y = TOP + 0.062, c = glow.v(-0.46, y, 1.02, 0, 1, 0, hex('#ffb040'), 1, 0.2, 1, 1), rim: number[] = []; for (let k = 0; k < 18; k++) rim.push(glow.v(-0.46 + Math.cos(k / 18 * TAU) * 0.082, y, 1.02 - Math.sin(k / 18 * TAU) * 0.082, 0, 1, 0, hex('#d87a20'), 1, 0.2, 1, 0.7)); for (let k = 0; k < 18; k++) glow.tri(c, rim[k]!, rim[(k + 1) % 18]!); }
  for (const g of [stone, clay, glow]) g.pop();
  // Shards of the Unbroken: white, laid out in a row that gets longer with every win. White shards lie on the slab's near edge.
  const white: THREE.Mesh[] = []; { const ps = fracture(new Shell({ ...CATALOGUE.jarM[3]!, clay: PALE, glaze: { base: PALE, deep: hex('#c9c4ba'), edge: PALE, rough: 0.12 }, line: 0, drip: 0 }), new Rng(5), 12).sort((a, b) => b.vol - a.vol); for (let k = 0; k < 9; k++) { const g = new Geo(); place(g, 'mender'); g.at(0.9 - k * 0.2, TOP + 0.02, 1.34 + 0.02 * Math.sin(k * 5), Math.PI / 2 + 0.06, k * 1.3, 0, 0.42); g.add(ps[k]!.geo); g.pop(); g.pop(); white.push(add(g.build(true), M.clay)); } }

  // ---------- Pip's rack. Four pegs, and a frame that has been hit before ----------
  const rackAt = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-7.62, 0, 0.5), weapons = {} as Record<WeaponId, THREE.Mesh>, covers = {} as Record<WeaponId, THREE.Mesh>;
  clay.push(rackAt); for (const x of [-1.72, 1.72]) { plank(0.13, 2.15, 0.13, x, 1.07, 0); plank(0.11, 0.12, 0.62, x, 0.06, 0.12); plank(0.08, 0.6, 0.08, x, 0.28, 0.2, WOOD, -0.6); } plank(3.7, 0.12, 0.12, 0, 1.98, 0); plank(3.5, 0.1, 0.09, 0, 0.42, 0); plank(3.5, 0.09, 0.05, 0, 1.28, -0.05, mul(WOOD, 0.8));
  WEAPON_CARDS.forEach((_, i) => { const x = -1.26 + i * 0.84; tube(clay, [vec(x, 1.86, 0.05), vec(x, 1.84, 0.2), vec(x, 1.9, 0.24)], () => 0.017, 6, IRON, { rough: 0.4 }); });
  clay.pop();
  WEAPON_CARDS.forEach((w, i) => {
    const x = -1.26 + i * 0.84, c = new Geo(); c.push(rackAt).at(x, 0.3, 0.17); weapons[w.id] = add(hang(w.id, new THREE.Matrix4().makeTranslation(x, 0.3, 0.17).premultiply(rackAt)), M.clay);
    // Not open yet: sackcloth over whatever it is, tied at the neck.
    const n = 16, rows: number[][] = [], cl = hex('#6d5a40'); c.noRings = true; for (let j = 0; j <= 7; j++) { const t = j / 7, row: number[] = []; for (let k = 0; k < n; k++) { const a = k / n * TAU, R = (0.05 + 0.2 * Math.min(1, t * 1.8) + 0.05 * t) * (1 + (0.05 + 0.13 * t) * Math.sin(a * 5 + i * 2 + t * 2)); row.push(c.v(Math.cos(a) * R, 1.62 - t * (1.28 + 0.06 * Math.sin(a * 3 + i)), Math.sin(a) * R * 0.5, Math.cos(a), 0.3, Math.sin(a), mul(cl, 0.75 + 0.3 * Math.sin(a * 5 + i * 2 + t * 2)), 0.65 + 0.3 * t, 0.97)); } rows.push(row); }
    const ib = c.idx.length; for (let j = 0; j < 7; j++) for (let k = 0; k < n; k++) { const l = (k + 1) % n; c.quad(rows[j]![k]!, rows[j]![l]!, rows[j + 1]![l]!, rows[j + 1]![k]!); } c.relax(rows[0]![0]!, ib); tube(c, Array.from({ length: 13 }, (_, k) => vec(Math.cos(k / 12 * TAU) * 0.11, 1.47, Math.sin(k / 12 * TAU) * 0.075)), () => 0.014, 5, hex('#a88a5c')); c.pop().pop(); covers[w.id] = add(c.build(true), M.cone);
  });

  // ---------- Old Grog's counter: bowls, scales, a mortar ----------
  for (const g of [stone, clay]) place(g, 'grog'); plank(2.1, 0.09, 0.62, 0, 0.72, 0.98); plank(2.0, 0.07, 0.06, 0, 0.64, 1.24); for (const s of [-1, 1]) { plank(0.12, 0.7, 0.5, s * 0.86, 0.35, 0.98); } for (let k = 0; k < 5; k++) plank(0.36, 0.56, 0.035, -0.74 + k * 0.37, 0.36, 1.22, mul(WOOD, 0.9), 0, 0, r.range(-0.03, 0.03));
  clay.at(-0.3, 0.765, 0.86); pot(clay, new Shell({ prof: [[0, 0], [0.12, 0], [0.13, 0.03], [0.1, 0.06], [0.17, 0.13], [0.195, 0.23]], wall: 0.03, clay: STONE, glaze: null, line: 1, drip: 0, seed: 6 }), 24, 8); clay.pop();
  POWDERS.forEach((c, k) => bowl(clay, -0.86 + k * 0.28 + (k > 2 ? 0.2 : 0), 0.765, k % 2 ? 1.16 : 1.1, 0.105, c, hex('#8a5a3c'), k + 1));
  { const x = 0.44, z = 0.92, y = 0.765; bowl(clay, x, y, z, 0.05, IRON, IRON, 2, 0); tube(clay, [vec(x, y, z), vec(x, y + 0.56, z)], () => 0.014, 7, hex('#6a4a24'), { rough: 0.35 }); tube(clay, [vec(x - 0.25, y + 0.49, z), vec(x, y + 0.55, z), vec(x + 0.25, y + 0.61, z)], () => 0.011, 6, hex('#8a6230'), { rough: 0.35 }); for (const s of [-1, 1]) { const px = x + s * 0.25, py = y + 0.55 + s * 0.06; for (const a of [0, 2.1, 4.2]) tube(clay, [vec(px, py, z), vec(px + Math.cos(a) * 0.075, py - 0.3, z + Math.sin(a) * 0.075)], () => 0.0035, 4, hex('#8a6230')); bowl(clay, px, py - 0.33, z, 0.085, s < 0 ? hex('#7a2f1a') : BONE, hex('#8a6230'), 2, s < 0 ? 0.8 : 0.2); } }
  for (const [x, z, h] of [[-1.15, 0.1, 0.5], [-1.0, -0.45, 0.36]] as const) { clay.at(x, 0, z); pot(clay, new Shell({ prof: [[0, 0], [0.24, 0], [0.27, 0.05], [0.3, h * 0.6], [0.24, h * 0.92], [0.27, h]], wall: 0.03, clay: hex('#7c6444'), glaze: null, line: 1, drip: 0, seed: x * 9, squash: 0.85 }), 22, 8); clay.pop(); }
  plank(1.0, 0.22, 0.86, 0, 0.12, 0.1, mul(WOOD, 0.8));
  for (const g of [stone, clay]) g.pop();

  // ---------- The urn's step, with a place for every thumbprint ----------
  place(stone, 'urn'); place(clay, 'urn'); stone.at(0, 0.09, 0); for (let k = 0; k < 12; k++) { stone.at(0, 0, 0, 0, k / 12 * TAU); stone.at(0, 0, 0.55); block(stone, r, 0.33, 0.2, 0.42, mul(STONE, r.range(0.85, 1.15)), { bevel: 0.03, wear: 1.5 }); stone.pop(); stone.pop(); } stone.at(0, 0.02, 0); block(stone, r, 0.8, 0.18, 0.8, STONE, { bevel: 0.02 }); stone.pop(); stone.pop(); stone.pop(); clay.pop();
  const prints: THREE.Mesh[] = PRINTS.map((_, i) => { const g = new Geo(); place(g, 'urn'); const a = (i - 3) * 0.33 + 0.75; g.at(Math.sin(a) * 0.67, 0.2, Math.cos(a) * 0.67, 0, a); const rows: number[][] = []; for (let j = 0; j <= 3; j++) rows.push(Array.from({ length: 14 }, (_, k) => { const t = k / 14 * TAU, R = [0, 0.03, 0.052, 0.06][j]!; return g.v(Math.cos(t) * R * 0.78, [0.004, 0.006, 0.012, 0][j]!, -Math.sin(t) * R, Math.cos(t) * [0, -0.3, 0.2, 1][j]!, 1, -Math.sin(t) * [0, -0.3, 0.2, 1][j]!, hex('#ffb84a'), 1, 0.3); })); for (let j = 0; j < 3; j++) for (let k = 0; k < 14; k++) g.quad(rows[j]![k]!, rows[j + 1]![k]!, rows[j + 1]![(k + 1) % 14]!, rows[j]![(k + 1) % 14]!); g.pop().pop(); return add(g.build(), mats.gold, false); });

  // ---------- The cone shelf ----------
  place(stone, 'cones'); for (const [y, d, w] of [[0.3, 0.7, 2.1], [0.92, 0.42, 1.9]] as const) { stone.at(0, y, y > 0.5 ? -0.3 : -0.12); block(stone, r, w, y > 0.5 ? 0.12 : 0.6, d, mul(STONE, y > 0.5 ? 1.15 : 0.8), { bevel: 0.035, wear: 1.7, rough: 0.55 }); stone.pop(); } for (const s of [-1, 1]) { stone.at(s * 0.82, 0.74, -0.32); block(stone, r, 0.18, 0.28, 0.3, mul(STONE, 0.85), { bevel: 0.03 }); stone.pop(); } stone.pop();
  const cones = CONES.map((c, i) => { const n = near('cones', (i % 4 - 1.5) * 0.44 + (i > 3 ? 0.03 : 0), i > 3 ? 0.02 : -0.3), o = add(pyro(mul(BONE, 0.85 + 0.05 * (i % 3)), 0), M.cone); o.position.set(n.x, i > 3 ? 0.6 : 0.98, n.z); o.scale.setScalar(i > 3 ? 1 : 0.9); return { o, max: c.max, id: c.id, bend: 0, to: 0 }; });
  const coneFire = CONES.map(() => { const o = add(pyro(mul(BONE, 0.9), 1), M.hot); o.visible = false; return o; });

  add(stone.build(true), M.stone); add(clay.build(true), M.clay); add(glow.build(), M.glow, false);

  // ---------- People and their light ----------
  const at = (id: StationId) => station(id), people = { mender: new Mender(ctx, at('mender')), pip: new Pip(ctx, at('pip')), grog: new OldGrog(ctx, at('grog')), urn: new Voices(ctx, { ...at('urn'), facing: station('urn').facing }) }, all: [Speaker, Person][] = [['mender', people.mender], ['pip', people.pip], ['grog', people.grog], ['urn', people.urn]];
  for (const [, p] of all) root.add(p.body.root); people.urn.body.root.position.y = 0.18;
  let lamps: { back: LightHandle; mender: LightHandle; pip: LightHandle; grog: LightHandle; urn: LightHandle } | null = null; const tip = new THREE.Vector3();
  const show = (on: boolean) => {
    root.visible = on; if (on === !!lamps) return; if (!on) { for (const l of Object.values(lamps!)) l.remove(); lamps = null; return; }
    const m = near('mender', -0.1, 1.05), b = near('mender', -1.15, -0.35), p = near('pip', 0, 0.9), g = near('grog', -0.1, 1.5), u = near('urn', 0, 0.9);
    lamps = { mender: engine.addLight({ x: m.x, y: 1.5, z: m.z, color: '#ffb860', intensity: 7, radius: 3.6, flicker: 0.05 }), pip: engine.addLight({ x: p.x - 0.4, y: 2.5, z: p.z, color: '#ffb478', intensity: 22, radius: 7, flicker: 0.1 }), grog: engine.addLight({ x: g.x, y: 1.9, z: g.z, color: '#ffb070', intensity: 17, radius: 6, flicker: 0.12 }), urn: engine.addLight({ x: u.x, y: 1.5, z: u.z, color: '#ffe0b8', intensity: 9, radius: 5, flicker: 0.08 }), back: engine.addLight({ x: b.x, y: 2.5, z: b.z, color: '#ffa550', intensity: 15, radius: 5, flicker: 0.1 }) };
  };
  const dress = (s: Story) => {
    for (const w of WEAPON_CARDS) { const open = w.open(s); covers[w.id].visible = !open; weapons[w.id].visible = open && s.pick.weapon !== w.id; }
    white.forEach((m, i) => { m.visible = i < s.wins; }); prints.forEach((m, i) => { m.visible = s.prints.includes(PRINTS[i]!.id); });
    for (const c of cones) c.to = (s.pick.cones[c.id] ?? 0) / c.max;
  };
  return {
    people, root, show, dress,
    update(m, speaking) {
      for (const [id, p] of all) { p.talking = speaking === id; p.update(m); }
      cones.forEach((c, i) => { c.bend += (c.to - c.bend) * Math.min(1, m.dt * 5); const f = coneFire[i]!; c.o.rotation.z = -0.1 - 0.75 * c.bend; c.o.rotation.y = 0.5; f.visible = c.bend > 0.02; if (f.visible) { f.position.copy(c.o.position); f.rotation.copy(c.o.rotation); f.scale.copy(c.o.scale); } c.o.visible = !f.visible; });
      if (lamps) { people.mender.tip(tip); lamps.mender.x = tip.x + 0.1; lamps.mender.z = tip.z + 0.16; lamps.mender.y = tip.y + 0.5; lamps.urn.intensity = 9 + 5 * people.urn.glow * 4; }
    },
    head(id, out) { if (id === 'pip') return out.set(people.pip.x, 1.15, people.pip.z); const s = station(id), h = { mender: 2.15, grog: 1.6, urn: 2.35, cones: 1.75, door: 2.5, pip: 1 }[id]; return out.set(s.x, h, s.z); },
  };
}
