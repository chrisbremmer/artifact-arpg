// The Platter in play. On its feet it hides behind its own face; for a run it turns edge-on, tucks its limbs in and becomes a wheel.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/platter.ts';
import { Legs, Posed, type PoseSet } from './posed.ts';
import { clip, euler, smooth, Spring, wrap, type Clip, type Key } from './rig.ts';

// y: hub height; tilt: top of the dish leans back; edge: 0 faces the hero .. 1 turned sideways as a wheel; tuck: limbs in; lie: 1 flat on its back.
const CH = ['y', 'z', 'tilt', 'roll', 'edge', 'tuck', 'lie', 'hot', 'eye'] as const; type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { y: 0.88, tilt: -0.24, hot: 0.8, eye: 1 }, pose = (k: Key<C>[]): Clip => clip(CH, REST, k), WHEEL: Partial<Record<C, number>> = { y: 0.82, tilt: 0, edge: 1, tuck: 1, hot: 2.6 };
const SET: PoseSet<C> = { ch: CH, still: ['idle', 'walk', 'roll'], arrive: 'rise', fade: { idle: 0.2, walk: 0.2, spin: 0.08, roll: 0.05, bounce: 0.06, flat: 0.04, stagger: 0.05 }, clips: {
  idle: pose([{ t: 0 }]), walk: pose([{ t: 0, tilt: -0.18, y: 0.86 }]),
  spin: pose([{ t: 0 }, { t: 0.5, e: 'o', y: 0.66, z: -0.1, tilt: -0.42, hot: 1.4 }, { t: 1.1, e: 'back', ...WHEEL, y: 1.12, hot: 2 }, { t: 1.5, e: 'i', y: 0.81 }, { t: 3, e: 'io', ...WHEEL, z: -0.18, hot: 3.6 }]),
  roll: pose([{ t: 0, ...WHEEL }]),
  bounce: pose([{ t: 0, ...WHEEL }, { t: 0.9, e: 'o', y: 1.2, roll: 0.3, hot: 1.8 }, { t: 1.7, e: 'i', y: 0.81, roll: 0 }, { t: 3, e: 'io', z: -0.16, hot: 3.6 }]),
  // Rings round and round on its rim like a dropped coin until it lies still, then heaves itself up.
  flat: pose([{ t: 0, ...WHEEL }, { t: 0.35, e: 'o', y: 0.62, edge: 0, tuck: 0.6, lie: 0.55, hot: 0.6, eye: 0.2 }, { t: 0.9, e: 'io', y: 0.3, lie: 0.95 }, { t: 2.35, e: 'l', y: 0.27, lie: 1, tuck: 0.2, eye: 0.3 }, { t: 2.65, e: 'io', y: 0.55, lie: 0.5, hot: 1 }, { t: 3, e: 'back', ...REST, edge: 0, tuck: 0, lie: 0 }]),
  stagger: pose([{ t: 0 }, { t: 0.4, e: 'oo', y: 0.84, z: -0.2, tilt: -0.75, roll: 0.3, hot: 0.3, eye: 0.3 }, { t: 1.3, e: 'io', tilt: 0.2, roll: -0.22, y: 0.76 }, { t: 2.2, e: 'io', roll: 0.1, tilt: -0.3 }, { t: 3, e: 'io', ...REST, roll: 0, z: 0 }]),
  rise: pose([{ t: 0, y: 0.12, lie: 1, tuck: 1, hot: 0, eye: 0 }, { t: 1.3, e: 'io', y: 0.26, hot: 0.4 }, { t: 2.3, e: 'back', y: 1.02, lie: 0, tuck: 0.2, tilt: -0.1, eye: 1.2, hot: 1.6 }, { t: 3, e: 'io', ...REST, tuck: 0 }]),
} };
const HEAT = new THREE.Color(1, 0.26, 0.035), Q = new THREE.Quaternion(), P = new THREE.Quaternion();
class Platter extends Posed<C> {
  private legs = new Legs({ bones: [['thighL', 'shinL', 'toeL'], ['thighR', 'shinR', 'toeR']], at: [[0.2, -0.12], [-0.2, -0.12]], order: [0, 0.5], toe: 0.05, cycle: 1.0, duty: 0.4, kick: 0.05, knee: 0.1, pole: [0.4, 0, 1], slack: 0.12 });
  private wheel = 0; private rate = 0; private lean = new Spring(3, 0.25); private nod = new Spring(3, 0.25); private spit = 0;
  constructor(seed: number, ctx: ViewCtx) { super('platter', pack, SET, seed, ctx, 1.7, 3.6); this.wheel = seed % 6; }
  protected override give() { return 4; }
  protected override splitChance(p: { name: string }) { return p.name === 'plate' ? 1 : 0.4; }
  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    this.pose(a, dt); const S = this.solver, id = S.id, m = a.move, go = this.legs.stride, ph = this.legs.phase * 6.2832, tuck = this.g('tuck'), edge = this.g('edge'), lie = this.g('lie'), calm = this.clip === 'idle' ? 1 : 0, wind = this.clip === 'spin' ? smooth(1, 3, this.t) : this.clip === 'bounce' ? smooth(0.5, 3, this.t) : 0, coin = this.clip === 'flat' ? Math.max(0, 1 - Math.max(0, m.t - 0.15) / 1.25) : 0;
    // The wheel turns as fast as the ground passes, plus a burnout while it winds up.
    if (dt > 0) { const want = m.name === 'roll' ? this.sp / 0.8 : 24 * wind; this.rate += (want - this.rate) * Math.min(1, dt * (edge > 0.5 ? 18 : 5)); if (edge > 0.3) this.wheel += this.rate * dt; else this.wheel += wrap(-this.wheel) * Math.min(1, dt * 6); this.lean.step(this.ax * 0.01 + this.recoilZ.x * 0.3, dt); this.nod.step(-this.az * 0.008, dt); }
    const H = id.hub!, shake = wind * 0.014 * Math.sin(time * 90), wob = coin * (0.16 + 0.4 * coin); S.p[H]!.set(shake - go * 0.04 * Math.sin(ph), this.g('y') + calm * 0.012 * Math.sin(time * 2.2 + this.phase) + go * 0.03 * Math.abs(Math.sin(ph)) - this.squash.x * 0.03 + wob * 0.35, this.g('z'));
    euler(0, edge * 1.5708, 0, Q); euler(this.g('tilt') - lie * 1.45 + this.recoilX.x * 0.3 + this.nod.x * (1 - edge) + wob * Math.sin(m.t * 26), go * 0.1 * Math.cos(ph), this.g('roll') + this.recoilZ.x * 0.25 + go * 0.09 * Math.sin(ph) + wob * Math.cos(m.t * 26), P);
    // Turned edge-on, leaning means tipping about the direction of travel.
    S.q[H]!.copy(euler(edge * this.nod.x * 0.2, 0, edge * (this.lean.x * 0.6 + 0.05 * Math.sin(time * 8)), S.q[H]!)).multiply(Q).multiply(P);
    const spin = edge > 0.02 || Math.abs(wrap(this.wheel)) > 0.01 ? -this.wheel : 0; S.turn(id.plate!, 0, 0, spin + calm * 0.05 * Math.sin(time * 0.8 + this.phase));
    S.turn(id.eye!, 0.06 * Math.sin(time * 1.3 + this.phase) * calm, 0.12 * Math.sin(time * 0.9 + this.phase * 2) * calm, 0.12 * this.recoilZ.x); const e = 0.82 + 0.18 * this.g('eye'), blink = calm * smooth(0.985, 1, Math.sin(time * 0.9 + this.phase)); S.s[id.eye!]!.set(e, e * (1 - 0.6 * blink), e);
    S.turn(id.pack!, this.nod.x * 0.4 + calm * 0.03 * Math.sin(time * 2.2 + this.phase), 0, 0);
    for (const s of [1, -1] as const) { const A = id[s > 0 ? 'armL' : 'armR']!; S.turn(A, 0, s * tuck * 0.35, tuck * spin + s * (0.12 * Math.sin(time * 1.1 + this.phase + s) * calm)); S.s[A]!.setScalar(1 - 0.24 * tuck); }
    this.legs.update(this, a, dt, this.clip === 'walk', 1); const L = 1 - tuck;
    if (tuck > 0.01 || lie > 0.01) for (const s of ['L', 'R'] as const) { // folded up under the dish
      const T = id['thigh' + s]!, k = Math.max(tuck, lie), kick = lie * coin * 0.5 * Math.sin(time * 21 + (s === 'L' ? 0 : 3)); S.turn(T, -1.2 * k + kick, 0, 0); S.turn(id['shin' + s]!, 1.9 * k, 0, 0); S.turn(id['toe' + s]!, 0, 0, 0); const z = Math.max(0.04, 0.55 + 0.45 * L); S.s[T]!.setScalar(z); S.s[id['shin' + s]!]!.setScalar(z); S.s[id['toe' + s]!]!.setScalar(z);
    } else for (const s of ['L', 'R'] as const) for (const b of ['thigh', 'shin', 'toe']) S.s[id[b + s]!]!.setScalar(1);
    this.heat(a, HEAT, this.g('hot') * (0.9 + 0.1 * Math.sin(time * 11 + this.phase)), wind * 0.4 + (m.name === 'roll' ? 0.35 : 0));
  }
  protected override late(a: Actor, _w: WorldView, dt: number) {
    if (dt <= 0 || a.hitstop > 0 || this.arriving || this.broken) return; const n = a.move.name, on = n === 'roll' || ((n === 'spin' || n === 'bounce') && this.rate > 6); this.spit += dt * (on ? 30 : 0); if (this.spit < 1) return; this.spit = 0; const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    this.ctx.vfx.burst('spark', this.x - s * 0.1, 0.06, this.z - c * 0.1, { nx: -s, ny: 0.7, nz: -c, count: 4, speed: 0.7 }); if (Math.random() < 0.5) this.ctx.vfx.burst('dust', this.x - s * 0.3, 0.08, this.z - c * 0.3, { nx: -s, nz: -c, count: 1, scale: 0.9 });
  }
  point(_n: string, out: THREE.Vector3) { return this.at('hub', 0, 0, 0.1, out); }
}
export const createPlatter: CharacterFactory = (_d, seed, ctx) => new Platter(seed, ctx);
