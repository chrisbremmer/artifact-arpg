// What animated enemies share on top of Figure: keyed clips that hand over smoothly, weight that lags behind speed, feet that stay
// put, and small differences between two of a kind. A new enemy supplies its clips and places its bones.
import * as THREE from 'three';
import type { Actor } from '../../sim/types.ts';
import type { CeramicMaterial, ViewCtx } from '../contracts.ts';
import type { CeramicExtra } from '../materials.ts';
import type { Pack } from '../models/format.ts';
import { loadModel } from '../models/load.ts';
import { RIGS } from '../models/rigs.ts';
import { Figure } from './figure.ts';
import { basis, beat, clamp, clip, damp, euler, Foot, gait, lerp, sample, smooth, Spring, wrap, type Clip, type Key } from './rig.ts';

export interface Acts<C extends string> {
  names: readonly C[]; clips: Record<string, Clip>;
  /** Seconds to blend into a clip. */
  fade: Record<string, number>;
  /** Clips that hold their first key: loops are driven by speed and time instead. */
  still: readonly string[];
}
/** Clips over one set of channels. Keys carry on from the one before, starting at `rest`. */
export function acts<C extends string>(names: readonly C[], rest: Partial<Record<C, number>>, clips: Record<string, Key<C>[]>, fade: Record<string, number> = {}, still: readonly string[] = ['idle', 'walk']): Acts<C> {
  return { names, clips: Object.fromEntries(Object.entries(clips).map(([k, v]) => [k, clip(names, rest, v)])), fade, still };
}
export const EMBER = new THREE.Color(1.6, 0.62, 0.13);
const step3 = new Float32Array(3), up = new THREE.Vector3(), zf = new THREE.Vector3();

export abstract class Foe<C extends string> extends Figure {
  /** The pose this frame, by channel. */
  protected p = {} as Record<C, number>;
  protected clipName = ''; /** Beat time in the clip: 0 start, 1 first hit, 2 last hit, 3 end. */ protected t = 0; protected arriving = false;
  private acts: Acts<C>; private cur: Float32Array; private from: Float32Array; private out: Float32Array; private fade = 1; private fadeDur = 0.1; private n = -1;
  build: number; /** Per-body phase so a crowd never moves as one. */ phase: number;
  /** Speed in the body's own axes, how much it is walking, and where it is in the cycle. */
  lx = 0; lz = 0; stride = 0; cycle = 0; dirX = 0; dirZ = 1; turning = 0; private pvx = 0; private pvz = 0; private lastYaw = 0; private began = false;
  /** Upper-body lag from speeding up, braking and turning. */
  lagX = new Spring(2.6, 0.3); lagZ = new Spring(2.6, 0.3); lagT = new Spring(3, 0.4);
  feet: Foot[] = [];
  protected u: CeramicMaterial['u'] & CeramicExtra;
  constructor(name: string, pack: Pack, seed: number, ctx: ViewCtx, a: Acts<C>, o: { feet?: number; top?: number; cell?: number; first?: string } = {}) {
    super(loadModel(name, pack, RIGS[name]!), seed, ctx); this.acts = a; const N = a.names.length; this.cur = new Float32Array(N); this.from = new Float32Array(N); this.out = new Float32Array(N); this.cur.set(a.clips[o.first ?? 'idle']!.v[0]!);
    a.names.forEach((c, i) => { this.p[c] = this.cur[i]!; }); for (let i = 0; i < (o.feet ?? 2); i++) this.feet.push(new Foot());
    this.u = this.body.mat.u as typeof this.u; this.u.top.value = o.top ?? 1.9; this.u.cell.value = o.cell ?? 3.4; this.u.fire.value.setRGB(0, 0, 0);
    // No two alike: a little size and a little kiln colour each. The faint glow keeps them out of the black corners.
    this.build = 0.95 + 0.1 * this.vary(1); this.phase = seed * 0.7; const warm = this.vary(2) - 0.5, dark = 0.9 + 0.16 * this.vary(3); this.body.mat.color.setRGB(dark * (1 + 0.14 * warm), dark, dark * (1 - 0.2 * warm)); this.body.mat.emissive.setRGB(0.014, 0.018, 0.03);
  }
  /** Steady random number 0..1 for this body. */
  protected vary(n: number) { const v = Math.sin(this.seed * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }

  /** Call first in animate(): picks the clip for the move, eases into it and measures how the body travels. `cyc` is metres per step cycle. */
  protected act(a: Actor, dt: number, arrive: string, cyc: number, extra = 1) {
    const A = this.acts, m = a.move, N = A.names.length; this.arriving = a.spawnT > 0; const name = this.arriving ? arrive : A.clips[m.name] ? m.name : 'idle'; this.scale = this.build * extra * (a.elite ? 1.2 : 1);
    if (m.n !== this.n || name !== this.clipName) { if (this.clipName === '') this.fade = 1; else { this.from.set(this.cur); this.fade = 0; } this.fadeDur = A.fade[name] ?? 0.12; this.n = m.n; this.clipName = name; }
    this.t = this.arriving ? 3 * clamp(1 - a.spawnT / (this.spawnMax || 1)) : A.still.includes(name) ? 0 : beat(m.t, m.dur, m.hitAt); sample(A.clips[name]!, this.t, this.out);
    this.fade = Math.min(1, this.fade + dt / this.fadeDur); const k = this.fade * this.fade * (3 - 2 * this.fade); for (let i = 0; i < N; i++) this.p[A.names[i]!] = this.cur[i] = this.fade >= 1 ? this.out[i]! : lerp(this.from[i]!, this.out[i]!, k);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), sp = Math.hypot(a.vx, a.vz), moving = m.name === 'walk' && sp > 0.3; this.lx = a.vx * c - a.vz * s; this.lz = a.vx * s + a.vz * c;
    if (!this.began) { this.began = true; this.lastYaw = this.yaw; this.pvx = this.lx; this.pvz = this.lz; }
    this.stride += ((moving ? 1 : 0) - this.stride) * damp(moving ? 16 : 11, dt); if (sp > 0.3) { const d = damp(10, dt); this.dirX += (this.lx / sp - this.dirX) * d; this.dirZ += (this.lz / sp - this.dirZ) * d; }
    if (moving) this.cycle = (this.cycle + a.speed * dt / (cyc * this.scale)) % 1;
    if (dt > 0) {
      const ax = clamp((this.lx - this.pvx) / dt, -60, 60), az = clamp((this.lz - this.pvz) / dt, -60, 60), w = clamp(wrap(this.yaw - this.lastYaw) / dt, -8, 8); this.pvx = this.lx; this.pvz = this.lz; this.lastYaw = this.yaw; this.turning += (w - this.turning) * damp(12, dt);
      this.lagX.step(clamp(az * 0.018, -0.5, 0.5), dt); this.lagZ.step(clamp(-ax * 0.018, -0.4, 0.4), dt); this.lagT.step(-w * 0.06, dt);
    }
  }
  /** Where foot i goes, in the character's space: nailed to the floor while standing, a rolling gait while walking. Returns its pitch. */
  protected foot(i: number, ox: number, oz: number, dt: number, a: Actor, o: { cyc: number; duty: number; kick: number; knee: number; slack: number; dur: number; toe?: number; phase?: number }, to: THREE.Vector3): number {
    const F = this.feet[i]!, s = Math.sin(this.yaw), c = Math.cos(this.yaw), sc = this.scale, wx = this.x + (ox * c + oz * s) * sc, wz = this.z + (-ox * s + oz * c) * sc, toe = o.toe ?? 0; if (!F.set) F.snap(wx, wz, this.yaw + toe);
    F.step(wx, wz, this.yaw + toe, a.vx, a.vz, dt, this.feet[(i + 1) % this.feet.length]!, o.slack * sc, o.dur); let y = F.y, pitch = F.pitch; const st = this.stride;
    if (st > 0.02) {
      gait((this.cycle + (o.phase ?? i / this.feet.length)) % 1, o.duty, o.cyc, o.kick, o.knee, step3); const fx = ox + this.dirX * step3[0]!, fz = oz + this.dirZ * step3[0]!, k = smooth(0, 1, st);
      F.x = lerp(F.x, this.x + (fx * c + fz * s) * sc, k); F.z = lerp(F.z, this.z + (-fx * s + fz * c) * sc, k); y = lerp(y, step3[1]!, k); pitch = lerp(pitch, step3[2]! * 0.6, k); F.yaw += wrap(this.yaw + toe - F.yaw) * k; F.moving = F.moving && k < 0.5;
    }
    const dx = (F.x - this.x) / sc, dz = (F.z - this.z) / sc; to.set(dx * c - dz * s, y, dx * s + dz * c); return pitch;
  }
  /** A stump: one bone that stretches between its socket and its foot. `rest` is its sculpted length. */
  protected stump(thigh: number, foot: number, hips: number, to: THREE.Vector3, sole: number, pitch: number, yaw: number, rest: number, most: number) {
    const S = this.solver, P = S.p[foot]!.copy(to); P.y += sole + (pitch > 0 ? 0.1 * Math.sin(pitch) : 0); S.joint(thigh); up.subVectors(S.p[thigh]!, P); let L = up.length(); if (L > most) { P.addScaledVector(up, (L - most) / L); L = most; }
    zf.set(0, 0, 1).applyQuaternion(S.q[hips]!); basis(up, zf, S.q[thigh]!); const w = 1.04 - 0.12 * (L / rest - 1); S.s[thigh]!.set(w, clamp(L / rest, 0.5, 1.55), w); euler(pitch, yaw, 0, S.q[foot]!);
  }
  /** Fire, cracks and arrival, the same for everyone. `hot` 0.4 is banked, 3 is about to strike. */
  protected glow(a: Actor, heat: THREE.Color, hot: number, wind = 0) {
    const u = this.u, hp = clamp(a.hp / (a.maxHp || 1)); u.fire.value.copy(heat).multiplyScalar(hot * 0.95); if (a.embered) u.fire.value.add(EMBER);
    u.crack.value = Math.max((1 - hp) * 0.62, wind * 0.3, a.embered ? 0.35 : 0); u.seams.value = a.elite ? 0.3 : 0; u.dissolve.value = this.arriving ? clamp(a.spawnT / (this.spawnMax || 1) * 1.15 - 0.1) : 0;
  }
}
