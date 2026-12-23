// The Cinderling in play. The hand runs on two fingers with its wrist trailing, fidgets when it waits, and when its time comes it
// opens: the fingers strain apart, the coal swells between them and everything shakes until it goes.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/cinderling.ts';
import { Legs, Posed, type PoseSet } from './posed.ts';
import { clip, euler, smooth, Spring, type Clip, type Key } from './rig.ts';

// py: palm height, pp/pr: pitch, roll; grip: 1 shut .. 0 open wide; coal: size; stump: wrist lift; hot: fire.
const CH = ['py', 'pz', 'pp', 'pr', 'grip', 'coal', 'cy', 'stump', 'hot', 'wide'] as const; type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { py: 0, pp: 0.1, grip: 1, coal: 1, hot: 1.1, wide: 1 }, pose = (k: Key<C>[]): Clip => clip(CH, REST, k);
const SET: PoseSet<C> = { ch: CH, still: ['idle', 'walk'], arrive: 'rise', fade: { walk: 0.12, idle: 0.14, swell: 0.08, fuse: 0.03 }, clips: {
  idle: pose([{ t: 0 }]), walk: pose([{ t: 0, py: 0.0, pp: 0.32, stump: 0.35, grip: 1.06 }]),
  // Skid, squat, clench hard, then lose the fight to keep it shut.
  swell: pose([{ t: 0 }, { t: 0.45, e: 'o', py: -0.13, pz: -0.05, pp: -0.2, grip: 1.2, coal: 0.82, hot: 0.8, wide: 1.5, stump: -0.2 }, { t: 1.6, e: 'io', py: -0.02, pp: -0.05, grip: 0.62, coal: 1.45, cy: 0.05, hot: 2.4, wide: 1.6 }, { t: 3, e: 'i', py: 0.06, pp: -0.12, grip: 0.0, coal: 2.15, cy: 0.13, hot: 5.5, wide: 1.7, stump: 0.4 }]),
  fuse: pose([{ t: 0, grip: 0.7, coal: 1.15, hot: 2.6 }, { t: 0.5, e: 'o', py: 0.12, pp: -0.7, grip: 0.4, coal: 1.4, hot: 3.4, stump: 0.6 }, { t: 3, e: 'i', py: 0.04, pp: -0.3, grip: 0, coal: 2.1, cy: 0.12, hot: 5.5, wide: 1.5 }]),
  rise: pose([{ t: 0, py: -0.3, pp: 0.5, grip: 1.25, coal: 0.4, hot: 0, wide: 1.6 }, { t: 1.6, e: 'io', py: -0.22, coal: 0.7, hot: 0.6 }, { t: 2.4, e: 'back', py: 0.05, pp: -0.15, grip: 0.7, coal: 1.1, hot: 2 }, { t: 3, e: 'io', ...REST }]),
} };
const HEAT = new THREE.Color(1, 0.33, 0.05), a1 = new THREE.Vector3();
class Cinderling extends Posed<C> {
  private legs = new Legs({ bones: [['legL', 'shinL', 'toeL'], ['legR', 'shinR', 'toeR']], at: [[0.095, 0.03], [-0.095, 0.03]], order: [0, 0.5], toe: 0.022, cycle: 1.15, duty: 0.3, kick: 0.1, knee: 0.1, pole: [0.15, 0.1, 1], slack: 0.07 });
  private flop = new Spring(4, 0.22); private sway = new Spring(4, 0.22); private spit = 0;
  constructor(seed: number, ctx: ViewCtx) { super('cinderling', pack, SET, seed, ctx, 0.8, 6.5); this.pieces = 7; this.keep = 1.1; }
  protected override give() { return 6; }
  protected override splitChance() { return 0; }
  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    this.pose(a, dt); const S = this.solver, id = S.id, go = this.legs.stride, ph = this.legs.phase * 6.2832, near = this.clip === 'swell' || this.clip === 'fuse' ? smooth(0.4, 3, this.t) : 0, shake = near * 0.02 * Math.sin(time * 97), calm = this.clip === 'idle' ? 1 : 0, tap = calm * Math.max(0, Math.sin(time * 1.7 + this.phase)) ** 8;
    if (dt > 0) { this.flop.step(-this.az * 0.012 - this.recoilX.x * 0.3, dt); this.sway.step(this.ax * 0.012 + this.turning * 0.04, dt); }
    const P = id.palm!; S.p[P]!.set(shake, 0.345 + this.g('py') + go * 0.035 * Math.abs(Math.sin(ph)) - this.squash.x * 0.03 + calm * 0.008 * Math.sin(time * 3.1 + this.phase), this.g('pz')); euler(this.g('pp') + this.recoilX.x * 0.5 + go * 0.08 * Math.cos(ph * 2), go * 0.16 * Math.sin(ph), this.g('pr') + this.recoilZ.x * 0.5 + go * 0.13 * Math.sin(ph) + this.sway.x * 0.3, S.q[P]!); S.s[P]!.setScalar(1 + near * 0.08);
    S.turn(id.stump!, this.g('stump') * -0.6 + this.flop.x, this.sway.x + 0.25 * go * Math.sin(ph) + tap * 0.2 * Math.sin(time * 23), 0);
    S.joint(id.coal!); S.p[id.coal!]!.y += this.g('cy') * 0.6; const c = this.g('coal') * (1 + (0.03 + near * 0.08) * Math.sin(time * (7 + near * 38))); S.s[id.coal!]!.setScalar(c); S.q[id.coal!]!.multiply(euler(0.2 * Math.sin(time * 0.9), time * 0.4 + this.phase, 0, TMP));
    const k = this.g('grip'), dig = [['f0', 'g0', 0.5, 0.5, 0.95], ['f1', 'g1', 0.72, 0, 1.0], ['f2', 'g2', 0.5, -0.5, 0.95]] as const; let i = 0;
    for (const [n, m, p, r, b] of dig) { const f = 0.05 * Math.sin(time * 4 + i * 1.9 + this.phase) + near * 0.07 * Math.sin(time * 61 + i * 2) + tap * 0.35 * Math.sin(time * 14 - i * 1.1); S.turn(id[n]!, -0.62 + (p + 0.2) * k + f, 0, r * (1.35 * k - 0.9)); S.turn(id[m]!, -0.1 + b * k + f, 0, 0); i++; }
    S.turn(id.th!, 0.6 - 0.85 * k, 0, -0.75 + 1.0 * k); S.turn(id.ti!, 0.15 - 0.75 * k, 0, 0.6 * k);
    this.legs.update(this, a, dt, this.clip === 'walk', this.g('wide')); this.heat(a, HEAT, this.g('hot') * (0.88 + 0.12 * Math.sin(time * 13 + this.phase)) * (1 + near * 0.35 * Math.sin(time * 46)), near * 0.75);
  }
  protected override late(a: Actor, _w: WorldView, dt: number) {
    if (dt <= 0 || a.hitstop > 0 || this.arriving || this.broken) return; const lit = this.clip === 'swell' || this.clip === 'fuse'; this.spit += dt * (lit ? 26 : this.sp > 1 ? 9 : 2.5); if (this.spit < 1) return; this.spit = 0; this.at('coal', 0, 0.06, 0, a1); this.ctx.vfx.burst('ember', a1.x, a1.y, a1.z, { count: lit ? 6 : 1, scale: lit ? 0.75 : 0.5, speed: lit ? 0.8 : 0.4 });
  }
  point(_n: string, out: THREE.Vector3) { return this.at('coal', 0, 0, 0, out); }
}
const TMP = new THREE.Quaternion();
export const createCinderling: CharacterFactory = (_d, seed, ctx) => new Cinderling(seed, ctx);
