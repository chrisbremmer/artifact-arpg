// The Crockling in play: six quick legs under a cup. It scuttles with its pincers up, squats and rattles before a jump, tucks everything
// in the air and lands on its face. Struck, it goes over on its back and kicks.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/crockling.ts';
import { acts, Foe } from './foe.ts';
import { clamp, euler, smooth, Spring } from './rig.ts';

// y: cup height, z: shift, p, r: pitch and roll, sy: stretch, claw: raise, nip: how far apart, tuck: legs drawn in, wide: stance, hot: fire.
const CH = ['y', 'z', 'p', 'r', 'sy', 'claw', 'nip', 'tuck', 'wide', 'hot'] as const; type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { y: 0.27, sy: 1, claw: 0.25, nip: 0.3, wide: 1, hot: 0.8 };
const A = acts<C>(CH, REST, {
  idle: [{ t: 0 }], walk: [{ t: 0, y: 0.29, p: 0.06, claw: 0.5 }],
  leap: [
    { t: 0 }, { t: 0.55, e: 'o', y: 0.13, z: -0.07, sy: 0.84, p: -0.3, claw: 1.1, nip: 1, wide: 1.25, hot: 2.4 }, { t: 0.94, e: 'io', y: 0.11, z: -0.09, sy: 0.8, p: -0.42, hot: 3.6, claw: 1.3 },
    { t: 1.1, e: 'ii', y: 0.36, z: 0, sy: 1.2, p: -0.5, tuck: 0.3, wide: 1, hot: 3 }, { t: 1.5, e: 'o', y: 0.6, sy: 1.02, p: 0.1, tuck: 1, claw: 1.5, nip: 1 }, { t: 2, e: 'i', y: 0.2, p: 0.85, tuck: 0.2, sy: 1.1, claw: 0.3 },
    { t: 2.12, e: 'oo', y: 0.09, sy: 0.72, p: 0.5, tuck: 0, wide: 1.5, nip: 0, claw: -0.2, hot: 0.9 }, { t: 2.65, e: 'io', y: 0.12, sy: 0.95, p: 0.3, hot: 0.5 }, { t: 3, e: 'back', ...REST, p: 0 },
  ],
  stagger: [
    { t: 0 }, { t: 0.45, e: 'o', y: 0.42, r: 1.9, tuck: 0.7, claw: 1.2, nip: 1, hot: 0.4 }, { t: 0.8, e: 'i', y: 0.26, r: 3.1, tuck: 0.35 }, { t: 1.1, e: 'o', y: 0.3 }, { t: 1.3, e: 'i', y: 0.26 },
    { t: 2.25, e: 'l', r: 3.2, tuck: 0.5 }, { t: 2.7, e: 'io', y: 0.44, r: 5.4, tuck: 0.6 }, { t: 3, e: 'o', ...REST, r: 6.2832, tuck: 0 },
  ],
  rise: [{ t: 0, y: 0.1, wide: 0.5, tuck: 1, r: 0.15, hot: 0.1, claw: -0.3 }, { t: 1.8, e: 'io', r: -0.1 }, { t: 2.4, e: 'back', y: 0.36, tuck: 0, r: 0, wide: 1.1, claw: 1.2, hot: 1.6 }, { t: 3, ...REST }],
}, { leap: 0.05, stagger: 0.02, idle: 0.1, walk: 0.08, rise: 0.01 });
const HEAT = new THREE.Color(1, 0.3, 0.05), to = new THREE.Vector3(), pole = new THREE.Vector3(), a1 = new THREE.Vector3();
/** Where each leg points: out to the side, front pair forward, back pair back. Neighbours in the list never touch on the body, so they alternate. */
const OUT: [number, number][] = [[0.36, 0.27], [-0.43, 0.01], [0.32, -0.27], [-0.36, 0.27], [0.43, 0.01], [-0.32, -0.27]];
/** A mismatched set: every cup came from a different shelf. */
const SET: [number, number, number][] = [[1, 0.98, 0.94], [0.62, 0.78, 0.8], [1, 0.74, 0.5], [0.8, 0.86, 0.6], [0.95, 0.66, 0.6], [0.72, 0.68, 0.86]];

class Crockling extends Foe<C> {
  private bob = new Spring(8, 0.3); private landed = -1;
  constructor(seed: number, ctx: ViewCtx) { super('crockling', pack, seed, ctx, A, { feet: 6, top: 0.65, cell: 7 }); const c = SET[Math.floor(this.vary(4) * SET.length)]!; this.body.mat.color.setRGB(c[0], c[1], c[2]); this.build = 1.02 + 0.2 * this.vary(5); }
  protected override give() { return 2; }
  protected override pieces = 4; protected override keep = 1.6;
  protected override splitChance() { return 0.75; }
  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    this.act(a, dt, 'rise', 0.5); const p = this.p, S = this.solver, id = S.id, name = this.clipName, t = this.t, ph = this.phase, run = clamp(Math.hypot(a.vx, a.vz) / 4), wind = name === 'leap' && t < 1 ? smooth(0.1, 0.9, t) : 0, kick = name === 'stagger' && t > 0.8 && t < 2.6 ? 1 : 0;
    for (const F of this.feet) if (F.landed) this.bob.v -= 0.25; this.bob.step(0, dt); const chat = wind * 0.012 * Math.sin(time * 88) + (kick ? 0.02 * Math.sin(time * 33) : 0), air = a.y > 0.02;
    const B = S.p[id.cup!]!.set(chat, p.y + this.bob.x * 0.05 + 0.006 * Math.sin(time * 5 + ph), p.z), sq = 1 / Math.sqrt(Math.max(0.4, p.sy)); euler(p.p + this.recoilX.x * 0.3 + this.lagX.x * -0.5, this.lagT.x + (name === 'idle' ? 0.25 * Math.sin(time * 1.9 + ph) : 0), p.r + this.recoilZ.x * 0.3 + run * 0.09 * Math.sin(time * 31 + ph) + chat * 4, S.q[id.cup!]!); S.s[id.cup!]!.set(sq, p.sy, sq); B.y = Math.max(B.y, 0.09);
    for (const s of [1, -1]) { const w = 0.12 * Math.sin(time * 6.5 + ph + s) * (1 - wind) + wind * 0.25 * Math.sin(time * 40 + s); S.turn(id[s > 0 ? 'clawL' : 'clawR']!, -p.claw + w, s * (0.15 + p.nip * 0.7), 0); }
    const co = Math.cos(this.yaw), si = Math.sin(this.yaw), sc = this.scale;
    for (let i = 0; i < 6; i++) {
      const [ox, oz] = OUT[i]!, F = this.feet[i]!, wx = this.x + (ox * co + oz * si) * p.wide * sc, wz = this.z + (-ox * si + oz * co) * p.wide * sc;
      if (air || p.tuck > 0.15 || this.arriving) F.snap(wx, wz, this.yaw); else F.step(wx + a.vx * 0.03, wz + a.vz * 0.03, this.yaw, a.vx, a.vz, dt, this.feet[(i + 1) % 6]!, 0.09 * sc, 0.062);
      const dx = (F.x - this.x) / sc, dz = (F.z - this.z) / sc; to.set(dx * co - dz * si, 0.012 + F.y * 1.3, dx * si + dz * co);
      // In the air or on its back the legs belong to the cup, not to the floor.
      const free = Math.max(smooth(0.1, 0.5, p.tuck), smooth(0.5, 1.2, p.r) * (1 - smooth(5.2, 6, p.r))); if (free > 0) { const w = kick * Math.sin(time * 24 + i * 2.1); a1.set(ox * (0.95 - 0.35 * p.tuck), -0.16 + 0.1 * p.tuck + 0.09 * w, oz * 0.8 + 0.07 * w).applyQuaternion(S.q[id.cup!]!).add(B); to.lerp(a1, free); }
      pole.set(ox * 1.2, 0.9, oz * 1.2); if (free > 0.5) pole.applyQuaternion(S.q[id.cup!]!); S.limb(id['leg' + i]!, id['tib' + i]!, id['toe' + i]!, to, pole, 1);
    }
    this.glow(a, HEAT, p.hot, wind); this.u.crack.value *= 0.7;
  }
  protected override late(a: Actor, _w: WorldView, dt: number) {
    if (dt <= 0 || a.hitstop > 0 || this.broken) return; const m = a.move;
    if (m.name === 'leap' && this.t >= 2 && this.landed !== m.n) { this.landed = m.n; this.bob.v -= 2; this.ctx.vfx.burst('dust', this.x, 0.08, this.z, { count: 4, scale: 0.6 }); this.ctx.vfx.burst('chip', this.x, 0.1, this.z, { ny: 1, count: 4, scale: 0.6, speed: 0.6 }); }
  }
  point(name: string, out: THREE.Vector3) { return name === 'weaponTip' || name === 'hand' ? this.at('clawL', 0, 0, 0.2, out) : this.at('cup', 0, name === 'head' ? 0.25 : 0.1, 0, out); }
}
export const createCrockling: CharacterFactory = (_def, seed, ctx) => new Crockling(seed, ctx);
