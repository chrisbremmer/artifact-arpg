// The Conewarden in play. It glides, it points, the floor obeys. Its cones tell how much it has left: upright, leaning, folded over.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/conewarden.ts';
import { Posed, type PoseSet } from './posed.ts';
import { clip, euler, smooth, Spring, type Clip, type Key } from './rig.ts';

// y, z, p: robe height, shift, pitch; cp: shoulders; bend: how far the cones have folded (1 = tip hanging); hx, hy, hz: hands, mirrored, from
// the shoulders; hp: hands' pitch; one: right hand ahead of the left; hot: fire.
const CH = ['y', 'z', 'p', 'cp', 'cr', 'bend', 'hx', 'hy', 'hz', 'hp', 'one', 'hot'] as const; type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { hx: 0.24, hy: -0.24, hz: 0.34, hp: -0.3, hot: 0.9 }, pose = (k: Key<C>[]): Clip => clip(CH, REST, k);
const SET: PoseSet<C> = { ch: CH, still: ['idle', 'glide'], arrive: 'rise', fade: { idle: 0.25, glide: 0.25, mark: 0.1, push: 0.08, bend: 0.12, stagger: 0.05 }, clips: {
  idle: pose([{ t: 0 }]), glide: pose([{ t: 0, p: 0.07, cp: 0.04 }]),
  // Both hands lift, as if the floor were a cloth to be shaken; then down.
  mark: pose([{ t: 0 }, { t: 0.6, e: 'io', y: 0.05, z: -0.06, p: -0.06, cp: -0.12, hx: 0.5, hy: 0.42, hz: 0.18, hp: -2.2, hot: 2.4 }, { t: 0.86, e: 'o', y: 0.07, z: -0.08, cp: -0.18, hy: 0.5, hp: -2.5, hot: 3.4 }, { t: 1, e: 'ii', y: -0.03, z: 0.07, p: 0.08, cp: 0.2, hx: 0.36, hy: -0.12, hz: 0.52, hp: -0.9, one: 0.1, hot: 3 }, { t: 2.1, e: 'o', hy: -0.1, hz: 0.5, hot: 2.2 }, { t: 3, e: 'io', ...REST, y: 0, z: 0, p: 0, cp: 0, one: 0 }]),
  push: pose([{ t: 0 }, { t: 0.6, e: 'o', y: -0.05, cp: 0.22, hx: 0.05, hy: -0.12, hz: 0.24, hp: -0.8, hot: 2.4 }, { t: 0.86, e: 'o', y: -0.07, cp: 0.27, hot: 3.4 }, { t: 1, e: 'ii', y: 0.1, cp: -0.15, hx: 0.62, hy: 0.0, hz: 0.12, hp: -1.4, hot: 3 }, { t: 1.9, e: 'o', y: 0.02 }, { t: 3, e: 'io', ...REST, y: 0, cp: 0 }]),
  bend: pose([{ t: 0 }, { t: 0.45, e: 'io', y: -0.05, p: 0.1, cp: 0.25, bend: 1, hx: 0.3, hy: -0.42, hz: 0.1, hp: 0, hot: 1.8 }, { t: 0.65, e: 'io', bend: 0.88 }, { t: 0.85, e: 'io', bend: 1 }, { t: 2.2, e: 'io', y: -0.07, cp: 0.3, bend: 0.97, hot: 0.4 }, { t: 2.75, e: 'io', cp: -0.1, bend: -0.12, y: 0.03, hot: 1.3 }, { t: 3, e: 'io', ...REST, y: 0, p: 0, cp: 0, bend: 0 }]),
  stagger: pose([{ t: 0 }, { t: 0.4, e: 'oo', z: -0.2, p: -0.22, cp: -0.35, cr: 0.15, bend: -0.35, hx: 0.55, hy: 0.15, hz: 0.1, hp: -1.2, hot: 0.4 }, { t: 1.3, e: 'io', z: -0.05, p: 0.12, cp: 0.25, cr: -0.12, bend: 0.4, hx: 0.3, hy: -0.35 }, { t: 2.2, e: 'io', cr: 0.05, bend: -0.05 }, { t: 3, e: 'io', ...REST, z: 0, p: 0, cp: 0, cr: 0, bend: 0 }]),
  // A pat of cones on the floor; the robe grows under it.
  rise: pose([{ t: 0, y: -0.86, hx: 0.1, hy: -0.4, hz: 0.1, hot: 0 }, { t: 1, e: 'io', y: -0.8, hot: 0.6 }, { t: 2.4, e: 'io', y: 0.05, cp: -0.1, hy: 0.1, hx: 0.4, hp: -1.4, hot: 2 }, { t: 3, e: 'io', ...REST, y: 0, cp: 0 }]),
} };
const HEAT = new THREE.Color(1, 0.28, 0.035), v = new THREE.Vector3(), pole = new THREE.Vector3(), Q = new THREE.Quaternion();
class Conewarden extends Posed<C> {
  private sway = new Spring(1.7, 0.28); private swing = new Spring(1.7, 0.28); private tip = new Spring(3.4, 0.16); private tipZ = new Spring(3.4, 0.16); private lean = new Spring(1.2, 0.6); private smoke = 0;
  constructor(seed: number, ctx: ViewCtx) { super('conewarden', pack, SET, seed, ctx, 2.2, 3.4); }
  protected override give() { return 3.4; }
  protected override pieces = 10;
  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    this.pose(a, dt); const S = this.solver, id = S.id, g = (c: C) => this.g(c), br = Math.sin(time * 1.5 + this.phase), cast = this.clip === 'mark' || this.clip === 'push', wind = cast ? smooth(0.3, 0.95, this.t) * (this.t < 1 ? 1 : 0) : 0, tire = (a as Actor & { ai?: Record<string, number> }).ai?.tire ?? 0;
    if (dt > 0) { this.sway.step(this.lz * 0.055 + this.recoilX.x * 0.12, dt); this.swing.step(-this.lx * 0.055 + this.recoilZ.x * 0.12, dt); this.tip.step(-this.az * 0.005 + this.recoilX.x * 0.35, dt); this.tipZ.step(this.ax * 0.005 + this.recoilZ.x * 0.35, dt); this.lean.step(this.clip === 'bend' ? 0 : tire * 0.11, dt); }
    // The hem drags: the robe leans into the way it goes, and the chest rights itself above it.
    const R = id.robe!, rise = g('y'), low = Math.max(0, -rise - 0.1); S.p[R]!.set(wind * 0.006 * Math.sin(time * 71), 0.5 + Math.max(rise, -0.1) + 0.012 * br, g('z')); const flat = 1 - low * 1.1; S.p[R]!.y = 0.5 * flat + Math.max(rise, -0.1) + 0.012 * br;
    euler(g('p') + this.sway.x + 0.015 * Math.sin(time * 2.3 + this.phase), 0.05 * Math.sin(time * 0.9 + this.phase), this.swing.x + 0.02 * Math.sin(time * 1.7 + this.phase), S.q[R]!); S.s[R]!.set(1 + low * 0.25 + 0.012 * br, flat, 1 + low * 0.25 + 0.012 * br);
    const ch = id.chest!; S.turn(ch, g('cp') - this.sway.x * 0.7 + 0.02 * br, 0.06 * Math.sin(time * 0.7 + this.phase), g('cr') - this.swing.x * 0.6);
    // Each length takes a share, more towards the tip, so that they curl and do not hinge.
    const b = g('bend') + this.lean.x, t = this.tip.x, tz = this.tipZ.x, q = wind * 0.02 * Math.sin(time * 47); S.turn(id.mA!, b * 0.16 + t * 0.3, 0.1 * Math.sin(time * 0.8 + this.phase), tz * 0.3); S.turn(id.mB!, b * 1.0 + t * 0.5 + q, 0, tz * 0.5 + b * 0.1); S.turn(id.mC!, b * 1.35 + t * 0.8 + q, 0, tz * 0.8 + b * 0.12);
    S.turn(id.lA!, b * 0.3 + t * 0.3, 0.2, -0.05 - b * 0.35 + tz * 0.4); S.turn(id.lB!, b * 1.15 + t * 0.8 - q, 0, -b * 0.7 + tz * 0.7); S.turn(id.rA!, b * 0.22 + t * 0.3, -0.2, 0.05 + b * 0.4 + tz * 0.4); S.turn(id.rB!, b * 1.3 + t * 0.8 + q, 0, b * 0.6 + tz * 0.7);
    for (const s of [1, -1] as const) {
      const n = s > 0 ? 'L' : 'R', lead = s < 0 ? g('one') : 0, idle = cast ? 0 : 0.02 * Math.sin(time * 1.3 + this.phase + s); v.set(s * (0.2 + g('hx')), g('hy') + idle - this.sway.x * 0.1, g('hz') + lead).applyQuaternion(S.q[ch]!).add(S.p[ch]!); pole.set(s * 1, -0.6, -0.5).applyQuaternion(S.q[ch]!); S.limb(id['up' + n]!, id['fore' + n]!, id['hand' + n]!, v, pole, -1);
      S.q[id['hand' + n]!]!.copy(S.q[ch]!).multiply(euler(g('hp') + wind * 0.08 * Math.sin(time * 23 + s), 0, s * 0.15 + 0.06 * Math.sin(time * 1.9 + s), Q));
    }
    this.heat(a, HEAT, g('hot') * (0.88 + 0.12 * Math.sin(time * 9 + this.phase)), Math.max(wind * 0.3, this.clip === 'bend' ? 0.45 * (1 - smooth(1.5, 2.9, this.t)) : tire * 0.1));
  }
  protected override late(a: Actor, _w: WorldView, dt: number) {
    if (dt <= 0 || a.hitstop > 0 || this.arriving || this.broken) return; const bent = this.clip === 'bend'; this.smoke += dt * (bent ? 9 : this.sp > 0.5 ? 3 : 0.6); if (this.smoke < 1) return; this.smoke = 0; const { vfx } = this.ctx;
    if (bent) { this.at('mC', 0, 0.3, 0, v); vfx.burst('smoke', v.x, v.y, v.z, { count: 1, scale: 0.6, speed: 0.6 }); } else vfx.burst('dust', this.x + (Math.random() - 0.5) * 0.7, 0.06, this.z + (Math.random() - 0.5) * 0.7, { count: 1, scale: 0.7, speed: 0.3 });
  }
  point(n: string, out: THREE.Vector3) { return n === 'head' ? this.at('mA', 0, 0.25, 0.1, out) : n === 'hand' ? this.at('handR', 0, -0.1, 0, out) : this.at('chest', 0, 0, 0, out); }
}
export const createConewarden: CharacterFactory = (_d, seed, ctx) => new Conewarden(seed, ctx);
