// What the hero's other weapons share: a sculpted model that follows the hands (or flies on its own), trails, and breaking with the hero.
import * as THREE from 'three';
import type { Hero, WorldView } from '../../../sim/types.ts';
import type { World } from '../../../sim/world.ts';
import type { ViewCtx } from '../../contracts.ts';
import type { CeramicExtra } from '../../materials.ts';
import type { Model } from '../../models/load.ts';
import { Body } from '../body.ts';
import { castLow } from '../../env/geo.ts';
import { carry, type Pose } from '../hero-moves.ts';
import { Outline } from '../outline.ts';
import type { Clip } from '../rig.ts';

/** Where a fist holds something: the grip's position, +y along the weapon, +z where its edge leads. World space. */
export interface Fist { p: THREE.Vector3; q: THREE.Quaternion }
export interface Scene { hero: Hero; world: WorldView; alpha: number; dt: number; time: number; /** dt, but 0 while the hero is frozen by a hit. */ live: number; R: Fist; L: Fist; /** Jaws: 0 shut, 1 wide. */ open: number; /** Heat inside the hero, 0..2. */ heat: number; /** 0 here .. 1 not yet arrived. */ gone: number; yaw: number }

export abstract class Arm {
  root = new THREE.Group(); body: Body; ctx: ViewCtx; private line: Outline; private rnd = Math.random;
  /** Both hands hold their own weapon. */ dual = false;
  protected clips: Record<string, Clip>; fade: Record<string, number>;
  constructor(model: Model, seed: number, ctx: ViewCtx, hold: Pose, run: Pose, clips: Record<string, Clip>, fade: Record<string, number>) {
    this.ctx = ctx; this.body = new Body(model, ctx, seed); this.body.seams(99); this.clips = { ...carry(hold, run), ...clips }; this.fade = fade; this.root.add(this.body.root);
    const u = this.body.mat.u as typeof this.body.mat.u & CeramicExtra; u.rim.value.setRGB(0.5, 0.75, 0.7);
    // It may be anywhere in the room, and its bones are in world space.
    this.root.traverse(o => { o.frustumCulled = false; }); const b = this.body.skins.body!; this.line = new Outline(this.body.root, [b], b); this.body.root.traverse(o => { o.frustumCulled = false; });
  }
  get traced() { return this.line.on; } set traced(v: boolean) { this.line.on = v; }
  clip(name: string, _h: Hero, _w: WorldView): Clip | undefined { return this.clips[name]; }
  /** Pose the bones. Runs after the hero's own. */
  protected abstract pose(s: Scene): void;
  abstract point(name: 'weaponTip' | 'weaponBase', out: THREE.Vector3): THREE.Vector3;
  update(s: Scene, from: Body) {
    const u = this.body.mat.u, v = from.mat.u; u.flash.value = v.flash.value; u.dissolve.value = v.dissolve.value; u.crack.value = v.crack.value * 0.35; u.fire.value.copy(v.fire.value); this.body.skins.gold!.visible = s.gone < 0.6;
    this.pose(s); this.root.updateMatrixWorld(true);
  }
  protected set(bone: string, p: THREE.Vector3, q: THREE.Quaternion, scale = 1) { const b = this.body.bone(bone); b.position.copy(p); b.quaternion.copy(q); b.scale.setScalar(scale); }
  /** The ribbon behind a blow, for as long as the simulation keeps it live and a little either side. */
  protected ribbon(s: Scene, id: number, base: THREE.Vector3, tip: THREE.Vector3, k: number) {
    const m = s.hero.move, a = m.hitAt[0] ?? 9, b = m.hitAt[1] ?? a + 0.2, p = m.t / m.dur; if (s.hero.dead || p < a - 0.18 || p > b + 0.22) return;
    this.ctx.vfx.trail(id, base, tip, (s.world as World).glazeOf('swingGlaze'), k);
  }
  shatter(nx: number, nz: number, force: number) {
    this.body.root.visible = false; const { physics, engine } = this.ctx, r = this.rnd, F = Math.min(16, Math.max(2, force));
    for (const p of this.body.model.parts) {
      if (p.group !== 'body') continue; const bone = this.body.bones[p.bone]!, sc = bone.scale.x; if (sc < 0.05) continue;
      for (const s of p.sherds.length ? p.sherds : [p]) {
        const mesh = new THREE.Mesh(s.geo, this.body.mat); if (Math.max(s.size.x, s.size.y, s.size.z) > 0.3) castLow(mesh); mesh.receiveShadow = true; mesh.applyMatrix4(bone.matrixWorld); engine.scene.add(mesh);
        const spin = 5 + F * 0.8; physics.body(mesh, { shape: 'box', size: [s.size.x, s.size.y, s.size.z], mass: Math.min(30, Math.max(0.3, s.size.x * s.size.y * s.size.z * 260)), vel: [nx * F * (0.2 + 0.5 * r()) + (r() - 0.5) * 3, 1.5 + r() * 2.5, nz * F * (0.2 + 0.5 * r()) + (r() - 0.5) * 3], spin: [(r() - 0.5) * spin, (r() - 0.5) * spin, (r() - 0.5) * spin], bounce: 0.25, life: 14 + r() * 14 });
      }
    }
  }
  revive() { this.body.root.visible = true; }
  dispose() { this.root.removeFromParent(); this.body.skeleton.dispose(); this.body.mat.dispose(); }
}
