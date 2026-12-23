// What the later enemies share on top of Figure: keyed poses that hand over smoothly, how the ground moves under the body, small
// differences between one individual and the next, and two-legged or many-legged walking on planted feet.
import * as THREE from 'three';
import type { Actor } from '../../sim/types.ts';
import type { ViewCtx } from '../contracts.ts';
import type { CeramicExtra } from '../materials.ts';
import type { Pack } from '../models/format.ts';
import { loadModel } from '../models/load.ts';
import { RIGS } from '../models/rigs.ts';
import { Figure } from './figure.ts';
import { beat, clamp, damp, Foot, gait, lerp, sample, smooth, wrap, type Clip } from './rig.ts';

export interface PoseSet<C extends string> { ch: readonly C[]; clips: Record<string, Clip>; fade: Record<string, number>; /** Clips without a clock: their pose is the first key. */ still: readonly string[]; /** Clip played while arriving, over 0..3. */ arrive: string }
export const EMBER = new THREE.Color(1.5, 0.6, 0.13);
const step3 = new Float32Array(3), to = new THREE.Vector3(), pole = new THREE.Vector3();

export abstract class Posed<C extends string> extends Figure {
  protected set: PoseSet<C>; private ix: Record<string, number> = {}; private cur: Float32Array; private from: Float32Array; private out: Float32Array; private fadeK = 1; private fadeDur = 0.1; private n = -1;
  /** The clip in play and where in it, in beats (1 = the blow lands). */
  protected clip = ''; protected t = 0; protected arriving = false; protected build = 1; protected phase = 0;
  /** Speed in body space, its change per second, and turning speed. */
  protected lx = 0; protected lz = 0; protected ax = 0; protected az = 0; protected sp = 0; protected turning = 0; private lastYaw = NaN;
  constructor(name: string, pack: Pack, set: PoseSet<C>, seed: number, ctx: ViewCtx, top: number, cell: number) {
    super(loadModel(name, pack, RIGS[name]!), seed, ctx); this.set = set; const N = set.ch.length; this.cur = new Float32Array(N); this.from = new Float32Array(N); this.out = new Float32Array(N); set.ch.forEach((c, i) => { this.ix[c] = i; }); this.cur.set(set.clips.idle!.v[0]!);
    const u = this.body.mat.u as typeof this.body.mat.u & CeramicExtra; u.top.value = top; u.cell.value = cell; u.fire.value.setRGB(0, 0, 0);
    const r = (n: number) => { const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }; this.build = 0.95 + 0.1 * r(1); this.phase = seed * 0.7 % 6.2832; const warm = r(2) - 0.5, dark = 0.9 + 0.16 * r(3);
    this.body.mat.color.setRGB(dark * (1 + 0.14 * warm), dark, dark * (1 - 0.2 * warm)); this.body.mat.emissive.setRGB(0.014, 0.018, 0.03); // never lost in the dark corners
  }
  protected g(c: C): number { return this.cur[this.ix[c]!]!; }
  /** Choose and blend the pose. Call first in animate(). */
  protected pose(a: Actor, dt: number) {
    const m = a.move, S = this.set; this.arriving = a.spawnT > 0; const name = this.arriving ? S.arrive : S.clips[m.name] ? m.name : 'idle'; this.scale = this.build * (a.elite ? 1.2 : 1);
    if (m.n !== this.n || name !== this.clip) { if (this.clip === '' || (name === this.clip && S.still.includes(name))) { if (this.clip === '') this.fadeK = 1; } else { this.from.set(this.cur); this.fadeK = 0; this.fadeDur = S.fade[name] ?? 0.12; } this.n = m.n; this.clip = name; }
    this.t = this.arriving ? 3 * clamp(1 - a.spawnT / (this.spawnMax || 1)) : S.still.includes(name) ? 0 : beat(m.t, m.dur, m.hitAt); sample(S.clips[name]!, this.t, this.out);
    this.fadeK = Math.min(1, this.fadeK + dt / this.fadeDur); const k = this.fadeK * this.fadeK * (3 - 2 * this.fadeK); for (let i = 0; i < this.cur.length; i++) this.cur[i] = this.fadeK >= 1 ? this.out[i]! : lerp(this.from[i]!, this.out[i]!, k);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), lx = a.vx * c - a.vz * s, lz = a.vx * s + a.vz * c; this.sp = Math.hypot(lx, lz);
    if (dt > 0) { this.ax = clamp((lx - this.lx) / dt, -60, 60); this.az = clamp((lz - this.lz) / dt, -60, 60); this.lx = lx; this.lz = lz; this.turning = Number.isNaN(this.lastYaw) ? 0 : clamp(wrap(this.yaw - this.lastYaw) / dt, -9, 9); this.lastYaw = this.yaw; }
    this.body.mat.u.dissolve.value = this.arriving ? clamp(a.spawnT / (this.spawnMax || 1) * 1.15 - 0.1) : 0; this.body.mat.u.seams.value = a.elite ? 0.3 : 0;
  }
  protected heat(a: Actor, c: THREE.Color, k: number, cracks: number) { const u = this.body.mat.u; u.fire.value.copy(c).multiplyScalar(k); if (a.embered) u.fire.value.add(EMBER); u.crack.value = Math.max((1 - clamp(a.hp / (a.maxHp || 1))) * 0.6, a.embered ? 0.35 : 0, cracks); }
}

/** Legs with a knee: planted while the body stands, a running cycle when it moves. Bones run along -y. */
export class Legs {
  private feet: Foot[]; private dirX = 0; private dirZ = 1; phase = 0; /** 0 standing .. 1 in full stride. */ stride = 0; /** How many feet are in the air. */ up = 0; landed = false;
  private o: { bones: [string, string, string][]; at: [number, number][]; order: number[]; toe: number; cycle: number; duty: number; kick: number; knee: number; pole: [number, number, number]; slack: number };
  constructor(o: Legs['o']) { this.o = o; this.feet = o.bones.map(() => new Foot()); }
  /** `wide` scales the stance; `reach` moves single feet forward (body space). `walk` true: cycle, false: planted steps. */
  update(f: Posed<string>, a: Actor, dt: number, walk: boolean, wide: number, reach?: readonly number[], lift?: readonly number[]) {
    const o = this.o, S = f.solver, sc = f.scale, s = Math.sin(f.yaw), c = Math.cos(f.yaw), sp = Math.hypot(a.vx, a.vz), lx = a.vx * c - a.vz * s, lz = a.vx * s + a.vz * c, moving = walk && sp > 0.3; this.up = 0; this.landed = false;
    this.stride += ((moving ? 1 : 0) - this.stride) * damp(moving ? 16 : 12, dt); if (sp > 0.3) { const d = damp(12, dt); this.dirX += (lx / sp - this.dirX) * d; this.dirZ += (lz / sp - this.dirZ) * d; } if (moving) this.phase = (this.phase + a.speed * dt / (o.cycle * sc)) % 1; const k = smooth(0, 1, this.stride);
    for (let i = 0; i < this.feet.length; i++) {
      const F = this.feet[i]!, [hx, hz] = o.at[i]!, ox = hx * wide, oz = hz * wide + (reach?.[i] ?? 0), wx = f.x + (ox * c + oz * s) * sc, wz = f.z + (-ox * s + oz * c) * sc; if (!F.set || Math.hypot(F.x - wx, F.z - wz) > 1.6 * sc) F.snap(wx, wz, f.yaw);
      F.step(wx, wz, f.yaw, a.vx, a.vz, dt, this.feet[(i + 1) % this.feet.length]!, o.slack * sc, 0.13); if (F.landed) this.landed = true; let y = F.y, pitch = F.pitch;
      if (this.stride > 0.02) { gait((this.phase + o.order[i]!) % 1, o.duty, o.cycle, o.kick, o.knee, step3); const fx = ox + this.dirX * step3[0]!, fz = oz + this.dirZ * step3[0]!; F.x = lerp(F.x, f.x + (fx * c + fz * s) * sc, k); F.z = lerp(F.z, f.z + (-fx * s + fz * c) * sc, k); F.yaw += wrap(f.yaw - F.yaw) * k; y = lerp(y, step3[1]!, k); pitch = lerp(pitch, step3[2]! * 0.6, k); if (k > 0.5) F.moving = false; }
      if (y > 0.02) this.up++; const [u, l, e] = o.bones[i]!, dx = (F.x - f.x) / sc, dz = (F.z - f.z) / sc; to.set(dx * c - dz * s, o.toe + y + (lift?.[i] ?? 0), dx * s + dz * c); pole.set(o.pole[0] * Math.sign(hx || 1), o.pole[1], o.pole[2] * (o.at.length > 2 ? Math.sign(hz || 1) : 1)); S.limb(S.id[u]!, S.id[l]!, S.id[e]!, to, pole, 1);
      const q = S.q[S.id[e]!]!; q.setFromAxisAngle(UP, wrap(F.yaw - f.yaw)); q.multiply(TILT.setFromAxisAngle(SIDE, pitch));
    }
  }
}
const UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0), TILT = new THREE.Quaternion();
