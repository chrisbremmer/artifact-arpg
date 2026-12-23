// The Saggar in play: a stout box that shuffles along behind its own door. Winding up it sinks back with the lid chattering; the shove
// is the whole box going forward; then the door drops, the lid flies up, and the bottle inside is caught with nowhere to hide.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import pack from '../../gen/saggar.ts';
import { acts, Foe } from './foe.ts';
import { clamp, euler, lerp, smooth, Spring } from './rig.ts';

// h: hips, b: box pitch, turn, roll; lid and door: how far open; w: bottle height, lean out, pitch, turn; g: hands along the door
// (0 at its edges, 1 thrown wide, -1 pulled in); gz: how far forward they push; hot: fire; fw, fs: stance.
const CH = ['hx', 'hy', 'hz', 'hp', 'ht', 'hr', 'bp', 'bt', 'br', 'lid', 'door', 'wy', 'wz', 'wp', 'wt', 'g', 'gy', 'gz', 'hot', 'fw', 'fs'] as const;
type C = (typeof CH)[number];
const REST: Partial<Record<C, number>> = { hp: 0.05, bp: 0.05, hot: 0.8, fw: 0.3, wz: 0.12 }, OPEN: Partial<Record<C, number>> = { lid: 1.05, door: 1.95, hot: 1.5, wz: 0.03, g: 1, gy: -0.2 };
const A = acts<C>(CH, REST, {
  idle: [{ t: 0 }], walk: [{ t: 0, hp: 0.1, bp: 0.08, fw: 0.28 }],
  shove: [
    { t: 0 },
    { t: 0.4, e: 'o', hy: -0.12, hz: -0.14, hp: -0.06, bp: -0.12, ht: 0.16, wy: -0.06, gz: -0.1, hot: 1.4, lid: 0.02, fs: 0.14, fw: 0.34 },
    { t: 0.84, e: 'io', hy: -0.16, hz: -0.32, hp: -0.12, bp: -0.24, ht: 0.24, wy: -0.1, wp: -0.1, gz: -0.16, hot: 3, lid: 0.12, fs: 0.2 },
    { t: 1, e: 'ii', hy: -0.05, hz: 0.26, hp: 0.3, bp: 0.22, ht: 0, wy: 0, wp: 0.2, gz: 0.2, hot: 3.4, lid: 0, fs: -0.26 },
    { t: 2, e: 'o', hz: 0.3, hp: 0.34, bp: 0.24 }, { t: 3, e: 'io', hz: 0.2, hy: -0.1, hp: 0.16, bp: 0.1, hot: 1.6, fs: -0.1 },
  ],
  open: [
    { t: 0, hz: 0.2, hy: -0.1, hp: 0.16, bp: 0.1, hot: 1.6, fs: -0.1 },
    { t: 0.22, e: 'oo', ...OPEN, hz: 0.02, hy: -0.12, hp: -0.12, bp: -0.12, wy: 0.05, wp: -0.2, fs: 0 },
    { t: 0.7, e: 'io', hy: -0.16, hp: 0.06, bp: 0.02, lid: 0.95, wy: -0.05, wz: -0.12, wp: -0.16, wt: 0.5 },   // it sees you
    { t: 1.25, e: 'io', wt: -0.55, wp: -0.1, hr: 0.05 }, { t: 1.8, e: 'io', wt: 0.3, hr: -0.05, wz: -0.16, wy: -0.08 },
    { t: 2.3, e: 'io', wt: 0, hr: 0, bp: 0.14, hp: 0.1, gy: -0.5, g: 0.5, gz: 0.3, lid: 0.8 },                      // reaches for the door
    { t: 2.72, e: 'i', lid: 0.02, door: 0, g: 0, gy: 0, gz: 0, bp: -0.08, hp: -0.04, hy: -0.04, hot: 1 }, { t: 3, e: 'back', ...REST, lid: 0, wp: 0, wy: 0, hy: 0, hz: 0 },
  ],
  stagger: [
    { t: 0 }, { t: 0.16, e: 'oo', ...OPEN, lid: 1.5, door: 2.1, hz: -0.26, hy: -0.04, hp: -0.3, bp: -0.22, hr: 0.14, br: 0.1, wy: 0.16, wp: -0.4, gy: 0.35, fw: 0.36, hot: 0.9 },
    { t: 0.8, e: 'io', hz: -0.06, hy: -0.2, hp: 0.26, bp: 0.2, hr: -0.12, br: -0.08, lid: 0.7, wp: 0.45, wy: 0, wz: 0.06, gy: -0.35, hot: 0.5 },
    { t: 1.5, e: 'io', hr: 0.07, br: 0.05, wp: 0.3, wt: 0.35, hp: 0.2 }, { t: 2.25, e: 'io', hr: 0, br: 0, wt: -0.2, wp: -0.05, wz: -0.1, hp: 0.12, bp: 0.12, gy: -0.5, g: 0.5, gz: 0.3 },
    { t: 2.75, e: 'i', lid: 0.02, door: 0, g: 0, gy: 0, gz: 0, wt: 0, wp: 0, wz: 0, bp: -0.08, hy: -0.04, hot: 1 }, { t: 3, e: 'back', ...REST, lid: 0, wy: 0, hy: 0, hz: 0 },
  ],
  // A crate somebody left there. Then it stands.
  rise: [{ t: 0, hy: -0.33, hp: 0, bp: 0, hot: 0.05, fw: 0.2, g: -1, gy: -0.2 }, { t: 1.5, e: 'io', hot: 0.4, lid: 0 }, { t: 1.9, e: 'o', lid: 0.35, wy: 0.12, hot: 1.6 }, { t: 2.3, e: 'i', lid: 0, wy: 0 }, { t: 2.7, e: 'back', hy: 0.04, g: 0, gy: 0, fw: 0.3, hot: 0.9 }, { t: 3, ...REST, hy: 0 }],
}, { shove: 0.08, open: 0.02, stagger: 0.04, idle: 0.16, walk: 0.18, rise: 0.01 });
const HEAT = new THREE.Color(1, 0.24, 0.035), to = new THREE.Vector3(), pole = new THREE.Vector3(), a1 = new THREE.Vector3(), CYC = 1.25;

class Saggar extends Foe<C> {
  private lid = new Spring(7, 0.3); private door = new Spring(4.6, 0.24); private jolt = new Spring(6, 0.25); private puff = 0; private banged = -1; private shutAt = 1;
  constructor(seed: number, ctx: ViewCtx) { super('saggar', pack, seed, ctx, A, { top: 2.0, cell: 3 }); }
  protected override give() { return this.p.door > 0.4 ? 3.4 : 1.5; }
  protected override splitChance() { return 0.55; }
  protected override pieces = 10;

  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    this.act(a, dt, 'rise', CYC, 0.94); const p = this.p, S = this.solver, id = S.id, t = this.t, name = this.clipName, ph = this.phase, st = this.stride, cy = this.cycle * 6.2832, sway = Math.sin(cy), dip = Math.cos(cy * 2), rx = this.recoilX.x, rz = this.recoilZ.x;
    const wind = name === 'shove' ? smooth(0.2, 0.95, t) * (t < 1 ? 1 : 0) : 0, shiver = wind * 0.014 * Math.sin(time * 73), br = Math.sin(time * 1.7 + ph), calm = name === 'idle' ? 1 : 0.3;

    // ---- a box has no waist: it rocks from foot to foot like furniture being walked across a room
    S.p[id.hips!]!.set(p.hx + shiver + st * sway * 0.05, 0.46 + p.hy - this.squash.x * 0.02 + st * (0.03 * Math.abs(sway) - 0.02), p.hz); euler(p.hp + rx * 0.08, p.ht + st * 0.13 * Math.cos(cy), p.hr + st * -0.09 * sway + rz * 0.08, S.q[id.hips!]!);
    S.turn(id.box!, p.bp + rx * 0.16 + this.lagX.x * -0.35 + st * 0.02 * dip + calm * br * 0.008, p.bt + this.lagT.x * 0.3, p.br + rz * 0.16 + this.lagZ.x * 0.4);
    const breath = 1 + 0.006 * br * calm + wind * 0.02 * (1 + Math.sin(time * 41)) * 0.5; S.s[id.box!]!.set(breath, breath, breath);

    // ---- lid and door hang on springs, and clap shut
    if (dt > 0) {
      const chat = (name === 'walk' ? 0.05 * Math.max(0, dip) : 0) + wind * 0.07 * Math.max(0, Math.sin(time * 57)); this.lid.w = p.lid > 0.3 || name !== 'open' ? 44 : 70; this.lid.step(p.lid + chat + clamp(rx * 0.3, 0, 0.3), dt); if (this.lid.x < 0) { this.lid.x = 0; this.lid.v = -this.lid.v * 0.3; }
      this.door.w = p.door > 1 ? 26 : 60; this.door.step(p.door, dt); if (this.door.x < 0) { this.door.x = 0; this.door.v = -this.door.v * 0.25; } if (this.door.x > 2.15) { this.door.x = 2.15; this.door.v *= -0.35; }
      const open = p.door > 0.3 ? 1 : 0; if (this.shutAt === 0 && !open) this.jolt.v += 1.6; this.shutAt = open ? 0 : 1; this.jolt.step(0, dt);
    }
    S.turn(id.lid!, -this.lid.x + this.jolt.x * 0.05, shiver, shiver * 1.5); S.turn(id.door!, this.door.x + Math.max(0, rx) * 0.05, 0, 0);

    // ---- the bottle: ducks behind the door, peers over the top, shakes when it is caught
    const bare = smooth(0.4, 1.4, this.door.x), fear = bare * (name === 'open' ? 1 : 0.3) * 0.02 * Math.sin(time * 61); S.turn(id.ware!, p.wp + rx * 0.3 - this.lagX.x * 0.5, p.wt + (1 - bare) * 0.3 * Math.sin(time * 0.7 + ph), rz * 0.3 + this.lagZ.x * 0.6 + fear * 2 + st * 0.06 * sway); a1.set(fear, p.wy + 0.01 * br, p.wz).applyQuaternion(S.q[id.box!]!); S.p[id.ware!]!.add(a1);

    // ---- arms: fists on the edges of the door while it is a shield, out for balance when it is not
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, n = i ? 'R' : 'L', g = p.g, wide = g >= 0 ? lerp(0.66, 1.02, g) : 0.7, wav = g > 0.6 ? 0.08 * Math.sin(time * 9 + i * 2.4 + ph) : 0;
      to.set(s * wide, 0.5 + p.gy + wav + st * 0.03 * sway * s + (g < 0 ? -0.2 : 0), lerp(0.56, 0.2, clamp(Math.abs(g))) + p.gz - rx * 0.1).applyQuaternion(S.q[id.box!]!).add(S.p[id.box!]!); pole.set(s * 1.4, -0.3, -0.8).applyQuaternion(S.q[id.box!]!);
      S.limb(id['arm' + n]!, id['fore' + n]!, id['hand' + n]!, to, pole, -1);
    }
    // ---- feet
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, pitch = this.foot(i, s * p.fw, s * p.fs * (name === 'shove' ? 1 : 0.4), dt, a, { cyc: CYC, duty: 0.56, kick: 0.03, knee: 0.1, slack: t > 0.84 && name === 'shove' ? 0.06 : 0.15, dur: 0.15, toe: s * 0.1 }, to); this.stump(id[i ? 'thighR' : 'thighL']!, id[i ? 'footR' : 'footL']!, id.hips!, to, 0.172, pitch * 0.6, this.feet[i]!.yaw - this.yaw, 0.26, 0.46); }

    this.glow(a, HEAT, p.hot * (0.92 + 0.08 * Math.sin(time * 9 + ph)), wind);
  }
  protected override late(a: Actor, _w: WorldView, dt: number) {
    if (dt <= 0 || a.hitstop > 0 || a.spawnT > 0 || this.broken) return; const { vfx } = this.ctx, m = a.move, s = Math.sin(this.yaw), c = Math.cos(this.yaw), wind = m.name === 'shove' && m.t < m.hitAt[0]! * m.dur;
    this.puff += dt * (wind ? 14 : this.p.door > 1 ? 8 : 0.8); if (this.puff > 1) { this.puff = 0; this.at('box', (Math.random() - 0.5) * 0.7, wind ? 1.15 : 0.9, wind ? 0.45 : -0.4, a1); vfx.burst(wind || this.p.door > 1 ? 'ember' : 'smoke', a1.x, a1.y, a1.z, { count: wind ? 2 : 1, scale: 0.7, speed: wind ? 1.2 : 0.5 }); }
    if (this.banged !== m.n && (m.name === 'open' || m.name === 'stagger')) { this.banged = m.n; this.at('box', 0, 0.6, 0.6, a1); vfx.burst('dust', a1.x, 0.2, a1.z, { nx: s, nz: c, count: 6, scale: 1.1 }); vfx.burst('ember', a1.x, a1.y, a1.z, { nx: s, ny: 0.6, nz: c, count: 12, speed: 1.6 }); }
  }
  point(name: string, out: THREE.Vector3) { return name === 'head' ? this.at('ware', 0, 0.62, 0, out) : name === 'weaponTip' || name === 'weaponBase' ? this.at('door', 0, 0.45, 0.1, out) : name === 'hand' ? this.at('handR', 0, 0, 0, out) : this.at('box', 0, 0.6, 0, out); }
}
export const createSaggar: CharacterFactory = (_def, seed, ctx) => new Saggar(seed, ctx);
