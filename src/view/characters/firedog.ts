// The Firedog in play: a fencer in kitchen iron. Shield foot first, poker low behind; each of its three blows ends where the next
// one starts, so the pause between them is a held pose and never a reset.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/firedog.ts';
import { Legs, Posed, type PoseSet } from './posed.ts';
import { clip, euler, smooth, Spring, type Clip, type Key } from './rig.ts';

// h*: hips shift, pitch, turn; c*: chest pitch, turn, roll; n*: head pitch, turn; jaw. r*: right fist from the chest, wp/wy: poker pitch
// (0 up, 1.57 level ahead) and turn; l*: left fist, dp/dy: andiron pitch and turn. sl: left foot forward (right foot goes back). hot: fire.
const CH = ['hy', 'hz', 'hp', 'ht', 'cp', 'ct', 'cr', 'np', 'nt', 'jaw', 'rx', 'ry', 'rz', 'wp', 'wy', 'lx', 'ly', 'lz', 'dp', 'dy', 'sl', 'hot'] as const; type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { cp: 0.06, np: 0.05, jaw: 0.05, rx: -0.5, ry: 0.0, rz: 0.2, wp: 0.75, wy: -0.25, lx: 0.42, ly: 0.08, lz: 0.32, dp: 0.05, dy: 0.25, sl: 0.08, hot: 0.8 }, pose = (k: Key<C>[]): Clip => clip(CH, REST, k);
const READY: Partial<Record<C, number>> = { hy: -0.09, hp: 0.04, ht: -0.35, cp: 0.12, ct: -0.15, np: 0.02, nt: 0.45, rx: -0.5, ry: 0.22, rz: -0.12, wp: -0.35, wy: 0.3, lx: 0.24, ly: 0.2, lz: 0.5, dp: -0.05, dy: 0.45, sl: 0.24, hot: 1.3 };
const LEFT: Partial<Record<C, number>> = { hy: -0.12, hz: 0.1, hp: 0.12, ht: 0.35, ct: 0.6, cp: 0.12, cr: 0.05, nt: -0.7, rx: 0.3, ry: 0.12, rz: 0.46, wp: 1.45, wy: 0.6, lx: 0.5, ly: 0.0, lz: 0.0, dy: 0.9, sl: -0.2, hot: 1.6 }, RIGHT: Partial<Record<C, number>> = { hy: -0.11, hz: 0.1, hp: 0.12, ht: -0.35, ct: -0.6, cr: -0.05, nt: 0.7, rx: -0.6, ry: 0.14, rz: 0.3, wp: 1.45, wy: -0.65, lx: 0.32, ly: 0.12, lz: 0.4, dy: 0.2, sl: 0.24, hot: 1.8 };
const SET: PoseSet<C> = { ch: CH, still: ['idle', 'walk', 'ready'], arrive: 'rise', fade: { idle: 0.25, walk: 0.22, ready: 0.2, cutA: 0.1, cutB: 0.05, cutC: 0.05, answer: 0.05, stagger: 0.05 }, clips: {
  idle: pose([{ t: 0 }]), walk: pose([{ t: 0, hy: -0.04, cp: 0.12, wp: 0.95, sl: 0 }]), ready: pose([{ t: 0, ...READY }]),
  cutA: pose([{ t: 0, ...READY }, { t: 0.55, e: 'io', hy: -0.14, hz: -0.1, hp: -0.04, ht: -0.5, ct: -0.65, cp: 0.02, nt: 0.95, jaw: 0.3, rx: -0.55, ry: 0.42, rz: -0.22, wp: -0.75, wy: -0.7, lx: 0.3, ly: 0.12, lz: 0.42, hot: 2.4 }, { t: 0.86, e: 'o', hz: -0.13, ct: -0.75, wp: -0.9, hot: 3.2 }, { t: 1, e: 'ii', ...LEFT, wy: 0.1, jaw: 0.5, hot: 2.6 }, { t: 1.6, e: 'oo', ...LEFT, wy: 0.75, jaw: 0.1 }, { t: 3, e: 'io', ...LEFT, wy: 0.7, hot: 1.4 }]),
  cutB: pose([{ t: 0, ...LEFT, wy: 0.7 }, { t: 0.5, e: 'io', hy: -0.15, hz: 0.0, ht: 0.55, ct: 0.75, nt: -0.95, rx: 0.32, ry: 0.28, rz: 0.4, wp: 1.1, wy: 1.05, jaw: 0.3, sl: -0.1, hot: 2.4 }, { t: 0.88, e: 'o', ct: 0.85, wp: 0.9, hz: -0.05, hot: 3.2 }, { t: 1, e: 'ii', ...RIGHT, wy: -0.1, jaw: 0.5, hot: 2.6 }, { t: 1.6, e: 'oo', ...RIGHT, wy: -0.8, jaw: 0.1 }, { t: 3, e: 'io', ...RIGHT, hot: 1.4 }]),
  cutC: pose([{ t: 0, ...RIGHT }, { t: 0.5, e: 'io', hy: 0.0, hz: -0.14, hp: -0.14, ht: -0.1, ct: -0.2, cp: -0.2, nt: 0.2, np: 0.2, rx: -0.22, ry: 0.86, rz: 0.02, wp: -0.7, wy: 0, lx: 0.36, ly: 0.3, lz: 0.4, dy: 0.3, jaw: 0.6, sl: 0.1, hot: 3 }, { t: 0.86, e: 'o', hy: 0.03, hz: -0.17, cp: -0.27, wp: -0.95, hot: 4 }, { t: 1, e: 'ii', hy: -0.24, hz: 0.2, hp: 0.35, ht: 0.05, ct: 0.15, cp: 0.4, np: -0.35, rx: -0.1, ry: -0.02, rz: 0.56, wp: 1.45, wy: 0.05, lx: 0.5, ly: 0.05, lz: 0.1, jaw: 0.1, sl: 0.3, hot: 3 }, { t: 2.1, e: 'o', hy: -0.22, hp: 0.38, cp: 0.42, hot: 1.0 }, { t: 2.55, e: 'io', hy: -0.14, hp: 0.2, cp: 0.25, wp: 1.6, hot: 0.7 }, { t: 3, e: 'io', ...REST, hy: 0, hz: 0, hp: 0, ht: 0, ct: 0, nt: 0 }]),
  // The iron rings, the poker is already drawn back.
  answer: pose([{ t: 0, ...READY, hz: -0.1, cp: 0.0, lx: 0.15, ly: 0.3, lz: 0.42 }, { t: 0.45, e: 'o', hy: -0.16, hz: -0.16, ht: -0.7, ct: -0.6, nt: 1.2, rx: -0.42, ry: 0.2, rz: -0.32, wp: 1.5, wy: 1.25, lx: 0.36, ly: 0.18, lz: 0.42, dy: 0.7, jaw: 0.4, hot: 2.8 }, { t: 0.85, e: 'o', hz: -0.2, ct: -0.7, rz: -0.38, hot: 3.8 }, { t: 1, e: 'ii', hy: -0.2, hz: 0.24, hp: 0.2, ht: 0.45, ct: 0.4, cp: 0.15, nt: -0.7, rx: -0.12, ry: 0.28, rz: 0.6, wp: 1.55, wy: -0.8, lx: 0.5, ly: 0.05, lz: -0.2, sl: -0.34, jaw: 0.1, hot: 3 }, { t: 2.1, e: 'o', hy: -0.21, hz: 0.26, rz: 0.56, hot: 1 }, { t: 2.6, e: 'io', wy: -0.2, hy: -0.12, hp: 0.12, ht: 0.1, ct: 0.1, nt: 0, rz: 0.3 }, { t: 3, e: 'io', ...REST, hy: 0, hz: 0, hp: 0, ht: 0, ct: 0, sl: 0 }]),
  stagger: pose([{ t: 0 }, { t: 0.35, e: 'oo', hy: -0.05, hz: -0.22, hp: -0.25, cp: -0.35, ct: 0.3, cr: 0.2, np: -0.4, jaw: 0.8, rx: -0.6, ry: 0.35, rz: -0.05, wp: -0.2, wy: -1.2, lx: 0.6, ly: 0.35, lz: 0.05, dp: -0.4, sl: -0.2, hot: 0.4 }, { t: 1.2, e: 'io', hy: -0.24, hp: 0.25, cp: 0.4, cr: -0.12, np: 0.4, jaw: 0.3, rx: -0.42, ry: -0.05, rz: 0.4, wp: 2.0, wy: 0, lx: 0.4, ly: -0.05, lz: 0.3, dp: 0.15 }, { t: 2.2, e: 'io', hy: -0.18, cr: 0.06, ct: -0.1 }, { t: 3, e: 'io', ...REST, hy: 0, hz: 0, hp: 0, ct: 0, cr: 0 }]),
  // An andiron by a cold hearth, kneeling behind its twin. Then the fire catches.
  rise: pose([{ t: 0, hy: -0.42, hp: 0.3, cp: 0.45, np: 0.6, rx: -0.4, ry: -0.05, rz: 0.36, wp: 0.1, wy: 0, lx: 0.16, ly: 0.0, lz: 0.5, dp: -0.3, sl: 0.3, hot: 0 }, { t: 1.4, e: 'io', hot: 0.6, np: 0.5 }, { t: 2.3, e: 'io', hy: 0.02, hp: -0.04, cp: -0.12, np: -0.3, jaw: 0.6, hot: 2.4 }, { t: 3, e: 'io', ...REST, hy: 0, hp: 0, sl: 0 }]),
} };
const HEAT = new THREE.Color(1, 0.25, 0.03), v = new THREE.Vector3(), pole = new THREE.Vector3(), Q = new THREE.Quaternion(), reach = [0, 0], a1 = new THREE.Vector3(), a2 = new THREE.Vector3();
class Firedog extends Posed<C> {
  private legs = new Legs({ bones: [['thighL', 'shinL', 'toeL'], ['thighR', 'shinR', 'toeR']], at: [[0.21, 0], [-0.21, 0]], order: [0, 0.5], toe: 0.055, cycle: 1.55, duty: 0.45, kick: 0.06, knee: 0.12, pole: [0.3, 0, 1], slack: 0.17 });
  private lagP = new Spring(3.4, 0.35); private lagY = new Spring(3.2, 0.35); private wag = new Spring(2.6, 0.18); private clang = new Spring(7, 0.2); private last = 0; private spit = 0;
  constructor(seed: number, ctx: ViewCtx) { super('firedog', pack, SET, seed, ctx, 2.05, 3.4); }
  protected override give() { return 2.6; }
  protected override pieces = 11;
  private arm(s: 'L' | 'R', x: number, y: number, z: number) { const S = this.solver, id = S.id, ch = id.chest!; v.set(x, y + 0.36, z).applyQuaternion(S.q[ch]!).add(S.p[ch]!); pole.set(s === 'L' ? 0.8 : -0.8, -0.75, -0.5).applyQuaternion(S.q[ch]!); S.limb(id['up' + s]!, id['fore' + s]!, id['hand' + s]!, v, pole, -1); }
  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    this.pose(a, dt); const S = this.solver, id = S.id, g = (c: C) => this.g(c), go = this.legs.stride, ph = this.legs.phase * 6.2832, still = this.clip === 'idle' || this.clip === 'ready' ? 1 : 0.35, br = Math.sin(time * 1.9 + this.phase), wind = this.clip.startsWith('cut') || this.clip === 'answer' ? smooth(0.4, 0.95, this.t) * (this.t < 1 ? 1 : 0) : 0;
    if (this.clip === 'answer' && this.last !== a.move.n) { this.last = a.move.n; this.clang.v = 9; } // the blow it just turned still rings in its arm
    if (dt > 0) { this.lagP.step(-this.az * 0.006 + this.recoilX.x * 0.25, dt); this.lagY.step(-this.turning * 0.05 + this.recoilZ.x * 0.2, dt); this.wag.step(-this.turning * 0.1 + go * 0.25 * Math.sin(ph), dt); this.clang.step(0, dt); }
    const H = id.hips!, ch = id.chest!; S.p[H]!.set(go * 0.03 * Math.sin(ph) + wind * 0.006 * Math.sin(time * 77), 0.9 + g('hy') + go * 0.025 * Math.cos(ph * 2) - this.squash.x * 0.03 + still * 0.008 * br, g('hz')); euler(g('hp') + this.recoilX.x * 0.12, g('ht') + go * 0.1 * Math.cos(ph), go * 0.05 * Math.sin(ph) + this.recoilZ.x * 0.12, S.q[H]!);
    S.turn(ch, g('cp') + this.recoilX.x * 0.2 + still * 0.02 * br, g('ct') - go * 0.16 * Math.cos(ph) + this.lagY.x * 0.4, g('cr') + this.recoilZ.x * 0.2);
    S.turn(id.head!, g('np') + this.lagP.x + still * 0.04 * Math.sin(time * 0.9 + this.phase), g('nt') + this.lagY.x + (this.clip === 'idle' ? 0.2 * Math.sin(time * 0.55 + this.phase) : 0), this.clip === 'ready' ? 0.08 * Math.sin(time * 0.8 + this.phase) : 0); S.turn(id.jaw!, g('jaw') * 0.8 + wind * 0.05 * Math.sin(time * 50) + 0.02 * br, 0, 0); S.turn(id.tail!, 0.12 * br - wind * 0.3, this.wag.x, 0);
    const swing = go * 0.1 * Math.sin(ph), ring = this.clang.x; this.arm('R', g('rx'), g('ry') + still * 0.012 * br, g('rz') + swing); this.arm('L', g('lx'), g('ly') + still * 0.01 * br + ring * 0.05, g('lz') - swing * 0.6 - Math.abs(ring) * 0.08);
    // Both irons are aimed from the chest, not from the wrist.
    S.joint(id.poker!); S.q[id.poker!]!.copy(S.q[ch]!).multiply(euler(g('wp') + this.lagP.x * 0.5 + wind * 0.02 * Math.sin(time * 61), g('wy'), 0, Q)); S.joint(id.dog!); S.q[id.dog!]!.copy(S.q[ch]!).multiply(euler(g('dp') - this.lagP.x * 0.4 + ring * 0.25, g('dy') + ring * 0.2 * Math.sin(time * 40), 0.05 * swing, Q));
    reach[0] = g('sl') * (1 - go); reach[1] = -g('sl') * (1 - go); this.legs.update(this, a, dt, this.clip === 'walk' || this.clip === 'ready', 1 + 0.15 * still, reach);
    this.heat(a, HEAT, g('hot') * (0.9 + 0.1 * Math.sin(time * 10 + this.phase)), wind * 0.3);
  }
  protected override late(a: Actor, _w: WorldView, dt: number) {
    if (dt <= 0 || a.hitstop > 0 || this.arriving || this.broken) return; const cut = this.clip.startsWith('cut') || this.clip === 'answer', fast = cut && this.t > 0.86 && this.t < 1.5; this.spit += dt * (fast ? 90 : cut && this.t < 1 ? 16 : 3); if (this.spit < 1) return; this.spit = 0;
    const k = Math.random(); this.at('poker', 0, 0.8 + 0.4 * k, 0.03, a1); this.at('poker', 0, 1.4, 0, a2).sub(a1).normalize(); this.ctx.vfx.burst('ember', a1.x, a1.y, a1.z, { nx: fast ? a2.x : 0, ny: 0.6, nz: fast ? a2.z : 0, count: fast ? 2 : 1, scale: fast ? 0.8 : 0.45, speed: fast ? 1.5 : 0.4 });
  }
  point(n: string, out: THREE.Vector3) { return n === 'weaponTip' ? this.at('poker', 0, 1.2, 0, out) : n === 'weaponBase' ? this.at('poker', 0, 0.2, 0, out) : n === 'hand' ? this.at('handR', 0, 0, 0, out) : n === 'head' ? this.at('head', 0, 0.1, 0, out) : this.at('chest', 0, 0.2, 0, out); }
}
export const createFiredog: CharacterFactory = (_d, seed, ctx) => new Firedog(seed, ctx);
