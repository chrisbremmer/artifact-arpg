// The Stoker in play. Its whole body is the warning: the top board gapes like a jaw as it breathes in, fire showing between the folds,
// and claps shut behind the jet.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/stoker.ts';
import { WEDGE } from '../../sim/enemies/stoker.ts';
import { Legs, Posed, type PoseSet } from './posed.ts';
import { clip, euler, smooth, Spring, type Clip, type Key } from './rig.ts';

// b*: body shift, pitch, turn, roll; open: angle between the boards; noz: nozzle pitch; hot: fire; wide: stance.
const CH = ['by', 'bz', 'bp', 'bt', 'br', 'open', 'noz', 'hot', 'wide', 'len'] as const; type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { bp: -0.04, open: 0.34, noz: 0.12, hot: 0.75, wide: 1, len: 1 }, pose = (k: Key<C>[]): Clip => clip(CH, REST, k);
const SET: PoseSet<C> = { ch: CH, still: ['idle', 'walk'], arrive: 'rise', fade: { walk: 0.2, idle: 0.2, breathe: 0.12, blow: 0.05, stagger: 0.05, sag: 0.05, stamp: 0.08 }, clips: {
  idle: pose([{ t: 0 }]), walk: pose([{ t: 0, bp: 0.03, by: -0.02 }]),
  // One small puff out, then a long draught: rocks back onto its heels with the board standing open, and holds it.
  breathe: pose([{ t: 0 }, { t: 0.35, e: 'o', by: -0.1, bz: 0.06, bp: 0.12, open: 0.12, noz: 0.3, hot: 0.6 }, { t: 1.9, e: 'io', by: 0.03, bz: -0.13, bp: -0.22, open: 1.02, noz: -0.18, hot: 2.6, wide: 1.15, len: 0.86 }, { t: 3, e: 'o', by: 0.0, bz: -0.18, bp: -0.27, open: 1.16, noz: -0.22, hot: 3.8, wide: 1.2, len: 0.82 }]),
  blow: pose([{ t: 0, by: 0, bz: -0.18, bp: -0.27, open: 1.16, noz: -0.2, hot: 3.8, wide: 1.2, len: 0.82 }, { t: 0.2, e: 'oo', by: -0.13, bz: 0.12, bp: 0.13, open: 0.8, noz: -0.02, hot: 4.4, wide: 1.25, len: 1.1 }, { t: 2.15, e: 'l', by: -0.15, bz: 0.02, bp: 0.12, open: 0.05, noz: -0.02, hot: 2.4, len: 1.05 }, { t: 2.45, e: 'o', by: -0.17, open: 0.02, noz: 0.4, hot: 0.4, len: 1 }, { t: 3, e: 'io', ...REST, by: 0, bz: 0 }]),
  stagger: pose([{ t: 0 }, { t: 0.4, e: 'oo', by: -0.04, bz: -0.16, bp: -0.36, br: 0.24, open: 0.75, noz: -0.5, hot: 0.4, wide: 1.3 }, { t: 1.3, e: 'io', by: -0.16, bp: 0.2, br: -0.16, open: 0.1, noz: 0.4 }, { t: 2.1, e: 'io', br: 0.08, open: 0.42 }, { t: 3, e: 'io', ...REST, by: 0, bz: 0, br: 0 }]),
  // Lungs burst: it collapses flat, wheezing.
  sag: pose([{ t: 0, open: 1.1, hot: 3.6 }, { t: 0.25, e: 'oo', by: 0.06, bz: -0.2, bp: -0.45, br: 0.2, open: 1.35, noz: -0.7, hot: 1.6, wide: 1.35 }, { t: 0.7, e: 'i', by: -0.3, bp: 0.1, br: -0.1, open: 0.0, noz: 0.6, hot: 0.2 }, { t: 1.5, e: 'io', by: -0.33, open: 0.2 }, { t: 1.9, e: 'io', open: 0.03 }, { t: 2.4, e: 'io', by: -0.24, open: 0.3, hot: 0.4 }, { t: 3, e: 'io', ...REST, by: 0, bz: 0, br: 0 }]),
  stamp: pose([{ t: 0 }, { t: 0.5, e: 'o', by: -0.17, bp: 0.1, open: 0.7, noz: 0.4, hot: 1.4, wide: 1.2 }, { t: 0.86, e: 'o', by: 0.3, bp: -0.2, open: 0.9, hot: 2, noz: -0.3 }, { t: 1, e: 'ii', by: -0.26, bp: 0.05, open: 0.02, hot: 2.4, wide: 1.4, noz: 0.5 }, { t: 2.2, e: 'o', by: -0.16, open: 0.2, hot: 0.8 }, { t: 3, e: 'io', ...REST, by: 0 }]),
  rise: pose([{ t: 0, by: -0.42, bp: 0.12, br: 0.1, open: 0.0, noz: 0.7, hot: 0, wide: 1.4 }, { t: 1.4, e: 'io', by: -0.36, open: 0.12, hot: 0.4 }, { t: 2.3, e: 'io', by: 0.06, bp: -0.16, br: -0.03, open: 0.8, noz: -0.2, hot: 1.8 }, { t: 3, e: 'io', ...REST, by: 0, br: 0 }]),
} };
const HEAT = new THREE.Color(1, 0.24, 0.03), FLAME = new THREE.Color('#ff8a2a'), a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), lift = [0, 0];
class Stoker extends Posed<C> {
  private legs = new Legs({ bones: [['thighL', 'shinL', 'toeL'], ['thighR', 'shinR', 'toeR']], at: [[0.37, -0.06], [-0.37, -0.06]], order: [0, 0.5], toe: 0.045, cycle: 1.35, duty: 0.4, kick: 0.05, knee: 0.14, pole: [0.5, 0.1, 1], slack: 0.16 });
  private board = new Spring(3.6, 0.28); private nose = new Spring(3.2, 0.25); private noseY = new Spring(3.2, 0.25); private side = 1; private drip = 0; private flare = 0;
  constructor(seed: number, ctx: ViewCtx) { super('stoker', pack, SET, seed, ctx, 1.6, 3.4); }
  protected override give() { return 3; }
  protected animate(a: Actor, w: WorldView, dt: number, time: number) {
    this.pose(a, dt); const S = this.solver, id = S.id, go = this.legs.stride, ph = this.legs.phase * 6.2832, m = a.move, calm = this.clip === 'idle' ? 1 : 0.4 * (this.clip === 'walk' ? 1 : 0), wind = this.clip === 'breathe' ? smooth(0.4, 3, this.t) : 0, br = Math.sin(time * 2.1 + this.phase), sweep = 0.95, jet = m.name === 'blow' && m.t < sweep;
    this.side = (a as Actor & { ai?: Record<string, number> }).ai?.side ?? this.side; const swing = m.name === 'blow' ? this.side * (WEDGE / 2 - 0.21) * (1 - 2 * Math.min(1, m.t / sweep)) * (m.t < sweep ? Math.min(1, m.t / 0.06 + 0.4) : Math.max(0, 1 - (m.t - sweep) / 0.3)) : m.name === 'breathe' ? this.side * 0.25 * wind : 0;
    if (dt > 0) { this.board.step(-this.az * 0.006 - this.recoilX.x * 0.12 + (go > 0.3 ? 0.05 * Math.sin(ph * 2 + 0.7) * go : 0), dt); this.nose.step(-this.az * 0.01 + this.recoilX.x * 0.35, dt); this.noseY.step(-this.turning * 0.09 + this.recoilZ.x * 0.3, dt); }
    const shiver = (wind * 0.012 + (jet ? 0.014 : 0)) * Math.sin(time * 83), B = id.base!; S.p[B]!.set(shiver - go * 0.05 * Math.sin(ph), 0.72 + this.g('by') + go * 0.035 * Math.cos(ph * 2) - this.squash.x * 0.03 + calm * 0.012 * br, this.g('bz'));
    euler(this.g('bp') + this.recoilX.x * 0.26, this.g('bt') + swing * 0.8 + go * 0.07 * Math.cos(ph), this.g('br') + this.recoilZ.x * 0.26 + go * 0.09 * Math.sin(ph), S.q[B]!);
    const open = Math.max(0.0, this.g('open') + this.board.x + calm * 0.07 * br + wind * 0.02 * Math.sin(time * 41)); for (let i = 0; i < 3; i++) { const f = (i + 1) / 4; S.turn(id['fold' + i]!, open * f + 0.02 * Math.sin(time * 9 + i * 2) * Math.min(1, open), 0, 0); } S.turn(id.lid!, open, 0, 0.03 * Math.sin(time * 1.3 + this.phase) * calm);
    S.turn(id.nozzle!, this.g('noz') + this.nose.x + calm * 0.05 * Math.sin(time * 1.1 + this.phase), swing * 0.2 + this.noseY.x + calm * 0.14 * Math.sin(time * 0.7 + this.phase * 2), 0); const l = this.g('len'); S.s[id.nozzle!]!.set(2 - l, 2 - l, l * (jet ? 1 + 0.05 * Math.sin(time * 67) : 1)); if (wind > 0) { const p = 1 + wind * 0.05 * Math.sin(time * 33); S.s[id.nozzle!]!.x *= p; S.s[id.nozzle!]!.y *= p; }
    const hop = this.clip === 'stamp' ? 0.24 * smooth(0.5, 0.86, this.t) * (1 - smooth(0.9, 1, this.t)) : 0; lift[0] = lift[1] = hop; this.legs.update(this, a, dt, this.clip === 'walk', this.g('wide'), undefined, lift); if (this.legs.landed) this.board.v += 0.4;
    this.heat(a, HEAT, this.g('hot') * (0.9 + 0.1 * Math.sin(time * 12 + this.phase)), Math.max(wind * 0.35, jet ? 0.35 : 0)); void w;
  }
  protected override late(a: Actor, _w: WorldView, dt: number) {
    if (dt <= 0 || a.hitstop > 0 || this.arriving || this.broken) return; const { vfx, engine } = this.ctx, m = a.move; this.at('nozzle', 0, 0.0, 0.6, a1); this.at('nozzle', 0, 0.0, 1.6, a2).sub(a1).normalize(); this.drip += dt;
    if (m.name === 'blow' && m.t < 0.95) {
      // Tongues along the whole length of the jet, so it fills its reach from the first instant.
      const n = Math.max(1, Math.round(dt * 150)), reach = Math.min(1, m.t / 0.12); for (let i = 0; i < n; i++) { const u = Math.random() ** 0.8 * reach, d = u * 4.6 * this.scale, w = 0.05 + u * 0.75, s = (Math.random() - 0.5) * 2 * w; vfx.burst('ember', a1.x + a2.x * d - a2.z * s * 0.5, Math.max(0.25, a1.y * (1 - u * 0.45)), a1.z + a2.z * d + a2.x * s * 0.5, { nx: a2.x * 3, nz: a2.z * 3, count: 6, scale: 1.5 + u * 2.2, speed: 0.7 }); }
      this.flare += dt; if (this.flare > 0.05) { this.flare = 0; const d = 1 + Math.random() * 3; engine.light(a1.x + a2.x * d, 0.9, a1.z + a2.z * d, FLAME, 30, 6, 0.12); }
    } else if (m.name === 'breathe') { if (this.drip > 0.05) { this.drip = 0; const k = Math.random(), s = (Math.random() - 0.5) * 1.1; vfx.burst('dust', a1.x + a2.x * (0.6 + k) - a2.z * s, 0.35 + k * 0.4, a1.z + a2.z * (0.6 + k) + a2.x * s, { nx: -a2.x * 1.6, nz: -a2.z * 1.6, count: 1, scale: 0.5 }); this.at('lid', (Math.random() - 0.5) * 0.8, -0.05, -0.95, a1); vfx.burst('ember', a1.x, a1.y, a1.z, { count: 1, scale: 0.5, speed: 0.6 }); } }
    else if (this.drip > (m.name === 'sag' ? 0.07 : 0.9)) { this.drip = 0; vfx.burst('smoke', a1.x, a1.y, a1.z, { nx: a2.x * 0.4, nz: a2.z * 0.4, count: 1, scale: 0.5, speed: 0.5 }); }
  }
  point(name: string, out: THREE.Vector3) { return name === 'weaponTip' || name === 'hand' ? this.at('nozzle', 0, 0, 0.6, out) : name === 'head' ? this.at('lid', 0, 0.1, -0.3, out) : this.at('base', 0, 0.2, 0, out); }
}
export const createStoker: CharacterFactory = (_d, seed, ctx) => new Stoker(seed, ctx);
