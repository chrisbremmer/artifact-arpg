// A character's body: a flat list of bones (Solver works in the character's own space, not the parent's), one rigid piece of ceramic per bone, drawn as one skinned mesh per material group.
import * as THREE from 'three';
import type { CeramicMaterial, ViewCtx } from '../contracts.ts';
import type { Model } from '../models/load.ts';
import { restOf } from '../models/rigs.ts';
import { castLow } from '../env/geo.ts';
import { paintable } from './blade.ts';

const SPHERE = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3.2);
export class Body {
  root = new THREE.Group(); model: Model; bones: THREE.Bone[] = []; byName: Record<string, THREE.Bone> = {}; rest: THREE.Vector3[] = [];
  skins: Record<string, THREE.SkinnedMesh> = {}; mat: CeramicMaterial; blade: CeramicMaterial | null = null; gold: THREE.Material; skeleton: THREE.Skeleton;
  constructor(model: Model, ctx: ViewCtx, seed: number) {
    this.model = model; this.mat = ctx.mats.ceramic({ seed }); this.gold = ctx.mats.gold;
    for (const n of model.bones) { const b = new THREE.Bone(); b.name = n; b.position.set(...restOf(model.rig, n)); this.rest.push(b.position.clone()); this.bones.push(b); this.byName[n] = b; this.root.add(b); }
    // Geometry is stored in bone space, so every bind inverse is the identity.
    this.skeleton = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
    if (model.merged.blade) paintable(this.blade = ctx.mats.ceramic({ seed }));
    for (const [g, geo] of Object.entries(model.merged)) {
      const share = g === 'gold' ? geo.clone() : geo, m = new THREE.SkinnedMesh(share, g === 'gold' ? this.gold : g === 'blade' ? this.blade! : this.mat); if (g === 'gold') { m.geometry = new THREE.BufferGeometry(); m.geometry.index = geo.index; Object.assign(m.geometry.attributes, geo.attributes); }
      m.bind(this.skeleton, new THREE.Matrix4()); m.boundingSphere = SPHERE; m.receiveShadow = true; if (g !== 'gold') castLow(m); m.name = g; this.skins[g] = m; this.root.add(m);
    }
  }
  bone(n: string): THREE.Bone { return this.byName[n]!; }
  /** Show the first n gold seams beyond the ones the figure is born with. */
  seams(n: number) { const s = this.model.goldSteps, g = this.skins.gold; if (!g) return; let c = 0; for (let i = 0; i < s.length; i++) if (s[i] !== undefined && i <= n) c = s[i]!; if (g.geometry.drawRange.count !== c) g.geometry.setDrawRange(0, c); }
}
