// The blowpipe: upright and unhurried. Each breath starts in the chest and ends in the glass; the pop is one ringing knock on the floor.
import * as THREE from 'three';
import pack from '../../../gen/blowpipe.ts';
import { bubblesOf } from '../../../sim/weapons/blowpipe.ts';
import type { World } from '../../../sim/world.ts';
import type { CeramicMaterial, LightHandle, ViewCtx } from '../../contracts.ts';
import { loadModel } from '../../models/load.ts';
import { RIGS } from '../../models/rigs.ts';
import { IDLE, mk, MOVES, RUN, type Pose } from '../hero-moves.ts';
import { damp, lerp, V } from '../rig.ts';
import { Arm, type Scene } from './kit.ts';

const DOWN = -Math.PI / 2;
/** Slanted across the body, glass high and forward, clear of the face. */
const HOLD: Pose = { gx: -0.27, gy: -0.36, gz: 0.2, wa: 0.3, wp: 0.5, er: DOWN, lh: 0, lx: 0.3, ly: -0.44, lz: 0.12 };
const CARRY: Pose = { gx: -0.35, gy: -0.34, gz: -0.06, wa: -0.2, wp: 0.16, er: DOWN, lh: 0, lx: 0.3, ly: -0.33, lz: 0.12 };
const TALL: Pose = { ...IDLE, ...HOLD, hy: -0.07, hry: 0, sy: 0, sx: 0.04, ny: 0, lfx: 0.14, lfz: 0.18, rfx: -0.16, rfz: -0.16 };
/** Mouthpiece at the mouth of the helm. */
const LIPS: Pose = { gx: -0.02, gy: 0.05, gz: 0.5, wa: 0, wp: -0.16, lh: 1 };
const puff = (deep: number) => mk({ ...TALL, ...LIPS }, [
  { t: 0, hy: -0.03, hz: -0.03 - deep * 0.05, sx: -0.16 - deep * 0.16, hrx: -0.03, ny: 0, nx: 0.1, fire: 1.3 + deep, wp: -0.05 + deep * 0.1, sy: deep * -0.1 },
  { t: 1, e: 'i', hy: -0.12 - deep * 0.08, hz: 0.05 + deep * 0.07, sx: 0.16 + deep * 0.16, hrx: 0.04, nx: -0.1, wp: -0.2, sy: 0, fire: 2 + deep, lfz: 0.26, rfz: -0.24 },
  { t: 2, e: 'o', sx: 0.1 + deep * 0.1, fire: 0.7 },
  { t: 3, e: 'io', hy: -0.07, hz: 0, sx: 0, nx: 0, wp: -0.1, fire: 1 },
]);
const clips = {
  idle: mk({ ...TALL, hy: -0.04, hry: -0.14, sy: -0.06, ny: 0.18 }, [{ t: 0 }]),
  run: mk({ ...RUN, ...CARRY }, [{ t: 0 }]),
  puff1: puff(0), puff2: puff(0), puff3: puff(1),
  pop: mk({ ...TALL, lh: 1 }, [
    { t: 0, hy: 0, hz: 0, sx: -0.14, nx: 0.12, gx: -0.12, gy: 0.02, gz: 0.38, wa: 0, wp: 1.5 },
    { t: 1, e: 'i', hy: -0.22, hz: 0.05, sx: 0.16, nx: -0.18, gx: -0.12, gy: -0.36, gz: 0.4, wp: 1.55, fire: 2.2, lfz: 0.24, rfz: -0.22 },
    { t: 1.8, e: 'oo', gy: -0.3, hy: -0.18, fire: 1.4 },
    { t: 3, e: 'io', hy: -0.06, hz: 0, sx: 0.04, nx: 0, ...HOLD, fire: 1 },
  ]),
  pipesweep: MOVES.dashslash!,
};
const FADE = { idle: 0.16, run: 0.11, puff1: 0.05, puff2: 0.05, puff3: 0.09, pop: 0.055, pipesweep: 0.04 };

// ---------- Bubbles: one skinned mesh, one bone each, so all the glass is a single draw ----------
const MAX = 24, R = 0.2;
let glassGeo: THREE.BufferGeometry | null = null;
function glass(): THREE.BufferGeometry {
  if (glassGeo) return glassGeo; const s = new THREE.IcosahedronGeometry(1, 3), P = s.attributes.position!, N = P.count, pos = new Float32Array(N * MAX * 3), nor = new Float32Array(N * MAX * 3), col = new Float32Array(N * MAX * 3), surf = new Float32Array(N * MAX * 4), si = new Uint8Array(N * MAX * 4), sw = new Float32Array(N * MAX * 4);
  for (let k = 0; k < MAX; k++) for (let i = 0; i < N; i++) {
    const o = (k * N + i) * 3, x = P.getX(i), y = P.getY(i), z = P.getZ(i), neck = Math.max(0, y - 0.82) * 1.4, w = 1 - neck * 0.4, streak = 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 3 + y * 5 + k), hot = Math.max(0, -y) * 0.75 + streak * 0.25;
    pos.set([x * w * R, (y + neck) * R, z * w * R], o); nor.set([x, y, z], o); const c = 0.35 + 0.65 * hot; col.set([0.95 * c, 0.36 * c * c + 0.03, 0.07 * c * c + 0.01], o); surf.set([1, 0.07, 1, 0.16 + 0.5 * hot * hot], (k * N + i) * 4); si[(k * N + i) * 4] = k; sw[(k * N + i) * 4] = 1;
  }
  const g = new THREE.BufferGeometry(), A = (n: string, a: THREE.TypedArray, c: number) => g.setAttribute(n, new THREE.BufferAttribute(a, c)); A('position', pos, 3); A('normal', nor, 3); A('color', col, 3); A('aSurf', surf, 4); A('aRest', pos.slice(), 3); A('skinIndex', si, 4); A('skinWeight', sw, 4); s.dispose(); return (glassGeo = g);
}
const HOT = new THREE.Color(1, 0.36, 0.06), base = new V(), tip = new V();

export class BlowpipeArm extends Arm {
  private mat: CeramicMaterial; private bones: THREE.Bone[] = []; private ids = new Int32Array(MAX); private sizes = new Float32Array(MAX); private skel: THREE.Skeleton; private mesh: THREE.SkinnedMesh; private heat = 1; private lamp: LightHandle | null = null;
  constructor(seed: number, ctx: ViewCtx) {
    super(loadModel('blowpipe', pack, RIGS.blowpipe!), seed, ctx, HOLD, CARRY, clips, FADE); this.mat = ctx.mats.ceramic({ seed });
    for (let i = 0; i < MAX; i++) { const b = new THREE.Bone(); b.scale.setScalar(1e-4); this.bones.push(b); this.root.add(b); } this.skel = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
    this.mesh = new THREE.SkinnedMesh(glass(), this.mat); this.mesh.bind(this.skel, new THREE.Matrix4()); this.mesh.frustumCulled = false; this.mesh.receiveShadow = false; this.root.add(this.mesh);
  }
  protected pose(s: Scene) {
    this.set('pipe', s.R.p, s.R.q); const m = s.hero.move, blow = m.name.startsWith('puff') && m.t < 0.16 ? 1 : 0; this.heat += ((blow ? 2.4 : 0.9) - this.heat) * damp(blow ? 30 : 5, s.dt); this.body.mat.u.fire.value.copy(HOT).multiplyScalar(this.heat * Math.max(0.35, s.heat));
    if (m.name === 'pipesweep') this.ribbon(s, 7120, base.set(0, 0.45, 0).applyQuaternion(s.R.q).add(s.R.p), tip.set(0, 1.2, 0).applyQuaternion(s.R.q).add(s.R.p), 0.8);
    this.bubbles(s);
  }
  private bubbles(s: Scene) {
    const all = bubblesOf(s.world as World); let x = 0, z = 0, k = 0;
    for (let i = 0; i < MAX; i++) if (this.ids[i] && !all.some(b => b.p.id === this.ids[i] && !b.p.dead)) { this.ids[i] = 0; this.bones[i]!.scale.setScalar(1e-4); }
    for (const b of all) {
      const p = b.p; if (p.dead) continue; let i = this.ids.indexOf(p.id); if (i < 0) { i = this.ids.indexOf(0); if (i < 0) continue; this.ids[i] = p.id; this.sizes[i] = 0.25; } const B = this.bones[i]!, v = Math.hypot(p.vx, p.vz);
      this.sizes[i]! += (p.radius / R - this.sizes[i]!) * damp(11, s.dt); const S = this.sizes[i]!, w = Math.sin(s.time * 7 + p.id * 1.7) * 0.07 * (b.host ? 1 + b.grown : 1), st = Math.min(0.5, v * 0.035);
      B.position.set(lerp(p.px, p.x, s.alpha), lerp(p.py, p.y, s.alpha), lerp(p.pz, p.z, s.alpha)); B.rotation.set(0, st > 0.05 ? Math.atan2(p.vx, p.vz) : B.rotation.y + s.dt * 0.5, 0.12 * Math.sin(s.time * 2.1 + p.id)); B.scale.set(S * (1 + w - st * 0.4), S * (1 - w - st * 0.4), S * (1 + w + st)); x += p.x; z += p.z; k++;
    }
    this.mesh.visible = k > 0; this.mat.u.fire.value.copy(HOT).multiplyScalar(1.5 + 0.25 * Math.sin(s.time * 5));
    // One lamp for all the glass, where most of it is.
    if (k && !this.lamp) this.lamp = this.ctx.engine.addLight({ x: x / k, y: 1.4, z: z / k, color: '#ff9238', intensity: 0, radius: 6 });
    if (this.lamp) { if (!k) { this.lamp.remove(); this.lamp = null; } else { const f = damp(8, s.dt); this.lamp.x += (x / k - this.lamp.x) * f; this.lamp.y = 1.4; this.lamp.z += (z / k - this.lamp.z) * f; this.lamp.intensity += (Math.min(26, 5 + k * 2.2) - this.lamp.intensity) * f; } }
  }
  override shatter(nx: number, nz: number, force: number) { super.shatter(nx, nz, force); this.mesh.visible = false; this.lamp?.remove(); this.lamp = null; }
  override dispose() { super.dispose(); this.lamp?.remove(); this.lamp = null; this.skel.dispose(); this.mat.dispose(); }
  point(name: 'weaponTip' | 'weaponBase', out: THREE.Vector3) { return out.set(0, name === 'weaponTip' ? 1.2 : 0.4, 0).applyMatrix4(this.body.bone('pipe').matrixWorld); }
}
