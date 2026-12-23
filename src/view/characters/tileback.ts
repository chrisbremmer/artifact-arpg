// The Tileback in play. Tiles rattle as it trudges, stand on end before it throws them, and leave its back one by one as real pieces.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/tileback.ts';
import { castLow } from '../env/geo.ts';
import { Legs, Posed, type PoseSet } from './posed.ts';
import { clamp, clip, euler, smooth, Spring, type Clip, type Key } from './rig.ts';

// h*: head pitch, turn, push forward; jaw: open; up: tiles stand on end; flip: 1 on its back; tail: lift.
const CH = ['y', 'z', 'bp', 'br', 'hp', 'ht', 'hz', 'jaw', 'up', 'flip', 'tail', 'hot'] as const; type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { y: 0.47, hp: 0.12, jaw: 0.06, hot: 0.8 }, pose = (k: Key<C>[]): Clip => clip(CH, REST, k);
const SET: PoseSet<C> = { ch: CH, still: ['idle', 'walk'], arrive: 'rise', fade: { idle: 0.2, walk: 0.2, bite: 0.08, lob: 0.1, over: 0.04, stagger: 0.05 }, clips: {
  idle: pose([{ t: 0 }]), walk: pose([{ t: 0, hp: 0.05, tail: 0.12 }]),
  bite: pose([{ t: 0 }, { t: 0.6, e: 'io', y: 0.4, z: -0.24, bp: -0.1, hp: -0.42, hz: -0.06, jaw: 0.95, up: 0.25, tail: 0.6, hot: 2.4 }, { t: 0.85, e: 'o', z: -0.29, hp: -0.5, jaw: 1.1, hot: 3.2 }, { t: 1, e: 'ii', y: 0.45, z: 0.24, bp: 0.12, hp: 0.12, hz: 0.12, jaw: -0.03, up: 0, tail: -0.2, hot: 2.6 }, { t: 2.1, e: 'o', z: 0.14, hp: 0.3, jaw: 0.02, hot: 1 }, { t: 3, e: 'io', ...REST, z: 0, bp: 0, hz: 0, tail: 0 }]),
  lob: pose([{ t: 0 }, { t: 0.55, e: 'io', y: 0.34, bp: 0.12, hp: 0.45, up: 0.55, tail: -0.2, hot: 1.4 }, { t: 0.88, e: 'o', y: 0.32, bp: 0.15, up: 0.8, hot: 2 }, { t: 1, e: 'ii', y: 0.62, bp: -0.2, hp: -0.3, jaw: 0.4, up: 1.25, tail: 0.6, hot: 2.4 }, { t: 1.9, e: 'o', y: 0.42, bp: 0.04, up: 0.1, jaw: 0.1, tail: 0 }, { t: 3, e: 'io', ...REST, bp: 0, up: 0 }]),
  over: pose([{ t: 0 }, { t: 0.45, e: 'oo', y: 0.92, bp: -0.2, flip: 0.55, jaw: 0.8, up: 0.5, hot: 1.6 }, { t: 0.8, e: 'i', y: 0.4, bp: 0, flip: 1, up: 0, tail: 0.4 }, { t: 2.3, e: 'l', y: 0.4, jaw: 0.4, hp: -0.3 }, { t: 2.65, e: 'io', y: 0.75, flip: 1.6, jaw: 0.2 }, { t: 3, e: 'io', ...REST, flip: 2, tail: 0 }]),
  stagger: pose([{ t: 0 }, { t: 0.5, e: 'oo', y: 0.43, z: -0.12, br: 0.2, hp: -0.4, ht: 0.4, jaw: 0.6, up: 0.5, hot: 0.4 }, { t: 1.6, e: 'io', br: -0.12, hp: 0.35, ht: -0.3, up: 0.1, jaw: 0.1 }, { t: 3, e: 'io', ...REST, z: 0, br: 0, ht: 0, up: 0 }]),
  rise: pose([{ t: 0, y: 0.14, hp: 0.6, hz: -0.25, hot: 0 }, { t: 1.4, e: 'io', y: 0.2, up: 0.15, hot: 0.4 }, { t: 2.2, e: 'back', y: 0.55, hz: 0.03, hp: -0.2, jaw: 0.5, up: 0.5, hot: 1.6 }, { t: 3, e: 'io', ...REST, hz: 0, up: 0 }]),
} };
/** How each tile sits: pitch and roll. Then the order they leave in, sides first. */
const SIT: [number, number][] = [[0.16, 0], [0, 0], [-0.16, 0], [0.12, -0.72], [0, -0.8], [-0.14, -0.72], [0.12, 0.72], [0, 0.8], [-0.14, 0.72], [-0.55, 0]], GO = [4, 6, 9, 3, 7, 2, 8, 0, 5, 1];
const HEAT = new THREE.Color(1, 0.27, 0.035), v = new THREE.Vector3();
class Tileback extends Posed<C> {
  private legs = new Legs({ bones: [['legA', 'footA', 'toeA'], ['legB', 'footB', 'toeB'], ['legC', 'footC', 'toeC'], ['legD', 'footD', 'toeD']], at: [[0.42, 0.38], [0.42, -0.42], [-0.42, -0.42], [-0.42, 0.38]], order: [0, 0.5, 0, 0.5], toe: 0.02, cycle: 0.85, duty: 0.55, kick: 0.03, knee: 0.09, pole: [1, 0.3, 0.5], slack: 0.13 });
  private left = 10; private rattle = new Spring(6, 0.16); private neck = new Spring(3.4, 0.3); private wag = new Spring(2.8, 0.22); private gone = new Uint8Array(10);
  constructor(seed: number, ctx: ViewCtx) { super('tileback', pack, SET, seed, ctx, 1.1, 3.6); }
  protected override give() { return 2.4; }
  /** A tile comes off as a piece of its own. */
  private shed(i: number, throwIt: boolean) {
    if (this.gone[i]) return; this.gone[i] = 1; const { physics, engine } = this.ctx, part = this.model.parts.find(p => p.name === 't' + i); if (!part || !throwIt || !physics) return; const bone = this.body.bone('t' + i), sc = this.scale, mesh = new THREE.Mesh(part.geo, this.body.mat); castLow(mesh); mesh.receiveShadow = true; mesh.applyMatrix4(bone.matrixWorld); engine.scene.add(mesh);
    v.copy(part.center).applyMatrix4(bone.matrixWorld); const dx = v.x - this.x, dz = v.z - this.z, l = Math.hypot(dx, dz) || 1, R = Math.random; physics.body(mesh, { shape: 'box', size: [part.size.x * sc, part.size.y * sc, part.size.z * sc], mass: 3, vel: [dx / l * (1.5 + R() * 2) + this.vx * 0.4, 3 + R() * 2.5, dz / l * (1.5 + R() * 2) + this.vz * 0.4], spin: [R() * 14 - 7, R() * 10 - 5, R() * 14 - 7], bounce: 0.3, life: 2 + R() * 1.5 });
  }
  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    this.pose(a, dt); const S = this.solver, id = S.id, m = a.move, go = this.legs.stride, ph = this.legs.phase * 6.2832, calm = this.clip === 'idle' ? 1 : 0.3, flip = this.g('flip'), on = flip > 0.05 && flip < 1.95 ? smooth(0, 0.5, Math.min(flip, 2 - flip)) : 0, wind = this.clip === 'bite' || this.clip === 'lob' ? smooth(0.3, 0.95, this.t) * (this.t < 1 ? 1 : 0) : 0;
    const left = (a as Actor & { ai?: Record<string, number> }).ai?.tiles ?? 10; while (this.left > left && this.left > 0) this.shed(GO[10 - this.left--]!, m.name !== 'lob');
    if (dt > 0) { this.rattle.step(this.az * 0.004 + this.recoilX.x * 0.3 + go * 0.06 * Math.sin(ph * 2), dt); this.neck.step(-this.turning * -0.07 - this.recoilZ.x * 0.3, dt); this.wag.step(-this.turning * 0.12 + 0.3 * go * Math.sin(ph), dt); if (this.legs.landed) this.rattle.v += 0.5; }
    const B = id.body!, kick = on * 0.06 * Math.sin(time * 13); S.p[B]!.set(wind * 0.008 * Math.sin(time * 80) + go * 0.025 * Math.sin(ph), this.g('y') + go * 0.018 * Math.cos(ph * 2) - this.squash.x * 0.025 + calm * 0.01 * Math.sin(time * 1.7 + this.phase), this.g('z'));
    euler(this.g('bp') + this.recoilX.x * 0.14 + go * 0.03 * Math.sin(ph * 2 + 1), go * 0.07 * Math.sin(ph), this.g('br') + flip * Math.PI + this.recoilZ.x * 0.2 + go * 0.05 * Math.sin(ph) + kick, S.q[B]!); S.s[B]!.set(1 + 0.012 * Math.sin(time * 1.7 + this.phase), 1, 1);
    S.turn(id.head!, this.g('hp') + calm * 0.05 * Math.sin(time * 1.1 + this.phase) + this.recoilX.x * 0.3 + go * 0.05 * Math.cos(ph * 2), this.g('ht') + this.neck.x + calm * 0.22 * Math.sin(time * 0.6 + this.phase), on * 0.3 * Math.sin(time * 9)); v.set(0, 0, this.g('hz')).applyQuaternion(S.q[B]!); S.p[id.head!]!.add(v);
    S.turn(id.jaw!, Math.max(-0.03, this.g('jaw') * 0.75 + 0.03 * calm * Math.sin(time * 2.3) + wind * 0.05 * Math.sin(time * 43)), 0, 0); S.turn(id.tail!, this.g('tail') * 0.9 + 0.08 * Math.sin(time * 1.9 + this.phase), this.wag.x + on * 0.5 * Math.sin(time * 11), 0);
    // Loose roofing: every tile answers a jolt a little late and a little differently.
    for (let i = 0; i < 10; i++) { const T = id['t' + i]!, [p, r] = SIT[i]!, u = this.g('up') * (0.75 + 0.25 * Math.sin(i * 2.4)), jit = (Math.abs(this.rattle.x) * 0.25 + wind * 0.07) * Math.sin(time * (31 + i * 3) + i * 2); S.turn(T, p + u * 0.75 + this.rattle.x * 0.16 * Math.cos(i) + jit, 0.05 * Math.sin(i * 7 + this.phase), r * (1 + 0.1 * u) + jit); S.p[T]!.y += u * 0.05; S.s[T]!.setScalar(this.gone[i] ? 0.001 : 1); }
    this.legs.update(this, a, dt, this.clip === 'walk', 1 + wind * 0.08);
    if (on > 0.02) for (const [i, n] of ['A', 'B', 'C', 'D'].entries()) { const q = Math.sin(time * 15 + i * 1.7) * on; S.turn(id['leg' + n]!, 0.5 * q, 0, 0.3 * q * (i < 2 ? 1 : -1)); S.turn(id['foot' + n]!, 0.7 * Math.abs(q), 0, 0); S.turn(id['toe' + n]!, 0, 0, 0); }
    const bare = left <= 0 ? 1 : 0; this.heat(a, HEAT, this.g('hot') * (1 + bare * 0.8) * (0.9 + 0.1 * Math.sin(time * 9 + this.phase)), clamp(wind * 0.3 + bare * 0.3));
  }
  protected override revive() { super.revive(); this.gone.fill(0); this.left = 10; }
  protected override late(a: Actor, _w: WorldView, dt: number) { if (dt > 0 && a.hitstop <= 0 && !this.broken && this.legs.landed && this.legs.stride > 0.5 && Math.random() < 0.3) this.ctx.vfx.burst('dust', this.x, 0.06, this.z, { count: 1, scale: 0.8, speed: 0.5 }); }
  point(n: string, out: THREE.Vector3) { return n === 'chest' ? this.at('body', 0, 0.2, 0, out) : this.at('head', 0, 0, 0.35, out); }
}
export const createTileback: CharacterFactory = (_d, seed, ctx) => new Tileback(seed, ctx);
