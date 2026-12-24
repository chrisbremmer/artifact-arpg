// A character's body: a flat list of bones (Solver works in the character's own space, not the parent's), one rigid piece of ceramic per bone, drawn as one skinned mesh per material group.
import * as THREE from 'three';
import type { CeramicMaterial, ViewCtx } from '../contracts.ts';
import type { Model } from '../models/load.ts';
import { restOf } from '../models/rigs.ts';
import { castLow } from '../env/geo.ts';
import { paintable } from './blade.ts';

/** A sphere around the vertices each bone carries, in bone space. A radius below zero marks a bone that carries nothing. */
const loads = new WeakMap<Model, THREE.Sphere[]>();
function loadsOf(model: Model): THREE.Sphere[] {
  let l = loads.get(model); if (l) return l; const v = new THREE.Vector3(), box = model.bones.map(() => new THREE.Box3()), geos = Object.values(model.merged);
  const each = (f: (bone: number) => void) => { for (const g of geos) { const p = g.getAttribute('position'), si = g.getAttribute('skinIndex'); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(si.getX(i)); } } };
  each(b => box[b]!.expandByPoint(v)); l = box.map(b => new THREE.Sphere(b.getCenter(new THREE.Vector3()), -1)); each(b => { const s = l![b]!; s.radius = Math.max(s.radius, v.distanceTo(s.center)); });
  loads.set(model, l); return l;
}
const at = new THREE.Vector3(), lo = new THREE.Vector3(), hi = new THREE.Vector3();
/** The root of a body. Whenever its matrices are brought up to date, `bound` closes around the pose the bones are in, so a view or a face of
 *  the fire's shadow cube that the figure does not reach never draws it. */
class Posed extends THREE.Group {
  bound = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3.2); bones: THREE.Bone[] = []; loads: THREE.Sphere[] = [];
  override updateMatrixWorld(force?: boolean) {
    super.updateMatrixWorld(force); const { bound, bones, loads } = this; lo.setScalar(1e9); hi.setScalar(-1e9);
    for (let i = 0; i < bones.length; i++) { const l = loads[i]!, r = l.radius * grow(bones[i]!.scale); if (r <= 0) continue; at.copy(l.center).applyMatrix4(bones[i]!.matrix); lo.set(Math.min(lo.x, at.x - r), Math.min(lo.y, at.y - r), Math.min(lo.z, at.z - r)); hi.set(Math.max(hi.x, at.x + r), Math.max(hi.y, at.y + r), Math.max(hi.z, at.z + r)); }
    if (lo.x > hi.x) return; bound.center.addVectors(lo, hi).multiplyScalar(0.5); let R = 0;
    for (let i = 0; i < bones.length; i++) { const l = loads[i]!, r = l.radius * grow(bones[i]!.scale); if (r > 0) R = Math.max(R, at.copy(l.center).applyMatrix4(bones[i]!.matrix).distanceTo(bound.center) + r); }
    bound.radius = R + 0.05;
  }
}
const grow = (s: THREE.Vector3) => Math.max(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z));
export class Body {
  root = new Posed(); model: Model; bones: THREE.Bone[] = []; byName: Record<string, THREE.Bone> = {}; rest: THREE.Vector3[] = [];
  skins: Record<string, THREE.SkinnedMesh> = {}; mat: CeramicMaterial; blade: CeramicMaterial | null = null; gold: THREE.Material; skeleton: THREE.Skeleton;
  constructor(model: Model, ctx: ViewCtx, seed: number) {
    this.model = model; this.mat = ctx.mats.ceramic({ seed }); this.gold = ctx.mats.gold;
    for (const n of model.bones) { const b = new THREE.Bone(); b.name = n; b.position.set(...restOf(model.rig, n)); this.rest.push(b.position.clone()); this.bones.push(b); this.byName[n] = b; this.root.add(b); }
    this.root.bones = this.bones; this.root.loads = loadsOf(model);
    // Geometry is stored in bone space, so every bind inverse is the identity.
    this.skeleton = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
    if (model.merged.blade) paintable(this.blade = ctx.mats.ceramic({ seed }));
    for (const [g, geo] of Object.entries(model.merged)) {
      const share = g === 'gold' ? geo.clone() : geo, m = new THREE.SkinnedMesh(share, g === 'gold' ? this.gold : g === 'blade' ? this.blade! : this.mat); if (g === 'gold') { m.geometry = new THREE.BufferGeometry(); m.geometry.index = geo.index; Object.assign(m.geometry.attributes, geo.attributes); }
      m.bind(this.skeleton, new THREE.Matrix4()); m.boundingSphere = this.root.bound; m.receiveShadow = true; if (g !== 'gold') castLow(m); m.name = g; this.skins[g] = m; this.root.add(m);
    }
  }
  bone(n: string): THREE.Bone { return this.byName[n]!; }
  /** Show the first n gold seams beyond the ones the figure is born with. */
  seams(n: number) { const s = this.model.goldSteps, g = this.skins.gold; if (!g) return; let c = 0; for (let i = 0; i < s.length; i++) if (s[i] !== undefined && i <= n) c = s[i]!; if (g.geometry.drawRange.count !== c) g.geometry.setDrawRange(0, c); }
}
