// Browser side: unpack baked meshes, merge them per material group with one rigid bone each, and keep single pieces for shattering.
import * as THREE from 'three';
import { recSize, VSIZE, type MeshRec, type Pack } from './format.ts';
import { restOf, type Rig } from './rigs.ts';

export interface Part { name: string; bone: number; group: string; geo: THREE.BufferGeometry; size: THREE.Vector3; center: THREE.Vector3; sherds: Part[] }
export interface Model { bones: string[]; rig: Rig; merged: Record<string, THREE.BufferGeometry>; /** Index count after which gold seam n+1 starts. */ goldSteps: number[]; parts: Part[]; tris: number }

/** Where a piece's surface texture lives. By default its place in the standing body; thrown pieces follow their own wheel axis so
 *  throwing rings run the right way. Results stay inside the body's height range, which the glaze pour and dissolve rely on. */
type RestFn = (x: number, y: number, z: number, o: number[]) => void;
const JAR = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.06, -0.12, 0.62)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).setPosition(-0.135, -0.062, -0.004).invert(), tmp = new THREE.Vector3();
const PLATE = { cy: 0.83, cz: -0.76, R: 0.98 };
const REST: Record<string, RestFn> = {
  pauldron: (x, y, z, o) => { tmp.set(x, y, z).applyMatrix4(JAR); o[0] = tmp.x; o[1] = tmp.y + 1.45; o[2] = tmp.z; },
  blade: (x, y, z, o) => { o[0] = Math.atan2(y - PLATE.cy, z - PLATE.cz) * PLATE.R; o[1] = Math.hypot(y - PLATE.cy, z - PLATE.cz) + 0.3; o[2] = x; },
};
const lin = new Uint16Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = Math.round((c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * 65535); }

function unpack(bytes: Uint8Array, m: MeshRec): { pos: Float32Array; nor: Int16Array; col: Uint16Array; surf: Uint8Array; idx: Uint16Array } {
  const b = bytes.slice(m.at, m.at + recSize(m.nv, m.ni)), n = m.nv, q = new Uint16Array(b.buffer, 0, n * 3), oct = new Int16Array(b.buffer, n * 6, n * 2), c = b.subarray(n * 10, n * 13), surf = b.slice(n * 13, n * VSIZE);
  const pos = new Float32Array(n * 3), nor = new Int16Array(n * 4), col = new Uint16Array(n * 4), s = [0, 1, 2].map(i => (m.hi[i]! - m.lo[i]!) / 65535), v = n * VSIZE;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = m.lo[k]! + q[i * 3 + k]! * s[k]!; col[i * 4 + k] = lin[c[i * 3 + k]!]!; }
    let x = oct[i * 2]! / 32767, y = oct[i * 2 + 1]! / 32767; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const X = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = X; }
    const l = 32767 / Math.hypot(x, y, z); nor[i * 4] = x * l; nor[i * 4 + 1] = y * l; nor[i * 4 + 2] = z * l; col[i * 4 + 3] = 65535;
  }
  return { pos, nor, col, surf, idx: new Uint16Array(b.buffer, v + (v & 1), m.ni) };
}

/** Polar coordinates on the plate: the face uses the top half of the painted canvas, the back the bottom half. */
function plateUv(pos: Float32Array): Float32Array {
  const uv = new Float32Array(pos.length / 3 * 2);
  for (let i = 0; i < pos.length / 3; i++) { const dy = pos[i * 3 + 1]! - PLATE.cy, dz = pos[i * 3 + 2]! - PLATE.cz, r = Math.hypot(dy, dz), dish = 0.05 * ((r - 0.72) / 0.26) ** 2 - 0.024; uv[i * 2] = (Math.atan2(dy, dz) * PLATE.R + 0.76) / 1.56; uv[i * 2 + 1] = Math.min(0.995, Math.max(0.005, (PLATE.R - r) / 0.42)) * 0.5 + (pos[i * 3]! < dish ? 0.5 : 0); }
  return uv;
}

/** Triangles for the shadow maps: corners snapped together on a coarse grid. Uses existing vertices, so it only costs index space.
 *  Seven shadow views draw every body, and at their resolution a 4 cm step cannot be told from the sculpt. */
const CELL = 0.045;
function coarse(pos: Float32Array, idx: ArrayLike<number>): number[] {
  const rep = new Map<number, number>(), of = new Int32Array(pos.length / 3), out: number[] = [], seen = new Set<string>(), k = (v: number) => Math.round(v / CELL) + 128;
  for (let i = 0; i < of.length; i++) { const key = k(pos[i * 3]!) + 256 * (k(pos[i * 3 + 1]!) + 256 * k(pos[i * 3 + 2]!)); let r = rep.get(key); if (r === undefined) rep.set(key, r = i); of[i] = r; }
  for (let i = 0; i < idx.length; i += 3) { const a = of[idx[i]!]!, b = of[idx[i + 1]!]!, c = of[idx[i + 2]!]!; if (a === b || b === c || a === c) continue; const m = Math.min(a, b, c), key = a === m ? `${a},${b},${c}` : b === m ? `${b},${c},${a}` : `${c},${a},${b}`; if (!seen.has(key)) { seen.add(key); out.push(a, b, c); } }
  return out;
}
/** Index with the shadow triangles after the visible ones, as castLow expects. */
function indexed(g: THREE.BufferGeometry, idx: Uint16Array | Uint32Array, low: number[]) {
  const all = idx instanceof Uint32Array ? new Uint32Array(idx.length + low.length) : new Uint16Array(idx.length + low.length); all.set(idx); all.set(low, idx.length);
  g.setIndex(new THREE.BufferAttribute(all, 1)); g.setDrawRange(0, idx.length); g.userData.shadow = [idx.length, low.length];
}

const cache = new Map<string, Model>();
export function loadModel(name: string, pack: Pack, rig: Rig): Model {
  const hit = cache.get(name); if (hit) return hit;
  const bin = atob(pack.data), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const bones = Object.keys(rig), parts: Part[] = [], byName = new Map<string, Part>(), groups: Record<string, { m: MeshRec; d: ReturnType<typeof unpack>; bone: number; ar: Float32Array; low: number[] }[]> = {}; let tris = 0;
  for (const m of pack.meshes) {
    const d = unpack(bytes, m), bone = bones.indexOf(m.bone), rest = restOf(rig, m.bone); if (bone < 0) throw new Error(`${name}: no bone ${m.bone}`);
    const g = new THREE.BufferGeometry(), ar = new Float32Array(m.nv * 3); const fn = REST[m.sherdOf ?? m.name], o = [0, 0, 0];
    for (let i = 0; i < m.nv; i++) { const x = d.pos[i * 3]!, y = d.pos[i * 3 + 1]!, z = d.pos[i * 3 + 2]!; if (fn) fn(x, y, z, o); else { o[0] = x + rest[0]; o[1] = y + rest[1]; o[2] = z + rest[2]; } ar.set(o, i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(d.col, 4, true)); g.setAttribute('aSurf', new THREE.BufferAttribute(d.surf, 4, true)); g.setAttribute('aRest', new THREE.BufferAttribute(ar, 3)); const low = m.group === 'gold' ? [] : coarse(d.pos, d.idx); indexed(g, d.idx, low); if (m.group === 'blade') g.setAttribute('uv', new THREE.BufferAttribute(plateUv(d.pos), 2));
    const size = new THREE.Vector3(...m.hi.map((h, i) => h - m.lo[i]!)), center = new THREE.Vector3(...m.hi.map((h, i) => (h + m.lo[i]!) / 2)), part: Part = { name: m.name, bone, group: m.group, geo: g, size, center, sherds: [] };
    if (m.sherdOf) byName.get(m.sherdOf)!.sherds.push(part); else { parts.push(part); byName.set(m.name, part); (groups[m.group] ??= []).push({ m, d, bone, ar, low }); tris += m.ni / 3; }
  }
  const merged: Record<string, THREE.BufferGeometry> = {}, goldSteps: number[] = [];
  for (const [group, list] of Object.entries(groups)) {
    list.sort((a, b) => a.m.order - b.m.order); const nv = list.reduce((s, l) => s + l.m.nv, 0), ni = list.reduce((s, l) => s + l.m.ni, 0);
    const pos = new Float32Array(nv * 3), rest = new Float32Array(nv * 3), nor = new Int16Array(nv * 4), col = new Uint16Array(nv * 4), surf = new Uint8Array(nv * 4), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); const low: number[] = []; let v = 0, t = 0;
    for (const l of list) {
      pos.set(l.d.pos, v * 3); nor.set(l.d.nor, v * 4); col.set(l.d.col, v * 4); surf.set(l.d.surf, v * 4); rest.set(l.ar, v * 3);
      for (let i = 0; i < l.m.nv; i++) { si[(v + i) * 4] = l.bone; sw[(v + i) * 4] = 255; }
      for (let i = 0; i < l.m.ni; i++) idx[t + i] = l.d.idx[i]! + v; for (const i of l.low) low.push(i + v); v += l.m.nv; t += l.m.ni; if (group === 'gold') goldSteps[l.m.order] = t;
    }
    const g = new THREE.BufferGeometry(), A = (n: string, a: THREE.TypedArray, k: number, norm = false) => g.setAttribute(n, new THREE.BufferAttribute(a, k, norm));
    A('position', pos, 3); A('normal', nor, 4, true); A('color', col, 4, true); A('aSurf', surf, 4, true); A('aRest', rest, 3); A('skinIndex', si, 4); A('skinWeight', sw, 4, true); if (group === 'gold') g.setIndex(new THREE.BufferAttribute(idx, 1)); else indexed(g, idx, low); if (group === 'blade') A('uv', plateUv(pos), 2); merged[group] = g;
  }
  const model = { bones, rig, merged, goldSteps, parts, tris }; cache.set(name, model); return model;
}
