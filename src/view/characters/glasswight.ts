// The Glasswight in play: it slides on its foot like a glass across a table, folds up into a thread to be somewhere else, and cuts with
// both arms. Afterwards it rings: a stiff, humming shiver that dies away slowly, arms out, everything open.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/glasswight.ts';
import { acts, Foe } from './foe.ts';
import { clamp, euler, smooth, Spring } from './rig.ts';

// sp, sr: lean of the stem, wp, wr, wt: waist, cp, ct: chest, np, nr: head; Rs, Ro, Rt, Re: right arm swing, out, twist, elbow; the same for L; fold: 1 is a thread; hum: how hard it rings.
const CH = ['sp', 'sr', 'wp', 'wr', 'wt', 'cp', 'ct', 'np', 'nr', 'Rs', 'Ro', 'Rt', 'Re', 'Ls', 'Lo', 'Lt', 'Le', 'fold', 'hum', 'hot'] as const; type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { hot: 0.9, wp: 0.1, cp: 0.06, np: 0.1, Rs: 0.15, Ro: 0.22, Re: 0.35, Ls: 0.15, Lo: 0.22, Le: 0.35 };
const OPEN: Partial<Record<C, number>> = { sp: -0.06, wp: -0.1, wt: 0, ct: 0, cp: -0.16, np: -0.3, Rs: 0.1, Ro: 0.95, Re: 0.15, Rt: 0, Ls: 0.1, Lo: 0.95, Le: 0.15, Lt: 0 };
const A = acts<C>(CH, REST, {
  idle: [{ t: 0 }], walk: [{ t: 0, sp: 0.1, wp: 0.0, np: 0.02, Rs: -0.3, Ls: -0.3, Ro: 0.35, Lo: 0.35 }],
  blink: [{ t: 0 }, { t: 1.75, e: 'i', fold: 1, sp: 0, wp: 0, cp: 0, Ro: 0.02, Lo: 0.02, Rs: 0, Ls: 0, Re: 0, Le: 0, hot: 2 }, { t: 1.85, fold: 1 }, { t: 3, e: 'back', ...REST, fold: 0, Ro: 0.9, Lo: 0.9, Rs: -0.5, Ls: -0.5, hot: 2.4 }],
  cuts: [
    { t: 0, Ro: 0.9, Lo: 0.9, Rs: -0.5, Ls: -0.5 }, { t: 0.6, e: 'o', sp: -0.1, wt: -0.45, ct: -0.65, wp: -0.05, Rs: -1.5, Ro: 1.35, Re: 0.55, Ls: 0.7, Lo: 0.3, Le: 1.0, np: 0.05, hot: 2.6 }, { t: 0.9, e: 'io', wt: -0.52, ct: -0.75, Rs: -1.65, hot: 3.6 },
    { t: 1.0, e: 'ii', sp: 0.14, wt: 0.3, ct: 0.4, wp: 0.2, Rs: 1.35, Ro: 0.75, Re: 0.1 }, { t: 1.35, e: 'o', wt: 0.5, ct: 0.75, Rs: 1.5, Ro: 0.1, Re: 0.5, Ls: -1.3, Lo: 1.3, Le: 0.5 },
    { t: 1.85, e: 'io', wt: 0.55, ct: 0.8, Ls: -1.5 }, { t: 2, e: 'ii', sp: 0.2, wt: -0.3, ct: -0.45, Ls: 1.4, Lo: 0.75, Le: 0.1, Rs: 0.2, Ro: 0.8 }, { t: 3, e: 'o', sp: 0.14, wt: -0.45, ct: -0.6, Lo: 0.3, hot: 2 },
  ],
  ring: [{ t: 0, sp: 0.14, wt: -0.45, ct: -0.6, Ls: 1.4, Lo: 0.3, Le: 0.1, Rs: 0.2, Ro: 0.8, hum: 1, hot: 2 }, { t: 0.35, e: 'o', ...OPEN, hum: 1, hot: 1.4 }, { t: 1.8, e: 'l', hum: 0.45, hot: 0.4 }, { t: 2.5, e: 'l', hum: 0.12 }, { t: 3, e: 'io', ...REST, sp: 0, hum: 0 }],
  stagger: [{ t: 0 }, { t: 0.3, e: 'oo', sp: -0.42, wp: -0.3, cp: -0.3, np: -0.4, Rs: 0.9, Ls: 0.9, Ro: 0.9, Lo: 1.1, hum: 0.8, hot: 0.4 }, { t: 1, e: 'io', sp: 0.26, sr: 0.18, wp: 0.3, np: 0.3, Rs: -0.2, Ls: -0.3 }, { t: 1.7, e: 'io', sp: -0.13, sr: -0.12, hum: 0.3 }, { t: 2.4, e: 'io', sp: 0.05, sr: 0.03 }, { t: 3, e: 'io', ...REST, sp: 0, sr: 0, hum: 0 }],
  rise: [{ t: 0, fold: 1, hot: 0.2 }, { t: 1.4, fold: 0.9, hot: 2 }, { t: 2.6, e: 'back', fold: 0 }, { t: 3, ...REST }],
}, { blink: 0.06, cuts: 0.07, ring: 0.06, stagger: 0.03, idle: 0.22, walk: 0.24, rise: 0.01 });
const HEAT = new THREE.Color(1, 0.3, 0.06), HOT = new THREE.Color(1.5, 0.42, 0.16), LILAC = new THREE.Color(0.32, 0.24, 0.62);

class Glasswight extends Foe<C> {
  private swayX = new Spring(1.5, 0.1); private swayZ = new Spring(1.5, 0.1); private tone = 0;
  constructor(seed: number, ctx: ViewCtx) { super('glasswight', pack, seed, ctx, A, { feet: 0, top: 2.35, cell: 5.5 }); this.build = 0.97 + 0.08 * this.vary(1); }
  protected override give() { return 7; }
  protected override splitChance() { return 0.9; }
  protected override pieces = 7;
  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    this.act(a, dt, 'rise', 1); const p = this.p, S = this.solver, id = S.id, name = this.clipName, t = this.t, ph = this.phase, rx = this.recoilX.x, rz = this.recoilZ.x, wind = name === 'cuts' && t < 1 ? smooth(0.1, 0.9, t) : name === 'blink' ? 0.3 : 0, calm = name === 'idle' || name === 'walk' ? 1 : 0.2;
    // Glass keeps the note it is given: sway from speed, a fast shiver from the ring.
    if (dt > 0) { this.swayX.step(clamp(this.lagX.x * 1.3 + rx * 0.5, -0.5, 0.5), dt); this.swayZ.step(clamp(this.lagZ.x * 1.3 + rz * 0.5, -0.5, 0.5), dt); this.tone += dt * 140; }
    const q = p.hum * Math.sin(this.tone), q2 = p.hum * Math.sin(this.tone * 0.83 + 1), wx = this.swayX.x + calm * 0.05 * Math.sin(time * 1.3 + ph), wz = this.swayZ.x + calm * 0.06 * Math.sin(time * 0.9 + ph * 2), th = 1 - 0.94 * p.fold, tall = 1 + 0.3 * p.fold - 0.65 * smooth(0.8, 1, p.fold), run = this.stride;
    S.p[id.base!]!.set(0, 0.005, 0); euler(0, 0, 0, S.q[id.base!]!); S.s[id.base!]!.set(1 - 0.85 * p.fold, 1, 1 - 0.85 * p.fold);
    const lean = (i: number, x: number, y: number, z: number, k = 1) => { S.turn(i, x, y, z); S.s[i]!.set(th * (1 + q * 0.03 * k), tall, th * (1 - q * 0.03 * k)); };
    const lx = clamp(this.lx * 0.05, -0.2, 0.2) * run, lz = clamp(this.lz * 0.05, -0.2, 0.2) * run;
    lean(id.stem!, p.sp - wx * 0.5 + lz + rx * 0.1, 0, p.sr + wz * 0.5 - lx + rz * 0.1); lean(id.waist!, p.wp + wx * 0.7 + rx * 0.3 + q2 * 0.012, p.wt, p.wr - wz * 0.6 + rz * 0.3 + q * 0.014);
    lean(id.chest!, p.cp + wx * 0.7 + rx * 0.35, p.ct + this.lagT.x * 0.6, -wz * 0.5 + rz * 0.3 + q2 * 0.016); lean(id.head!, p.np + wx * 0.6 + rx * 0.4 + q * 0.03, -(p.wt + p.ct) * 0.7 + calm * 0.2 * Math.sin(time * 0.7 + ph), p.nr - wz * 0.6 + q2 * 0.04);
    for (const s of [1, -1] as const) {
      const n = s > 0 ? 'L' : 'R', sw = s > 0 ? p.Ls : p.Rs, out = s > 0 ? p.Lo : p.Ro, tw = s > 0 ? p.Lt : p.Rt, el = s > 0 ? p.Le : p.Re, drift = calm * 0.07 * Math.sin(time * 1.1 + ph + s);
      lean(id['arm' + n]!, -sw + wx + drift, tw * s, s * (out + 0.1 * run + wz * s * 0.4) + q * 0.02); lean(id['fore' + n]!, -el + drift, 0, -s * out * 0.25 + q2 * 0.04 * s, 2);
    }
    this.glow(a, name === 'cuts' ? HOT : HEAT, p.hot * (0.9 + 0.1 * Math.sin(time * 9 + ph)), wind); this.u.rim.value.copy(LILAC).multiplyScalar(0.7 + 1.6 * p.hum + 1.5 * p.fold); this.u.crack.value *= 0.8;
  }
  point(name: string, out: THREE.Vector3) { return name === 'head' ? this.at('head', 0, 0.05, 0, out) : name === 'weaponTip' || name === 'hand' ? this.at('foreR', 0, -0.75, 0, out) : name === 'weaponBase' ? this.at('foreR', 0, 0, 0, out) : this.at('chest', 0, 0.2, 0, out); }
}
export const createGlasswight: CharacterFactory = (_def, seed, ctx) => new Glasswight(seed, ctx);
