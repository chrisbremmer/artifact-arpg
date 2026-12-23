// The Slipjar in play. Shut and squatting it is furniture; then the lid twitches, legs punch out and it scuttles. To spit it gulps,
// throws the lid wide with a swelling glob in its mouth, and snaps the whole jar forward on the frame the shot leaves.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import type { CeramicExtra } from '../materials.ts';
import { loadModel } from '../models/load.ts';
import { RIGS } from '../models/rigs.ts';
import pack from '../../gen/slipjar.ts';
import { Figure } from './figure.ts';
import { basis, beat, clamp, clip, damp, euler, Foot, lerp, sample, smooth, Spring, type Clip, type Key } from './rig.ts';

// b: body (shift, pitch, roll, turn, stretch), lid: how far open, cy: clay rise, cz: clay lean out, glob: size, leg: how far out, wide: stance
const CH = ['bx', 'by', 'bz', 'bp', 'br', 'bt', 'sy', 'lid', 'cy', 'cz', 'cp', 'glob', 'leg', 'wide', 'hot'] as const;
type C = (typeof CH)[number]; const I = Object.fromEntries(CH.map((c, i) => [c, i])) as Record<C, number>, N = CH.length;
const UP: Partial<Record<C, number>> = { by: 0.27, sy: 1, lid: 0.42, cy: 0.06, cz: 0.03, leg: 1, wide: 1, hot: 0.9, bp: 0.05 }, SHUT: Partial<Record<C, number>> = { sy: 1, wide: 0.55 };
const up = (keys: Key<C>[]): Clip => clip(CH, UP, keys);
const CLIPS: Record<string, Clip> = {
  dormant: clip(CH, SHUT, [{ t: 0 }]),
  idle: up([{ t: 0 }]),
  walk: up([{ t: 0, by: 0.25, bp: 0.12, lid: 0.3 }]),
  wake: clip(CH, SHUT, [
    { t: 0 }, { t: 0.5, e: 'o', by: 0.02, sy: 0.93, br: 0.06, lid: 0.12, hot: 1.2 },
    { t: 1.3, e: 'back', by: 0.44, sy: 1.1, br: -0.05, lid: 1.15, cy: 0.18, leg: 1, wide: 1.1, hot: 2.2, bp: -0.12 },
    { t: 2.2, e: 'io', by: 0.2, sy: 0.94, br: 0, lid: 0.3, cy: 0.05, bp: 0.12, wide: 1.1 }, { t: 3, e: 'io', ...UP },
  ]),
  spit: up([
    { t: 0 },
    { t: 0.36, e: 'o', by: 0.12, sy: 0.84, lid: 0.02, cy: -0.05, bp: 0.16, bz: 0.02, wide: 1.18, hot: 1.4 },                       // gulp
    { t: 0.78, e: 'io', by: 0.34, sy: 1.1, lid: 1.35, cy: 0.2, cz: -0.03, cp: -0.35, bp: -0.36, bz: -0.16, glob: 1, hot: 3.6 },   // rear up, mouth full
    { t: 0.92, e: 'o', by: 0.35, lid: 1.5, bp: -0.44, bz: -0.2, glob: 1.35, hot: 5 },
    { t: 1, e: 'ii', by: 0.3, sy: 1.04, lid: 1.7, cy: 0.3, cz: 0.22, cp: 0.6, bp: 0.42, bz: 0.16, glob: 0, hot: 2.4 },            // snap
    { t: 1.8, e: 'o', by: 0.22, sy: 0.9, bp: -0.1, bz: -0.12, cy: 0.12, cz: 0.05, cp: 0.2, lid: 1.1, hot: 1.2 },
    { t: 2.35, e: 'i', lid: 0.0, bp: 0.1, cy: 0, sy: 0.96 },                                                                      // clack
    { t: 3, e: 'back', ...UP, cp: 0, bz: 0 },
  ]),
  stagger: up([
    { t: 0 }, { t: 0.5, e: 'oo', by: 0.2, bp: -0.38, br: 0.34, bz: -0.12, sy: 0.95, lid: 1.5, cy: 0.12, cz: -0.06, cp: -0.3, wide: 1.35, hot: 0.4 },
    { t: 1.5, e: 'io', by: 0.08, bp: 0.22, br: -0.2, sy: 0.9, lid: 0.7, cp: 0.35, cy: 0.02 }, { t: 2.3, e: 'io', br: 0.1, by: 0.14, lid: 0.25 }, { t: 3, e: 'io', ...UP, br: 0, bz: 0, cp: 0 },
  ]),
};
const FADE: Record<string, number> = { spit: 0.08, stagger: 0.04, wake: 0.03, idle: 0.14, walk: 0.14, dormant: 0.01 };
const HEAT = new THREE.Color(1, 0.2, 0.025), EMBER = new THREE.Color(1.5, 0.6, 0.13), HIP: [number, number][] = [[0.27, 0.25], [0.27, -0.25], [-0.27, -0.25], [-0.27, 0.25]];
/** Where on the lid each string of slip hangs from, in lid space. */
const LIP: [number, number, number][] = [[-0.22, 0, 0.5], [-0.05, 0, 0.62], [0.14, 0, 0.6], [0.3, 0, 0.4]];
const to = new THREE.Vector3(), pole = new THREE.Vector3(), a1 = new THREE.Vector3(), zf = new THREE.Vector3();

class Slipjar extends Figure {
  private cur = new Float32Array(N); private from = new Float32Array(N); private out = new Float32Array(N); private fade = 1; private fadeDur = 0.1; private n = -1; private clipName = '';
  private build = 1; private feet = [new Foot(), new Foot(), new Foot(), new Foot()]; private tiltX = new Spring(3.2, 0.3); private tiltZ = new Spring(3.2, 0.3); private lid = new Spring(6, 0.35); private clayX = new Spring(3.6, 0.22); private clayZ = new Spring(3.6, 0.22); private bob = new Spring(4.5, 0.3);
  private pvx = 0; private pvz = 0; private spat = -1; private drip = 0; private snap = Float32Array.from([1, 1, 1, 1]);
  constructor(seed: number, ctx: ViewCtx) {
    super(loadModel('slipjar', pack, RIGS.slipjar!), seed, ctx); const u = this.body.mat.u as typeof this.body.mat.u & CeramicExtra; u.top.value = 1.25; u.cell.value = 4; this.cur.set(CLIPS.dormant!.v[0]!); u.fire.value.setRGB(0, 0, 0);
    // No two alike: a little size and a little kiln colour each.
    const r = (n: number) => { const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }; this.build = 0.95 + 0.1 * r(1); const warm = r(2) - 0.5, dark = 0.9 + 0.16 * r(3); this.body.mat.color.setRGB(dark * (1 + 0.14 * warm), dark, dark * (1 - 0.2 * warm)); this.body.mat.emissive.setRGB(0.014, 0.018, 0.03); // never lost in the dark corners
  }
  protected override give() { return 4.2; }
  protected override splitChance() { return 0.7; }

  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    const m = a.move, S = this.solver, id = S.id, arriving = a.spawnT > 0, name = arriving ? 'dormant' : CLIPS[m.name] ? m.name : 'idle', ph = this.seed * 0.7; this.scale = this.build * (a.elite ? 1.2 : 1);
    if (m.n !== this.n || name !== this.clipName) { if (this.clipName === '') this.fade = 1; else { this.from.set(this.cur); this.fade = 0; } this.fadeDur = FADE[name] ?? 0.12; this.n = m.n; this.clipName = name; }
    const t = name === 'idle' || name === 'walk' || name === 'dormant' ? 0 : beat(m.t, m.dur, m.hitAt); sample(CLIPS[name]!, t, this.out);
    this.fade = Math.min(1, this.fade + dt / this.fadeDur); const k = this.fade * this.fade * (3 - 2 * this.fade), c = this.cur; for (let i = 0; i < N; i++) c[i] = this.fade >= 1 ? this.out[i]! : lerp(this.from[i]!, this.out[i]!, k);
    const g = (n: C) => c[I[n]]!, s = Math.sin(this.yaw), co = Math.cos(this.yaw), lx = a.vx * co - a.vz * s, lz = a.vx * s + a.vz * co, sc = this.scale, awake = g('leg');
    // Water in a jar: everything inside leans against each change of speed.
    if (dt > 0) { const ax = clamp((lx - this.pvx) / dt, -50, 50), az = clamp((lz - this.pvz) / dt, -50, 50); this.pvx = lx; this.pvz = lz; this.tiltX.step(clamp(-az * 0.01, -0.3, 0.3) * awake, dt); this.tiltZ.step(clamp(ax * 0.01, -0.3, 0.3) * awake, dt); this.clayX.step(clamp(-az * 0.016, -0.4, 0.4), dt); this.clayZ.step(clamp(ax * 0.016, -0.4, 0.4), dt); }
    const br = Math.sin(time * 2.6 + ph), peek = name === 'dormant' && !arriving ? 0.1 * smooth(0.86, 0.97, Math.sin(time * 2.1 + ph)) : 0, wind = name === 'spit' && t < 1 ? smooth(0.3, 0.92, t) : 0, rx = this.recoilX.x, rz = this.recoilZ.x, rattle = (peek ? 0.012 : 0) * Math.sin(time * 60) + wind * 0.018 * Math.sin(time * 74);

    // ---- feet first: two diagonal pairs that take turns
    let load = 0; for (let i = 0; i < 4; i++) {
      const F = this.feet[i]!, [hx, hz] = HIP[i]!, w = g('wide'), ox = hx * 1.8 * w, oz = hz * 1.8 * w, wx = this.x + (ox * co + oz * s) * sc, wz = this.z + (-ox * s + oz * co) * sc;
      if (awake < 0.05) { F.snap(wx, wz, this.yaw); continue; }
      F.step(wx + a.vx * 0.05, wz + a.vz * 0.05, this.yaw, a.vx, a.vz, dt, this.feet[(i + 1) % 4]!, 0.13 * sc, 0.1); if (F.landed) this.bob.v -= 0.5; load += F.moving ? 1 : 0;
    }
    this.bob.step(0, dt); const walk = clamp(Math.hypot(a.vx, a.vz) / 2.5) * awake;

    // ---- jar
    const sy = g('sy') * (1 + 0.012 * br * awake) - this.squash.x * 0.02, B = S.p[id.body!]!, bs = 1 / Math.sqrt(Math.max(0.5, sy));
    B.set(g('bx') + rattle, g('by') + (this.bob.x * 0.06 + load * 0.008) * awake + awake * 0.012 * br, g('bz')); euler(g('bp') + this.tiltX.x + rx * 0.34, g('bt') + awake * 0.07 * Math.sin(time * 0.9 + ph), g('br') + this.tiltZ.x + rz * 0.34 + walk * 0.05 * Math.sin(time * 17), S.q[id.body!]!); S.s[id.body!]!.set(bs, sy, bs);
    // Tip about the feet of the jar, not its middle, and never through the floor.
    if (awake < 0.5) B.y = Math.max(B.y, Math.abs(Math.sin(g('br') + rz * 0.34)) * 0.2 + Math.abs(Math.sin(rx * 0.34)) * 0.2);

    // ---- lid: a jaw on a spring
    const chat = name === 'idle' || name === 'walk' ? 0.05 * Math.max(0, Math.sin(time * 5.3 + ph)) + walk * 0.12 * Math.abs(Math.sin(time * 14)) : 0; this.lid.w = name === 'spit' || name === 'wake' ? 62 : 38; this.lid.step(Math.max(0, g('lid') + peek + chat + clamp(rx * 0.4, -0.1, 0.6)), dt); if (this.lid.x < 0) { this.lid.x = 0; this.lid.v = Math.abs(this.lid.v) * 0.25; }
    S.turn(id.lid!, -this.lid.x, rattle * 2, rattle * 3); const open = this.lid.x;

    // ---- clay and what it is about to throw
    const drown = smooth(0.02, 0.2, open + awake * 0.2); S.turn(id.clay!, g('cp') + this.clayX.x + rx * 0.3, 0.22 * awake * Math.sin(time * 0.8 + ph) * (1 - wind), this.clayZ.x + rz * 0.3); a1.set(0, g('cy') + 0.015 * br * awake - 0.1 * (1 - drown), g('cz')).applyQuaternion(S.q[id.body!]!); S.p[id.clay!]!.add(a1);
    const pulse = 1 + 0.05 * wind * Math.sin(time * 31); S.s[id.clay!]!.set(pulse, (2 - pulse) * (1 + 0.1 * wind), pulse);
    S.joint(id.glob!); const gl = Math.max(0.001, g('glob')) * pulse; S.s[id.glob!]!.set(gl, gl * (1 + 0.08 * Math.sin(time * 26)), gl); S.q[id.glob!]!.multiply(euler(time * 1.3, time * 0.9, 0, S.q[id.toe0!]!));

    // ---- strings of slip between lid and rim; they stretch, thin and let go
    for (let i = 0; i < 4; i++) {
      const j = id['strand' + i]!, l = LIP[i]!; S.joint(j); a1.set(l[0], l[1], l[2]).applyQuaternion(S.q[id.lid!]!).add(S.p[id.lid!]!); a1.sub(S.p[j]!); const L = a1.length();
      const cap = 0.42 + i * 0.09; if (L > cap) this.snap[i] = 0; else if (L < 0.13) this.snap[i] = 1; this.snap[i] = this.snap[i]! > 0 && L <= cap ? 1 : 0; const on = this.snap[i]! && L > 0.09, thin = on ? clamp(0.2 / L, 0.35, 1.1) : 0.001; zf.set(0, 0, 1); basis(a1, zf, S.q[j]!); S.s[j]!.set(thin, on ? L / 0.2 : 0.001, thin);
    }

    // ---- legs
    const out = Math.max(0.001, smooth(0, 0.6, awake));
    for (let i = 0; i < 4; i++) {
      const F = this.feet[i]!, h = id['leg' + i]!, t2 = id['tib' + i]!, e = id['toe' + i]!, dx = (F.x - this.x) / sc, dz = (F.z - this.z) / sc; to.set(dx * co - dz * s, 0.03 + F.y * 1.5, dx * s + dz * co);
      if (awake < 1) { a1.set(HIP[i]![0] * 0.6, 0.06, HIP[i]![1] * 0.6); to.lerp(a1, 1 - awake); to.y += 0.35 * Math.sin(Math.PI * awake); }
      pole.set(HIP[i]![0] * 2.4, 1.35, HIP[i]![1] * 2.4); S.limb(h, t2, e, to, pole, 1); S.s[h]!.setScalar(out); S.s[t2]!.setScalar(out); S.s[e]!.setScalar(1);
    }

    const u = this.body.mat.u, hp = clamp(a.hp / (a.maxHp || 1)); u.fire.value.copy(HEAT).multiplyScalar(Math.max(g('hot'), peek * 7) * 0.9); if (a.embered) u.fire.value.add(EMBER);
    u.crack.value = Math.max((1 - hp) * 0.6, a.embered ? 0.35 : 0, wind * 0.4); u.seams.value = a.elite ? 0.3 : 0; u.wet.value += ((awake > 0.5 ? 0.35 : 0) - u.wet.value) * damp(2, dt); u.dissolve.value = arriving ? clamp(a.spawnT / (this.spawnMax || 1)) : 0;
  }

  protected override late(a: Actor, _w: WorldView, dt: number) {
    if (dt <= 0 || a.hitstop > 0 || a.spawnT > 0 || this.broken) return; const { vfx } = this.ctx, m = a.move, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    if (m.name === 'spit' && m.t >= m.hitAt[0]! * m.dur && this.spat !== m.n) { this.spat = m.n; this.at('clay', 0, 0.2, 0.2, a1); vfx.burst('slip', a1.x, a1.y, a1.z, { nx: s, ny: 0.7, nz: c, count: 12, speed: 0.8 }); this.clayX.v += 3; this.bob.v -= 1.5; }
    this.drip += dt * (m.name === 'dormant' ? 0 : m.name === 'spit' ? 7 : 1.6); if (this.drip > 1) { this.drip = 0; this.at('body', (Math.random() - 0.5) * 0.4, 0.9, 0.32, a1); vfx.burst('slip', a1.x, a1.y, a1.z, { nx: s * 0.2, ny: 0, nz: c * 0.2, count: 1, speed: 0.15 }); }
  }
  point(name: string, out: THREE.Vector3) { return name === 'head' ? this.at('clay', 0, 0.15, 0, out) : name === 'weaponTip' || name === 'hand' ? this.at('glob', 0, 0, 0, out) : name === 'weaponBase' ? this.at('clay', 0, 0, 0, out) : this.at('body', 0, 0.55, 0, out); }
}
export const createSlipjar: CharacterFactory = (_def, seed, ctx) => new Slipjar(seed, ctx);
