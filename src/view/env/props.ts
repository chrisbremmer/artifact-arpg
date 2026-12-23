// Everything that stands on the floor and can break, plus the pots that fill niches. One BatchedMesh draws all of it,
// broken pieces included: physics moves empty proxies and we copy their poses into the batch.
import { Reach } from './reach.ts';
import * as THREE from 'three';
import { Rng, hash2 } from '../../core/rng.ts';
import type { Prop, PropDef, Room } from '../../sim/types.ts';
import type { Physics } from '../contracts.ts';
import { Geo, block, curve, hex, mix, mul, tube, vec, type RGB } from './geo.ts';
import { CATALOGUE, CLAYS, GLAZES, Shell, finish, fracture, pot, type Glaze, type Piece, type PotSpec } from './pots.ts';

const WOOD: RGB[] = ['#4a3424', '#5a4230', '#3e2c20', '#66503a'].map(hex), IRON = hex('#23222a'), STRAW = hex('#8a7446'), WHITE: RGB = [1, 1, 1];
export interface Arch { whole: Geo; pieces: Piece[]; mass: number }
export type ArchId = string;

// ---------- Building the archetypes ----------
/** Group already-placed parts so each one becomes its own loose piece. */
export class Kit {
  whole = new Geo(); pieces: Piece[] = [];
  part(fn: (g: Geo) => void, wall = 0.02) {
    const g = new Geo(); fn(g); this.whole.add(g); const p = g.p.a, c = vec(0, 0, 0), q = vec(0, 0, 0), lo = vec(9, 9, 9), hi = vec(-9, -9, -9);
    for (let i = 0; i < g.count; i++) { q.fromArray(p, i * 3); lo.min(q); hi.max(q); } c.addVectors(lo, hi).multiplyScalar(0.5);
    for (let i = 0; i < g.count; i++) { p[i * 3]! -= c.x; p[i * 3 + 1]! -= c.y; p[i * 3 + 2]! -= c.z; }
    this.pieces.push(finish(g, c, wall)); return this;
  }
  /** A pot standing on this prop; it breaks into its own shards. */
  pot(sp: PotSpec, x: number, y: number, z: number, s: number, ry: number, r: Rng, n = 4, rx = 0) {
    const sh = new Shell(sp); this.whole.at(x, y, z, rx, ry, 0, s); pot(this.whole, sh, 20, 9); this.whole.pop();
    const m = new THREE.Matrix4().compose(vec(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), vec(s, s, s));
    for (const p of fracture(sh, r, n, 14, 6)) { const g = new Geo(); g.at(0, 0, 0, rx, ry, 0, s); g.add(p.geo); g.pop(); this.pieces.push(finish(g, p.c.clone().applyMatrix4(m), sp.wall * s)); }
  }
}
const plank = (r: Rng, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rz = 0) => (g: Geo) => { g.at(x, y, z, 0, ry, rz + r.range(-0.012, 0.012)); block(g, r, w, h, d, mul(r.pick(WOOD), r.range(0.8, 1.2)), { bevel: 0.012, wear: 1.4, rough: 0.85 }); g.pop(); };
function crate(r: Rng): Arch {
  const k = new Kit(), S = 0.74, H = 0.62, t = 0.035;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.part(plank(r, 0.085, H + 0.03, 0.085, sx * (S / 2 - 0.03), H / 2 + 0.015, sz * (S / 2 - 0.03)));
  for (let i = 0; i < 4; i++) { const y = 0.09 + i * 0.152; for (const s of [-1, 1]) { if (r.chance(0.94)) k.part(plank(r, S - 0.05, 0.132, t, 0, y, s * S / 2)); if (r.chance(0.94)) k.part(plank(r, t, 0.132, S - 0.05, s * S / 2, y, 0)); } }
  k.part(g => { g.at(0, 0.03, 0); block(g, r, S - 0.05, 0.04, S - 0.05, WOOD[2]!, { bevel: 0.01, ao: 0.4 }); g.pop(); });
  k.part(g => { // straw packing: a heap of thin bent stems
    for (let i = 0; i < 90; i++) { const a = r.range(0, 6.28), x = r.range(-0.27, 0.27), z = r.range(-0.27, 0.27), l = r.range(0.06, 0.15), y = 0.44 + r.range(0, 0.09); tube(g, [vec(x - Math.cos(a) * l, y, z - Math.sin(a) * l), vec(x, y + 0.035, z), vec(x + Math.cos(a) * l, y - 0.01, z + Math.sin(a) * l)], () => 0.006, 3, mul(STRAW, r.range(0.6, 1.2)), { rough: 0.8 }); }
    g.at(0, 0.42, 0); block(g, r, 0.62, 0.08, 0.62, mul(STRAW, 0.4), { bevel: 0.03, ao: 0.4 }); g.pop();
  });
  k.pot(CATALOGUE.jarS[1]!, -0.12, 0.42, 0.1, 0.62, 1, r, 3); k.pot(CATALOGUE.jarS[3]!, 0.14, 0.44, -0.1, 0.6, 2, r, 3, 0.5); k.pot(CATALOGUE.jarS[0]!, 0.13, 0.41, 0.17, 0.5, 4, r, 3, -0.3);
  return { ...k, mass: 9 };
}
function shelf(r: Rng): Arch {
  const k = new Kit(), W = 1.15, D = 0.42, H = 1.5;
  for (const sx of [-1, 1]) { for (const sz of [-1, 1]) k.part(plank(r, 0.075, H + r.range(-0.06, 0.08), 0.075, sx * (W / 2 - 0.04), H / 2, sz * (D / 2 - 0.03), 0, sx * -0.012)); k.part(plank(r, 0.04, 0.05, D, sx * (W / 2 - 0.04), 1.22, 0)); }
  for (const y of [0.16, 0.66, 1.14]) for (const z of [-0.095, 0.095]) k.part(plank(r, W + 0.06, 0.045, 0.18, 0, y, z, r.range(-0.01, 0.01)));
  k.part(plank(r, 1.45, 0.06, 0.025, 0, 0.72, -D / 2 - 0.02, 0, 0.88));
  const S = CATALOGUE.jarS; let i = 0;
  for (const y of [0.185, 0.685, 1.165]) for (const x of [-0.36, -0.02, 0.33]) { if (r.chance(0.16)) continue; const sp = S[i++ % 4]!; k.pot({ ...sp, seed: sp.seed + i * 3.7, clay: r.pick(CLAYS) }, x + r.range(-0.04, 0.04), y, r.range(-0.03, 0.03), r.range(0.62, 0.8), r.range(0, 6), r, 3); }
  return { ...k, mass: 14 };
}
function plates(r: Rng): Arch {
  const k = new Kit(); let y = 0; const gl = [GLAZES.celadon!, GLAZES.bone!, GLAZES.cobalt!, null, GLAZES.honey!];
  for (let i = 0, n = 9; i < n; i++) { const R = 0.3 - i * 0.008 + r.range(-0.02, 0.015); k.pot({ prof: [[0, 0], [R * 0.5, 0], [R * 0.52, 0.012], [R * 0.8, 0.03], [R, 0.062]], wall: 0.013, clay: r.pick(CLAYS), glaze: r.pick(gl), line: 0.45, drip: 0.05, seed: r.range(0, 20), bands: r.chance(0.5) ? [{ at: 0.86, w: 0.03, col: hex('#1c1a20') }] : [] }, r.range(-0.025, 0.025), y, r.range(-0.025, 0.025), 1, r.range(0, 6), r, 3, r.range(-0.04, 0.04)); y += 0.034; }
  return { ...k, mass: 4 };
}
function column(r: Rng, v: number): Arch {
  const H = [1.55, 1.15, 1.9][v]!, sp: PotSpec = { prof: [[0, 0], [0.5, 0], [0.52, 0.05], [0.52, 0.16], [0.46, 0.2], [0.42, 0.28], [0.41, H * 0.6], [0.4, H]], wall: 0.2, clay: mix(hex('#6b6a70'), CLAYS[3]!, 0.35), glaze: v === 1 ? GLAZES.slate! : null, line: 0.62, drip: 0.18, seed: 3 + v * 5, ribs: { n: 14, amp: 0.03, from: 0.4, to: 0.97 } };
  // Built from its own fracture with the top pieces missing, so it stands broken.
  const all = fracture(new Shell(sp), r, 17, 44, 16, 0.07), keep = all.filter(p => !(p.c.y > H * 0.86 && r.chance(0.55))), whole = new Geo();
  for (const p of keep) { whole.at(p.c.x, p.c.y, p.c.z); whole.add(p.geo); whole.pop(); }
  whole.at(0, H * 0.45, 0); block(whole, r, 0.52, H * 0.9, 0.52, hex('#4a4440'), { bevel: 0.16, wear: 2, ao: 0.45 }); whole.pop();
  return { whole, pieces: keep, mass: 40 };
}
function brazier(r: Rng): Arch {
  const g = new Geo(), sh = new Shell({ prof: [[0, 0], [0.12, 0], [0.3, 0.09], [0.4, 0.22], [0.43, 0.3], [0.47, 0.315]], wall: 0.03, clay: mul(IRON, 1.1), glaze: null, line: 1, drip: 0, seed: 1 });
  const from = g.count; g.at(0, 0.6, 0); pot(g, sh, 40, 14); g.pop();
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    tube(g, curve([vec(c * 0.42, 0.93, s * 0.42), vec(c * 0.36, 0.66, s * 0.36), vec(c * 0.2, 0.42, s * 0.2), vec(c * 0.24, 0.2, s * 0.24), vec(c * 0.45, 0.035, s * 0.45), vec(c * 0.53, 0.05, s * 0.53)], 18), t => 0.03 - 0.006 * t, 7, IRON, { flat: 0.6 });
    tube(g, curve([vec(c * 0.44, 0.9, s * 0.44), vec(c * 0.56, 0.95, s * 0.56), vec(c * 0.55, 1.05, s * 0.55), vec(c * 0.48, 1.03, s * 0.48)], 9), t => 0.02 * (1 - t * 0.4), 6, IRON); }
  for (const [y, R, q] of [[0.36, 0.215, 0.016], [0.86, 0.435, 0.024]] as const) { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 36; i++) pts.push(vec(Math.cos(i / 36 * 6.2832) * R, y, Math.sin(i / 36 * 6.2832) * R)); tube(g, pts, () => q, 6, IRON); }
  for (let i = from; i < g.count; i++) { g.s.a[i * 4 + 1] = 0.42; }
  coals(g, new Rng(4), 0); return { whole: g, pieces: [], mass: 50 };
}
/** Coal bed. fire > 0 marks the glowing copy. */
export function coals(g: Geo, r: Rng, fire: number) {
  for (let i = 0; i < 34; i++) { const a = r.range(0, 6.28), q = Math.sqrt(r.next()) * 0.35, f = g.count; g.at(Math.cos(a) * q, 0.83 + 0.07 * (1 - q / 0.35) + r.range(0, 0.03), Math.sin(a) * q, r.range(0, 3), r.range(0, 3), 0); block(g, r, r.range(0.08, 0.15), r.range(0.06, 0.1), r.range(0.08, 0.13), hex('#1b1614'), { bevel: 0.022, wear: 2 }); g.pop(); if (fire) for (let v = f; v < g.count; v++) g.s.a[v * 4 + 3] = fire * r.range(0.35, 1); }
}

// ---------- Library ----------
/** What each prop of a room can look like. Every biome has its own, built once. */
export class Library {
  arches = new Map<ArchId, Arch>(); private variants = new Map<PropDef, ArchId[]>(); private geos = new Map<ArchId, THREE.BufferGeometry>();
  put(d: PropDef, a: Arch) { let v = this.variants.get(d); if (!v) this.variants.set(d, (v = [])); const id = d + v.length; this.arches.set(id, a); v.push(id); }
  pick(def: PropDef, seed: number): ArchId { const v = this.variants.get(def)!; return v[hash2(seed, 5) % v.length]!; }
  geometry(id: ArchId): THREE.BufferGeometry { let g = this.geos.get(id); if (!g) this.geos.set(id, (g = this.arches.get(id)!.whole.build())); return g; }
}
/** The four thrown shapes, each in two glazes. alt: what the second one wears. */
export function putPots(L: Library, r: Rng, shapes: Pick<Record<PropDef, PotSpec[]>, 'jarS' | 'jarM' | 'jarL' | 'urn'>, alt: Glaze[], defs: readonly ('jarS' | 'jarM' | 'jarL' | 'urn')[] = ['jarS', 'jarM', 'jarL', 'urn']) {
  defs.forEach(d => shapes[d].forEach((sp, i) => { for (let v = 0; v < 2; v++) {
    const s: PotSpec = v ? { ...sp, glaze: sp.glaze ? alt[(i * 2 + d.length + v) % alt.length]! : null, clay: CLAYS[(i + 3) % CLAYS.length]!, seed: sp.seed + 20, line: sp.line * 0.92 } : sp;
    const sh = new Shell(s), g = new Geo(), big = d === 'jarL' || d === 'urn'; const rib = s.ribs ? s.ribs.n * 2 : 0; pot(g, sh, Math.max(rib, big ? 40 : d === 'jarM' ? 32 : 26), big ? 22 : d === 'jarM' ? 17 : 14); L.put(d, { whole: g, pieces: fracture(sh, r, big ? 17 : d === 'jarM' ? 13 : 9, big ? 26 : 18, big ? 11 : 7, big ? 0.06 : 0.035), mass: big ? 26 : d === 'jarM' ? 9 : 3 });
  } }));
}
let own: Library | null = null;
/** The Breakage's props. */
export function library(): Library {
  if (own) return own; const L = (own = new Library()), r = new Rng(9091);
  putPots(L, r, CATALOGUE, [GLAZES.moss!, GLAZES.honey!, GLAZES.slate!, GLAZES.bone!, GLAZES.iron!, GLAZES.tenmoku!]);
  L.put('crate', crate(r)); L.put('crate', crate(r)); L.put('shelf', shelf(r)); L.put('shelf', shelf(r)); L.put('plates', plates(r)); L.put('plates', plates(r)); for (let v = 0; v < 3; v++) L.put('column', column(r, v)); L.put('brazier', brazier(r));
  return L;
}
export const archFor = (def: PropDef, seed: number): ArchId => library().pick(def, seed);

interface Live { prop: Prop; inst: number; arch: ArchId; base: THREE.Matrix4; tint: THREE.Color; dx: number; dz: number; shaken: boolean }
interface Frag { o: THREE.Object3D; inst: number; on: boolean }
export interface Decor { arch: ArchId; m: THREE.Matrix4; tint: RGB }

/** BatchedMesh whose shapes carry a second, coarse triangle list that is drawn into the shadow maps instead of the visible one. */
class Batch extends THREE.BatchedMesh {
  private low = new Map<number, [number, number]>(); // byte offset of the visible range -> shadow range
  add2(g: Geo): number {
    const id = this.addGeometry(g.build(true)), at = this.getGeometryRangeAt(id)!, n = g.idx.length, size = this.geometry.index!.array.BYTES_PER_ELEMENT;
    (this as unknown as { _geometryInfo: { count: number }[] })._geometryInfo[id]!.count = n; // three 0.187: the range that gets drawn
    this.low.set(at.start * size, [(at.start + n) * size, g.sh.length]); return id;
  }
  private ball = new THREE.Sphere(); private mat4 = new THREE.Matrix4();
  override onBeforeShadow(...a: Parameters<THREE.BatchedMesh['onBeforeShadow']>) {
    super.onBeforeShadow(...a); const b = this as unknown as { _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _multiDrawCount: number; _indirectTexture: THREE.DataTexture }, ids = b._indirectTexture.image.data as unknown as Uint32Array; let n = 0;
    for (let i = 0; i < b._multiDrawCount; i++) {
      const id = ids[i]!, l = this.low.get(b._multiDrawStarts[i]!)!; this.getBoundingSphereAt(this.getGeometryIdAt(id), this.ball)!.applyMatrix4(this.getMatrixAt(id, this.mat4));
      if (Reach.now && !Reach.now.seen(this.ball.center, this.ball.radius)) continue; // nobody would see its shadow
      ids[n] = id; b._multiDrawStarts[n] = l[0]; b._multiDrawCounts[n++] = l[1];
    }
    b._multiDrawCount = n; b._indirectTexture.needsUpdate = true;
  }
}

export class PropField {
  mesh: Batch; group = new THREE.Group(); live = new Map<number, Live>(); private frags: Frag[] = []; private next = 0; private gid = new Map<ArchId, number>(); private pid = new Map<ArchId, number[]>(); private decor: number[] = [];
  private r = new Rng(3); private T = new THREE.Matrix4(); private R = new THREE.Matrix4(); private E = new THREE.Euler(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1);
  private lib: Library;
  constructor(mat: THREE.Material, lib = library()) {
    this.lib = lib; let nv = 0, ni = 0; for (const a of lib.arches.values()) { for (const g of [a.whole, ...a.pieces.map(p => p.geo)]) { nv += g.count; ni += g.idx.length + g.sh.length; } }
    const m = this.mesh = new Batch(900, nv, ni, mat); m.name = 'props'; m.castShadow = m.receiveShadow = true; m.sortObjects = false; m.frustumCulled = false;
    for (const [id, a] of lib.arches) { this.gid.set(id, m.add2(a.whole)); this.pid.set(id, a.pieces.map(p => m.add2(p.geo))); }
    const g0 = this.gid.values().next().value!; for (let i = 0; i < 330; i++) { const inst = m.addInstance(g0); m.setColorAt(inst, new THREE.Color(1, 1, 1)); m.setVisibleAt(inst, false); this.frags.push({ o: new THREE.Object3D(), inst, on: false }); }
    this.group.name = 'fragments';
  }
  get tris() { let n = 0; for (const a of this.lib.arches.values()) n += a.whole.tris; return n; }
  build(room: Room, decor: Decor[]) {
    for (const l of this.live.values()) this.mesh.deleteInstance(l.inst); for (const d of this.decor) this.mesh.deleteInstance(d); this.live.clear(); this.decor.length = 0; this.clear();
    for (const p of room.props) {
      const arch = this.lib.pick(p.def, p.seed), r = new Rng(p.seed), inst = this.mesh.addInstance(this.gid.get(arch)!), s = p.def === 'brazier' ? 1 : r.range(0.93, 1.07);
      const base = new THREE.Matrix4().compose(vec(p.x, 0, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.facing, 0)), vec(s, s * r.range(0.96, 1.05), s)), w = r.range(-0.07, 0.07), b = r.range(0.86, 1.12), tint = new THREE.Color(b * (1 + w), b, b * (1 - w));
      this.mesh.setMatrixAt(inst, base); this.mesh.setColorAt(inst, tint); this.mesh.setVisibleAt(inst, !p.broken); this.live.set(p.id, { prop: p, inst, arch, base, tint, dx: 1, dz: 0, shaken: false });
    }
    const c = new THREE.Color(); for (const d of decor) { const i = this.mesh.addInstance(this.gid.get(d.arch)!); this.mesh.setMatrixAt(i, d.m); this.mesh.setColorAt(i, c.setRGB(d.tint[0], d.tint[1], d.tint[2])); this.decor.push(i); }
  }
  clear() { for (const f of this.frags) if (f.on) this.free(f); }
  private free(f: Frag) { f.on = false; f.o.removeFromParent(); this.mesh.setVisibleAt(f.inst, false); }
  hit(id: number, nx: number, nz: number) { const l = this.live.get(id); if (l) { l.dx = nx; l.dz = nz; } }
  /** Rock on the foot in the direction of the blow, then settle. */
  update(time: number) {
    for (const l of this.live.values()) {
      const k = Math.min(1, l.prop.shake * (l.prop.shake > 1 ? 1 : 3)); if (k <= 0.001) { if (l.shaken) { this.mesh.setMatrixAt(l.inst, l.base); l.shaken = false; } continue; }
      l.shaken = true; const a = Math.sin(time * 46) * 0.085 * k; this.T.makeTranslation(-l.prop.x, 0, -l.prop.z); this.R.makeRotationFromEuler(this.E.set(l.dz * a, 0, -l.dx * a)); this.R.multiply(this.T); this.T.makeTranslation(l.prop.x + l.dx * Math.sin(time * 61) * 0.012 * k, Math.abs(a) * 0.15, l.prop.z + l.dz * Math.sin(time * 61) * 0.012 * k).multiply(this.R).multiply(l.base); this.mesh.setMatrixAt(l.inst, this.T);
    }
    for (const f of this.frags) { if (!f.on) continue; if (!f.o.parent) { this.free(f); continue; } this.mesh.setMatrixAt(f.inst, this.T.compose(f.o.position, f.o.quaternion, f.o.scale)); }
  }
  /** Swap the whole prop for its pieces and throw them along the blow. onHit reports landings, for sound and chips. */
  shatter(id: number, nx: number, nz: number, force: number, physics: Physics, onHit?: (mass: number, speed: number, x: number, y: number, z: number) => void) {
    const l = this.live.get(id); if (!l || !this.mesh.getVisibleAt(l.inst)) return; this.mesh.setVisibleAt(l.inst, false);
    const a = this.lib.arches.get(l.arch)!, ids = this.pid.get(l.arch)!, r = this.r, F = Math.min(9, Math.max(2.2, force)); l.base.decompose(this.v, this.q, this.one); const s = this.one.x, px = this.v.x, pz = this.v.z, qr = this.q.clone(); let vol = 0, top = 0; for (const p of a.pieces) { vol += p.vol; top = Math.max(top, p.c.y); }
    a.pieces.forEach((p, i) => {
      const f = this.frags[this.next = (this.next + 1) % this.frags.length]!; if (f.on) this.free(f);
      this.mesh.setGeometryIdAt(f.inst, ids[i]!); this.mesh.setColorAt(f.inst, l.tint); this.mesh.setVisibleAt(f.inst, true); f.on = true;
      const o = f.o; this.v.copy(p.c).multiplyScalar(s).applyQuaternion(qr); const ox = this.v.x, oy = this.v.y, oz = this.v.z, ol = Math.hypot(ox, oz) || 1;
      o.position.set(px + ox, oy + 0.01, pz + oz); o.quaternion.copy(qr); o.scale.setScalar(s); this.group.add(o); o.updateMatrixWorld();
      // High pieces fly furthest; those facing the blow burst sideways; the foot mostly stays.
      const h = 0.25 + 0.75 * oy / (top * s + 0.01), k = F * h * r.range(0.35, 0.85), out = F * 0.22 * r.range(0.4, 1.1), mass = Math.max(0.05, a.mass * p.vol / vol);
      physics.body(o, { shape: 'hull', size: [p.size.x * s, p.size.y * s, p.size.z * s], points: p.points, mass, life: r.range(16, 30), bounce: 0.24, vel: [nx * k + ox / ol * out, r.range(0.6, 2.1) + F * 0.17 * h, nz * k + oz / ol * out], spin: [nz * k * 1.6 + r.range(-4, 4), r.range(-5, 5), -nx * k * 1.6 + r.range(-4, 4)], ...(onHit && mass > 0.12 ? { onHit: (sp: number, x: number, y: number, z: number) => onHit(mass, sp, x, y, z) } : {}) });
    });
  }
  /** A standalone copy, for callers that want to pose or outline a prop. Not in the scene. */
  copy(id: number): THREE.Object3D | null { const l = this.live.get(id); if (!l) return null; const m = new THREE.Mesh(this.lib.geometry(l.arch), this.mesh.material as THREE.Material); l.base.decompose(m.position, m.quaternion, m.scale); return m; }
}
/** Geometry of a jar, for enemies that hide among real ones. Ceramic vertex layout, foot at y = 0. */
export function jarGeometry(def: 'jarS' | 'jarM' | 'jarL' | 'urn', seed: number): THREE.BufferGeometry { const L = library(); return L.geometry(L.pick(def, seed)); }
export { WHITE };
