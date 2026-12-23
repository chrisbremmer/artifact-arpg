// The Waster in play: a heap of pots that lumbers, rears back and brings its jar down, or drops its plates and rams.
// Every wind-up is told three ways at once: the silhouette opens up, the lid lifts off the fire, and the cracks light red.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CharacterFactory, ViewCtx } from '../contracts.ts';
import type { CeramicExtra } from '../materials.ts';
import { loadModel } from '../models/load.ts';
import { RIGS } from '../models/rigs.ts';
import pack from '../../gen/waster.ts';
import { Figure } from './figure.ts';
import { basis, beat, clamp, clip, damp, euler, Foot, gait, lerp, sample, smooth, Spring, wrap, type Clip, type Key } from './rig.ts';

// h: hips (shift x y z, pitch, turn, roll) c: chest, n: head, r/l: arms (pitch, out, turn, elbow), pl: plates, lid: lift, hot: fire.
// Pitch is about +x: positive leans forward, and swings a hanging arm backwards.
const CH = ['hx', 'hy', 'hz', 'hp', 'ht', 'hr', 'cp', 'ct', 'cr', 'np', 'nt', 'nr', 'jaw', 'rp', 'ro', 'rt', 're', 'lp', 'lo', 'lt', 'le', 'pl', 'lid', 'hot', 'fw', 'fs'] as const;
type C = (typeof CH)[number]; const I = Object.fromEntries(CH.map((c, i) => [c, i])) as Record<C, number>, N = CH.length;
const REST: Partial<Record<C, number>> = { hp: 0.06, cp: 0.16, np: -0.12, rp: -0.2, ro: 0.1, re: -0.12, lp: -0.35, lo: 0.24, le: -0.75, jaw: 0.08, hot: 0.4, fw: 0.27 };
const pose = (keys: Key<C>[]): Clip => clip(CH, REST, keys);
const CLIPS: Record<string, Clip> = {
  idle: pose([{ t: 0 }]),
  walk: pose([{ t: 0, hp: 0.14, cp: 0.2, np: -0.24, le: -0.95, fw: 0.24 }]),
  // Coil low with the jar dragged behind, heave it overhead, hang there, then everything falls on the beat.
  slam: pose([
    { t: 0 },
    { t: 0.3, e: 'o', hy: -0.13, hz: -0.05, hp: 0.16, cp: 0.3, ct: -0.5, cr: -0.14, np: -0.3, nt: 0.4, rp: 0.75, ro: 0.3, re: -0.15, lp: -0.9, le: -0.9, hot: 0.9, lid: 0.02, fw: 0.33 },
    { t: 0.68, e: 'io', hy: 0.05, hz: -0.14, hp: -0.16, cp: -0.3, ct: -0.28, cr: 0.1, np: 0.12, nt: 0.18, jaw: 0.5, rp: -2.75, ro: 0.2, re: -0.75, lp: -1.25, lo: 0.65, le: -0.4, hot: 2, lid: 0.15 },
    { t: 0.87, e: 'o', hy: 0.075, hz: -0.17, hp: -0.2, cp: -0.38, ct: -0.34, jaw: 0.62, rp: -2.95, re: -0.95, lo: 0.8, hot: 3, lid: 0.22 },
    { t: 0.985, e: 'ii', hy: -0.23, hz: 0.24, hx: 0.05, hp: 0.42, cp: 0.5, ct: 0.3, cr: -0.05, np: -0.62, nt: -0.3, jaw: 0.25, rp: -2.0, ro: -0.08, re: 0.05, lp: 0.55, lo: 0.75, le: -0.5, hot: 3.4, lid: 0 },
    { t: 2, e: 'o', hy: -0.27, hz: 0.27, cp: 0.56, np: -0.5, jaw: 0.1, hot: 1.4 },
    { t: 2.4, e: 'io', hy: -0.24, hz: 0.24, hot: 0.6 },
    { t: 3, e: 'io', ...REST, hy: 0, hz: 0, hx: 0, ct: 0, cr: 0, nt: 0, rt: 0, lt: 0, lid: 0, hot: 0.4 },
  ]),
  // Turn the plates to the target, tuck the head behind them, scrape a foot, sink back. Release is the end of the clip.
  charge_wind: pose([
    { t: 0 },
    { t: 0.8, e: 'o', hy: -0.1, hz: -0.1, hp: 0.2, ht: -0.35, cp: 0.3, ct: -0.55, cr: -0.12, np: -0.3, nt: 0.75, rp: 0.35, ro: 0.45, re: -0.3, lp: -0.55, lo: 0.25, le: -1.7, pl: 0.5, hot: 1.2, lid: 0.05, fw: 0.3, fs: -0.1 },
    { t: 2.1, e: 'io', hy: -0.17, hz: -0.2, hp: 0.3, cp: 0.42, ct: -0.68, rp: 0.3, jaw: 0.3, pl: 0.8, hot: 2.4, lid: 0.12, fs: -0.2 },
    { t: 3, e: 'oo', hy: -0.23, hz: -0.32, hp: 0.36, cp: 0.44, rp: 0.3, jaw: 0.5, pl: 1, hot: 3.4, lid: 0.18, fs: -0.24 },
  ]),
  charge: pose([
    { t: 0, hy: -0.2, hz: -0.1, hp: 0.36, ht: -0.35, cp: 0.44, ct: -0.7, cr: -0.12, np: -0.35, nt: 0.8, rp: 0.3, ro: 0.4, re: -0.1, lp: -0.5, lo: 0.2, le: -1.8, pl: 1, hot: 3, jaw: 0.5, fw: 0.2 },
    { t: 0.35, e: 'oo', hy: -0.14, hz: 0.2, hp: 0.48, cp: 0.42, rp: -0.15 },
    { t: 2.3, e: 'l', hz: 0.16, hot: 2.2 },
    { t: 3, e: 'io', hy: -0.1, hz: -0.06, hp: 0.02, cp: 0.1, ct: -0.3, rp: 0.2, pl: 0.3, hot: 0.8 },
  ]),
  // Knocked loose: thrown back, sags, sways, gathers itself.
  stagger: pose([
    { t: 0 },
    { t: 0.3, e: 'oo', hy: -0.06, hz: -0.2, hp: -0.26, hr: 0.1, cp: -0.42, cr: 0.16, ct: 0.3, np: 0.5, nr: 0.35, jaw: 0.7, rp: -0.9, ro: 0.7, re: -0.5, lp: -0.9, lo: 1.0, le: -0.3, lid: 0.3, hot: 0.25, fw: 0.34 },
    { t: 1.1, e: 'io', hy: -0.2, hz: -0.04, hp: 0.22, hr: -0.09, cp: 0.5, cr: -0.14, ct: -0.1, np: 0.45, nr: -0.3, jaw: 0.35, rp: -0.75, ro: 0.05, re: 0.0, lp: -0.8, lo: 0.1, le: -0.1, lid: 0, hot: 0.12 },
    { t: 2.1, e: 'io', hr: 0.05, cr: 0.09, nr: 0.16, hot: 0.2 },
    { t: 3, e: 'io', ...REST, hy: 0, hz: 0, hr: 0, cr: 0, ct: 0, nr: 0, hot: 0.4 },
  ]),
  // A heap on the floor that thinks better of it.
  rise: pose([
    { t: 0, hy: -0.4, hp: 0.75, cp: 0.7, cr: 0.25, np: 0.8, nr: 0.3, rp: -1.0, ro: 0.25, re: -0.2, lp: -1.2, lo: 0.3, le: -0.2, hot: 0.05, fw: 0.36, lid: 0 },
    { t: 1.2, e: 'io', hy: -0.33, hp: 0.6, cp: 0.62, cr: -0.12, rp: -1.1, hot: 0.4 },
    { t: 2.4, e: 'io', hy: 0.05, hp: -0.1, cp: -0.12, cr: 0.05, np: -0.2, nr: 0, jaw: 0.6, rp: -0.35, ro: 0.45, lp: -0.6, lo: 0.6, le: -0.7, hot: 1.5, lid: 0.12 },
    { t: 3, e: 'io', ...REST, hy: 0, cr: 0, hot: 0.5, lid: 0 },
  ]),
};
const FADE: Record<string, number> = { slam: 0.1, charge_wind: 0.1, charge: 0.05, stagger: 0.05, idle: 0.18, walk: 0.2, rise: 0.01 };
const HEAT = new THREE.Color(1, 0.14, 0.014), EMBER = new THREE.Color(1.6, 0.62, 0.13);
const a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), zf = new THREE.Vector3(), q = new THREE.Quaternion(), step = new Float32Array(3);

class Waster extends Figure {
  private cur = new Float32Array(N); private from = new Float32Array(N); private out = new Float32Array(N); private fade = 1; private fadeDur = 0.1; private n = -1; private clipName = '';
  private build = 1; private feet = [new Foot(), new Foot()]; private walked = 0; private stride = 0; private dirX = 0; private dirZ = 1;
  private lagX = new Spring(2.6, 0.3); private lagZ = new Spring(2.6, 0.3); private neckX = new Spring(3.4, 0.35); private neckZ = new Spring(3.4, 0.35); private pvx = 0; private pvz = 0; private lagYaw = new Spring(3, 0.4); private lastYaw = 0;
  private lidY = 0; private lidV = 0; private lidA = new Spring(5, 0.18); private lidB = new Spring(4.3, 0.18); private crockY = NaN; private crockV = 0; private puff = 0; private bang = 0; private slammed = -1;
  constructor(seed: number, ctx: ViewCtx) {
    super(loadModel('waster', pack, RIGS.waster!), seed, ctx); const u = this.body.mat.u as typeof this.body.mat.u & CeramicExtra; u.top.value = 2.2; u.cell.value = 3.1; u.fire.value.copy(HEAT).multiplyScalar(0.3); this.cur.set(CLIPS.idle!.v[0]!);
    // No two alike: a little size and a little kiln colour each.
    const r = (n: number) => { const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }; this.build = 0.95 + 0.1 * r(1); const warm = r(2) - 0.5, dark = 0.9 + 0.16 * r(3); this.body.mat.color.setRGB(dark * (1 + 0.14 * warm), dark, dark * (1 - 0.2 * warm)); this.body.mat.emissive.setRGB(0.014, 0.018, 0.03); // never lost in the dark corners
  }
  protected override give() { return 3.2; }
  protected override splitChance() { return 0.55; }

  protected animate(a: Actor, _w: WorldView, dt: number, time: number) {
    const m = a.move, S = this.solver, id = S.id, spawning = a.spawnT > 0, name = spawning ? 'rise' : CLIPS[m.name] ? m.name : 'idle', phase = this.seed * 0.7;
    this.scale = this.build * (a.elite ? 1.2 : 1);
    // ---- which pose, and an eased hand-over from whatever the body was doing
    if (m.n !== this.n || name !== this.clipName) { if (this.clipName === '') this.fade = 1; else { this.from.set(this.cur); this.fade = 0; } this.fadeDur = FADE[name] ?? 0.12; this.n = m.n; this.clipName = name; }
    const t = spawning ? 3 * clamp(1 - a.spawnT / (this.spawnMax || 1)) : name === 'idle' || name === 'walk' ? 0 : beat(m.t, m.dur, m.hitAt); sample(CLIPS[name]!, t, this.out);
    this.fade = Math.min(1, this.fade + dt / this.fadeDur); const k = this.fade * this.fade * (3 - 2 * this.fade), c = this.cur; for (let i = 0; i < N; i++) c[i] = lerp(this.from[i]!, this.out[i]!, k); if (this.fade >= 1) c.set(this.out);
    const g = (n: C) => c[I[n]]!;

    // ---- how the ground moves under it
    const s = Math.sin(this.yaw), co = Math.cos(this.yaw), sp = Math.hypot(a.vx, a.vz), lx = (a.vx * co - a.vz * s), lz = (a.vx * s + a.vz * co), rush = name === 'charge', moving = (name === 'walk' || rush) && sp > 0.3;
    this.stride += ((moving ? 1 : 0) - this.stride) * damp(moving ? 16 : 11, dt); if (sp > 0.3) { const d = damp(10, dt); this.dirX += (lx / sp - this.dirX) * d; this.dirZ += (lz / sp - this.dirZ) * d; }
    const cyc = rush ? 2.7 : 1.9; if (moving) this.walked = (this.walked + a.speed * dt / cyc) % 1; const ph = this.walked, st = this.stride, sway = Math.sin(ph * 6.2832), dip = Math.cos(ph * 12.566);
    // ---- heavy things lag: velocity changes swing the jar arm, the head and the lid
    if (dt > 0) { const ax = clamp((lx - this.pvx) / dt, -60, 60), az = clamp((lz - this.pvz) / dt, -60, 60); this.pvx = lx; this.pvz = lz; const w = clamp(wrap(this.yaw - this.lastYaw) / dt, -8, 8); this.lastYaw = this.yaw; this.lagX.step(clamp(az * 0.018, -0.5, 0.5), dt); this.lagZ.step(clamp(-ax * 0.018, -0.4, 0.4), dt); this.neckX.step(clamp(az * 0.012, -0.35, 0.35), dt); this.neckZ.step(clamp(-ax * 0.012, -0.3, 0.3), dt); this.lagYaw.step(-w * 0.06, dt); }
    const br = Math.sin(time * 1.9 + phase), br2 = Math.sin(time * 1.13 + phase * 2), calm = name === 'idle' ? 1 : 0.35, sag = -this.squash.x * 0.028, rx = this.recoilX.x, rz = this.recoilZ.x, reel = name === 'stagger' ? Math.sin(m.t * 9) * Math.exp(-m.t * 1.6) * 0.12 : 0;
    const windup = name === 'slam' ? smooth(0.4, 0.95, t) * (t < 1 ? 1 : 0) : name === 'charge_wind' ? smooth(0.6, 3, t) : 0, shiver = windup * 0.012 * Math.sin(time * 71);

    // ---- trunk
    S.p[id.hips!]!.set(g('hx') + shiver + st * sway * 0.055, 0.6 + g('hy') + sag + st * (0.05 * -dip - 0.03) + calm * br * 0.008, g('hz')); euler(g('hp') + st * 0.05 * dip + rx * 0.1, g('ht') + st * -0.1 * Math.cos(ph * 6.2832), g('hr') + st * -0.11 * sway + rz * 0.1 + reel, S.q[id.hips!]!);
    S.turn(id.chest!, g('cp') + rx * 0.24 + calm * br * 0.022 + st * 0.05 * Math.cos(ph * 12.566 - 0.9), g('ct') + this.lagYaw.x * 0.4 + st * 0.2 * Math.cos(ph * 6.2832 - 0.4), g('cr') + rz * 0.24 + st * 0.1 * sway + calm * br2 * 0.016 - reel * 1.4);
    S.joint(id.hump!); S.s[id.hump!]!.setScalar(1 + 0.012 * br + windup * (0.035 + 0.012 * Math.sin(time * 38)));
    S.turn(id.head!, g('np') + this.neckX.x + rx * 0.3 - calm * br * 0.03, g('nt') + calm * 0.16 * Math.sin(time * 0.61 + phase) - st * 0.1 * Math.cos(ph * 6.2832 - 0.4), g('nr') + this.neckZ.x + rz * 0.3 + calm * 0.05 * br2 + reel * 2);
    S.turn(id.jaw!, g('jaw') * 0.75 + 0.04 * Math.max(0, br) + windup * 0.05 * Math.sin(time * 47) + clamp(this.squash.v * 0.02, 0, 0.3), 0, 0);
    S.turn(id.plates!, g('pl') * 0.35 + this.neckX.x * 0.5, g('pl') * -0.2, g('pl') * 0.22 - this.neckZ.x * 0.4 + st * 0.04 * dip); S.p[id.plates!]!.y += 0.02 * g('pl');

    // ---- arms
    const swing = st * (rush ? 0.12 : 0.3) * Math.sin(ph * 6.2832 + 0.5); S.turn(id.armR!, g('rp') + swing + this.lagX.x - rx * 0.35 + calm * br * 0.02, g('rt'), -(g('ro') + this.lagZ.x * -0.7 + st * 0.05 + rz * -0.2)); S.turn(id.foreR!, g('re') + this.lagX.x * 0.6 + swing * 0.25 - Math.max(0, -swing) * 0.3, 0, 0);
    S.turn(id.armL!, g('lp') - swing * 0.9 + this.lagX.x * 0.5 - rx * 0.5, g('lt'), g('lo') + Math.abs(rz) * 0.2 + calm * 0.03 * br2); S.turn(id.foreL!, g('le') - rx * 0.3, 0, 0); S.turn(id.handL!, 0.35 + windup * 0.25 * Math.sin(time * 23) + 0.12 * br2, 0, -0.2);

    // ---- stumps: planted while it stands, a rolling lope when it moves
    const sc = this.scale, wide = g('fw');
    for (let i = 0; i < 2; i++) {
      const F = this.feet[i]!, side = i ? -1 : 1, scrape = name === 'charge_wind' && i === 1 ? smooth(0.6, 0.9, t) * (Math.max(0, Math.sin((t - 0.6) * 5.2)) * 0.34) : 0, ox = side * wide, oz = (i ? g('fs') - scrape : -g('fs') * 0.8) + (name === 'slam' && t >= 0.87 ? (i ? -0.12 : 0.22) * smooth(0.87, 1, t) * (1 - smooth(2.3, 3, t)) : 0);
      const wx = this.x + (ox * co + oz * s) * sc, wz = this.z + (-ox * s + oz * co) * sc; if (!F.set) F.snap(wx, wz, this.yaw);
      F.step(wx, wz, this.yaw + side * 0.16, a.vx, a.vz, dt, this.feet[1 - i]!, scrape || t > 0.86 && name === 'slam' ? 0.05 : 0.14, name === 'slam' ? 0.1 : 0.16);
      let y = F.y, pitch = F.pitch;
      if (st > 0.02) { gait((ph + (i ? 0.5 : 0)) % 1, rush ? 0.26 : 0.36, cyc / sc, rush ? 0.12 : 0.05, rush ? 0.2 : 0.15, step); const fx = ox * 0.9 + this.dirX * step[0]!, fz = this.dirZ * step[0]! + 0.09, k2 = smooth(0, 1, st); F.x = lerp(F.x, this.x + (fx * co + fz * s) * sc, k2); F.z = lerp(F.z, this.z + (-fx * s + fz * co) * sc, k2); y = lerp(y, step[1]!, k2); pitch = lerp(pitch, step[2]! * 0.6, k2); F.yaw += wrap(this.yaw - F.yaw) * k2; F.moving = F.moving && k2 < 0.5; }
      const dx = (F.x - this.x) / sc, dz = (F.z - this.z) / sc, th = id[i ? 'thighR' : 'thighL']!, ft = id[i ? 'footR' : 'footL']!, P = S.p[ft]!.set(dx * co - dz * s, 0.215 + y + (pitch > 0 ? 0.1 * Math.sin(pitch) : 0), dx * s + dz * co);
      S.joint(th); a1.subVectors(S.p[th]!, P); let L = a1.length(); if (L > 0.5) { P.addScaledVector(a1, (L - 0.5) / L); L = 0.5; } zf.set(0, 0, 1).applyQuaternion(S.q[id.hips!]!); basis(a1, zf, S.q[th]!); S.s[th]!.set(1.04 - 0.12 * (L / 0.32 - 1), clamp(L / 0.32, 0.55, 1.55), 1.04 - 0.12 * (L / 0.32 - 1)); euler(pitch, wrap(F.yaw - this.yaw), 0, S.q[ft]!);
    }

    // ---- the lid rides on whatever the crock does, and steam throws it
    S.joint(id.crown!); if (dt > 0) {
      a2.copy(S.p[id.crown!]!); const v = Number.isNaN(this.crockY) ? 0 : clamp((a2.y - this.crockY) / dt, -9, 9), acc = clamp((v - this.crockV) / dt, -90, 90); this.crockY = a2.y; this.crockV = v; const h = Math.min(dt, 0.033);
      this.lidV += (-14 - acc * 0.4 + (g('lid') > this.lidY ? 230 * (g('lid') - this.lidY) + 14 : 0) - this.lidV * (g('lid') > 0 ? 9 : 1.5)) * h; this.lidY += this.lidV * h; if (this.lidY < 0) { this.lidY = 0; if (this.lidV < -0.35) { this.lidA.v += (Math.random() - 0.5) * this.lidV * 1.4; this.lidB.v += (Math.random() - 0.5) * this.lidV * 1.4; } this.lidV *= -0.3; } this.lidY = Math.min(this.lidY, 0.34);
      if (windup > 0) { this.lidA.v += (Math.random() - 0.5) * 60 * dt * windup; this.lidB.v += (Math.random() - 0.5) * 60 * dt * windup; } this.lidA.step(0, dt); this.lidB.step(0, dt);
    }
    a2.set(0, this.lidY, 0).applyQuaternion(S.q[id.crown!]!); S.p[id.crown!]!.add(a2); S.q[id.crown!]!.multiply(euler(-0.14 + clamp(this.lidA.x, -0.35, 0.35) - this.lidY * 1.1, 0.5, 0.06 + clamp(this.lidB.x, -0.35, 0.35), q));

    // ---- fire: banked at rest, roaring through every crack before a blow
    const u = this.body.mat.u, hp = clamp(a.hp / (a.maxHp || 1)), hot = g('hot') * (0.9 + 0.1 * Math.sin(time * 11 + phase) * Math.sin(time * 7.3)); u.fire.value.copy(HEAT).multiplyScalar(hot * 0.95); if (hot > 1.6) u.fire.value.g += (hot - 1.6) * 0.06; if (a.embered) u.fire.value.add(EMBER);
    u.crack.value = Math.max((1 - hp) * 0.62, windup * 0.3, a.embered ? 0.35 : 0); u.seams.value = a.elite ? 0.3 : 0; u.dissolve.value = spawning ? clamp(a.spawnT / (this.spawnMax || 1) * 1.15 - 0.1) : 0;
  }

  protected override late(a: Actor, _w: WorldView, dt: number) {
    if (dt <= 0 || a.hitstop > 0 || a.spawnT > 0 || this.broken) return; const { vfx } = this.ctx, m = a.move, wind = m.name === 'charge_wind' ? clamp(m.t / m.dur) : m.name === 'slam' && m.t < m.hitAt[0]! * m.dur ? m.t / (m.hitAt[0]! * m.dur) : 0;
    this.puff += dt * (wind > 0.3 ? 16 * wind : m.name === 'charge' ? 14 : 0.7);
    if (this.puff > 1) { this.puff = 0; this.at('hump', 0, 0.42, -0.06, a1); if (wind > 0.3) vfx.burst('ember', a1.x, a1.y, a1.z, { count: 2, scale: 0.8, speed: 1 + wind }); else { this.at('hump', 0.5, 0.5, 0.05, a1); vfx.burst('smoke', a1.x, a1.y, a1.z, { count: 1, scale: 0.55, speed: 0.4 }); } }
    this.bang += dt; if (m.name === 'charge' && this.bang > 0.05) { this.bang = 0; vfx.burst('dust', this.x, 0.1, this.z, { nx: -Math.sin(this.yaw), nz: -Math.cos(this.yaw), count: 2, scale: 1.3 }); this.at('foreR', 0, -0.86, 0, a1); if (a1.y < 0.5) vfx.burst('spark', a1.x, 0.06, a1.z, { nx: -Math.sin(this.yaw), ny: 0.5, nz: -Math.cos(this.yaw), count: 4, speed: 0.6 }); }
    if (m.name === 'slam' && m.t >= m.hitAt[0]! * m.dur && this.slammed !== m.n) { this.slammed = m.n; this.squash.v += 2.4; this.lidV = 1.6; } // the blow runs back up the body
  }
  point(name: string, out: THREE.Vector3) {
    switch (name) { case 'weaponTip': return this.at('foreR', 0, -0.84, 0, out); case 'weaponBase': return this.at('foreR', 0, 0, 0, out); case 'head': return this.at('head', 0, 0.05, 0.1, out); case 'hand': return this.at('handL', 0, -0.1, 0, out); default: return this.at('chest', 0, 0.25, 0, out); }
  }
}
export const createWaster: CharacterFactory = (_def, seed, ctx) => new Waster(seed, ctx);
