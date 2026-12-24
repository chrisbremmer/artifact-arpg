// The Vatling in play: a jelly in a jar. It moves in hops, wobbles after every landing, wells up over the rim before a big one and slaps
// down flat. The small ones are the same jelly without the jar, two thirds the size, with a sherd for a hat.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/vatling.ts';
import { acts, Foe } from './foe.ts';
import { clamp, euler, smooth, Spring } from './rig.ts';

// y: whole body off the floor, p, r: pitch and roll, sy: stretch of the jelly, up: how far it stands out of the pot, kn: knob stretch, arm: raise, hot: glow.
const CH = ['y', 'p', 'r', 'sy', 'up', 'kn', 'arm', 'hot'] as const; type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { up: 0.07, sy: 1, kn: 1, hot: 0.8, arm: 0.1 };
const A = acts<C>(CH, REST, {
  idle: [{ t: 0 }], walk: [{ t: 0, arm: 0.35 }],
  hop: [
    { t: 0 }, { t: 0.45, e: 'o', sy: 0.7, up: -0.05, kn: 0.6, arm: -0.5, hot: 1.8 }, { t: 0.93, e: 'io', sy: 0.6, up: -0.08, p: -0.12, hot: 3.4 },            // presses itself down into the pot
    { t: 1.1, e: 'ii', sy: 1.42, up: 0.16, kn: 1.5, arm: 1.2, p: -0.2, hot: 2.6 }, { t: 1.5, e: 'o', sy: 1.08, up: 0.1, p: 0.05, arm: 1.4 }, { t: 1.95, e: 'i', sy: 1.2, p: 0.16, kn: 1.3 },
    { t: 2.08, e: 'oo', sy: 0.5, up: 0, kn: 0.5, p: 0, arm: 0.1, hot: 1 }, { t: 2.35, e: 'io', sy: 1.18, kn: 1.25, hot: 0.4 }, { t: 2.6, e: 'io', sy: 0.88, kn: 0.9 }, { t: 3, e: 'io', ...REST },
  ],
  stagger: [{ t: 0 }, { t: 0.35, e: 'oo', p: -0.42, r: 0.2, sy: 1.25, up: 0.1, kn: 1.4, arm: 1.3, hot: 0.4 }, { t: 1, e: 'io', p: 0.24, r: -0.24, sy: 0.75, up: 0 }, { t: 1.7, e: 'io', p: -0.1, r: 0.14, sy: 1.1 }, { t: 2.4, e: 'io', p: 0.04, r: -0.05, sy: 0.95 }, { t: 3, ...REST, p: 0, r: 0 }],
  rise: [{ t: 0, sy: 0.2, up: -0.25, kn: 0.2, hot: 0.1 }, { t: 1.7, e: 'io', sy: 0.35, up: -0.2 }, { t: 2.4, e: 'back', sy: 1.3, up: 0.1, kn: 1.4, arm: 1 }, { t: 3, e: 'io', ...REST }],
}, { hop: 0.06, stagger: 0.03, idle: 0.14, walk: 0.12, rise: 0.01 });
const HEAT = new THREE.Color(1, 0.3, 0.05), NIL = 0.01;

class Vatling extends Foe<C> {
  private jig = new Spring(3.4, 0.16); private tipX = new Spring(2.4, 0.16); private tipZ = new Spring(2.4, 0.16); private landed = -1; private was = 0;
  constructor(seed: number, ctx: ViewCtx) { super('vatling', pack, seed, ctx, A, { feet: 0, top: 1.15, cell: 4 }); }
  protected override splitChance() { return 1; } protected override keep = 1.5; // a whole green lump on the floor would pass for a live one
  protected override give(a: Actor) { return a.radius < 0.42 ? 3 : 4; }
  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    const small = a.radius < 0.42; this.pieces = small ? 4 : 8;
    this.act(a, dt, 'rise', small ? 0.75 : 0.95, small ? 0.66 : 1); const p = this.p, S = this.solver, id = S.id, name = this.clipName, t = this.t, ph = this.phase, st = this.stride, rx = this.recoilX.x, rz = this.recoilZ.x, wind = name === 'hop' && t < 1 ? smooth(0.1, 0.9, t) : 0, shake = wind * 0.012 * Math.sin(time * 71);
    // Each step is a hop: down, off, down again, and the jelly is always a beat behind the jar.
    const c = this.cycle, hop = st * Math.max(0, Math.sin((c - 0.25) / 0.75 * Math.PI)) * (c > 0.25 ? 1 : 0), press = st * (c < 0.25 ? Math.sin(c / 0.25 * Math.PI) : 0); if (this.was > 0.75 && c < 0.25 && st > 0.5) this.jig.v -= 3.2; this.was = c;
    if (name === 'hop' && t >= 2 && this.landed !== a.move.n) { this.landed = a.move.n; this.jig.v -= 5; }
    if (dt > 0) { this.jig.step(clamp(-rx * 0.3, -0.3, 0.3), dt); this.tipX.step(clamp(this.lagX.x * 1.5 + rx * 0.6, -0.6, 0.6), dt); this.tipZ.step(clamp(this.lagZ.x * 1.5 + rz * 0.6, -0.6, 0.6), dt); }
    const air = hop * 0.17, wob = name === 'idle' ? 0.03 * Math.sin(time * 2.6 + ph) : 0, sy = clamp(p.sy * (1 + this.jig.x * 0.35 + wob + hop * 0.12 - press * 0.16), 0.3, 1.7), sq = 1 / Math.sqrt(sy), roll = st * 0.09 * Math.sin(this.cycle * 6.2832);
    const P = S.p[id.pot!]!.set(shake, p.y + air, 0); euler(p.p * 0.6 + rx * 0.2 + hop * -0.05, 0, p.r * 0.6 + rz * 0.2 + roll, S.q[id.pot!]!); S.s[id.pot!]!.setScalar(small ? NIL : 1);
    S.p[id.blob!]!.set(0, small ? 0.13 * sy : 0.3 + p.up + this.jig.x * 0.05, 0).applyQuaternion(S.q[id.pot!]!).add(P); euler(p.p + this.tipX.x * 0.6, name === 'idle' ? 0.16 * Math.sin(time * 0.9 + ph) : 0, p.r + this.tipZ.x * 0.6, S.q[id.blob!]!); const w = small ? sq : Math.min(sq, 1.01); S.s[id.blob!]!.set(w, sy, w);
    S.turn(id.knob!, this.tipX.x * 0.9, 0, this.tipZ.x * 0.9 + shake * 6); const kn = p.kn * (1 - this.jig.x * 0.3); S.s[id.knob!]!.set(1 / Math.sqrt(kn), kn, 1 / Math.sqrt(kn));
    S.turn(id.cap!, this.tipX.x * -0.5 + 0.05 * Math.sin(time * 3 + ph), 0.6 * (this.vary(6) - 0.5), this.tipZ.x * -0.5); S.s[id.cap!]!.setScalar(small ? 1 : NIL);
    for (const s of [1, -1]) { const i = id[s > 0 ? 'armL' : 'armR']!; S.turn(i, 0, 0, s * (p.arm + 0.3 * hop + 0.12 * Math.sin(time * 3.1 + ph + s))); if (!small) S.p[i]!.y += 0.1; }
    this.glow(a, HEAT, p.hot, wind); this.u.crack.value *= small ? 0.4 : 1;
  }
  point(name: string, out: THREE.Vector3) { return name === 'head' ? this.at('knob', 0, 0, 0, out) : name === 'weaponTip' || name === 'hand' ? this.at('armL', 0.18, -0.05, 0.08, out) : this.at('blob', 0, 0.2, 0, out); }
}
export const createVatling: CharacterFactory = (_def, seed, ctx) => new Vatling(seed, ctx);
