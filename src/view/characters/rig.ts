// Pose solving. Everything is worked out in the character's own space (root at the feet, +z forward) and written to a flat list of bones.
import * as THREE from 'three';
import type { Rig as Layout } from '../models/rigs.ts';

export const V = THREE.Vector3, clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrap = (a: number) => a - Math.round(a / 6.2831853) * 6.2831853;
export const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt);

/** Damped spring, stable at any step. */
export class Spring {
  x = 0; v = 0; w: number; z: number;
  constructor(freq: number, damping: number) { this.w = freq * 6.2831853; this.z = damping; }
  step(to: number, dt: number): number {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((to - this.x) * this.w * this.w - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x;
  }
}

const q1 = new THREE.Quaternion(), v1 = new V(), v2 = new V(), v3 = new V(), m1 = new THREE.Matrix4(), e1 = new THREE.Euler();
/** Rotation whose y axis is `y` and whose z axis leans as far as possible towards `z`. */
export function basis(y: THREE.Vector3, z: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  v1.copy(y).normalize(); v2.crossVectors(v1, z); if (v2.lengthSq() < 1e-8) v2.crossVectors(v1, v3.set(0.01, 0.02, 1)); v2.normalize(); v3.crossVectors(v2, v1); return out.setFromRotationMatrix(m1.makeBasis(v2, v1, v3));
}
export const euler = (x: number, y: number, z: number, out: THREE.Quaternion, order: THREE.EulerOrder = 'YXZ') => out.setFromEuler(e1.set(x, y, z, order));

export class Solver {
  p: THREE.Vector3[] = []; q: THREE.Quaternion[] = []; s: THREE.Vector3[] = []; off: THREE.Vector3[] = []; par: Int8Array; id: Record<string, number> = {}; names: string[];
  constructor(layout: Layout) {
    this.names = Object.keys(layout); this.par = new Int8Array(this.names.length);
    this.names.forEach((n, i) => { const [p, x, y, z] = layout[n]!; this.id[n] = i; this.par[i] = p ? this.id[p]! : -1; this.off.push(new V(x, y, z)); this.p.push(new V(x, y, z)); this.q.push(new THREE.Quaternion()); this.s.push(new V(1, 1, 1)); });
  }
  /** Position from the parent's pose; rotation relative to the parent. */
  joint(i: number, local: THREE.Quaternion | null = null) {
    const a = this.par[i]!, p = this.p[i]!; p.copy(this.off[i]!); if (a >= 0) { p.multiply(this.s[a]!).applyQuaternion(this.q[a]!).add(this.p[a]!); this.q[i]!.copy(this.q[a]!); } else this.q[i]!.identity(); if (local) this.q[i]!.multiply(local);
  }
  turn(i: number, x: number, y: number, z: number) { this.joint(i, euler(x, y, z, q1)); }
  /** Bend a two-bone limb so its end reaches `to`. Bones run along -y. `pole` is where the knee or elbow points; `face` +1 if the bone's +z faces it, -1 if -z does. */
  limb(up: number, low: number, end: number, to: THREE.Vector3, pole: THREE.Vector3, face: 1 | -1) {
    this.joint(up); const S = this.p[up]!, a = this.off[low]!.length(), b = this.off[end]!.length(); ax.subVectors(to, S); let d = ax.length(); if (d < 1e-5) { ax.set(0, -1, 0); d = 1e-5; } ax.divideScalar(d); d = clamp(d, Math.abs(a - b) + 0.02, (a + b) * 0.9985);
    pl.copy(pole).addScaledVector(ax, -pole.dot(ax)); if (pl.lengthSq() < 1e-6) pl.set(0, 0, 1).addScaledVector(ax, -ax.z); pl.normalize();
    const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)), K = this.p[low]!.copy(S).addScaledVector(ax, x).addScaledVector(pl, h), E = this.p[end]!.copy(S).addScaledVector(ax, d);
    zz.copy(pl).multiplyScalar(face); basis(y1.subVectors(S, K), zz, this.q[up]!); basis(y1.subVectors(K, E), zz, this.q[low]!); this.q[end]!.copy(this.q[low]!);
  }
  write(bones: THREE.Bone[]) { for (let i = 0; i < bones.length; i++) { const b = bones[i]!; b.position.copy(this.p[i]!); b.quaternion.copy(this.q[i]!); b.scale.copy(this.s[i]!); } }
}
const ax = new V(), pl = new V(), zz = new V(), y1 = new V();

// ---------- Keyframed poses ----------
export type Ease = 'io' | 'i' | 'o' | 'l' | 'back' | 'ii' | 'oo';
const EASE: Record<Ease, (t: number) => number> = { io: t => t * t * (3 - 2 * t), i: t => t * t, ii: t => t * t * t, o: t => 1 - (1 - t) ** 2, oo: t => 1 - (1 - t) ** 4, l: t => t, back: t => { const u = t - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; } };
/** Key times are in beats: 0 start, 1 first hit, 2 last hit, 3 end, so authored contact always lands on the simulated one. */
export type Key<C extends string> = { t: number; e?: Ease } & Partial<Record<C, number>>;
export interface Clip { t: Float32Array; e: ((t: number) => number)[]; v: Float32Array[] }
export function clip<C extends string>(names: readonly C[], base: Partial<Record<C, number>>, keys: Key<C>[]): Clip {
  let last = Float32Array.from(names, n => base[n] ?? 0); const v = keys.map(k => { const r = last.slice(); names.forEach((n, i) => { const x = k[n]; if (x !== undefined) r[i] = x; }); return last = r; });
  return { t: Float32Array.from(keys, k => k.t), e: keys.map(k => EASE[k.e ?? 'io']), v };
}
export function sample(c: Clip, t: number, out: Float32Array) {
  let i = 1; while (i < c.t.length - 1 && t > c.t[i]!) i++; if (c.t.length === 1) { out.set(c.v[0]!); return; }
  const a = c.v[i - 1]!, b = c.v[i]!, k = c.e[i]!(clamp((t - c.t[i - 1]!) / (c.t[i]! - c.t[i - 1]!))); for (let j = 0; j < out.length; j++) out[j] = a[j]! + (b[j]! - a[j]!) * k;
}
export function beat(t: number, dur: number, hitAt: readonly number[]): number {
  const u = clamp(t / (dur || 1)); if (!hitAt.length) return u * 3; const h = hitAt[0]!, g = Math.min(0.98, Math.max(hitAt[hitAt.length - 1]!, h + 0.05)); return u < h ? u / h : u < g ? 1 + (u - h) / (g - h) : 2 + (u - g) / (1 - g);
}

/** Feet that stay where they are put. Below running speed each foot is nailed to the ground until it is too far from where it should be, then it steps. */
export class Foot {
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; moving = false; t = 0; dur = 0.13; fx = 0; fz = 0; fyaw = 0; tx = 0; tz = 0; tyaw = 0; set = false; lift = 0.09; landed = false;
  snap(x: number, z: number, yaw: number) { this.x = x; this.z = z; this.yaw = yaw; this.y = this.pitch = 0; this.moving = false; this.set = true; }
  /** Target in world space; vx,vz is how fast that target travels. */
  step(x: number, z: number, yaw: number, vx: number, vz: number, dt: number, other: Foot, slack: number, dur: number) {
    if (!this.set) this.snap(x, z, yaw); this.landed = false;
    if (!this.moving) {
      const d = Math.hypot(x - this.x, z - this.z), turn = Math.abs(wrap(yaw - this.yaw)); if ((d > slack || turn > 0.7) && (!other.moving || d > slack * 2.6)) { this.moving = true; this.t = 0; this.fx = this.x; this.fz = this.z; this.fyaw = this.yaw; this.dur = dur; this.lift = clamp(0.03 + d * 0.16, 0.04, 0.14); }
    }
    if (this.moving) {
      this.t += dt / this.dur; const left = Math.max(0, 1 - this.t) * this.dur, k = smooth(0, 1, this.t); this.tx = x + vx * (left + 0.03); this.tz = z + vz * (left + 0.03); this.tyaw = yaw;
      this.x = lerp(this.fx, this.tx, k); this.z = lerp(this.fz, this.tz, k); this.yaw = this.fyaw + wrap(this.tyaw - this.fyaw) * k; const a = Math.sin(Math.PI * Math.min(1, this.t)); this.y = this.lift * a; this.pitch = 0.5 * a * (1 - this.t);
      if (this.t >= 1) { this.moving = false; this.y = this.pitch = 0; this.landed = true; }
    }
  }
}
/** One leg of a running or walking cycle. p is the leg's phase 0..1, on the ground while p < duty, sliding back exactly as fast as the body moves. out: [along, height, foot pitch]. */
export function gait(p: number, duty: number, stride: number, kick: number, knee: number, out: Float32Array) {
  const L = duty * stride, front = L * 0.46;
  if (p < duty) { const k = p / duty; out[0] = front - p * stride; out[1] = 0; out[2] = k < 0.2 ? -0.28 * (1 - k / 0.2) : smooth(0.55, 1, k) * 0.75; return; }
  const u = (p - duty) / (1 - duty), v = -stride * (1 - duty), u2 = u * u, u3 = u2 * u; // Hermite: leaves and lands moving with the ground
  out[0] = (2 * u3 - 3 * u2 + 1) * (front - L) + (u3 - 2 * u2 + u) * v + (-2 * u3 + 3 * u2) * front + (u3 - u2) * v;
  out[1] = kick * Math.sin(Math.PI * Math.min(1, u * 1.35)) * (1 - u) * 1.5 + knee * Math.sin(Math.PI * u) ** 1.5 * u; out[1] = Math.max(0, out[1]!); out[2] = lerp(0.75 + kick * 1.4 * Math.sin(Math.PI * Math.min(1, u * 1.6)), -0.28, smooth(0.25, 0.95, u));
}
