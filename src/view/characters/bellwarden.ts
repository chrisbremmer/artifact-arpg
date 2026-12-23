// The Bellwarden in play: spindly legs, careful steps, the bell held just off its own head. To toll it heaves the bell up over its face,
// holds it there, and lets it fall on its skull. The bell shakes for a good second afterwards; so does the warden.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/bellwarden.ts';
import { acts, Foe } from './foe.ts';
import { clamp, euler, smooth, Spring, wrap } from './rig.ts';

// h: hips, c: chest, n: head; by, bz, bp, br: the bell above the shoulders; hot: fire; fw, fs: stance.
const CH = ['hx', 'hy', 'hz', 'hp', 'cp', 'ct', 'cr', 'np', 'nt', 'nr', 'by', 'bz', 'bp', 'br', 'hot', 'fw', 'fs'] as const; type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { hy: -0.05, hp: 0.04, cp: 0.1, np: 0.1, bp: 0.06, hot: 0.7, fw: 0.15, by: 0.06 };
const A = acts<C>(CH, REST, {
  idle: [{ t: 0 }], walk: [{ t: 0, hy: -0.08, cp: 0.2, bp: 0.12, by: 0.09 }],
  toll: [
    { t: 0 }, { t: 0.3, e: 'o', hy: -0.24, cp: 0.24, np: 0.3, by: -0.04, bp: 0.14, hot: 1.2, fw: 0.24 },                         // knees bend
    { t: 0.72, e: 'io', hy: 0.0, cp: -0.1, np: -0.22, by: 0.66, bz: -0.03, bp: -0.12, hot: 2.4 }, { t: 0.9, e: 'o', by: 0.72, cp: -0.16, np: -0.3, bp: -0.16, hot: 3.4 },
    { t: 1, e: 'ii', hy: -0.2, cp: 0.12, np: 0.2, by: -0.02, bz: 0, bp: 0.05, hot: 3.6 }, { t: 2, e: 'o', hy: -0.24, hot: 2 }, { t: 2.4, e: 'io', hot: 0.8, hy: -0.18 }, { t: 3, e: 'io', ...REST },
  ],
  clang: [
    { t: 0 }, { t: 0.7, e: 'o', hy: 0.0, cp: -0.22, np: -0.3, by: 0.7, bz: 0.04, bp: -0.2, hot: 2.4, fw: 0.22 }, { t: 0.88, e: 'o', by: 0.76, hot: 3.4 },
    { t: 1, e: 'ii', hy: -0.48, cp: 0.3, np: 0.3, by: -0.42, bz: 0.05, bp: 0.1, hot: 3.6, fw: 0.34 }, { t: 2.1, e: 'o', hy: -0.5, hot: 1.2 }, { t: 2.55, e: 'io', by: 0.12, hy: -0.2 }, { t: 3, e: 'io', ...REST, bz: 0 },
  ],
  // The bell slips over its eyes and it staggers about in the dark.
  stagger: [
    { t: 0 }, { t: 0.3, e: 'oo', hz: -0.16, hy: -0.12, cp: -0.35, cr: 0.2, np: -0.3, by: 0.2, bp: -0.34, br: 0.3, hot: 0.4, fw: 0.24 }, { t: 0.9, e: 'io', hz: 0.06, hy: -0.24, cp: 0.3, cr: -0.2, by: -0.3, bp: 0.34, br: -0.26 },
    { t: 1.6, e: 'io', cr: 0.16, br: 0.2, cp: 0.2, hy: -0.18 }, { t: 2.3, e: 'io', cr: -0.08, br: -0.1, by: -0.22 }, { t: 3, e: 'back', ...REST, cr: 0, br: 0, hz: 0 },
  ],
  // A bell standing on the floor, until it stands up.
  rise: [{ t: 0, hy: -0.72, cp: 0.2, by: -0.42, bp: 0, hot: 0.05, fw: 0.2 }, { t: 1.3, e: 'io', br: 0.05, hot: 0.5 }, { t: 1.6, e: 'io', br: -0.05 }, { t: 2.5, e: 'io', br: 0, hy: 0, by: 0.2, cp: 0, hot: 1.4 }, { t: 3, e: 'io', ...REST }],
}, { toll: 0.08, clang: 0.06, stagger: 0.04, idle: 0.18, walk: 0.18, rise: 0.01 });
const HEAT = new THREE.Color(1, 0.26, 0.04), to = new THREE.Vector3(), pole = new THREE.Vector3(), a1 = new THREE.Vector3(), CYC = 1.35;

class Bellwarden extends Foe<C> {
  private swingX = new Spring(1.7, 0.16); private swingZ = new Spring(1.7, 0.16); private hum = 0; private rung = -1; private ring = 0;
  constructor(seed: number, ctx: ViewCtx) { super('bellwarden', pack, seed, ctx, A, { top: 2.35, cell: 3.4 }); }
  protected override give() { return 4; }
  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    this.act(a, dt, 'rise', CYC); const p = this.p, S = this.solver, id = S.id, t = this.t, name = this.clipName, ph = this.phase, st = this.stride, cy = this.cycle * 6.2832, sway = Math.sin(cy), dip = Math.cos(cy * 2), rx = this.recoilX.x, rz = this.recoilZ.x, m = a.move;
    const wind = name === 'toll' || name === 'clang' ? smooth(0.3, 0.95, t) * (t < 1 ? 1 : 0) : 0, br = Math.sin(time * 1.6 + ph), calm = name === 'idle' ? 1 : 0.3, strain = wind * 0.012 * Math.sin(time * 67);
    if ((name === 'toll' || name === 'clang') && t >= 1 && this.rung !== m.n) { this.rung = m.n; this.hum = 1; this.squash.v += 2; } this.hum *= Math.exp(-dt * 2.6); this.ring += dt * 118; const buzz = this.hum * Math.sin(this.ring);

    S.p[id.hips!]!.set(p.hx + strain + st * sway * 0.035, 0.8 + p.hy - this.squash.x * 0.03 + st * 0.035 * -dip + calm * br * 0.01, p.hz); euler(p.hp + rx * 0.1, st * 0.12 * Math.cos(cy), rz * 0.1 - st * 0.05 * sway, S.q[id.hips!]!);
    S.turn(id.chest!, p.cp + rx * 0.3 + this.lagX.x * -0.3, p.ct - st * 0.16 * Math.cos(cy) + this.lagT.x * 0.4, p.cr + rz * 0.3 + calm * 0.02 * Math.sin(time * 1.1 + ph));
    S.turn(id.head!, p.np + rx * 0.3 + buzz * 0.05, p.nt + calm * 0.3 * Math.sin(time * 0.8 + ph), p.nr + rz * 0.3 + buzz * 0.08);
    // The bell is heavier than its bearer: it sways after every step and keeps the time.
    if (dt > 0) { this.swingX.step(clamp(this.lagX.x * 1.2 + rx * 0.5 + st * 0.06 * dip, -0.5, 0.5), dt); this.swingZ.step(clamp(this.lagZ.x * 1.2 + rz * 0.5 + st * 0.11 * sway, -0.5, 0.5), dt); }
    S.turn(id.bell!, p.bp - p.cp * 0.8 + this.swingX.x * 0.6, 0, p.br - p.cr * 0.8 + this.swingZ.x * 0.6 + strain * 2); a1.set(0, p.by, p.bz).applyQuaternion(S.q[id.chest!]!); S.p[id.bell!]!.add(a1); const B = S.p[id.bell!]!; B.y = Math.max(B.y, 0.03); S.s[id.bell!]!.set(1 + buzz * 0.03, 1 + this.hum * 0.02, 1 - buzz * 0.03);

    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, n = i ? 'R' : 'L'; to.set(s * 0.535, 0.0, 0.06).multiply(S.s[id.bell!]!).applyQuaternion(S.q[id.bell!]!).add(B); pole.set(s, -0.25, -0.5); S.limb(id['arm' + n]!, id['fore' + n]!, id['hand' + n]!, to, pole, -1); S.q[id['hand' + n]!]!.copy(S.q[id.bell!]!);
      const pitch = this.foot(i, s * p.fw, p.fs * s, dt, a, { cyc: CYC, duty: 0.58, kick: 0.05, knee: 0.16, slack: 0.14, dur: 0.17, toe: s * 0.25 }, to); to.y += 0.06; pole.set(s * 0.35, 0.1, 1).applyQuaternion(S.q[id.hips!]!); S.limb(id['thigh' + n]!, id['shin' + n]!, id['foot' + n]!, to, pole, 1); euler(pitch, wrap(this.feet[i]!.yaw - this.yaw), 0, S.q[id['foot' + n]!]!);
    }
    this.glow(a, HEAT, p.hot * (0.92 + 0.08 * Math.sin(time * 10 + ph)) + this.hum * 1.5, wind);
  }
  point(name: string, out: THREE.Vector3) { return name === 'head' ? this.at('head', 0, 0, 0, out) : name === 'weaponTip' || name === 'hand' ? this.at('bell', 0, 0.05, 0.4, out) : name === 'weaponBase' ? this.at('bell', 0, 0.9, 0, out) : this.at('chest', 0, 0.3, 0, out); }
}
export const createBellwarden: CharacterFactory = (_def, seed, ctx) => new Bellwarden(seed, ctx);
