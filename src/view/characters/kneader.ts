// The Kneader in play: a hill of clay that walks on its fists. Nothing in it is stiff, so every move starts as a wave through the body and
// the arms stretch when they reach. Each wind-up lifts the hands well clear of the bulk: from above, the hands are what the player reads.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import type { CeramicExtra } from '../materials.ts';
import { loadModel } from '../models/load.ts';
import { RIGS } from '../models/rigs.ts';
import pack from '../../gen/kneader.ts';
import { Figure } from './figure.ts';
import { beat, clamp, clip, damp, euler, Foot, lerp, sample, smooth, Spring, wrap, type Clip, type Key } from './rig.ts';

// b: belly (shift, height, pitch, turn, roll), c: chest, n: head, m: how far the dish lifts off the face, hot: fire, sk: skirt spread.
// r/l: hands, in the body's own space: wrist x y z, pitch (0 hangs down, -1.5 palm to the floor, -3 straight up), turn, curl, g: planted on the floor.
const CH = ['bx', 'by', 'bz', 'bp', 'bt', 'br', 'cp', 'ct', 'cr', 'np', 'nt', 'nr', 'm', 'hot', 'sk', 'rx', 'ry', 'rz', 'rp', 'rt', 'rc', 'rg', 'lx', 'ly', 'lz', 'lp', 'lt', 'lc', 'lg'] as const;
type C = (typeof CH)[number]; const I = Object.fromEntries(CH.map((c, i) => [c, i])) as Record<C, number>, N = CH.length;
type P = Partial<Record<C, number>>;
const REST: P = { cp: 0.12, np: 0.05, hot: 0.5, rx: -1.18, ry: 0.55, rz: 0.78, rp: 0, rc: 1, rg: 1, lx: 1.18, ly: 0.55, lz: 0.78, lp: 0, lc: 1, lg: 1 };
const HOME: P = { ...REST, bx: 0, by: 0, bz: 0, bp: 0, bt: 0, br: 0, ct: 0, cr: 0, nt: 0, nr: 0, m: 0, sk: 0, rt: 0, lt: 0 };
const pose = (keys: Key<C>[]): Clip => clip(CH, REST, keys);
const CLIPS: Record<string, Clip> = {
  idle: pose([{ t: 0 }]),
  walk: pose([{ t: 0, bp: 0.12, cp: 0.2, np: -0.12, sk: 0.1 }]),
  // Sink, heave both hands overhead, hang, and fall on them with everything it has.
  press: pose([
    { t: 0 },
    { t: 0.28, e: 'o', by: -0.2, bp: 0.12, cp: 0.3, np: 0.2, sk: 0.35, hot: 0.8, rg: 0, lg: 0, rx: -1.0, ry: 0.7, rz: 0.5, lx: 1.0, ly: 0.7, lz: 0.5 },
    { t: 0.66, e: 'io', by: 0.24, bz: -0.18, bp: -0.16, cp: -0.42, np: -0.05, m: 0.4, sk: -0.2, hot: 2, rx: -0.72, ry: 3.25, rz: 0.1, rp: -2.7, rc: 0.15, lx: 0.72, ly: 3.25, lz: 0.1, lp: -2.7, lc: 0.15 },
    { t: 0.88, e: 'o', by: 0.3, bz: -0.24, bp: -0.2, cp: -0.52, m: 0.7, hot: 3, ry: 3.45, rz: -0.12, ly: 3.45, lz: -0.12, rp: -2.9, lp: -2.9 },
    { t: 0.99, e: 'ii', by: -0.28, bz: 0.5, bp: 0.5, cp: 0.62, np: -0.7, m: 0.1, sk: 0.6, hot: 3.4, rx: -0.42, ry: 0.26, rz: 2.45, rp: -1.5, rc: 0, lx: 0.42, ly: 0.26, lz: 2.45, lp: -1.5, lc: 0 },
    { t: 2, e: 'o', by: -0.34, bz: 0.54, sk: 0.5, hot: 1.6 },
    { t: 2.45, e: 'io', by: -0.3, bz: 0.46, hot: 0.7 },
    { t: 3, e: 'io', ...HOME },
  ]),
  // The right arm goes all the way back, then round the front like a gate.
  swipe: pose([
    { t: 0 },
    { t: 0.62, e: 'io', by: -0.06, bt: -0.55, br: 0.1, cp: 0.05, ct: -0.7, cr: 0.16, np: -0.1, nt: 0.9, m: 0.3, hot: 2, rg: 0, rx: -2.5, ry: 2.15, rz: -0.35, rp: -1.2, rt: -1.4, rc: 0.1 },
    { t: 0.82, e: 'o', bt: -0.64, ct: -0.8, nt: 1.05, hot: 2.8, rx: -2.65, ry: 2.25, rz: -0.7, rt: -1.7 },
    { t: 0.93, e: 'i', bt: -0.2, ct: -0.3, cp: 0.24, nt: 0.4, rx: -2.15, ry: 0.75, rz: 1.2, rt: -0.9, sk: 0.3 },
    { t: 1.0, e: 'l', by: -0.16, bt: 0.12, ct: 0.18, cr: -0.12, cp: 0.34, nt: 0, rx: -0.35, ry: 0.5, rz: 2.75, rt: 0.1, hot: 3.2 },
    { t: 2, e: 'l', bt: 0.5, ct: 0.62, nt: -0.4, rx: 1.75, ry: 0.55, rz: 1.75, rt: 1.0 },
    { t: 2.16, e: 'o', bt: 0.66, ct: 0.85, nt: -0.8, rx: 2.15, ry: 0.85, rz: 0.75, rt: 1.6, hot: 1.4 },
    { t: 2.5, e: 'io', bt: 0.56, ct: 0.7, hot: 0.6 },
    { t: 3, e: 'io', ...HOME },
  ]),
  // The body only leans; the hands are aimed below, one at each mark.
  knead: pose([{ t: 0 }, { t: 0.5, e: 'io', by: 0.08, bp: 0.08, cp: 0.1, np: -0.1, m: 0.35, hot: 2 }, { t: 1, e: 'i', by: -0.12, bp: 0.24, cp: 0.36, np: -0.35, sk: 0.35, hot: 2.8 }, { t: 2, e: 'l', hot: 2.8 }, { t: 2.3, e: 'o', by: -0.2, hot: 1 }, { t: 3, e: 'io', ...HOME }]),
  // Digs the right hand into its own shoulder, tears a lump out and throws it over the top.
  fling: pose([
    { t: 0 },
    { t: 0.42, e: 'o', by: -0.1, bt: 0.2, cp: 0.2, ct: 0.3, nt: 0.35, np: 0.25, m: 0.3, hot: 1.5, rg: 0, rx: 0.45, ry: 2.0, rz: 1.0, rp: -1.3, rt: 0.8, rc: 0.9 },
    { t: 0.78, e: 'io', by: 0.14, bt: -0.4, cp: -0.35, ct: -0.45, nt: 0.4, np: -0.1, hot: 2.4, rx: -1.5, ry: 3.0, rz: -0.75, rp: -2.8, rt: 0, rc: 0.7 },
    { t: 1.0, e: 'ii', by: -0.05, bt: 0.24, bp: 0.2, cp: 0.35, ct: 0.4, nt: -0.2, np: -0.3, sk: 0.25, hot: 2.4, rx: -0.45, ry: 2.55, rz: 2.0, rp: -1.8, rc: 0 },
    { t: 2.3, e: 'o', bt: 0.4, cp: 0.5, ct: 0.5, rx: 0.1, ry: 1.0, rz: 2.0, rp: -0.8, hot: 1 },
    { t: 3, e: 'io', ...HOME },
  ]),
  // Forearms together like a plough. It rocks back first, and the whole mass follows the arms.
  drive: pose([
    { t: 0 },
    { t: 0.5, e: 'io', by: -0.1, bz: -0.3, bp: 0.05, cp: 0.1, np: 0.1, m: 0.2, sk: 0.3, hot: 1.6, rg: 0, lg: 0, rx: -0.6, ry: 1.15, rz: 0.95, rp: -0.35, rt: 0.5, lx: 0.6, ly: 1.15, lz: 0.95, lp: -0.35, lt: -0.5 },
    { t: 0.94, e: 'oo', by: -0.2, bz: -0.6, bp: 0.16, cp: 0.3, np: -0.1, m: 0.6, sk: 0.55, hot: 3.2, ry: 0.85, rz: 0.6, ly: 0.85, lz: 0.6 },
    { t: 1, e: 'ii', bz: -0.1, bp: 0.45, cp: 0.42, np: -0.5, rx: -0.48, ry: 0.55, rz: 1.7, rp: -0.7, lx: 0.48, ly: 0.55, lz: 1.7, lp: -0.7 },
    { t: 2, e: 'l', bz: 0.2, sk: -0.35, hot: 3 }, { t: 2.65, e: 'l', hot: 2 }, { t: 3, e: 'io', ...HOME, hot: 1 },
  ]),
  // Three blows on the same spot, each a little lower than the last.
  quake: pose([
    { t: 0 },
    { t: 0.4, e: 'o', by: -0.22, cp: 0.3, sk: 0.4, hot: 1.2, rg: 0, lg: 0, rx: -0.9, ry: 0.7, rz: 0.7, lx: 0.9, ly: 0.7, lz: 0.7 },
    { t: 0.84, e: 'io', by: 0.4, bp: -0.12, cp: -0.35, np: 0.1, m: 0.7, sk: -0.3, hot: 3, rx: -0.85, ry: 3.3, rz: 0.5, rp: -3, rc: 1, lx: 0.85, ly: 3.3, lz: 0.5, lp: -3, lc: 1 },
    { t: 0.99, e: 'ii', by: -0.36, bp: 0.3, cp: 0.5, np: -0.5, sk: 0.7, hot: 3.6, rx: -0.75, ry: 0.5, rz: 1.4, rp: 0, lx: 0.75, ly: 0.5, lz: 1.4, lp: 0 },
    { t: 1.3, e: 'o', by: 0.05, bp: 0.02, cp: 0, sk: 0.1, ry: 2.4, ly: 2.4, rz: 1.0, lz: 1.0 }, { t: 1.49, e: 'ii', by: -0.36, bp: 0.3, cp: 0.5, sk: 0.7, ry: 0.5, ly: 0.5, rz: 1.4, lz: 1.4 },
    { t: 1.78, e: 'o', by: 0, bp: 0.05, cp: 0.05, sk: 0.1, ry: 2.2, ly: 2.2, rz: 1.0, lz: 1.0 }, { t: 1.99, e: 'ii', by: -0.4, bp: 0.34, cp: 0.55, sk: 0.75, ry: 0.5, ly: 0.5, rz: 1.4, lz: 1.4 },
    { t: 2.4, e: 'o', by: -0.36, hot: 1 }, { t: 3, e: 'io', ...HOME },
  ]),
  // Both arms in the floor to the elbow, working like roots. It heaves once for every fist that comes up.
  reach: pose([
    { t: 0 },
    { t: 0.45, e: 'io', by: 0.22, cp: -0.3, np: -0.05, m: 0.4, hot: 2, rg: 0, lg: 0, rx: -1.35, ry: 2.9, rz: 0.4, rp: -2.7, rc: 0, lx: 1.35, ly: 2.9, lz: 0.4, lp: -2.7, lc: 0 },
    { t: 0.75, e: 'ii', by: -0.4, bz: 0.25, bp: 0.35, cp: 0.6, np: -0.5, sk: 0.6, hot: 3, rx: -0.8, ry: -0.35, rz: 1.45, rp: 0, lx: 0.8, ly: -0.35, lz: 1.45, lp: 0 },
    { t: 1, e: 'o', by: -0.3, br: 0.1, hot: 3.4 }, { t: 1.28, e: 'io', br: -0.1 }, { t: 1.5, e: 'io', bz: -0.1, br: 0.1, cp: 0.4 }, { t: 2, e: 'io', br: -0.1, bz: 0.15, cp: 0.6 },
    { t: 2.35, e: 'o', by: -0.36, br: 0, hot: 1 }, { t: 2.65, e: 'back', by: 0.05, cp: 0.1, ry: 0.9, ly: 0.9 }, { t: 3, e: 'io', ...HOME },
  ]),
  // Rears up, spreads its hands and lets the fire out.
  roar: pose([
    { t: 0 }, { t: 0.6, e: 'o', by: -0.25, cp: 0.45, np: 0.4, sk: 0.4, hot: 1, rg: 0, lg: 0, rx: -0.6, ry: 0.8, rz: 1.1, lx: 0.6, ly: 0.8, lz: 1.1 },
    { t: 1.1, e: 'back', by: 0.4, bp: -0.14, cp: -0.42, np: -0.35, m: 0.9, sk: -0.2, hot: 3.4, rx: -2.1, ry: 2.7, rz: 0.7, rp: -2.3, rc: 0, rt: -0.6, lx: 2.1, ly: 2.7, lz: 0.7, lp: -2.3, lc: 0, lt: 0.6 },
    { t: 2.2, e: 'l', by: 0.34, cp: -0.38, nr: 0.12, hot: 2.8 }, { t: 3, e: 'io', ...HOME },
  ]),
  // Presses its own wounds shut, then throws its arms wide with the fire up.
  shift: pose([
    { t: 0 }, { t: 0.5, e: 'o', by: -0.36, bp: 0.2, cp: 0.6, np: 0.5, sk: 0.6, hot: 0.4, rg: 0, lg: 0, rx: 0.12, ry: 1.35, rz: 1.05, rp: -1.2, rt: 0.9, rc: 0.4, lx: -0.12, ly: 1.15, lz: 1.1, lp: -1.2, lt: -0.9, lc: 0.4 },
    { t: 0.95, e: 'io', by: -0.42, br: 0.08, cp: 0.68, hot: 1.4 }, { t: 1.35, e: 'io', br: -0.08, ry: 1.2, ly: 1.4, hot: 2.4 },
    { t: 1.75, e: 'back', by: 0.42, bp: -0.2, br: 0, cp: -0.5, np: -0.45, m: 1, sk: -0.3, hot: 5, rx: -2.3, ry: 2.5, rz: 0.5, rp: -2.2, rt: -0.8, rc: 0, lx: 2.3, ly: 2.5, lz: 0.5, lp: -2.2, lt: 0.8, lc: 0 },
    { t: 2.4, e: 'l', by: 0.36, hot: 3.4 }, { t: 3, e: 'io', ...HOME, hot: 1 },
  ]),
  // Its shape goes. Arms out flat, face on its chest: the invitation to hit it.
  stagger: pose([
    { t: 0 }, { t: 0.25, e: 'oo', by: 0.05, bz: -0.3, bp: -0.3, cp: -0.5, np: -0.6, br: 0.12, cr: 0.16, m: 0.8, hot: 2, rg: 0, lg: 0, rx: -1.9, ry: 1.9, rz: 0.2, rp: -1.6, rc: 0, lx: 1.8, ly: 2.2, lz: 0.4, lp: -1.8, lc: 0 },
    { t: 0.75, e: 'i', by: -0.42, bz: 0.1, bp: 0.4, cp: 0.6, br: -0.05, cr: -0.08, np: 0.62, nr: 0.3, m: 0.5, sk: 0.9, hot: 0.25, rx: -1.35, ry: 0.22, rz: 1.5, rp: -1.45, rt: -0.4, lx: 1.45, ly: 0.22, lz: 1.35, lp: -1.45, lt: 0.5 },
    { t: 2.35, e: 'io', by: -0.45, nr: -0.2, cr: 0.05, hot: 0.2 }, { t: 3, e: 'io', ...HOME },
  ]),
  // Face first into the wall, both arms buried.
  stuck: pose([
    { t: 0, bz: 0.4, bp: 0.4, cp: 0.4, np: -0.2, sk: 0.6, hot: 2, rg: 0, lg: 0, rx: -0.6, ry: 1.2, rz: 1.75, rp: -1.5, lx: 0.6, ly: 1.3, lz: 1.75, lp: -1.5 },
    { t: 0.3, e: 'oo', by: -0.25, bz: 0.15, bp: 0.1, cp: 0.5, np: 0.5, m: 0.6, hot: 0.4 }, { t: 1.1, e: 'io', bz: -0.15, bp: -0.1, br: 0.1 }, { t: 1.6, e: 'io', bz: 0.15, br: -0.1 }, { t: 2.2, e: 'io', bz: -0.25, bp: -0.16, br: 0.08 }, { t: 3, e: 'back', ...HOME },
  ]),
  // A puddle, then two hands, then the rest of it.
  rise: pose([
    { t: 0, by: -0.95, cp: 0.8, np: 0.9, sk: 1.4, hot: 0, rg: 0, lg: 0, rx: -0.8, ry: -0.6, rz: 1.1, lx: 0.8, ly: -0.6, lz: 1.1 },
    { t: 0.8, e: 'back', rx: -1.25, ry: 1.7, rz: 1.1, rp: -2.8, rc: 0, by: -0.9 }, { t: 1.15, e: 'i', ry: 0.3, rp: -1.5 }, { t: 1.3, e: 'l', lx: 1.2, ly: 1.5, lz: 1.1, lp: -2.8, lc: 0, by: -0.8 }, { t: 1.6, e: 'i', ly: 0.3, lp: -1.5 },
    { t: 2.5, e: 'io', by: 0.12, cp: 0.05, np: 0.2, sk: 0.2, hot: 0.8 }, { t: 3, e: 'io', ...HOME },
  ]),
};
const FADE: Record<string, number> = { press: 0.12, swipe: 0.12, knead: 0.12, fling: 0.1, drive: 0.12, quake: 0.12, reach: 0.12, stagger: 0.05, stuck: 0.05, idle: 0.22, walk: 0.24, rise: 0.01, roar: 0.12, shift: 0.1 };
const HEAT = new THREE.Color(1, 0.16, 0.016), EMBER = new THREE.Color(0.45, 0.13, 0.02), WET = new THREE.Color(0.86, 0.86, 0.88), BISCUIT = new THREE.Color(1.35, 0.78, 0.54);
const REACH = 0.82 + 0.84, a1 = new THREE.Vector3(), to = new THREE.Vector3(), pole = new THREE.Vector3();
interface Arm { side: 1 | -1; arm: number; fore: number; hand: number; fing: number; tip: number; thumb: number; ch: number; foot: Foot; /** Knead: where this hand is going and what it does on the way. */ tx: number; tz: number; k: number }

class Kneader extends Figure {
  private cur = new Float32Array(N); private from = new Float32Array(N); private out = new Float32Array(N); private fade = 1; private fadeDur = 0.1; private n = -1; private clipName = '';
  private arms: Arm[]; private wobX = new Spring(1.7, 0.2); private wobZ = new Spring(1.7, 0.2); private topX = new Spring(2.3, 0.22); private topZ = new Spring(2.3, 0.22); private sink = new Spring(1.9, 0.25); private pvx = 0; private pvz = 0;
  private lagYaw = new Spring(1.8, 0.35); private lastYaw = 0; private rattle = new Spring(6, 0.16); private maskS = new Spring(5, 0.25); private baked = 0; private drip = 0; private beatNo = 0; private dragX = 0; private dragZ = 0;
  protected override pieces = 18; protected override keep = 6;
  constructor(seed: number, ctx: ViewCtx) {
    super(loadModel('kneader', pack, RIGS.kneader!), seed, ctx); const u = this.body.mat.u as typeof this.body.mat.u & CeramicExtra, id = this.solver.id; u.top.value = 3; u.cell.value = 2.6; u.fire.value.setRGB(0, 0, 0); this.cur.set(CLIPS.idle!.v[0]!); this.body.mat.emissive.setRGB(0.006, 0.008, 0.014);
    for (const s of Object.values(this.body.skins)) s.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.6, 0), 6);
    this.arms = (['R', 'L'] as const).map((S, i) => ({ side: i ? 1 : -1, arm: id['arm' + S]!, fore: id['fore' + S]!, hand: id['hand' + S]!, fing: id['fing' + S]!, tip: id['tip' + S]!, thumb: id['thumb' + S]!, ch: I[i ? 'lx' : 'rx'], foot: new Foot(), tx: 0, tz: 0, k: 0 }));
  }
  protected override give() { return 0.9; }
  protected override splitChance() { return 0.75; }

  override shatter(nx: number, nz: number, force: number) { super.shatter(nx, nz, force); this.body.mat.u.crack.value = 0.22; }

  protected animate(a: Actor, w: WorldView, dt: number, time: number) {
    const m = a.move, S = this.solver, id = S.id, rising = a.spawnT > 0, name = rising ? 'rise' : CLIPS[m.name] ? m.name : 'idle'; this.scale = 1.08;
    if (m.n !== this.n || name !== this.clipName) { if (this.clipName === '') this.fade = 1; else { this.from.set(this.cur); this.fade = 0; } this.fadeDur = FADE[name] ?? 0.15; if (name !== this.clipName || m.n !== this.n) this.beatNo = 0; this.n = m.n; this.clipName = name; for (const A of this.arms) A.k = 0; }
    const t = rising ? 3 * clamp(1 - a.spawnT / (this.spawnMax || 1)) : name === 'idle' || name === 'walk' ? 0 : beat(m.t, m.dur, m.hitAt); sample(CLIPS[name]!, t, this.out);
    this.fade = Math.min(1, this.fade + dt / this.fadeDur); const k = this.fade * this.fade * (3 - 2 * this.fade), c = this.cur; for (let i = 0; i < N; i++) c[i] = lerp(this.from[i]!, this.out[i]!, k);
    const g = (n: C) => c[I[n]]!, s = Math.sin(this.yaw), co = Math.cos(this.yaw), sc = this.scale, lx = a.vx * co - a.vz * s, lz = a.vx * s + a.vz * co, sp = Math.hypot(a.vx, a.vz);

    // ---- a big soft body: every change of speed goes through it as a slow wave, hips first, shoulders after
    const bakedNow = ((a as Actor & { brittle?: number }).brittle ?? 0) > 0 ? 1 : 0; this.baked += (bakedNow - this.baked) * damp(bakedNow ? 7 : 1.6, dt); const soft = 1 - 0.85 * this.baked;
    if (dt > 0) {
      const ax = clamp((lx - this.pvx) / dt, -50, 50), az = clamp((lz - this.pvz) / dt, -50, 50), W = clamp(wrap(this.yaw - this.lastYaw) / dt, -5, 5); this.pvx = lx; this.pvz = lz; this.lastYaw = this.yaw;
      this.wobX.step(clamp(-az * 0.012, -0.3, 0.3), dt); this.wobZ.step(clamp(ax * 0.012, -0.3, 0.3), dt); this.topX.step(this.wobX.x * 1.2, dt); this.topZ.step(this.wobZ.x * 1.2, dt); this.sink.step(0, dt); this.lagYaw.step(-W * 0.09, dt); this.rattle.step(0, dt);
      this.dragX += (clamp(-lx * 0.035, -0.25, 0.25) - this.dragX) * damp(5, dt); this.dragZ += (clamp(-lz * 0.035, -0.4, 0.25) - this.dragZ) * damp(5, dt);
    }
    const br = Math.sin(time * 1.35), br2 = Math.sin(time * 0.83 + 1), rx = this.recoilX.x, rz = this.recoilZ.x, wind = m.hitAt.length && !rising ? smooth(0.35, 0.95, t) * (t < 1 ? 1 : 0) : 0, shake = wind * 0.012 * Math.sin(time * 67), loose = name === 'stagger' ? 1 : 0.4, sag = this.sink.x;

    // ---- trunk
    const sk = g('sk') - sag * 0.8, bs = S.s[id.base!]!; S.p[id.base!]!.set(this.dragX * 0.5, rising ? -0.25 * (1 - smooth(0.4, 2.2, t)) : 0, this.dragZ * 0.5); euler(0, -this.lagYaw.x * 0.5, 0, S.q[id.base!]!); bs.set(1 + 0.16 * sk + 0.012 * br, Math.max(0.35, 1 - 0.28 * sk - 0.012 * br), 1 + 0.16 * sk + 0.012 * br);
    const B = S.p[id.belly!]!, by = g('by') + sag * 0.3 + 0.018 * br; B.set(g('bx') + shake, 0.62 + by, g('bz')); euler(g('bp') + this.wobX.x * soft + rx * 0.12, g('bt') + this.lagYaw.x * 0.5, g('br') + this.wobZ.x * soft + rz * 0.12 + 0.02 * br2, S.q[id.belly!]!); const ys = 1 + by * 0.45; S.s[id.belly!]!.set(1 / Math.sqrt(Math.max(0.6, ys)), Math.max(0.55, ys), 1 / Math.sqrt(Math.max(0.6, ys)));
    S.turn(id.chest!, g('cp') + this.topX.x * soft + rx * 0.2 + 0.025 * br * loose, g('ct') + this.lagYaw.x * 0.6, g('cr') + this.topZ.x * soft + rz * 0.2 + 0.02 * br2); S.s[id.chest!]!.setScalar(1 + 0.012 * br + wind * 0.02 * (1 + Math.sin(time * 31) * 0.5));
    S.turn(id.load!, this.topX.x * 0.6 + this.rattle.x * 0.12, 0, this.topZ.x * 0.6 - this.rattle.x * 0.09); S.p[id.load!]!.y += Math.abs(this.rattle.x) * 0.05;
    const h = w.hero, look = name === 'idle' || name === 'walk' || name === 'knead' ? clamp(wrap(Math.atan2(h.x - this.x, h.z - this.z) - this.yaw), -0.8, 0.8) : 0; this.look += (look - this.look) * damp(5, dt);
    S.turn(id.head!, g('np') + this.topX.x * 0.8 + rx * 0.3 + 0.04 * br2, g('nt') + this.look * 0.8, g('nr') + this.topZ.x * 0.8 + rz * 0.3 + 0.05 * br2);
    this.maskS.step(g('m') + (rx > 0.02 ? 0.2 : 0), dt); const ma = Math.max(0, this.maskS.x); S.turn(id.mask!, -0.3 * ma + this.rattle.x * 0.05, 0, 0.05 * Math.sin(time * 41) * wind + 0.08 * ma); a1.set(0, 0.05 * ma, 0.09 * ma).applyQuaternion(S.q[id.head!]!); S.p[id.mask!]!.add(a1);

    // ---- kneading: hands go to the marks the simulation has put on the floor, right and left in turn
    if (name === 'knead') for (let i = 0; i < m.hitAt.length; i++) {
      const at = m.hitAt[i]! * m.dur, A = this.arms[i % 2]!, d = m.t - at; if (d < -0.62 || d > 0.3) continue;
      let q = null; for (const e of w.telegraphs) if (e.owner === a.id && e.shape === 'circle' && Math.abs(e.dur - e.t - (at - m.t)) < 0.06) q = e; if (q) { A.tx = q.x; A.tz = q.z; }
      A.k = d < 0 ? smooth(-0.62, -0.42, d) : 1 - smooth(0.12, 0.3, d); const lift = d < -0.16 ? smooth(-0.62, -0.2, d) : Math.max(0, 1 - ((d + 0.16) / 0.16) ** 2) * (d < 0 ? 1 : 0), fwd = d < 0 ? smooth(-0.34, 0, d) : 1, dx = (A.tx - this.x) / sc, dz = (A.tz - this.z) / sc, X = dx * co - dz * s, Z = dx * s + dz * co, o = A.ch;
      c[o] = lerp(c[o]!, lerp(A.side * 0.9, X, fwd), A.k); c[o + 1] = lerp(c[o + 1]!, 0.48 + 2.6 * lift, A.k); c[o + 2] = lerp(c[o + 2]!, lerp(0.7, Z - 0.05, fwd), A.k); c[o + 3] = lerp(c[o + 3]!, -2.7 * lift, A.k); c[o + 5] = 1; c[o + 6] = 1 - A.k;
      const lean = A.k * (d < 0 ? fwd : 1); S.p[id.belly!]!.z += 0.12 * lean; this.topZ.v += A.side * lean * dt * -2; this.topX.v += lean * dt * 2;
    }

    // ---- arms, hands, fingers
    for (let i = 0; i < 2; i++) {
      const A = this.arms[i]!, F = A.foot, o = A.ch, gr = c[o + 6]!, wide = REST.lx! * A.side, fx = wide, fz = REST.rz!, wx = this.x + (fx * co + fz * s) * sc, wz = this.z + (-fx * s + fz * co) * sc;
      if (!F.set || gr < 0.5) F.snap(wx, wz, this.yaw); else { F.step(wx + a.vx * 0.2, wz + a.vz * 0.2, this.yaw, a.vx, a.vz, dt, this.arms[1 - i]!.foot, 0.42, 0.36); if (F.moving) F.y = 0.62 * Math.sin(Math.PI * Math.min(1, F.t)); if (F.landed) { this.sink.v -= 0.5; this.rattle.v += 4; this.topZ.v += A.side * 0.35; this.thud(a, F.x, F.z); } }
      const dx = (F.x - this.x) / sc, dz = (F.z - this.z) / sc; to.set(lerp(c[o]!, dx * co - dz * s, gr), lerp(c[o + 1]!, 0.52 + F.y, gr), lerp(c[o + 2]!, dx * s + dz * co, gr)); if (gr < 0.5) to.x += shake * 2;
      // Clay arms: when the reach is longer than the arm, the arm gets longer and thinner.
      S.off[A.fore]!.y = -0.82; S.off[A.hand]!.y = -0.84; S.joint(A.arm); const L = S.p[A.arm]!.distanceTo(to), st = Math.max(1, L / (REACH * 0.96)); S.off[A.fore]!.y = -0.82 * st; S.off[A.hand]!.y = -0.84 * st;
      pole.set(A.side * 1.5, 0.35, -1); S.limb(A.arm, A.fore, A.hand, to, pole, -1); const thin = 1 / Math.sqrt(st); S.s[A.arm]!.set(thin, st, thin); S.s[A.fore]!.set(thin, st, thin);
      // Limb order leaves the forearm facing backwards; the plates belong on the outside.
      const fp = gr * -F.y * 0.8; S.q[A.hand]!.setFromEuler(EU.set(c[o + 3]! + fp, c[o + 4]! * (1 - gr) + A.side * -0.12, 0, 'YXZ')); S.s[A.hand]!.setScalar(1.04);
      const curl = clamp(c[o + 5]! - 0.5 * clamp(F.y * gr)), press = name === 'stagger' ? 0.1 * Math.sin(time * 2 + i) : 0; S.turn(A.fing, lerp(-0.12, 1.35, curl) + press, 0, 0); S.turn(A.tip, lerp(0.02, 1.45, curl), 0, 0); S.turn(A.thumb, lerp(0, 0.75, curl), 0, A.side * lerp(0.35, -0.35, curl));
    }

    // ---- fire behind the face and in the breast; wet skin, or biscuit when the fire has caught it
    const u = this.body.mat.u, hp = clamp(a.hp / (a.maxHp || 1)), hot = g('hot') * (0.88 + 0.12 * Math.sin(time * 9) * Math.sin(time * 6.1)); u.fire.value.copy(HEAT).multiplyScalar(hot * 0.75 + this.baked * 1.5); if (a.embered) u.fire.value.add(EMBER);
    u.wet.value = 0.14 * (1 - this.baked); u.flash.value *= 0.3; u.crack.value = Math.max(this.baked * (0.62 + 0.08 * Math.sin(time * 5)), (1 - hp) * 0.16 + Math.max(wind, name === 'shift' ? smooth(1.4, 1.8, t) * (1 - smooth(2.4, 3, t)) : 0) * 0.16, a.embered ? 0.1 : 0); this.body.mat.color.lerpColors(WET, BISCUIT, this.baked); u.dissolve.value = 0;
  }
  private look = 0;
  private thud(a: Actor, x: number, z: number) { if (a.hitstop > 0) return; this.ctx.vfx.burst('dust', x, 0.08, z, { count: 5, scale: 1.1, speed: 1.2 }); this.ctx.engine.shake(0.05); }

  protected override late(a: Actor, _w: WorldView, dt: number, time: number) {
    if (dt <= 0 || a.hitstop > 0 || this.broken) return; const { vfx } = this.ctx, m = a.move;
    if (a.spawnT > 0) { if ((this.drip += dt * 22) > 1) { this.drip = 0; const q = time * 7; vfx.burst('slip', this.x + Math.sin(q) * 1.2, 0.2, this.z + Math.cos(q) * 1.2, { ny: 1, count: 3, speed: 0.8 }); } return; }
    // One jolt through the whole body for every blow that lands.
    if (m.hitAt.length && this.beatNo < m.hitAt.length && m.t >= m.hitAt[this.beatNo]! * m.dur) { const i = this.beatNo++; if (m.name !== 'drive' && m.name !== 'fling') { this.sink.v -= m.name === 'swipe' ? 0.6 : 2.2; this.rattle.v += 9; } if (m.name === 'press') for (const A of this.arms) { this.at(A.side < 0 ? 'handR' : 'handL', 0, -0.4, 0, a1); vfx.burst('slip', a1.x, 0.2, a1.z, { ny: 1, count: 16, speed: 1.5 }); }
      if (m.name === 'knead') { const A = this.arms[i % 2]!; vfx.burst('slip', A.tx, 0.2, A.tz, { ny: 1, count: 10, speed: 1.1 }); } if (m.name === 'fling') { this.at('tipR', 0, -0.1, 0, a1); vfx.burst('slip', a1.x, a1.y, a1.z, { nx: Math.sin(this.yaw), ny: 0.6, nz: Math.cos(this.yaw), count: 18, speed: 1.4 }); } }
    const busy = m.name === 'drive' && m.t > m.hitAt[0]! * m.dur;
    if ((this.drip += dt * (busy ? 26 : m.name === 'stagger' ? 9 : 2.2) * (1 - 0.9 * this.baked)) > 1) {
      this.drip = 0; const q = Math.random() * 6.28; if (busy) { this.at('base', Math.sin(q) * 1.1, 0.1, 1.2, a1); vfx.burst('slip', a1.x, 0.15, a1.z, { nx: Math.sin(this.yaw + q), ny: 0.9, nz: Math.cos(this.yaw + q), count: 3, speed: 1.2 }); vfx.burst('dust', this.x, 0.1, this.z, { nx: -Math.sin(this.yaw), nz: -Math.cos(this.yaw), count: 2, scale: 1.8 }); }
      else { this.at(Math.random() < 0.5 ? 'foreR' : 'foreL', Math.sin(q) * 0.3, -0.6, Math.cos(q) * 0.3, a1); vfx.burst('slip', a1.x, a1.y, a1.z, { ny: 0, count: 1, speed: 0.1 }); }
    }
    if (Math.random() < dt * 5) { this.at('load', -0.46, 0.62, -0.32, a1); vfx.burst('smoke', a1.x, a1.y, a1.z, { count: 1, scale: 0.7, speed: 0.5 }); }
    if (this.baked > 0.5 && Math.random() < dt * 8) { this.at('chest', (Math.random() - 0.5) * 1.6, 0.4, 0.3, a1); vfx.burst('ember', a1.x, a1.y, a1.z, { count: 1, scale: 0.8, speed: 0.6 }); }
  }
  point(name: string, out: THREE.Vector3) {
    switch (name) { case 'weaponTip': return this.at('tipR', 0, -0.2, 0, out); case 'weaponBase': return this.at('foreR', 0, 0, 0, out); case 'head': return this.at('mask', 0, 0, 0.1, out); case 'hand': return this.at('handR', 0, -0.3, 0, out); default: return this.at('chest', 0, 0.2, 0.3, out); }
  }
}
const EU = new THREE.Euler();
export const createKneader: CharacterFactory = (_def, seed, ctx) => new Kneader(seed, ctx);
