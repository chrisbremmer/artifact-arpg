// The Ladler in play: three careful legs under a full ladle. It carries the melt level however the legs go, tips its whole head to pour
// and lets the handle fly up behind. Crowded, it lets go of the brake and swings right round.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/ladler.ts';
import { acts, Foe } from './foe.ts';
import { clamp, euler, smooth, Spring, wrap } from './rig.ts';

// x, y, z: hub, hp, hr: its pitch and roll, yt: turn of the fork, bp, br: tilt of the ladle, lift: the ladle rises in its fork, tp: handle, hot: fire, wide: stance.
const CH = ['x', 'y', 'z', 'hp', 'hr', 'yt', 'bp', 'br', 'lift', 'tp', 'hot', 'wide'] as const; type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { hot: 1.1, wide: 1, bp: -0.04, tp: 0 }, TURN = Math.PI * 2;
const A = acts<C>(CH, REST, {
  idle: [{ t: 0 }], walk: [{ t: 0, y: -0.03, bp: -0.1, wide: 1.04 }],
  pour: [
    { t: 0 }, { t: 0.45, e: 'o', y: -0.13, z: -0.12, hp: -0.14, bp: -0.5, tp: 0.3, wide: 1.14, hot: 2 }, { t: 0.9, e: 'io', y: -0.15, z: -0.15, bp: -0.62, hp: -0.18, hot: 3.4 },   // rocks back, showing its belly
    { t: 1.05, e: 'ii', y: 0.06, z: 0.12, hp: 0.16, bp: 0.75, tp: -0.4, hot: 3.6 }, { t: 1.3, e: 'o', y: 0.1, z: 0.17, bp: 1.15, lift: 0.06 }, { t: 2, e: 'io', bp: 1.24, hot: 2.4 },
    { t: 2.3, e: 'i', bp: 0.5, y: -0.06, z: 0.02, hp: 0, hot: 0.8 }, { t: 2.55, e: 'o', bp: -0.28, lift: 0, tp: 0.1 }, { t: 3, e: 'back', ...REST, y: 0, z: 0, tp: 0 },
  ],
  swing: [
    { t: 0 }, { t: 0.5, e: 'o', y: -0.18, yt: -1.1, hr: 0.1, bp: -0.22, wide: 1.25, hot: 2.2 }, { t: 0.88, e: 'io', y: -0.2, yt: -1.35, hot: 3.6 },
    { t: 1, e: 'ii', yt: 0.5, y: -0.05, hr: -0.08, br: -0.4, tp: -0.35, hot: 3.4 }, { t: 2.2, e: 'l', yt: 3.6 }, { t: 2.5, e: 'o', yt: TURN + 0.35, br: -0.2, hot: 1.6 }, { t: 2.75, e: 'io', yt: TURN - 0.12, br: 0.08, hr: 0, tp: 0 }, { t: 3, e: 'io', ...REST, y: 0, yt: TURN, br: 0 },
  ],
  stagger: [
    { t: 0 }, { t: 0.3, e: 'oo', z: -0.2, y: -0.12, hp: -0.26, hr: 0.18, bp: -0.7, yt: 0.5, hot: 0.5, wide: 1.2 }, { t: 0.9, e: 'io', z: 0.04, hp: 0.16, hr: -0.2, bp: 0.45, yt: -0.45, y: -0.24 },
    { t: 1.6, e: 'io', hp: 0.02, hr: 0.12, bp: -0.35, yt: 0.25, y: -0.18 }, { t: 2.3, e: 'io', bp: 0.18, hr: -0.05, yt: -0.1 }, { t: 3, e: 'io', ...REST, y: 0, z: 0, hp: 0, hr: 0, yt: 0 },
  ],
  rise: [{ t: 0, y: -0.5, wide: 0.5, bp: 0.9, hot: 0.05 }, { t: 1.4, e: 'io', y: -0.42, wide: 0.9, bp: 0.7 }, { t: 2.3, e: 'back', y: 0.05, wide: 1, bp: -0.3, hot: 2 }, { t: 3, e: 'io', ...REST, y: 0 }],
}, { pour: 0.08, swing: 0.06, stagger: 0.03, idle: 0.16, walk: 0.16, rise: 0.01 });
const HEAT = new THREE.Color(1, 0.3, 0.05), to = new THREE.Vector3(), pole = new THREE.Vector3(), q = new THREE.Quaternion(), CYC = 0.95;
const OUT: [number, number][] = [[0.47, 0.33], [-0.47, 0.33], [0, -0.58]];

class Ladler extends Foe<C> {
  private slopX = new Spring(1.5, 0.12); private slopZ = new Spring(1.5, 0.12); private swing = new Spring(1.9, 0.14); private thud = new Spring(5, 0.3);
  constructor(seed: number, ctx: ViewCtx) { super('ladler', pack, seed, ctx, A, { feet: 3, top: 1.75, cell: 3.6 }); }
  protected override give() { return 3; }
  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    this.act(a, dt, 'rise', CYC); const p = this.p, S = this.solver, id = S.id, t = this.t, name = this.clipName, ph = this.phase, st = this.stride, cy = this.cycle * TURN, rx = this.recoilX.x, rz = this.recoilZ.x, calm = name === 'idle' ? 1 : 0.3, br = Math.sin(time * 1.5 + ph);
    const wind = name === 'pour' || name === 'swing' ? smooth(0.2, 0.9, t) * (t < 1 ? 1 : 0) : 0, shake = wind * 0.012 * Math.sin(time * 61);
    for (const F of this.feet) if (F.landed) this.thud.v -= 0.5; this.thud.step(0, dt);

    // The hub rocks from leg to leg; the ladle does its best to stay level.
    const roll = st * 0.07 * Math.sin(cy), nod = st * 0.05 * Math.sin(cy * 3 + 1);
    S.p[id.hub!]!.set(p.x + shake + st * 0.03 * Math.sin(cy), 0.7 + p.y + this.thud.x * 0.05 + st * 0.02 * Math.cos(cy * 3) + calm * 0.012 * br - this.squash.x * 0.03, p.z); euler(p.hp + rx * 0.25 + nod, st * 0.1 * Math.cos(cy), p.hr + rz * 0.25 + roll, S.q[id.hub!]!);
    S.turn(id.yoke!, -nod * 0.5, p.yt + this.lagT.x * 0.7 + calm * 0.22 * Math.sin(time * 0.7 + ph), -roll * 0.6); S.p[id.yoke!]!.y += p.lift;
    if (dt > 0) { this.slopX.step(clamp(this.lagX.x * 1.4 + rx * 0.6, -0.5, 0.5), dt); this.slopZ.step(clamp(this.lagZ.x * 1.4 + rz * 0.6 + roll * 0.6, -0.5, 0.5), dt); this.swing.step(clamp(-this.lagX.x * 1.5 - p.tp * 0.8, -0.8, 0.8), dt); }
    S.turn(id.bowl!, p.bp + this.slopX.x * -0.35 + calm * 0.03 * Math.sin(time * 1.1 + ph), 0, p.br + this.slopZ.x * 0.2 + shake * 3);
    // The melt finds its own level inside the ladle, as far as the walls let it, and sloshes.
    S.joint(id.melt!); const M = S.p[id.melt!]!, over = smooth(0.2, 0.9, p.bp) * smooth(0, 0.2, wind || t < 1 ? 0 : 1); euler(clamp(-p.bp, -0.42, 0.3) + this.slopX.x * 0.5, 0, clamp(-p.br, -0.3, 0.3) + this.slopZ.x * 0.5, q); S.q[id.melt!]!.copy(S.q[id.bowl!]!).multiply(q); to.set(0, 0.02 * Math.sin(time * 3 + ph) * 0.4 - over * 0.12, over * 0.06).applyQuaternion(S.q[id.bowl!]!); M.add(to);
    S.turn(id.tail!, p.tp + this.slopX.x * 0.12, 0, this.slopZ.x * 0.15); S.joint(id.bob!); euler(this.swing.x, this.yaw * 0, -this.slopZ.x * 0.8 + 0.08 * Math.sin(time * 1.9 + ph), S.q[id.bob!]!); euler(0, p.yt, 0, q); S.q[id.bob!]!.premultiply(q);

    for (let i = 0; i < 3; i++) {
      const [ox, oz] = OUT[i]!, pitch = this.foot(i, ox * p.wide, oz * p.wide, dt, a, { cyc: CYC, duty: 0.68, kick: 0.05, knee: 0.17, slack: 0.15, dur: 0.16, toe: Math.atan2(ox, oz) }, to); to.y += 0.035; pole.set(ox * 1.6, 0.8, oz * 1.6).applyQuaternion(S.q[id.hub!]!);
      S.limb(id['leg' + i]!, id['shin' + i]!, id['toe' + i]!, to, pole, 1); euler(pitch * 0.6, wrap(this.feet[i]!.yaw - this.yaw), 0, S.q[id['toe' + i]!]!);
    }
    this.glow(a, HEAT, p.hot * (0.92 + 0.08 * Math.sin(time * 7 + ph)), wind);
  }
  point(name: string, out: THREE.Vector3) { return name === 'head' ? this.at('bowl', 0, 0.1, 0.2, out) : name === 'weaponTip' || name === 'hand' ? this.at('bowl', 0, 0.2, 0.68, out) : name === 'weaponBase' ? this.at('bowl', 0, 0, 0, out) : this.at('yoke', 0, 0.3, 0, out); }
}
export const createLadler: CharacterFactory = (_def, seed, ctx) => new Ladler(seed, ctx);
