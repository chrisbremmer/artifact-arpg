// The Unbroken in play: it hangs a hand's breadth off the floor and wastes nothing. Every cut starts from stillness and stops dead.
// After its plate breaks the pieces circle it and are dealt out like cards; after its face breaks, the fire it was guarding shows.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import type { CeramicExtra } from '../materials.ts';
import { SNAP } from '../../sim/bosses/unbroken.ts';
import { castLow } from '../env/geo.ts';
import { loadModel } from '../models/load.ts';
import { RIGS } from '../models/rigs.ts';
import pack from '../../gen/unbroken.ts';
import { Figure, hull } from './figure.ts';
import { beat, clamp, clip, damp, euler, lerp, sample, smooth, Spring, wrap, type Clip, type Key } from './rig.ts';

// up: height off the floor, b: hips (forward, pitch, roll), sp: turns on the spot, c: chest, n: head, pl: how far the plate stands off.
// r/l: wrist x y z in the body's own space, then where the hand looks: pitch, turn, roll. The blade runs along the right hand's +z.
const CH = ['up', 'bz', 'bp', 'br', 'sp', 'cp', 'ct', 'cr', 'np', 'nt', 'nr', 'pl', 'rx', 'ry', 'rz', 'rp', 'rt', 'rr', 'lx', 'ly', 'lz', 'lp', 'lt', 'lr'] as const;
type C = (typeof CH)[number]; const I = Object.fromEntries(CH.map((c, i) => [c, i])) as Record<C, number>, N = CH.length, TURN = Math.PI * 2;
type P = Partial<Record<C, number>>;
const REST: P = { up: 0.12, np: 0.06, rx: -0.58, ry: 1.3, rz: 0.3, rp: 0.55, rt: -0.35, lx: 0.5, ly: 1.42, lz: 0.42, lp: -1.0, lt: -0.4, lr: 0.3 };
const HOME: P = { bz: 0, bp: 0, br: 0, cp: 0, ct: 0, cr: 0, nt: 0, nr: 0, pl: 0, rr: 0, ...REST };
const pose = (keys: Key<C>[]): Clip => clip(CH, REST, keys);
const CLIPS: Record<string, Clip> = {
  idle: pose([{ t: 0 }]),
  walk: pose([{ t: 0, up: 0.16, bp: 0.22, cp: 0.05, np: -0.18, rx: -0.68, ry: 1.25, rz: -0.15, rp: 0.25, rt: -2.6, lx: 0.55, ly: 1.4, lz: 0.2 }]),
  // Right to left, left to right, a pause, and one from over the head.
  cuts: pose([
    { t: 0 },
    { t: 0.6, e: 'io', bp: 0.05, ct: -0.75, nt: 0.7, rx: -0.95, ry: 1.75, rz: -0.35, rp: -0.35, rt: -2.3, lx: 0.3, ly: 1.6, lz: 0.65, lp: -1.4 }, { t: 0.9, e: 'o', ct: -0.88, rz: -0.45, rt: -2.5 },
    { t: 1, e: 'ii', bz: 0.15, bp: 0.18, ct: 0.25, nt: 0, rx: -0.1, ry: 1.4, rz: 0.95, rp: 0.1, rt: 0 },
    { t: 1.08, e: 'o', ct: 0.7, nt: -0.5, rx: 0.6, ry: 1.45, rz: 0.55, rt: 1.6 }, { t: 1.32, e: 'io', ct: 0.8, rx: 0.62, ry: 1.7, rz: 0.4, rt: 2.2, rp: -0.25 },
    { t: 1.44, e: 'ii', bp: 0.18, ct: -0.2, nt: 0, rx: -0.3, ry: 1.4, rz: 0.95, rp: 0.1, rt: 0 }, { t: 1.5, e: 'o', ct: -0.6, nt: 0.4, rx: -0.9, rz: 0.4, rt: -1.6 },
    { t: 1.78, e: 'io', up: 0.35, bz: -0.1, bp: -0.12, cp: -0.35, ct: 0, nt: 0, np: 0, rx: -0.2, ry: 2.55, rz: -0.05, rp: -2.3, rt: 0, lx: 0.2, ly: 2.4, lz: 0, lp: -2.2, lt: 0 }, { t: 1.93, e: 'o', up: 0.4, cp: -0.42, rp: -2.6 },
    { t: 2, e: 'ii', up: 0.06, bz: 0.25, bp: 0.35, cp: 0.4, np: -0.3, rx: -0.12, ry: 1.2, rz: 0.95, rp: 0.38, lx: 0.12, ly: 1.2, lz: 0.85, lp: -0.6 }, { t: 2.5, e: 'l' }, { t: 3, e: 'io', ...HOME },
  ]),
  // Draws back to one long line behind the point.
  lunge: pose([
    { t: 0 }, { t: 0.6, e: 'io', up: 0.08, bz: -0.35, bp: 0.12, ct: -0.8, nt: 0.75, rx: -0.45, ry: 1.72, rz: -0.55, rp: 0.02, rt: 0, lx: 0.12, ly: 1.7, lz: 0.85, lp: -1.5, lt: 0 }, { t: 0.95, e: 'o', bz: -0.5, bp: 0.16, rz: -0.65 },
    { t: 1, e: 'ii', up: 0.2, bz: 0.1, bp: 0.75, cp: 0.12, ct: 0.45, np: -0.75, nt: -0.3, rx: -0.12, ry: 1.5, rz: 1.35, rp: 0.02, lx: 0.65, ly: 1.4, lz: -0.55, lp: 0.3 }, { t: 2.42, e: 'l' }, { t: 2.65, e: 'o', bp: -0.05, cp: 0.1, np: 0, rz: 0.9 }, { t: 3, e: 'io', ...HOME },
  ]),
  // Straight up out of the light, and straight down.
  fall: pose([
    { t: 0 }, { t: 0.2, e: 'o', up: 0.02, bp: 0.1, cp: 0.25, np: 0.2 }, { t: 0.42, e: 'i', up: 6.5, bp: -0.1, cp: -0.2, np: -0.3, rx: -0.1, ry: 2.4, rz: 0.3, rp: 1.4, rt: 0, lx: 0.1, ly: 2.35, lz: 0.32, lp: -1.6, lt: 0 },
    { t: 0.9, e: 'l', up: 6.5, ry: 2.2, ly: 2.35, rp: 1.55 }, { t: 1, e: 'i', up: 0.12, bp: 0.1, cp: 0.35, np: 0.1, rx: -0.1, ry: 1.75, rz: 0.62, lx: 0.1, ly: 1.95, lz: 0.6 }, { t: 2.3, e: 'o', up: 0.04, cp: 0.42 }, { t: 2.6, e: 'io', up: 0.2, cp: 0, ry: 2.0 }, { t: 3, e: 'io', ...HOME },
  ]),
  // Blade upright before the face. The answer is one whole turn.
  wait: pose([
    { t: 0 }, { t: 0.2, e: 'o', up: 0.2, cp: -0.05, np: 0.12, rx: -0.06, ry: 1.52, rz: 0.5, rp: -1.57, rt: 0, lx: 0.1, ly: 1.36, lz: 0.5, lp: -1.6, lt: -0.4, lr: 0 }, { t: 0.62, e: 'l' },
    { t: 0.95, e: 'io', up: 0.12, sp: -0.7, ct: -0.7, nt: 0.8, rx: -0.85, ry: 1.5, rz: -0.35, rp: 0.02, rt: -2.4 }, { t: 1, e: 'ii', sp: 1.2, ct: 0.3, nt: 0, rx: -0.75, ry: 1.45, rz: 0.55, rt: -0.9, lx: 0.8, lz: 0.1 }, { t: 2.1, e: 'l', sp: 1.6 }, { t: 2.5, e: 'o', sp: TURN }, { t: 3, e: 'io', ...HOME, sp: TURN },
  ]),
  fan: pose([
    { t: 0 }, { t: 0.7, e: 'io', up: 0.3, bp: -0.1, cp: -0.15, ct: 0.5, nt: -0.3, rx: -0.75, ry: 1.2, rz: -0.2, rp: 0.8, lx: 0.15, ly: 1.9, lz: 0.75, lp: -2.0, lt: -0.6 },
    { t: 1, e: 'i', ct: -0.1, nt: 0.1, lx: 0.65, lz: 0.7, lp: -1.6, lt: 0.5 }, { t: 2, e: 'l', ct: -0.65, nt: 0.4, lx: 0.95, lz: 0.25, lt: 1.3 }, { t: 3, e: 'io', ...HOME },
  ]),
  // Blade down into the floor; the lines run out from it.
  cross: pose([
    { t: 0 }, { t: 0.6, e: 'io', up: 0.7, cp: -0.15, np: -0.1, rx: -0.09, ry: 2.35, rz: 0.4, rp: 1.45, rt: 0, lx: 0.09, ly: 2.5, lz: 0.42, lp: -1.6, lt: 0 }, { t: 0.92, e: 'o', up: 0.85 },
    { t: 1, e: 'ii', up: 0.1, cp: 0.32, np: 0.05, ry: 1.72, rz: 0.62, ly: 1.9, lz: 0.62, rp: 1.55 }, { t: 1.3, e: 'o', up: 0.4 }, { t: 1.5, e: 'ii', up: 0.1, sp: 0.785 }, { t: 1.8, e: 'o', up: 0.4 }, { t: 2, e: 'ii', up: 0.06, sp: 1.57, cp: 0.4 }, { t: 2.5, e: 'l' }, { t: 3, e: 'io', ...HOME, sp: 0 },
  ]),
  blaze: pose([
    { t: 0 }, { t: 0.7, e: 'io', up: 0.35, bp: -0.12, cp: -0.35, np: -0.45, rx: -0.95, ry: 1.3, rz: -0.35, rp: 0.7, rt: -1.6, lx: 0.95, ly: 1.4, lz: -0.3, lp: -0.6, lr: 0.8 }, { t: 0.96, e: 'o', cp: -0.45, np: -0.6 },
    { t: 1, e: 'ii', up: 0.2, bp: 0.12, cp: 0.25, np: 0.12 }, { t: 2.52, e: 'l' }, { t: 2.7, e: 'io', up: 0.06, cp: 0.4, np: 0.5, lx: 0.45, ly: 1.1, lz: 0.4 }, { t: 3, e: 'io', ...HOME },
  ]),
  // The salute.
  roar: pose([{ t: 0 }, { t: 0.7, e: 'io', cp: -0.08, rx: -0.08, ry: 1.75, rz: 0.48, rp: -1.57, rt: 0, lx: 0.45, ly: 1.2, lz: 0.05, lp: 0 }, { t: 1.7, e: 'l' }, { t: 2.2, e: 'oo', ct: -0.35, nt: 0.3, rx: -0.95, ry: 1.25, rz: 0.55, rp: 0.75, rt: -0.8 }, { t: 3, e: 'io', ...HOME }]),
  // It has never felt this before, and looks to see what it was.
  shift: pose([
    { t: 0 }, { t: 0.4, e: 'oo', bz: -0.25, bp: -0.25, cp: -0.3, np: -0.45, up: 0.3, rx: -0.95, ry: 1.7, rz: -0.1, rp: 0.2, rt: -1.4, lx: 0.9, ly: 1.9, lz: 0.1 }, { t: 1, e: 'l' }, { t: 1.12, e: 'o', bz: 0, bp: 0.2, cp: 0.45, np: 0.5, nr: 0.25, up: 0.03, rx: -0.75, ry: 0.95, rz: 0.4, rp: 0.7, lx: 0.1, ly: 1.95, lz: 0.35, lp: -2.6, lt: -0.3 },
    { t: 1.9, e: 'l', np: 0.55 }, { t: 2.3, e: 'io', up: 0.35, bp: -0.1, cp: -0.2, np: -0.2, nr: 0, rx: -0.95, ry: 1.7, rz: 0.2, rp: -0.3, rt: -0.9, lx: 0.9, ly: 1.5, lz: 0.1, lp: -0.8 }, { t: 3, e: 'io', ...HOME },
  ]),
  // Down on the point of the blade.
  stagger: pose([
    { t: 0 }, { t: 0.22, e: 'oo', bz: -0.4, bp: -0.35, cp: -0.3, np: -0.5, br: 0.15, rx: -0.95, ry: 1.9, rz: 0, rp: -0.6, rt: -1, lx: 0.95, ly: 1.9, lz: 0.2 }, { t: 0.6, e: 'i', up: -0.42, bz: 0, bp: 0.45, br: -0.1, cp: 0.4, np: 0.45, nr: 0.2, rx: -0.4, ry: 1.75, rz: 0.75, rp: 1.4, rt: 0, lx: 0.55, ly: 0.75, lz: 0.6, lp: -0.4 },
    { t: 2.35, e: 'io', np: 0.55, nr: -0.1 }, { t: 3, e: 'io', ...HOME },
  ]),
  // It cracks, goes down on its blade, tries to stand as it always has, and the fire has other ideas.
  end: pose([
    { t: 0 }, { t: 0.18, e: 'oo', bz: -0.3, bp: -0.3, cp: -0.3, np: -0.4, rx: -0.95, ry: 1.9, rz: 0, rp: -0.6, rt: -1, lx: 0.95, ly: 1.9, lz: 0.2 }, { t: 0.62, e: 'i', up: -0.42, bz: 0, bp: 0.5, br: -0.12, cp: 0.42, np: 0.5, nr: 0.22, rx: -0.35, ry: 1.75, rz: 0.75, rp: 1.45, rt: 0, lx: 0.12, ly: 1.4, lz: 0.4, lp: -1.4 },
    { t: 1.0, e: 'l' }, { t: 1.62, e: 'io', up: 0.02, bp: 0.12, br: 0, cp: 0.12, np: 0.1, nr: 0, rx: -0.35, ry: 1.95, rz: 0.7 }, { t: 1.8, e: 'i', up: -0.2, bp: 0.4, cp: 0.4, np: 0.45, nr: -0.2 },
    { t: 2.45, e: 'io', up: 0.55, bp: -0.12, cp: -0.42, np: -0.6, nr: 0, rx: -0.95, ry: 1.9, rz: -0.1, rp: 0.7, rt: -1.5, lx: 0.95, ly: 1.9, lz: -0.1, lp: -1.2, lr: 0.8 }, { t: 3, e: 'o', up: 0.8, cp: -0.5, np: -0.7 },
  ]),
  // Hauling at a blade that will not come out.
  stuck: pose([
    { t: 0, bz: 0.2, bp: 0.6, cp: 0.1, np: -0.5, rx: -0.12, ry: 1.5, rz: 1.1, rp: 0.02, rt: 0, lx: 0.12, ly: 1.5, lz: 0.95 }, { t: 0.5, e: 'o', bz: -0.1, bp: 0.15, np: 0.2 }, { t: 1.1, e: 'io', bz: -0.3, bp: -0.3, cp: -0.2 }, { t: 1.5, e: 'io', bz: 0, bp: 0.15, cp: 0.1 }, { t: 2.2, e: 'io', bz: -0.35, bp: -0.35, cp: -0.25 }, { t: 3, e: 'back', ...HOME },
  ]),
  // Lowered into the room, already perfect.
  rise: pose([{ t: 0, up: 7, rx: -0.07, ry: 1.5, rz: 0.48, rp: 1.5, rt: 0, lx: 0.07, ly: 1.66, lz: 0.48, lp: -1.5 }, { t: 2.2, e: 'o', up: 0.2 }, { t: 3, e: 'io', ...HOME }]),
};
const FIRE = { e: 'fx' as const, name: 'unbroken.burn', id: 0, x: 0, y: 0, z: 0, nx: 0, nz: 0, r: 1 };
const FADE: Record<string, number> = { stagger: 0.05, stuck: 0.04, idle: 0.22, walk: 0.2, rise: 0.01, shift: 0.05, wait: 0.08, end: 0.05 };
const HEART = new THREE.Color(1.5, 0.62, 0.16), EMBER = new THREE.Color(0.45, 0.13, 0.02), COOL = new THREE.Color(0.5, 0.62, 0.84), HOT = new THREE.Color(1.1, 0.84, 0.7), a1 = new THREE.Vector3(), to = new THREE.Vector3(), pole = new THREE.Vector3(), EU = new THREE.Euler(), q0 = new THREE.Quaternion();

/** Light held in the glaze itself: it takes the colour painted there, so white stays white in any light and the blue stays blue. */
const LIT = new THREE.Color(0.38, 0.4, 0.43);
function glowFromWithin(m: THREE.Material) {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => key.call(m) + '-lit';
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('totalEmissiveRadiance += kEmit;', 'totalEmissiveRadiance *= vColor.rgb; totalEmissiveRadiance += kEmit;'); };
}

class Unbroken extends Figure {
  private cur = new Float32Array(N); private from = new Float32Array(N); private out = new Float32Array(N); private fade = 1; private fadeDur = 0.1; private n = -1; private clipName = ''; private lost = 0; private look = 0; private hot = 0; private card = new Float32Array(6); private drip = 0; private burn = 0;
  private pvx = 0; private pvz = 0; private lastYaw = 0; private bodyX = new Spring(2.8, 0.4); private bodyZ = new Spring(2.8, 0.4); private tailX = new Spring(1.7, 0.22); private tailZ = new Spring(1.7, 0.22); private plate = new Spring(3, 0.3);
  protected override pieces = 30; protected override keep = 18;
  constructor(seed: number, ctx: ViewCtx) {
    super(loadModel('unbroken', pack, RIGS.unbroken!), seed, ctx); const u = this.body.mat.u as typeof this.body.mat.u & CeramicExtra; u.top.value = 3; u.cell.value = 2; u.fire.value.setRGB(0, 0, 0); this.cur.set(CLIPS.idle!.v[0]!); glowFromWithin(this.body.mat); this.body.mat.emissive.copy(LIT);
    for (const s of Object.values(this.body.skins)) s.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.8, 0), 9);
  }
  protected override give() { return 1; }
  protected override splitChance() { return 0.9; }
  override shatter(nx: number, nz: number, force: number) { super.shatter(nx, nz, force); this.body.mat.u.crack.value = 0.2; }

  protected animate(a: Actor, w: WorldView, dt: number, time: number) {
    const m = a.move, S = this.solver, id = S.id, rising = a.spawnT > 0, ai = (a as Actor & { ai?: Record<string, number> }).ai ?? {}, phase = ai.phase ?? 0; this.scale = 1.24;
    const name = rising ? 'rise' : CLIPS[m.name] ? m.name : 'idle', off = m.name === 'shift' && m.t < SNAP ? phase - 1 : phase; if (off < this.lost) this.lost = off; while (this.lost < off) this.snap(this.lost++);
    if (m.n !== this.n || name !== this.clipName) { if (this.clipName === '') this.fade = 1; else { this.from.set(this.cur); this.from[I.sp] = wrap(this.from[I.sp]!); this.fade = 0; } this.fadeDur = FADE[name] ?? 0.12; this.n = m.n; this.clipName = name; }
    let t = rising ? 3 * clamp(1 - a.spawnT / (this.spawnMax || 1)) : name === 'idle' || name === 'walk' ? 0 : beat(m.t, m.dur, m.hitAt); if (name === 'wait' && t > 0.6 && !ai.struck) t = lerp(2.5, 3, smooth(0.6, 1, t)); // nobody took the bait
    sample(CLIPS[name]!, t, this.out);
    this.fade = Math.min(1, this.fade + dt / this.fadeDur); const k = this.fade * this.fade * (3 - 2 * this.fade), c = this.cur; for (let i = 0; i < N; i++) c[i] = lerp(this.from[i]!, this.out[i]!, k);
    const g = (n: C) => c[I[n]]!, s = Math.sin(this.yaw), co = Math.cos(this.yaw), lx = a.vx * co - a.vz * s, lz = a.vx * s + a.vz * co, wind = m.hitAt.length && !rising ? smooth(0.3, 0.95, t) * (t < 1 ? 1 : 0) : 0, now = ((a as Actor & { brittle?: number }).brittle ?? 0) > 0 ? 1 : 0; this.hot += (now - this.hot) * damp(now ? 9 : 2, dt);
    const u = this.body.mat.u, hp = clamp(a.hp / (a.maxHp || 1)), breaking = m.name === 'shift' && m.t < SNAP ? smooth(0, SNAP, m.t) : 0, beam = (ai.beam ?? 0) > 0 ? 1 : 0, last = m.name === 'end' ? clamp(m.t / m.dur) : 0;
    // Not one crack shows until the first piece goes.
    u.flash.value *= 0.3; u.crack.value = Math.max(this.hot * (0.55 + 0.08 * Math.sin(time * 5)), breaking * 0.5, this.lost ? 0.1 + 0.28 * (1 - hp) : 0, last ? 0.35 + 0.65 * last : 0, a.embered ? 0.1 : 0); u.fire.value.copy(HEART).multiplyScalar(3.4 * last * last + 0.7 + 0.12 * Math.sin(time * 8) + 1.1 * wind + (this.lost > 1 ? 0.8 : 0) + 2.2 * beam + 0.7 * this.hot); if (a.embered) u.fire.value.add(EMBER); u.wet.value = 0.06 * (1 - this.hot); this.body.mat.color.lerpColors(COOL, HOT, this.hot); u.dissolve.value = 0;
    if (dt > 0) {
      const ax = clamp((lx - this.pvx) / dt, -90, 90), az = clamp((lz - this.pvz) / dt, -90, 90), W = clamp(wrap(this.yaw - this.lastYaw) / dt, -8, 8); this.pvx = lx; this.pvz = lz; this.lastYaw = this.yaw;
      this.bodyX.step(clamp(lz * 0.018 - az * 0.002, -0.2, 0.2), dt); this.bodyZ.step(clamp(-lx * 0.03, -0.2, 0.2), dt); this.tailX.step(clamp(lz * 0.05 - az * 0.004, -0.6, 0.6), dt); this.tailZ.step(clamp(-lx * 0.06 - W * 0.05, -0.5, 0.5), dt); this.plate.step(clamp(W * 0.05, -0.4, 0.4), dt);
    }
    this.spin = g('sp'); const br = Math.sin(time * 1.5), br2 = Math.sin(time * 0.85 + 1), rx = this.recoilX.x, rz = this.recoilZ.x, still = name === 'wait' && t < 1 ? 0 : 1, up = g('up') + 0.035 * br * still, bz = g('bz'), shake = (wind * 0.004 + 0.016 * last * last) * Math.sin(time * 77);

    // ---- one straight line from the point of the drop to the crest; only what hangs below swings
    S.joint(id.base!); S.off[id.hips!]!.set(shake, 1.2 + up, bz); S.turn(id.hips!, g('bp') + this.bodyX.x + rx * 0.25, 0, g('br') + this.bodyZ.x + rz * 0.25); S.turn(id.tail!, this.tailX.x - g('bp') * 0.45 + 0.02 * br2 * still, 0, this.tailZ.x);
    S.turn(id.chest!, g('cp') + rx * 0.2 + 0.012 * br * still, g('ct'), g('cr') + rz * 0.2); const h = w.hero, look = ['idle', 'walk', 'fan', 'wait'].includes(name) ? clamp(wrap(Math.atan2(h.x - this.x, h.z - this.z) - this.yaw), -0.8, 0.8) : 0; this.look += (look - this.look) * damp(7, dt);
    S.turn(id.head!, g('np') + rx * 0.4, g('nt') + this.look * 0.8, g('nr') + 0.02 * br2 * still); S.s[id.head!]!.setScalar(1.22); S.turn(id.face!, breaking * 0.12 * Math.sin(time * 60) * (this.lost ? 1 : 0), 0, 0); S.s[id.face!]!.setScalar(this.lost > 1 ? 0.0001 : 1.22);
    S.turn(id.halo!, -0.12 + this.plate.x * 0.3 + rx * 0.3, this.plate.x, time * 0.12); S.s[id.halo!]!.setScalar(this.lost > 0 ? 0.0001 : 1);
    this.pieces6(a, w, name, m.t, m.dur, m.hitAt, wind, up, dt, time);

    // ---- arms
    for (const [q, side] of [['r', -1], ['l', 1]] as const) {
      const o = I[(q + 'x') as C], U = side < 0 ? 'R' : 'L', arm = id['arm' + U]!, hand = id['hand' + U]!; to.set(c[o]! + shake, c[o + 1]! + up - 0.12 + 0.012 * br2 * still, c[o + 2]! + bz); to.z += this.bodyX.x * 0.6;
      S.joint(arm); pole.set(side * 1.1, -0.9, -0.5); S.limb(arm, id['fore' + U]!, hand, to, pole, -1); EU.set(c[o + 3]!, c[o + 4]!, c[o + 5]!, 'YXZ'); S.q[hand]!.setFromEuler(EU);
    }
    S.turn(id.blade!, 0, 0, 0);
  }

  /** The broken plate: circling, or held out as a hand of cards, each thrown along the line that was drawn for it. */
  private pieces6(a: Actor, w: WorldView, name: string, t: number, dur: number, hitAt: readonly number[], wind: number, up: number, dt: number, time: number) {
    const S = this.solver, id = S.id, on = this.lost > 0, fan = name === 'fan' ? smooth(0, 0.35, t) * (1 - smooth(dur * 0.82, dur, t)) : 0, ai = (a as Actor & { ai?: Record<string, number> }).ai ?? {};
    for (let i = 0; i < 6; i++) {
      const b = id['p' + i]!; if (!on) { S.joint(b); S.s[b]!.setScalar(0.0001); this.card[i] = 0; continue; }
      const f = time * (name === 'cross' ? 3.4 : 1.1) + i * TURN / 6, R = 1.05 + 0.08 * Math.sin(time * 2 + i) - 0.2 * wind * (name === 'cross' ? 1 : 0); let x = Math.sin(f) * R, y = 1.95 + up + 0.12 * Math.sin(time * 1.7 + i * 2), z = Math.cos(f) * R, yaw = f, gone = 0;
      if (fan > 0 && ai.head !== undefined) { // in the body's own space, so take its heading off again
        const w0 = ai.head + (ai.side ?? 1) * (i - 2.5) * 0.3 - this.yaw, at = hitAt[i]! * dur, fly = clamp((t - at + 0.05) / 0.16), r = 1.1 - 0.35 * smooth(at - 0.3, at - 0.05, t) + 9 * fly; gone = fly >= 1 ? 1 : 0; x = lerp(x, Math.sin(w0) * r, fan); z = lerp(z, Math.cos(w0) * r, fan); y = lerp(y, 1.5 + up - 0.5 * fly, fan); yaw = f + wrap(w0 - f) * fan;
      }
      this.card[i] = gone ? 0 : Math.min(1, this.card[i]! + dt * (name === 'fan' ? 8 : 2.2)); S.joint(b); S.p[b]!.set(x, y, z); S.q[b]!.copy(euler(0.35 * (1 - fan), yaw, 0.25 * Math.sin(time * 1.3 + i) * (1 - fan), q0)); S.s[b]!.setScalar(Math.max(0.0001, 0.92 * this.card[i]!));
    } void w;
  }

  /** A piece lets go. The plate becomes its own pieces; the face falls and stays where it fell. */
  private snap(n: number) {
    if (this.clipName === '' || n !== 1 || !this.ctx.physics) return; const { physics, engine } = this.ctx, R = Math.random, sc = this.scale; this.body.root.updateMatrixWorld(true);
    const p = this.model.parts.find(q => q.name === 'face')!, bone = this.body.bones[p.bone]!; if (bone.scale.x < 0.05) return;
    for (const s of p.sherds.length ? p.sherds : [p]) { const mesh = new THREE.Mesh(s.geo, this.body.mat); castLow(mesh); mesh.receiveShadow = true; mesh.applyMatrix4(bone.matrixWorld); engine.scene.add(mesh); physics.body(mesh, { shape: 'hull', size: [s.size.x * sc, s.size.y * sc, s.size.z * sc], points: hull(s.geo), mass: 1, vel: [Math.sin(this.yaw) * 2 + (R() - 0.5) * 2, 2 + R(), Math.cos(this.yaw) * 2 + (R() - 0.5) * 2], spin: [(R() - 0.5) * 6, (R() - 0.5) * 6, (R() - 0.5) * 6], bounce: 0.3, life: 14 }); }
  }

  protected override late(a: Actor, w: WorldView, dt: number) {
    if (dt <= 0 || a.hitstop > 0 || this.broken || a.spawnT > 0) return; const { vfx } = this.ctx, moving = Math.hypot(a.vx, a.vz);
    if (moving > 9 && (this.drip += dt * 30) > 1) { this.drip = 0; vfx.burst('dust', this.x, 0.1, this.z, { nx: -a.vx / moving, nz: -a.vz / moving, count: 2, scale: 1.3 }); }
    if (this.lost > 1 && (this.burn += dt) > 0.05) { this.burn = 0; this.at('head', 0, 0.3, 0.04, a1); FIRE.id = a.id; FIRE.x = a1.x; FIRE.y = a1.y; FIRE.z = a1.z; FIRE.nx = -a.vx * 0.15; FIRE.nz = -a.vz * 0.15; vfx.onEvent(FIRE, w); }
  }
  point(name: string, out: THREE.Vector3) {
    switch (name) { case 'weaponTip': return this.at('blade', 0, 0, 1.85, out); case 'weaponBase': return this.at('blade', 0, 0, 0.3, out); case 'head': return this.at('head', 0, 0.2, 0.15, out); case 'hand': return this.at('handR', 0, -0.1, 0, out); default: return this.at('chest', 0, 0.35, 0.2, out); }
  }
}
export const createUnbroken: CharacterFactory = (_def, seed, ctx) => new Unbroken(seed, ctx);
