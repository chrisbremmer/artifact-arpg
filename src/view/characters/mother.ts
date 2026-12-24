// Mother Lustre in play: she never steps, she pours herself from place to place, and everything that hangs on her arrives late.
// The ladle does the talking: it goes up before anything lands. Under the last coat there is only a small pot trying not to be seen.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import type { CeramicExtra } from '../materials.ts';
import { SHED } from '../../sim/bosses/mother.ts';
import { castLow } from '../env/geo.ts';
import { loadModel } from '../models/load.ts';
import { RIGS } from '../models/rigs.ts';
import pack from '../../gen/mother.ts';
import { Figure, hull } from './figure.ts';
import { beat, clamp, clip, damp, lerp, sample, smooth, Spring, wrap, type Clip, type Key } from './rig.ts';

// b: waist (height, forward, pitch, roll), sp: turns on the spot, fl: skirts flung out, c: chest, n: head.
// r/l: hands in the body's own space: wrist x y z, then where the hand looks: pitch, turn, roll. The ladle runs along the right hand's +z.
const CH = ['by', 'bz', 'bp', 'br', 'sp', 'fl', 'cp', 'ct', 'cr', 'np', 'nt', 'nr', 'rx', 'ry', 'rz', 'rp', 'rt', 'rr', 'lx', 'ly', 'lz', 'lp', 'lt', 'lr'] as const;
type C = (typeof CH)[number]; const I = Object.fromEntries(CH.map((c, i) => [c, i])) as Record<C, number>, N = CH.length, TURN = Math.PI * 2;
type P = Partial<Record<C, number>>;
const REST: P = { np: 0.08, rx: -0.66, ry: 1.42, rz: 0.42, rp: -1.15, rt: -0.35, lx: 0.68, ly: 1.5, lz: 0.4, lp: -1.1, lt: 0.5, lr: 0.5 };
const HOME: P = { by: 0, bz: 0, bp: 0, br: 0, fl: 0, cp: 0, ct: 0, cr: 0, nt: 0, nr: 0, rr: 0, ...REST };
const pose = (keys: Key<C>[]): Clip => clip(CH, REST, keys);
const CLIPS: Record<string, Clip> = {
  idle: pose([{ t: 0 }]),
  walk: pose([{ t: 0, by: -0.04, bp: 0.1, cp: 0.08, np: -0.1, rx: -0.78, ry: 1.36, rz: 0.12, rp: -0.75, rt: -0.7, lx: 0.86, ly: 1.42, lz: 0.05, lr: 0.9 }]),
  // Coils down with the ladle wrapped round her, holds, and lets go: two full turns, hems flying.
  twirl: pose([
    { t: 0 },
    { t: 0.55, e: 'io', by: -0.2, sp: -0.7, fl: -0.25, cp: 0.12, ct: -0.65, np: 0.05, nt: 0.9, rx: 0.32, ry: 1.72, rz: 0.52, rp: -0.35, rt: 1.9, lx: -0.12, ly: 1.4, lz: 0.55, lt: -0.8 },
    { t: 0.88, e: 'o', by: -0.26, sp: -1.0, ct: -0.85, nt: 1.2, ry: 1.8 },
    { t: 1, e: 'i', by: 0.02, sp: 1.9, fl: 0.9, cp: 0.05, ct: 0.3, nt: 0.2, rx: -0.95, ry: 1.52, rz: 0.4, rp: 0.02, rt: -1.2, lx: 1.0, ly: 1.62, lz: 0.1, lp: -1.4, lt: 1.2, lr: 1.2 },
    { t: 2, e: 'l', sp: TURN * 1.35, fl: 1, br: 0.05 },
    { t: 2.5, e: 'o', by: -0.06, sp: TURN * 2, fl: 0.25, br: 0, ct: 0, rt: -0.9 },
    { t: 3, e: 'io', ...HOME, sp: TURN * 2 },
  ]),
  // Over the shoulder, across, and over again: each swing sends a rope of glaze down the floor.
  pour: pose([
    { t: 0 },
    { t: 0.6, e: 'io', by: 0.05, bp: -0.08, cp: -0.22, ct: -0.45, nt: 0.35, rx: -0.55, ry: 2.65, rz: -0.25, rp: -2.3, rt: 0.1, lx: 0.45, ly: 1.75, lz: 0.75, lp: -1.4 },
    { t: 0.86, e: 'o', bp: -0.12, cp: -0.28, ry: 2.72, rz: -0.36, rp: -2.55 },
    { t: 1, e: 'ii', by: -0.12, bp: 0.2, cp: 0.32, ct: 0.2, np: -0.2, nt: 0, fl: 0.25, rx: -0.2, ry: 1.45, rz: 1.02, rp: 0.3, lx: 0.85, ly: 1.5, lz: -0.2 },
    { t: 1.3, e: 'o', by: 0, bp: 0.02, cp: 0, ct: 0.75, nt: -0.5, rx: 0.62, ry: 1.95, rz: 0.55, rp: -0.7, rt: 1.7 },
    { t: 1.5, e: 'ii', by: -0.1, bp: 0.12, cp: 0.2, ct: -0.35, nt: 0.2, rx: -0.55, ry: 1.4, rz: 0.92, rp: 0.15, rt: -0.35 },
    { t: 1.78, e: 'o', by: 0.06, bp: -0.1, cp: -0.25, ct: -0.45, rx: -0.5, ry: 2.7, rz: -0.3, rp: -2.5, rt: 0 },
    { t: 2, e: 'ii', by: -0.2, bp: 0.28, cp: 0.42, ct: 0.25, np: -0.3, nt: 0, fl: 0.35, rx: -0.12, ry: 1.25, rz: 1.05, rp: 0.42 },
    { t: 2.4, e: 'o', by: -0.16 }, { t: 3, e: 'io', ...HOME },
  ]),
  // Sinks, draws the ladle out behind her like an oar, and is gone.
  skate: pose([
    { t: 0 },
    { t: 0.6, e: 'io', by: -0.3, bz: -0.2, bp: 0.25, cp: 0.3, ct: -0.3, np: -0.45, nt: 0.25, fl: 0.2, rx: -0.85, ry: 1.3, rz: -0.5, rp: 0.12, rt: 2.9, lx: 0.45, ly: 1.4, lz: 0.85, lp: -1.5, lt: 0 },
    { t: 0.94, e: 'o', by: -0.36, bz: -0.34, bp: 0.3, rz: -0.6 },
    { t: 1, e: 'l', bz: -0.1, bp: 0.42, cp: 0.35, np: -0.6, fl: -0.2, ly: 1.55, lz: 0.98 },
    { t: 2.6, e: 'l', bz: 0, by: -0.3 },
    { t: 2.75, e: 'o', by: -0.24, bp: -0.1, cp: 0.1, np: 0.1, fl: 0.45, rx: -0.95, rz: 0.2, rp: -0.4, rt: -1.2, lx: 0.95, ly: 1.4, lz: 0.15 },
    { t: 3, e: 'io', ...HOME },
  ]),
  // Three glides with a full turn on the spot between them.
  waltz: pose([
    { t: 0 },
    { t: 0.6, e: 'io', by: -0.24, bp: 0.15, cp: 0.18, ct: -0.3, np: -0.3, fl: 0.2, rx: -0.95, ry: 1.55, rz: -0.35, rp: 0.05, rt: 2.6, lx: 0.55, ly: 1.7, lz: 0.75, lp: -1.6 },
    { t: 1, e: 'i', bp: 0.32, cp: 0.25, fl: 0 }, { t: 1.2, e: 'l' }, { t: 1.32, e: 'o', bp: -0.04, cp: 0, fl: 0.7, sp: 1.6 }, { t: 1.46, e: 'o', bp: 0.12, fl: 0.3, sp: TURN }, { t: 1.5, e: 'i', bp: 0.32, cp: 0.25, fl: 0 },
    { t: 1.7, e: 'l' }, { t: 1.82, e: 'o', bp: -0.04, cp: 0, fl: 0.7, sp: TURN + 1.6 }, { t: 1.96, e: 'o', bp: 0.12, fl: 0.3, sp: TURN * 2 }, { t: 2, e: 'i', bp: 0.32, cp: 0.25, fl: 0 },
    { t: 2.45, e: 'l' }, { t: 2.65, e: 'o', bp: -0.08, cp: 0.1, fl: 0.4, rx: -0.95, rz: 0.2, rp: -0.4, rt: -1.2, lx: 0.95, ly: 1.4, lz: 0.15 }, { t: 3, e: 'io', ...HOME, sp: TURN * 2 },
  ]),
  // A deep scoop, and the whole ladleful goes up.
  rain: pose([
    { t: 0 },
    { t: 0.5, e: 'o', by: -0.28, bp: 0.2, cp: 0.35, ct: -0.25, np: -0.1, fl: 0.2, rx: -0.6, ry: 1.0, rz: 0.55, rp: 0.55, rt: -0.4, lx: 0.7, ly: 1.7, lz: 0.3 },
    { t: 1, e: 'i', by: 0.16, bp: -0.1, cp: -0.35, ct: 0.2, np: -0.45, fl: -0.15, rx: -0.3, ry: 2.85, rz: 0.4, rp: -1.7, rt: 0, lx: 0.65, ly: 2.6, lz: 0.2, lp: -2.7, lr: 0.3 },
    { t: 2.3, e: 'o', by: 0.1, cp: -0.28, ry: 2.8, rp: -1.95 }, { t: 3, e: 'io', ...HOME },
  ]),
  // Arms and hems open as wide as the room, then she gathers it all in, three pulls.
  ripple: pose([
    { t: 0 },
    { t: 0.5, e: 'io', by: 0.08, cp: -0.15, np: -0.25, fl: 0.7, rx: -1.05, ry: 2.35, rz: 0.1, rp: -0.6, rt: -1.45, lx: 1.05, ly: 2.35, lz: 0.1, lp: -2.2, lt: 1.3 },
    { t: 0.88, e: 'o', by: 0.14, cp: -0.25, np: -0.35, fl: 1, ry: 2.5, ly: 2.5, sp: -0.3 },
    { t: 1, e: 'ii', by: -0.08, cp: 0.12, np: 0, fl: 0.5, sp: 0.5, rx: -0.92, ry: 1.7, rz: 0.45, rp: -0.9, lx: 0.92, ly: 1.7, lz: 0.45, lp: -1.4 },
    { t: 1.28, e: 'o', by: 0.05, fl: 0.7, ry: 2.05, ly: 2.05 }, { t: 1.48, e: 'ii', by: -0.12, cp: 0.22, fl: 0.3, sp: 1.1, rx: -0.62, ry: 1.65, rz: 0.62, lx: 0.62, ly: 1.65, lz: 0.62 },
    { t: 1.76, e: 'o', by: 0.06, cp: 0, fl: 0.5, ry: 2.2, ly: 2.2 }, { t: 2, e: 'ii', by: -0.3, cp: 0.42, np: 0.35, fl: 0.9, sp: 1.8, rx: -0.3, ry: 1.5, rz: 0.62, rp: -1.3, rt: 0.3, lx: 0.3, ly: 1.5, lz: 0.62 },
    { t: 2.5, e: 'o', by: -0.22, fl: 0.2, sp: TURN * 0.6 }, { t: 3, e: 'io', ...HOME, sp: TURN },
  ]),
  // The welcome: a curtsy to the floor, then the ladle up like a sceptre.
  roar: pose([
    { t: 0 }, { t: 0.95, e: 'io', by: -0.46, bp: 0.12, cp: 0.55, np: 0.45, fl: 0.6, rx: -1.0, ry: 1.2, rz: 0.1, rp: -0.1, rt: -1.3, lx: 1.0, ly: 1.2, lz: 0.1, lp: -0.6, lt: 1.2, lr: 1 },
    { t: 1.2, e: 'l' }, { t: 1.75, e: 'back', by: 0.12, bp: -0.08, cp: -0.25, np: -0.3, fl: 0, rx: -0.6, ry: 2.65, rz: 0.35, rp: -1.45, rt: 0, lx: 0.95, ly: 1.9, lz: 0.2, lp: -1.5, lr: 1.1 },
    { t: 2.4, e: 'l' }, { t: 3, e: 'io', ...HOME },
  ]),
  // Something is coming loose. She tries to hold it on, and cannot.
  shift: pose([
    { t: 0 }, { t: 0.3, e: 'oo', by: -0.2, bz: -0.2, bp: -0.1, cp: 0.4, np: 0.5, fl: -0.3, rx: -0.12, ry: 1.75, rz: 0.52, rp: -1.4, rt: 0.6, lx: 0.12, ly: 2.15, lz: 0.46, lp: -2.6, lt: -0.3, lr: 0 },
    { t: 1.1, e: 'io', by: -0.34, cp: 0.62, np: 0.65, ct: 0.15 }, { t: 1.28, e: 'back', by: 0.14, bz: 0, bp: -0.12, cp: -0.4, ct: 0, np: -0.5, fl: 1, rx: -1.0, ry: 2.2, rz: 0, rp: -1.2, rt: -1.2, lx: 1.0, ly: 2.2, lz: 0, lp: -2.2, lt: 0.8, lr: 0.8 },
    { t: 1.9, e: 'l', by: 0.08, fl: 0.5 }, { t: 2.4, e: 'io', by: -0.05, cp: -0.05, np: 0.05, nt: 0.3, fl: 0.1, rx: -0.7, ry: 1.9, rz: 0.4 }, { t: 3, e: 'io', ...HOME },
  ]),
  // Down in a heap of skirts, ladle on the floor.
  stagger: pose([
    { t: 0 }, { t: 0.22, e: 'oo', by: 0.04, bz: -0.35, bp: -0.35, cp: -0.35, np: -0.5, br: 0.14, fl: 0.5, rx: -0.95, ry: 2.2, rz: 0.1, rp: -0.8, rt: -0.8, lx: 0.95, ly: 2.35, lz: 0.2, lp: -2.4 },
    { t: 0.7, e: 'i', by: -0.6, bz: -0.05, bp: 0.12, br: -0.06, cp: 0.55, cr: -0.12, np: 0.5, nr: 0.35, fl: 1, rx: -0.95, ry: 0.42, rz: 0.55, rp: 0.12, rt: -0.8, lx: 0.55, ly: 0.75, lz: 0.72, lp: -0.9 },
    { t: 2.3, e: 'io', by: -0.62, cp: 0.6, nr: -0.15, cr: 0.05 }, { t: 3, e: 'io', ...HOME },
  ]),
  // Poured up out of the floor.
  rise: pose([
    { t: 0, by: -1.0, cp: 0.7, np: 0.7, fl: 1.3, sp: -TURN, rx: -0.3, ry: 0.9, rz: 0.4, rp: -1.5, rt: 0, lx: 0.3, ly: 0.9, lz: 0.4 },
    { t: 1.4, e: 'io', by: -0.5, fl: 0.9, sp: -TURN * 0.5, rx: -0.4, ry: 2.2, rz: 0.4 }, { t: 2.5, e: 'o', by: 0.06, cp: -0.05, np: 0, fl: 0.3, sp: -0.3, rx: -0.5, ry: 2.5 }, { t: 3, e: 'io', ...HOME, sp: 0 },
  ]),
};
const FADE: Record<string, number> = { stagger: 0.06, idle: 0.24, walk: 0.26, rise: 0.01, shift: 0.08 };
/** Which bones each coat takes with it. */
const COATS: string[][] = [['mantle', 'tierA'], ['bodice', 'tierB', 'sleeveR', 'sleeveL'], ['skirt', 'torso', 'head', 'hair', 'armR', 'foreR', 'handR', 'ladle', 'armL', 'foreL', 'handL']], BARE = ['pot', 'pawR', 'pawL'];
const GLOW = new THREE.Color(1, 0.36, 0.05), EMBER = new THREE.Color(0.45, 0.13, 0.02), WHITE = new THREE.Color(1, 1, 1), CRAZED = new THREE.Color(1.25, 1.12, 1.0), a1 = new THREE.Vector3(), to = new THREE.Vector3(), pole = new THREE.Vector3(), EU = new THREE.Euler();

const PALE = [0.06, 0.044, 0.03], DIM = [0.01, 0.007, 0.016];

class Mother extends Figure {
  private reveal = 0; private lamp = 0;
  private cur = new Float32Array(N); private from = new Float32Array(N); private out = new Float32Array(N); private fade = 1; private fadeDur = 0.1; private n = -1; private clipName = ''; private beatNo = 0; private coats = 0; private look = 0; private drip = 0; private crazed = 0; private lastSpin = 0;
  private pvx = 0; private pvz = 0; private lastYaw = 0; private bodyX = new Spring(2.4, 0.32); private bodyZ = new Spring(2.4, 0.32); private hangX = [new Spring(1.9, 0.22), new Spring(1.6, 0.2), new Spring(2.1, 0.18)]; private hangZ = [new Spring(1.9, 0.22), new Spring(1.6, 0.2), new Spring(2.1, 0.18)]; private fling = new Spring(1.8, 0.25); private twist = new Spring(1.7, 0.25); private hop = new Spring(3.2, 0.3);
  protected override pieces = 26; protected override keep = 6;
  constructor(seed: number, ctx: ViewCtx) {
    super(loadModel('mother', pack, RIGS.mother!), seed, ctx); const u = this.body.mat.u as typeof this.body.mat.u & CeramicExtra; u.top.value = 3; u.cell.value = 2.2; u.fire.value.setRGB(0, 0, 0); this.cur.set(CLIPS.idle!.v[0]!); this.body.mat.emissive.setRGB(0.01, 0.007, 0.016);
    for (const s of Object.values(this.body.skins)) s.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.6, 0), 6);
  }
  protected override give() { return 1.2; }
  protected override splitChance() { return 0.85; }

  override shatter(nx: number, nz: number, force: number) { super.shatter(nx, nz, force); this.body.mat.u.crack.value = 0.22; }

  protected animate(a: Actor, w: WorldView, dt: number, time: number) {
    const u0 = this.body.mat.u as typeof this.body.mat.u & CeramicExtra, m = a.move, S = this.solver, id = S.id, rising = a.spawnT > 0, name = rising ? 'rise' : CLIPS[m.name] ? m.name : 'idle', phase = (a as Actor & { ai?: Record<string, number> }).ai?.phase ?? 0; this.scale = 1.06 + 0.26 * smooth(0, 1, this.reveal); if (this.coats > 2) this.reveal = Math.min(1, this.reveal + dt * 1.6); if (this.coats > 2) u0.rim.value.setRGB(0.2, 0.15, 0.09); else if (this.coats < 1) u0.rim.value.setRGB(0.42, 0.34, 0.4); else u0.rim.value.setRGB(0.2, 0.16, 0.1); this.body.mat.emissive.fromArray(this.coats > 2 ? PALE : DIM);
    const off = m.name === 'shift' && m.t < SHED ? phase - 1 : phase; if (off < this.coats) this.coats = off; while (this.coats < off) this.shed(this.coats++);
    for (let c = 0; c < 3; c++) for (const b of COATS[c]!) S.s[id[b]!]!.setScalar(c < this.coats ? 0.0001 : 1); for (const b of BARE) S.s[id[b]!]!.setScalar(this.coats > 2 ? 1 : 0.0001);
    if (m.n !== this.n || name !== this.clipName) { if (this.clipName === '') this.fade = 1; else { this.from.set(this.cur); this.from[I.sp] = wrap(this.from[I.sp]!); this.fade = 0; } this.fadeDur = FADE[name] ?? 0.14; this.beatNo = 0; this.n = m.n; this.clipName = name; }
    const t = rising ? 3 * clamp(1 - a.spawnT / (this.spawnMax || 1)) : name === 'idle' || name === 'walk' ? 0 : beat(m.t, m.dur, m.hitAt); sample(CLIPS[name]!, t, this.out);
    this.fade = Math.min(1, this.fade + dt / this.fadeDur); const k = this.fade * this.fade * (3 - 2 * this.fade), c = this.cur; for (let i = 0; i < N; i++) c[i] = lerp(this.from[i]!, this.out[i]!, k);
    const g = (n: C) => c[I[n]]!, s = Math.sin(this.yaw), co = Math.cos(this.yaw), lx = a.vx * co - a.vz * s, lz = a.vx * s + a.vz * co, wind = m.hitAt.length && !rising ? smooth(0.3, 0.95, t) * (t < 1 ? 1 : 0) : 0;
    const now = ((a as Actor & { brittle?: number }).brittle ?? 0) > 0 ? 1 : 0; this.crazed += (now - this.crazed) * damp(now ? 9 : 2, dt);
    const u = this.body.mat.u, hp = clamp(a.hp / (a.maxHp || 1)), breaking = m.name === 'shift' && m.t < SHED ? smooth(0, SHED, m.t) : 0;
    u.flash.value *= 0.3; u.fire.value.copy(GLOW).multiplyScalar(this.coats > 2 ? 0 : 0.5 + 1.6 * wind + 1.5 * breaking + 1.1 * this.crazed); if (a.embered) u.fire.value.add(EMBER); u.crack.value = Math.max(this.crazed * (0.6 + 0.08 * Math.sin(time * 5)), breaking * 0.6, this.coats > 2 ? (1 - hp / 0.09) * 0.4 : 0, a.embered ? 0.1 : 0); u.wet.value = this.coats > 2 ? 0 : 0.35 * (1 - this.crazed); this.body.mat.color.lerpColors(WHITE, CRAZED, this.crazed); u.dissolve.value = 0;
    if (dt > 0) {
      const ax = clamp((lx - this.pvx) / dt, -60, 60), az = clamp((lz - this.pvz) / dt, -60, 60), W = clamp(wrap(this.yaw - this.lastYaw) / dt, -8, 8) + clamp((g('sp') - this.lastSpin) / dt, -16, 16) * (this.fade >= 1 ? 1 : 0); this.pvx = lx; this.pvz = lz; this.lastYaw = this.yaw; this.lastSpin = g('sp');
      this.bodyX.step(clamp(-az * 0.006, -0.16, 0.16), dt); this.bodyZ.step(clamp(ax * 0.006, -0.16, 0.16), dt); this.fling.step(clamp(Math.abs(W) * 0.05, 0, 0.7), dt); this.twist.step(clamp(-W * 0.05, -0.5, 0.5), dt); this.hop.step(0, dt);
      for (let i = 0; i < 3; i++) { this.hangX[i]!.step(clamp(lz * 0.035 - az * 0.006, -0.35, 0.35), dt); this.hangZ[i]!.step(clamp(-lx * 0.035 + ax * 0.006, -0.35, 0.35), dt); }
    }
    if (this.coats > 2) { this.bare(a, w, t, name, time, dt); return; }
    this.spin = g('sp');
    const br = Math.sin(time * 1.6), br2 = Math.sin(time * 0.9 + 1), rx = this.recoilX.x, rz = this.recoilZ.x, shake = (wind * 0.006 + breaking * 0.02) * Math.sin(time * 71), by = g('by') + 0.012 * br, bz = g('bz'), drop = clamp((1.32 + by) / 1.32, 0.12, 1.3), fl = Math.max(-0.3, g('fl') + this.fling.x);

    // ---- skirts: they keep the floor and give in the middle; each coat swings on its own, later than the one below
    const base = id.base!, wide = 1 / Math.sqrt(Math.max(0.4, drop)); S.joint(base);
    const skirt = (n: string, i: number, sw: number, lift: number) => { S.turn(id[n]!, this.hangX[i]!.x * sw, this.twist.x * (0.4 + 0.5 * i), this.hangZ[i]!.x * sw); const on = COATS[0]!.includes(n) ? this.coats < 1 : COATS[1]!.includes(n) ? this.coats < 2 : true; if (!on) return; const f = 1 + 0.32 * fl * lift; S.s[id[n]!]!.set(wide * f, drop * (1 - 0.2 * fl * lift), wide * f); };
    S.off[id.skirt!]!.set(shake + g('bz') * 0, 1.32 + by, bz); skirt('skirt', 0, 0.25, 0.45); S.s[id.skirt!]!.x += 0.008 * br2;
    // Tiers hang from the waist, not from the scaled skirt.
    S.p[id.tierB!]!.copy(S.p[id.skirt!]!); S.s[id.skirt!]!.y = drop; for (const [n, i, sw, lift, y] of [['tierB', 1, 0.7, 0.9, -0.03], ['tierA', 2, 0.95, 1.2, 0]] as const) { skirt(n, i, sw, lift); S.p[id[n]!]!.set(shake, 1.32 + by + y, bz); }

    // ---- trunk
    S.off[id.torso!]!.set(shake, 1.32 + by, bz); S.turn(id.torso!, g('bp') + g('cp') * 0.55 + this.bodyX.x + rx * 0.3 + 0.015 * br, g('ct') + this.twist.x * 0.25, g('br') + g('cr') + this.bodyZ.x + rz * 0.3 + 0.018 * br2);
    for (const n of ['bodice', 'mantle']) S.turn(id[n]!, 0, 0, 0); if (this.coats < 1) S.s[id.mantle!]!.setScalar(1 + 0.012 * br + 0.05 * Math.max(0, fl));
    const h = w.hero, look = name === 'idle' || name === 'walk' || name === 'pour' ? clamp(wrap(Math.atan2(h.x - this.x, h.z - this.z) - this.yaw), -0.9, 0.9) : 0; this.look += (look - this.look) * damp(6, dt);
    S.turn(id.head!, g('np') + g('cp') * 0.35 - this.bodyX.x + rx * 0.5 + 0.03 * br2, g('nt') + this.look * 0.7, g('nr') + 0.06 * br2 + this.bodyZ.x); S.s[id.head!]!.setScalar(1.34); S.s[id.hair!]!.setScalar(1.2); S.turn(id.hair!, this.hangX[2]!.x * 0.35 + rx * 0.2, 0, this.hangZ[2]!.x * 0.35 + rz * 0.2);

    // ---- arms; sleeves swing free of them, and the ladle keeps its line
    for (const [q, side] of [['r', -1], ['l', 1]] as const) {
      const o = I[(q + 'x') as C], U = side < 0 ? 'R' : 'L', arm = id['arm' + U]!, hand = id['hand' + U]!, fore = id['fore' + U]!; to.set(c[o]! + shake, c[o + 1]! + by * 0.6 + 0.02 * Math.sin(time * 1.3 + side), c[o + 2]! + bz); to.x += this.bodyZ.x * -0.3; to.z += this.bodyX.x * 0.6;
      S.joint(arm); pole.set(side * 1.2, -0.7, -0.6); S.limb(arm, fore, hand, to, pole, -1); EU.set(c[o + 3]! + 0.04 * br, c[o + 4]!, c[o + 5]!, 'YXZ');
      // At rest the hand hangs down its forearm; the pose turns it in the body's space.
      S.q[hand]!.setFromEuler(EU); const sl = id['sleeve' + U]!; S.turn(sl, this.hangX[1]!.x * 0.8, 0, this.hangZ[1]!.x * 0.8 - side * 0.25 * Math.max(0, fl));
    }
    S.turn(id.ladle!, 0, 0, 0); for (const n of ['pot', 'pawR', 'pawL']) S.joint(id[n]!);
  }

  /** The little pot. It hides behind its own hands, and only takes them down to swing. */
  private bare(a: Actor, w: WorldView, t: number, name: string, time: number, dt: number) {
    const S = this.solver, id = S.id, m = a.move, flail = name === 'flail' || m.name === 'flail', T = flail ? beat(m.t, m.dur, m.hitAt) : t, sp = Math.hypot(a.vx, a.vz), wind = flail ? smooth(0, 0.85, T) * (T < 1 ? 1 : 0) : 0, whirl = flail && T >= 0.94 ? smooth(0.94, 2.7, T) : 0, toss = name === 'rain' ? smooth(0, 0.6, t) * (1 - smooth(0.8, 1.05, t)) : 0, up = name === 'rain' ? smooth(0.85, 1.1, t) * (1 - smooth(1.4, 2.6, t)) : 0, down = name === 'stagger' ? smooth(0, 0.4, t) * (1 - smooth(2.6, 3, t)) : 0;
    this.spin = flail ? -0.8 * wind + (T >= 0.94 ? whirl * TURN * 2 - 0.8 * (1 - smooth(0.94, 1.1, T)) : 0) : 0; const hop = sp > 0.4 ? Math.abs(Math.sin(time * 7.5)) : 0, shiver = 0.012 * Math.sin(time * 53) * (1 - down), sq = this.squash.x * 0.12 + 0.1 * hop - 0.16 * Math.max(wind, toss) + 0.14 * up + 0.05 * Math.sin(time * 3.1) * 0.4;
    for (const n in id) if (!BARE.includes(n)) S.p[id[n]!]!.set(0, 0.4, 0);
    S.off[id.pot!]!.set(shiver, 0.16 * hop + 0.28 * up + 0.1 * whirl * (1 - whirl) * 4, 0); S.joint(id.base!); S.turn(id.pot!, this.recoilX.x * 0.3 + 0.12 * Math.max(wind, toss) - 0.25 * up + 0.5 * down, 0, this.recoilZ.x * 0.3 + 0.1 * Math.sin(time * 7.5) * (sp > 0.4 ? 1 : 0) + down * 0.35); S.s[id.pot!]!.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
    this.hide += ((flail || name === 'rain' || name === 'stagger' ? 0 : name === 'shift' ? 1 : 0.62 + 0.38 * Math.sin(time * 1.1) ** 2) - this.hide) * damp(9, dt);
    for (const [n, side] of [['pawR', -1], ['pawL', 1]] as const) { const i = id[n]!; S.off[i]!.set(side * lerp(0.52, 0.36, this.hide), lerp(0.5, 0.34, this.hide), lerp(0.1, 0.5, this.hide)); const out = whirl > 0 && whirl < 1 ? 1 : wind, H = this.hide; S.turn(i, lerp(-0.2 - 2.6 * up, -2.75, H), 0, lerp(side * (0.35 + 1.2 * out + 0.5 * down), side * 0.55, H)); }
    void w;
  }
  private hide = 1;

  /** A coat lets go: its pieces fly, the rest of her stays where she is. */
  private shed(c: number) {
    if (this.first0 || !this.ctx.physics) return; const { physics, engine } = this.ctx, mat = this.body.mat, sc = this.scale, R = Math.random; this.body.root.updateMatrixWorld(true);
    for (const p of this.model.parts) { if (!COATS[c]!.includes(this.model.bones[p.bone]!)) continue; const bone = this.body.bones[p.bone]!; if (bone.scale.x < 0.05) continue;
      for (const s of p.sherds.length ? p.sherds : [p]) {
        const own = mat.clone(); if (c > 1) { own.color.multiplyScalar(0.3); own.emissive.setRGB(0, 0, 0); if (own.u) { own.u.fire.value.setRGB(0, 0, 0); own.u.wet.value = 0; } } const mesh = new THREE.Mesh(s.geo, own); castLow(mesh); mesh.receiveShadow = true; mesh.applyMatrix4(bone.matrixWorld); engine.scene.add(mesh); a1.copy(s.center).applyMatrix4(bone.matrixWorld); const dx = a1.x - this.x, dz = a1.z - this.z, l = Math.hypot(dx, dz) || 1, v = 3 + R() * 3;
        physics.body(mesh, { shape: 'hull', size: [s.size.x * sc, s.size.y * sc, s.size.z * sc], points: hull(s.geo), mass: 2, vel: [(dx / l) * v, 1.5 + R() * 3, (dz / l) * v], spin: [(R() - 0.5) * 9, (R() - 0.5) * 9, (R() - 0.5) * 9], bounce: 0.25, life: 5 + R() * 3 });
      } }
  }
  private get first0() { return this.clipName === ''; }

  protected override late(a: Actor, _w: WorldView, dt: number, time: number) {
    if (dt <= 0 || a.hitstop > 0 || this.broken) return; const { vfx } = this.ctx, m = a.move, moving = Math.hypot(a.vx, a.vz);
    if (a.spawnT > 0) { if ((this.drip += dt * 26) > 1) { this.drip = 0; const q = time * 9; vfx.burst('slip', this.x + Math.sin(q), 0.2, this.z + Math.cos(q), { ny: 1, count: 3, speed: 0.9, color: '#a87a26' }); } return; }
    if (m.hitAt.length && this.beatNo < m.hitAt.length && m.t >= m.hitAt[this.beatNo]! * m.dur) { this.beatNo++; this.hop.v += 1; this.fling.v += 2; if (this.coats < 3 && (m.name === 'pour' || m.name === 'rain')) { this.at('ladle', 0, 0.1, 1.45, a1); vfx.burst('slip', a1.x, a1.y, a1.z, { nx: Math.sin(this.yaw), ny: m.name === 'rain' ? 2 : 0.2, nz: Math.cos(this.yaw), count: 16, speed: 1.6, color: '#c08a2e' }); } }
    if (this.coats > 2) { if ((this.lamp -= dt) < 0) { this.lamp = 1.1; this.ctx.engine.light(this.x, 1.6, this.z, '#ffdfae', 18, 5, 2.4); } if (moving > 0.4 && (this.drip += dt * 5) > 1) { this.drip = 0; vfx.burst('dust', this.x, 0.08, this.z, { count: 2, scale: 0.7, speed: 0.6 }); } return; }
    if ((this.drip += dt * (moving > 6 ? 34 : 3)) > 1) { this.drip = 0; const q = Math.random() * 6.28, HEX = ['#7a3488', '#2c7a3a', '#a87a26'][this.coats]!; if (moving > 6) vfx.burst('slip', this.x + Math.sin(q), 0.12, this.z + Math.cos(q), { nx: Math.sin(q), ny: 0.8, nz: Math.cos(q), count: 3, speed: 1.1, color: HEX }); else { this.at(this.coats < 1 ? 'tierA' : this.coats < 2 ? 'tierB' : 'handL', Math.sin(q) * 0.6, -0.5, Math.cos(q) * 0.6, a1); vfx.burst('slip', a1.x, a1.y, a1.z, { ny: 0, count: 1, speed: 0.1, color: HEX }); } }
  }
  point(name: string, out: THREE.Vector3) {
    if (this.coats > 2) return this.at('pot', 0, name === 'head' ? 0.8 : 0.5, 0.2, out);
    switch (name) { case 'weaponTip': return this.at('ladle', 0, 0, 1.45, out); case 'weaponBase': return this.at('ladle', 0, 0, 0.2, out); case 'head': return this.at('head', 0, 0.2, 0.1, out); case 'hand': return this.at('handR', 0, -0.1, 0, out); default: return this.at('torso', 0, 0.4, 0.2, out); }
  }
}
export const createMother: CharacterFactory = (_def, seed, ctx) => new Mother(seed, ctx);
