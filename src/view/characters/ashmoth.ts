// The Ashmoth in play. It never holds still in the air: plates beat, the body swings under them, ash comes off with every stroke. On the
// ground it is a dropped dinner service.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/ashmoth.ts';
import { Posed, type PoseSet } from './posed.ts';
import { clamp, clip, euler, lerp, smooth, Spring, type Clip, type Key } from './rig.ts';

// y: height; p, r: body pitch and roll; up: wings raised (radians); amp, rate: how far and fast they beat; fold: swept back; tail: droop.
const CH = ['y', 'p', 'r', 'up', 'amp', 'rate', 'fold', 'tail', 'hot'] as const; type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { y: 1.45, p: -0.08, up: 0.25, amp: 0.62, rate: 1, tail: 0.35, hot: 0.9 }, pose = (k: Key<C>[]): Clip => clip(CH, REST, k), DOWN: Partial<Record<C, number>> = { y: 0.2, p: 0.02, r: 0.05, up: -0.12, amp: 0.02, rate: 0.6, fold: 0.05, tail: 0.02, hot: 0.4 };
const SET: PoseSet<C> = { ch: CH, still: ['idle', 'hover'], arrive: 'rise', fade: { hover: 0.3, idle: 0.3, climb: 0.12, dive: 0.05, land: 0.05, shed: 0.15 }, clips: {
  idle: pose([{ t: 0 }]), hover: pose([{ t: 0 }]),
  // Up on two hard strokes, then it hangs with its wings shut above it: the whole shape turns into an arrow.
  climb: pose([{ t: 0 }, { t: 1.1, e: 'o', y: 2.15, p: -0.65, amp: 0.95, rate: 1.7, hot: 1.6 }, { t: 1.9, e: 'io', y: 2.3, p: 0.1, up: 1.15, amp: 0.1, tail: 0.1, hot: 2.6 }, { t: 3, e: 'io', y: 2.25, p: 0.75, up: 1.3, amp: 0.04, rate: 3, fold: 0.5, tail: -0.1, hot: 3.6 }]),
  dive: pose([{ t: 0, y: 2.25, p: 0.8, up: 1.0, amp: 0.02, fold: 0.7, tail: -0.1, hot: 3.6 }, { t: 0.7, e: 'o', y: 1.35, p: 0.62, up: 0.3, fold: 0.95 }, { t: 2.3, e: 'io', y: 0.62, p: 0.2, up: 0.12, fold: 0.85 }, { t: 3, e: 'io', y: 0.4, p: 0.0, fold: 0.5, hot: 2.4 }]),
  land: pose([{ t: 0, y: 0.45, p: 0.35, up: 0.6, amp: 0.02, fold: 0.3, hot: 2 }, { t: 0.18, e: 'i', ...DOWN, p: 0.14 }, { t: 0.4, e: 'o', y: 0.3, r: -0.12, up: 0.2 }, { t: 0.65, e: 'i', ...DOWN }, { t: 1.7, e: 'l', ...DOWN, amp: 0.05, rate: 1.2 }, { t: 2.35, e: 'io', y: 0.24, p: -0.15, up: 0.35, amp: 0.3, rate: 1.4, hot: 0.8 }, { t: 3, e: 'i', y: 0.95, p: -0.4, r: 0, up: 0.3, amp: 0.9, rate: 1.6, tail: 0.4, hot: 1 }]),
  // Rises over the mark and shudders its dust loose.
  shed: pose([{ t: 0 }, { t: 0.4, e: 'o', y: 1.75, p: -0.75, up: 0.5, amp: 0.35, rate: 1.5, tail: 0.8, hot: 1.6 }, { t: 0.85, e: 'io', y: 1.85, p: -0.85, up: 0.85, amp: 0.13, rate: 4, hot: 2.8 }, { t: 1, e: 'ii', y: 1.65, p: -0.35, up: -0.5, amp: 0.1, rate: 2, tail: 0.1, hot: 2.4 }, { t: 1.8, e: 'o', up: -0.2, amp: 0.3 }, { t: 3, e: 'io', ...REST }]),
  rise: pose([{ t: 0, ...DOWN, hot: 0 }, { t: 1.2, e: 'io', hot: 0.5, up: 0.05, amp: 0.05 }, { t: 2, e: 'io', y: 0.5, p: -0.3, up: 0.4, amp: 0.8, rate: 1.5, hot: 1.3 }, { t: 3, e: 'io', ...REST, r: 0 }]),
} };
const HEAT = new THREE.Color(1, 0.3, 0.04), a1 = new THREE.Vector3();
class Ashmoth extends Posed<C> {
  private beat = 0; private lagP = new Spring(2.4, 0.4); private lagR = new Spring(2.4, 0.4); private feel = new Spring(4, 0.2); private tail = new Spring(2.8, 0.25); private flake = 0;
  constructor(seed: number, ctx: ViewCtx) { super('ashmoth', pack, SET, seed, ctx, 1.7, 3.8); this.beat = seed % 6; }
  protected override give() { return 8; }
  protected override splitChance() { return 0.75; }
  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    this.pose(a, dt); const S = this.solver, id = S.id, g = (c: C) => this.g(c), air = smooth(0.3, 1, g('y')), amp = g('amp'), work = clamp(this.sp / 4);
    if (dt > 0) { this.beat += dt * 6.2832 * 2.7 * g('rate') * (1 + 0.25 * work); this.lagP.step(clamp(this.lz * 0.07 - this.az * 0.004, -0.5, 0.5) * air, dt); this.lagR.step(clamp(-this.lx * 0.09, -0.5, 0.5) * air, dt); this.feel.step(-this.az * 0.01 + this.recoilX.x * 0.4, dt); this.tail.step(-this.lagP.x * 0.6 + amp * 0.14 * Math.sin(this.beat - 0.6), dt); }
    const w = this.beat, down = Math.sin(w), B = id.body!, k = this.clip === 'dive' ? 0 : 1; S.p[B]!.set(air * k * 0.07 * Math.sin(time * 1.3 + this.phase), g('y') - down * 0.09 * amp * air + air * k * 0.08 * Math.sin(time * 1.9 + this.phase) - this.squash.x * 0.03, 0);
    euler(g('p') + this.lagP.x * k + this.recoilX.x * 0.4 + 0.05 * amp * Math.cos(w), 0.06 * Math.sin(time * 1.1 + this.phase) * k * air, g('r') + this.lagR.x + this.recoilZ.x * 0.45, S.q[B]!);
    S.turn(id.tailA!, g('tail') * 0.5 + this.tail.x, 0, 0); S.turn(id.tailB!, g('tail') * 0.6 + this.tail.x * 1.3, 0, 0); S.turn(id.head!, -(g('p') + this.lagP.x) * 0.55 + 0.1 * this.feel.x, 0.2 * Math.sin(time * 0.8 + this.phase) * k, 0.1 * Math.sin(time * 1.7 + this.phase) * k); S.turn(id.legs!, 0.3 * this.lagP.x + 0.12 * Math.sin(time * 5) * air, 0, 0);
    for (const s of [1, -1] as const) {
      const n = s > 0 ? 'L' : 'R', wide = s > 0 ? 1 : 0.94, fore = g('up') + amp * Math.sin(w) * wide, hind = g('up') * 0.85 + amp * 0.85 * Math.sin(w - 0.7) * wide, fo = g('fold'), limp = (1 - air) * 0.05 * Math.sin(time * 9 + s) * (this.clip === 'land' ? 1 : 0);
      // Feathering: the leading edge dips on the way down and lifts on the way up.
      S.turn(id['fore' + n]!, 0.32 * amp * Math.cos(w) + lerp(0, -0.12, air), s * (fo * 0.85 - 0.08), s * (fore + limp)); S.turn(id['hind' + n]!, 0.3 * amp * Math.cos(w - 0.7), s * (fo * 0.35 + 0.05), s * (hind - 0.04 + limp)); S.turn(id['ant' + n]!, 0.12 * Math.sin(time * 2.6 + this.phase + s) + this.feel.x * 0.5 - fo * 0.7, 0.1 * s * Math.sin(time * 1.9), 0);
    }
    this.heat(a, HEAT, g('hot') * (0.85 + 0.15 * Math.sin(time * 13 + this.phase)), this.clip === 'climb' ? 0.3 * smooth(1, 3, this.t) : 0);
  }
  protected override late(a: Actor, _w: WorldView, dt: number) {
    if (dt <= 0 || a.hitstop > 0 || this.arriving || this.broken) return; const c = this.clip; this.flake += dt * (c === 'dive' ? 45 : c === 'shed' ? 24 : c === 'land' ? 2 : 5); if (this.flake < 1) return; this.flake = 0;
    this.at(Math.random() < 0.5 ? 'hindL' : 'hindR', 0.3 * (Math.random() - 0.5), -0.03, -0.3, a1); if (c === 'dive') this.ctx.vfx.burst('smoke', a1.x, a1.y, a1.z, { count: 1, scale: 0.5, speed: 0.3 }); this.ctx.vfx.burst(Math.random() < 0.5 ? 'dust' : 'ember', a1.x, a1.y, a1.z, { ny: -0.4, count: 1, scale: 0.45, speed: 0.4 });
  }
  point(n: string, out: THREE.Vector3) { return n === 'head' ? this.at('head', 0, 0, 0.05, out) : this.at('body', 0, 0, 0, out); }
}
export const createAshmoth: CharacterFactory = (_d, seed, ctx) => new Ashmoth(seed, ctx);
