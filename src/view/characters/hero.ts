// The hero: poses from hero-moves.ts, limbs solved onto them, planted feet, fire in the helm, a ragged scarf.
import * as THREE from 'three';
import type { CeramicExtra } from '../materials.ts';
import { Outline } from './outline.ts';
import pack from '../../gen/hero.ts';
import { BOONS } from '../../sim/boons/index.ts';
import type { Actor, Hero, WeaponId, WorldView } from '../../sim/types.ts';
import { GLAZE, type CharacterFactory, type ViewCtx } from '../contracts.ts';
import { loadModel, type Part } from '../models/load.ts';
import { RIGS } from '../models/rigs.ts';
import { Cloth, type Capsule } from './cloth.ts';
import { Figure } from './figure.ts';
import { Flames } from './fire.ts';
import { CH, FADE, I, MOVES } from './hero-moves.ts';
import { createArm, type Arm } from './weapons/index.ts';
import type { Fist, Scene } from './weapons/kit.ts';
import { basis, beat, clamp, damp, euler, Foot, gait, lerp, sample, smooth, Spring, V, wrap, type Clip } from './rig.ts';

const N = CH.length, STRIDE = 2.75, DUTY = 0.28, ANKLE = 0.085, BALL = 0.12, LEG = 0.838, HOT = new THREE.Color(1, 0.24, 0.03);
// Scratch. One hero, one thread: nothing here outlives a call.
const mid = new V(), grip = new V(), dir = new V(), tan = new V(), up = new V(), edge = new V(), hand = new V(), to = new V(), pole = new V(), t1 = new V(), t2 = new V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), g3 = new Float32Array(3);

class HeroView extends Figure {
  protected override pieces = 99; protected override keep = 14;
  private pose = new Float32Array(N); private from = new Float32Array(N); private clipPose = new Float32Array(N); private runPose = new Float32Array(N);
  private moveN = -1; private name = ''; private fade = 1; private fadeT = 0.1; private fresh = true; private arrive = 0;
  private phase = 0; private runW = 0; private feet = [new Foot(), new Foot()]; private footP = [new V(), new V()]; private footPitch = [0, 0]; private footYaw = [0, 0]; private footMode = -1; private last = [0, 1].map(() => ({ x: 1e9, y: 0, z: 0, pitch: 0, yaw: 0 })); private err = [new Float32Array(5), new Float32Array(5)]; private sink = 0;
  private lagF = 0; private lagS = 0; private lastYaw = 0; private bank = 0; private headY = new Spring(3.4, 0.6); private headX = new Spring(3, 0.55); private look = 0; private breath = 0;
  private crack = 0; private heat = 1; private glaze = 0; private heldBoons = -1; private glazeTo = 0; private bladeGlaze = 0;
  private flames = new Flames(6); private tails: Cloth[]; private caps: Capsule[]; private world: WorldView | null = null; private fallT = 0;
  private jb: Record<string, number>; private outline: Outline;
  /** Anything but the Sherdblade, which is part of this body. */
  private arm: Arm | null = null; private armed: WeaponId = 'sherdblade'; private playing: Clip | null = null; private alpha = 1; private frameDt = 0; private left: Fist = { p: new V(), q: new THREE.Quaternion() }; private scene: Scene | null = null;
  /** The line that keeps the hero findable. Off where the hero is alone, such as on the title. */
  get traced() { return this.outline.on; } set traced(v: boolean) { this.outline.on = v; if (this.arm) this.arm.traced = v; }

  constructor(seed: number, ctx: ViewCtx) {
    super(loadModel('hero', pack, RIGS.hero!), seed, ctx); this.jb = this.solver.id; this.flames.color.setRGB(1, 0.33, 0.055);
    const u = this.body.mat.u as typeof this.body.mat.u & CeramicExtra; u.rim.value.setRGB(0.5, 0.75, 0.7); u.bare.value.set(0, 1.67, 0.11, 0.13); // a little edge light, and no glaze runs over the face
    this.tails = [new Cloth(4, 10, 0.17, 0.84, '#8e2f20', '#3a1812', 3, -0.15, 0.4), new Cloth(4, 8, 0.13, 0.6, '#7d281c', '#33140f', 8, -0.1, 0.4)];
    this.caps = [0.155, 0.13, 0.085, 0.085, 0.12].map(r => ({ a: new V(), b: new V(), r })); this.root.add(this.flames.mesh, ...this.tails.map(t => t.mesh)); for (const t of this.tails) t.mesh.renderOrder = 2;
    this.outline = new Outline(this.body.root, Object.entries(this.body.skins).filter(([k]) => k !== 'gold').map(([, m]) => m), this.body.skins.blade); if (this.body.skins.gold) this.body.skins.gold.renderOrder = 2;
  }

  private equip(id: WeaponId) {
    this.arm?.dispose(); this.arm = createArm(id, this.seed, this.ctx); this.armed = id; this.solver.s[this.jb.weapon!]!.setScalar(this.arm ? 1e-4 : 1); // the blade shrinks to nothing, shards and all
    if (this.arm) { this.arm.traced = this.outline.on; this.root.add(this.arm.root); }
  }
  override update(a: Actor, world: WorldView, alpha: number, dt: number, time: number) { this.alpha = alpha; this.frameDt = dt; super.update(a, world, alpha, dt, time); }

  protected animate(a: Actor, world: WorldView, dt: number, time: number) {
    const h = a as Hero, m = h.move, P = this.pose, S = this.solver; this.world = world; if (h.weapon !== this.armed) this.equip(h.weapon); const arm = this.arm, clip = arm?.clip(m.name, h, world) ?? MOVES[m.name] ?? MOVES.idle!;
    // ---- which pose
    if (m.n !== this.moveN || m.name !== this.name) {
      const loop = m.name === this.name && (m.name === 'idle' || m.name === 'run'); this.moveN = m.n;
      if (!loop) { P[I.spin] = wrap(P[I.spin]!); this.from.set(P); this.name = m.name; this.playing = clip; this.fadeT = this.fresh ? 0 : arm?.fade[m.name] ?? FADE[m.name] ?? 0.12; this.fade = this.fresh ? 1 : 0; }
      if (this.fresh && m.name === 'wake') this.arrive = 1;
    }
    if (clip !== this.playing) { this.playing = clip; this.from.set(P); this.fadeT = 0.14; this.fade = 0; } // same move, other hands: the weapon came back or left
    this.fade = this.fadeT > 0 ? Math.min(1, this.fade + dt / this.fadeT) : 1;
    sample(clip, beat(m.t, m.dur, m.hitAt), this.clipPose);
    const speed = Math.min(9, Math.hypot(h.vx, h.vz)), wantRun = m.name === 'run' ? smooth(1.2, 3.6, h.speed) : 0;
    if (m.name === 'run' && wantRun < 1) { sample(arm?.clip('idle', h, world) ?? MOVES.idle!, 0, this.runPose); for (let i = 0; i < N; i++) this.clipPose[i] = lerp(this.runPose[i]!, this.clipPose[i]!, wantRun); } // pushing against a wall is not running
    const k = this.fade * this.fade * (3 - 2 * this.fade); for (let i = 0; i < N; i++) P[i] = lerp(this.from[i]!, this.clipPose[i]!, k);
    const p = (c: keyof typeof I) => P[I[c]!]!;
    this.spin = p('spin'); const yaw = this.yaw + this.spin, sn = Math.sin(yaw), cs = Math.cos(yaw), vf = h.vx * sn + h.vz * cs, vs = h.vx * cs - h.vz * sn; // forward, and to the left

    // ---- weight: the body tips into a start, rocks back on a stop, banks into a turn
    this.lagF += (vf - this.lagF) * damp(11, dt); this.lagS += (vs - this.lagS) * damp(11, dt); const calm = 1 - p('air');
    const leanF = clamp((vf - this.lagF) * 0.045, -0.24, 0.24) * calm, leanS = clamp((vs - this.lagS) * 0.035, -0.2, 0.2) * calm;
    const turn = dt > 0 ? clamp(wrap(this.yaw - this.lastYaw) / dt, -12, 12) : 0; this.lastYaw = this.yaw; if (dt > 0) this.bank += (turn * 0.02 * this.runW - this.bank) * damp(12, dt);

    // ---- feet
    this.runW = clamp(this.runW + clamp(wantRun - this.runW, -dt / 0.07, dt / 0.07)); if (wantRun > 0.05 || this.runW > 0) this.phase = (this.phase + h.speed * dt / STRIDE) % 1;
    const vl = Math.max(speed, 0.01), df = clamp(vf / vl, -1, 1), ds = clamp(vs / vl, -1, 1), ph = this.phase * 6.28318, W = this.runW, mode = p('air') > 0.5 ? 2 : wantRun > 0.4 ? 1 : 0;
    if (mode === 1 && this.footMode !== 1) { const A = this.last[0]!, B = this.last[1]!, d = (A.x - B.x) * h.vx + (A.z - B.z) * h.vz; this.phase = d < 0 ? DUTY : DUTY + 0.5; } // push off from whichever foot is behind
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, F = this.feet[i]!, O = this.feet[1 - i]!, kx = p(i ? 'rfx' : 'lfx'), ky = p(i ? 'rfy' : 'lfy'), kz = p(i ? 'rfz' : 'lfz'), kp = p(i ? 'rfp' : 'lfp'), out = this.footP[i]!;
      const wx = this.x + cs * kx + sn * kz, wz = this.z - sn * kx + cs * kz, L = this.last[i]!, E = this.err[i]!, was = this.footMode;
      // Each foot is driven one of three ways. When that changes it carries on from where it was, and the difference fades out.
      if (mode !== was && mode === 0) { F.snap(L.x, L.z, L.yaw); if (L.y > 0.035) { F.moving = true; F.t = 0; F.fx = L.x; F.fz = L.z; F.fyaw = L.yaw; F.dur = 0.11; F.lift = 0.02; } } // in the air: put it down where the stance wants it
      if (Math.hypot(L.x - this.x, L.z - this.z) > 2) { F.set = false; L.x = wx; L.z = wz; L.y = 0; L.yaw = yaw; E.fill(0); } // carried to another room
      let x: number, y: number, z: number, pt: number, fy: number; // world position, heel lift, heading
      if (mode === 1) { gait((this.phase + i * 0.5) % 1, DUTY, STRIDE, 0.34, 0.16, g3); const X = s * 0.075 + ds * g3[0]!, Z = df * g3[0]! + 0.05; x = this.x + cs * X + sn * Z; z = this.z - sn * X + cs * Z; y = g3[1]!; pt = g3[2]! * Math.max(0, df); fy = yaw; }
      else if (mode === 2) { x = wx; z = wz; y = ky; pt = kp; fy = yaw; }
      else { F.step(wx, wz, yaw + s * 0.2, h.vx, h.vz, dt, O, 0.13 + speed * 0.012, clamp(0.17 - speed * 0.012, 0.09, 0.17)); x = F.x; z = F.z; y = F.y; pt = F.pitch; fy = F.yaw; }
      if (mode !== was) { E[0] = L.x - x; E[1] = L.y - y; E[2] = L.z - z; E[3] = L.pitch - pt; E[4] = wrap(L.yaw - fy); } else { const k = Math.exp(-dt * 26); for (let c = 0; c < 5; c++) E[c]! *= k; }
      x += E[0]!; y = Math.max(0, y + E[1]!); z += E[2]!; pt += E[3]!; fy = wrap(fy + E[4]!); L.x = x; L.y = y; L.z = z; L.pitch = pt; L.yaw = fy;
      const dx = x - this.x, dz = z - this.z; x = cs * dx - sn * dz; z = sn * dx + cs * dz; fy = wrap(fy - yaw);
      out.set(x, y, z); this.footPitch[i] = pt; this.footYaw[i] = clamp(fy, -0.9, 0.9);
    } this.footMode = mode;

    // ---- hips, spine, head
    const bob = Math.cos(ph * 2 + 0.9), swing = Math.sin(ph), still = (1 - W) * calm * (m.name === 'idle' ? this.fade : 0.4); this.breath = (this.breath + dt * 1.9) % 6.28318; const br = Math.sin(this.breath), shift = Math.sin(time * 0.43) * still;
    const shake = m.name === 'charge' ? h.charge * h.charge * 0.013 : 0, jx = shake * Math.sin(time * 71), jz = shake * Math.sin(time * 83 + 1);
    const H = S.p[this.jb.hips!]!, hq = S.q[this.jb.hips!]!; const free = 0.98 + p('hy') + W * bob * 0.034 + still * (br * 0.004) - clamp(this.squash.x * 0.5, -0.02, 0.07); let hy = free;
    const hx = p('hx') + shift * 0.022 + jx, hz = p('hz') + jz; euler(p('hrx') + leanF * 0.5 + this.recoilX.x * 0.35, p('hry') + W * swing * 0.2, p('hrz') + this.bank * 0.6 - leanS * 0.5 - shift * 0.02 + this.recoilZ.x * 0.35, hq);
    // Sink until both legs reach the ground; a back foot that is still too far comes up on its toes.
    for (let i = 0; i < 2; i++) { const f = this.footP[i]!, sx = hx + (i ? -0.095 : 0.095), d = Math.hypot(f.x - sx, f.z - hz), top = f.y + ANKLE + Math.sqrt(Math.max(0.12, LEG * LEG - d * d)) + 0.05; if (hy > top && f.y < 0.03) { const need = hy - top, sink = Math.min(need, 0.16); hy -= sink; if (need > 0.02 && f.z < hz) this.footPitch[i] = Math.max(this.footPitch[i]!, smooth(0, 0.16, need) * 0.8); } }
    this.sink = this.fresh ? free - hy : this.sink + (free - hy - this.sink) * damp(32, dt); H.set(hx, free - this.sink, hz);
    const sx = p('sx') + leanF + this.recoilX.x + still * br * 0.012 + W * Math.abs(swing) * 0.02, sy = p('sy') - W * swing * 0.42, sz = p('sz') - leanS + this.recoilZ.x + this.bank;
    S.turn(this.jb.spine!, sx * 0.4, sy * 0.45, sz * 0.45); S.turn(this.jb.chest!, sx * 0.6, sy * 0.55, sz * 0.55);
    const cq = S.q[this.jb.chest!]!, C = S.p[this.jb.chest!]!, heading = p('hry') + W * swing * 0.2 + sy; mid.set(0, 0.225, 0).applyQuaternion(cq).add(C);
    // The helm looks where the player points, and trails the body a little.
    const aim = clamp(wrap(Math.atan2(h.aimX - h.x, h.aimZ - h.z) - this.yaw), -0.85, 0.85) * (m.name === 'idle' ? 0.75 : m.name === 'run' ? 0.35 : 0); this.look += (aim - this.look) * damp(9, dt);
    const ny = clamp(this.headY.step(p('ny') + this.look + W * swing * 0.22, dt), -1.3, 1.3), nx = this.headX.step(p('nx') - this.recoilX.x * 0.5 - still * br * 0.012 + W * bob * 0.03, dt);
    S.turn(this.jb.neck!, nx * 0.4, ny * 0.35, 0); S.turn(this.jb.head!, nx * 0.6, ny * 0.65, -this.recoilZ.x * 0.6 + shift * 0.04);

    // ---- blade first, then the hands that hold it
    const hs = Math.sin(heading), hc = Math.cos(heading), place = (x: number, y: number, z: number, o: THREE.Vector3) => o.set(mid.x + hc * x + hs * z, mid.y + y, mid.z - hs * x + hc * z);
    place(p('gx') + jz, p('gy') + W * bob * 0.02 + still * br * 0.008, p('gz') - W * swing * 0.05, grip);
    const wa = p('wa') + W * swing * 0.07 + jx * 3, wp = p('wp') + W * bob * 0.045 + still * Math.sin(this.breath - 0.8) * 0.012, er = p('er'), sa = Math.sin(wa), ca = Math.cos(wa), sp = Math.sin(wp), cp = Math.cos(wp);
    dir.set(sa * cp, sp, ca * cp); tan.set(ca, 0, -sa); up.set(-sa * sp, cp, -ca * sp); edge.copy(tan).multiplyScalar(Math.cos(er)).addScaledVector(up, Math.sin(er));
    S.joint(this.jb.armR!); const R = S.p[this.jb.armR!]!, reach = 0.6; t1.subVectors(grip, R); if (t1.length() > reach) grip.copy(R).addScaledVector(t1.normalize(), reach);
    this.grasp(grip, dir, R); pole.set(-0.75, -0.6, -0.45).applyQuaternion(cq); S.limb(this.jb.armR!, this.jb.foreR!, this.jb.handR!, hand, pole, -1);
    const wi = this.jb.weapon!; S.q[this.jb.handR!]!.copy(qa); S.p[wi]!.set(0, -0.092, 0).applyQuaternion(qa).add(S.p[this.jb.handR!]!); basis(dir, edge, S.q[wi]!);
    // left hand: free, or on the hilt behind the right
    S.joint(this.jb.armL!); const L = S.p[this.jb.armL!]!, lh = p('lh'); place(p('lx'), p('ly') + still * br * 0.006, p('lz') + W * swing * 0.3, to); qb.copy(cq);
    if (arm?.dual) { // its own weapon, steered like the right one; the arm swings against the run
      const la = p('la') + W * swing * 0.07, lc = p('lc') - W * bob * 0.045, le = p('le'), s1 = Math.sin(la), c1 = Math.cos(la), s2 = Math.sin(lc), c2 = Math.cos(lc); dir.set(s1 * c2, s2, c1 * c2); tan.set(c1, 0, -s1); up.set(-s1 * s2, c2, -c1 * s2); edge.copy(tan).multiplyScalar(Math.cos(le)).addScaledVector(up, Math.sin(le));
      t1.subVectors(to, L); if (t1.length() > reach) to.copy(L).addScaledVector(t1.normalize(), reach); this.grasp(to, dir, L); to.copy(hand); qb.copy(qa); basis(dir, edge, this.left.q);
    }
    if (lh > 0.01) { t2.copy(S.p[wi]!).addScaledVector(dir, -0.17); this.grasp(t2, dir, L); to.lerp(hand, lh); }
    pole.set(0.7, -0.6, -0.5).applyQuaternion(cq); S.limb(this.jb.armL!, this.jb.foreL!, this.jb.handL!, to, pole, -1); if (arm?.dual) { S.q[this.jb.handL!]!.copy(qb); this.left.p.set(0, -0.092, 0).applyQuaternion(qb).add(S.p[this.jb.handL!]!); } else if (lh > 0.01) S.q[this.jb.handL!]!.slerp(qa, smooth(0.3, 1, lh));
    // shoulder armour follows the arms part of the way
    S.joint(this.jb.pauldron!); S.q[this.jb.pauldron!]!.slerp(S.q[this.jb.armL!]!, 0.16); S.joint(this.jb.cap!); S.q[this.jb.cap!]!.slerp(S.q[this.jb.armR!]!, 0.3);

    // ---- legs
    for (let i = 0; i < 2; i++) {
      const f = this.footP[i]!, pt = this.footPitch[i]!, fy = this.footYaw[i]!, T = this.jb[i ? 'thighR' : 'thighL']!, A = this.jb[i ? 'footR' : 'footL']!, rise = Math.max(0, pt), fs = Math.sin(fy), fc = Math.cos(fy), back = BALL * (1 - Math.cos(rise)) + ANKLE * Math.sin(rise), kn = p('hry') * 0.5 + fy * 0.5 + (i ? -0.1 : 0.1);
      to.set(f.x + fs * back, f.y + ANKLE * Math.cos(rise) + BALL * Math.sin(rise), f.z + fc * back); pole.set(Math.sin(kn), 0.12, Math.cos(kn)); S.limb(T, T + 1, A, to, pole, 1); euler(pt, fy, 0, S.q[A]!);
    }
    this.surface(h, p('fire'), dt, time); this.fresh = false;
  }

  /** Orientation (qa) and wrist position (hand) of a fist round a bar through `at` running along `bar`, thumb towards the blade. */
  private grasp(at: THREE.Vector3, bar: THREE.Vector3, shoulder: THREE.Vector3) {
    t1.subVectors(shoulder, at).addScaledVector(bar, -t1.dot(bar)); if (t1.lengthSq() < 0.004) t1.set(0, 1, 0).addScaledVector(bar, -bar.y); basis(t1, bar, qa); hand.set(0, 0.092, 0).applyQuaternion(qa).add(at);
  }

  /** What has happened to this vessel shows on it: cracks for wounds, gold for deaths, colour for boons, light for the fire inside. */
  private surface(h: Hero, fire: number, dt: number, time: number) {
    const u = this.body.mat.u, b = this.body.blade!.u, hurt = 1 - clamp(h.hp / h.maxHp);
    this.crack += ((hurt < 0.04 ? 0 : 0.1 + hurt * 0.62) - this.crack) * damp(7, dt); u.crack.value = this.crack; this.body.seams(h.seams); u.seams.value = clamp((h.seams - 8) / 40, 0, 0.5);
    this.heat += (fire * (h.emberOut ? 0.3 : 1) - this.heat) * damp(h.emberOut ? 16 : 22, dt); const fl = this.heat * (0.94 + 0.06 * Math.sin(time * 9.1) * Math.sin(time * 5.3 + 1)) * (1 + hurt * 0.5); u.fire.value.copy(HOT).multiplyScalar(1.5 * fl);
    if (h.boons.length !== this.heldBoons || !this.heldBoons) { // the glaze you carry most of is the one that shows
      this.heldBoons = h.boons.length; const n: Record<string, number> = {}; let best = '', sum = 0, edgeGlaze = ''; for (const o of h.boons) { const d = BOONS[o.id]; if (!d) continue; n[d.glaze] = (n[d.glaze] ?? 0) + o.level; sum += o.level; if (!best || n[d.glaze]! > n[best]!) best = d.glaze; if (d.slot === 'attack') edgeGlaze = d.glaze; }
      if (best) u.glaze.value.set(GLAZE[best as keyof typeof GLAZE].base); this.glazeTo = best ? Math.min(0.62, 0.2 + sum * 0.07) : 0; if (edgeGlaze) b.glaze.value.set(GLAZE[edgeGlaze as keyof typeof GLAZE].base); this.bladeGlaze = edgeGlaze ? 0.4 : 0;
    }
    this.glaze += (this.glazeTo - this.glaze) * damp(1.6, dt); u.glazeAmt.value = this.glaze; b.glazeAmt.value += (this.bladeGlaze - b.glazeAmt.value) * damp(1.6, dt);
    if (this.arrive > 0) this.arrive = Math.max(0, this.arrive - dt / 0.8); u.dissolve.value = this.arrive; this.body.skins.gold!.visible = this.arrive < 0.6; for (const T of this.tails) T.mesh.visible = this.arrive < 0.12; // neither can dissolve, so they join once there is a body to hold them
  }

  protected override late(a: Actor, _w: WorldView, dt: number, time: number) {
    if (this.broken) return; if (this.arm) {
      const M = this.body.root, wi = this.jb.weapon!, s = this.scene ??= { R: { p: new V(), q: new THREE.Quaternion() }, L: { p: new V(), q: new THREE.Quaternion() } } as Scene; // hands from the hero's space to the world's
      s.R.p.copy(this.solver.p[wi]!).applyMatrix4(M.matrixWorld); s.R.q.copy(M.quaternion).multiply(this.solver.q[wi]!); s.L.p.copy(this.left.p).applyMatrix4(M.matrixWorld); s.L.q.copy(M.quaternion).multiply(this.left.q);
      s.hero = a as Hero; s.world = _w; s.alpha = this.alpha; s.dt = this.frameDt; s.time = time; s.live = a.hitstop > 0 ? 0 : dt; s.open = this.pose[I.open]!; s.heat = this.heat; s.gone = this.arrive; s.yaw = this.yaw + this.spin; this.arm.update(s, this.body);
    }
    const h = a as Hero, live = a.hitstop > 0 ? 0 : dt, b = this.body.blade!.u, c = h.move.name === 'charge' || h.move.name === 'crescent' ? h.charge : 0;
    b.crack.value = Math.max(b.crack.value, c * 0.85); b.fire.value.copy(this.body.mat.u.fire.value).multiplyScalar(1 + c); // a charged blade splits along its old breaks and glows
    // Fire: three tongues from the mouth of the helm, two behind the visor, one in the wound in the chest.
    const F = this.flames, e = this.heat * (1 - this.arrive), big = 0.75 + 0.25 * Math.min(2, e);
    for (let i = 0; i < 3; i++) F.set(i, this.at('head', (i - 1) * 0.028, 0.335 - (i & 1) * 0.02, i === 1 ? 0.012 : -0.014, t1), (i === 1 ? 0.085 : 0.06) * big, (i === 1 ? 0.36 : 0.24) * big * Math.min(1, 0.35 + e), Math.min(1.5, e) * 0.5, 0.7, live);
    for (let i = 0; i < 2; i++) F.set(3 + i, this.at('head', (i - 0.5) * 0.012, 0.1 + i * 0.05, 0.062, t1), 0.036, 0.12 * big, Math.min(1.6, e) * 0.5, 0.8, live);
    F.set(5, this.at('chest', 0.105, 0.07, 0.07, t1), 0.045, 0.13 * big, Math.min(1.4, e) * 0.35, 0.8, live); F.update(time);
    // Scarf: knotted at the nape, kept out of the back, hips and legs.
    const B = this.body, C = this.caps, set = (i: number, n1: string, x1: number, y1: number, z1: number, n2: string, x2: number, y2: number, z2: number) => { B.bone(n1); this.at(n1, x1, y1, z1, C[i]!.a); this.at(n2, x2, y2, z2, C[i]!.b); };
    set(0, 'chest', 0, 0.2, 0, 'chest', 0, 0.09, 0); set(1, 'hips', 0, 0.02, 0, 'hips', 0, -0.13, 0); set(2, 'thighL', 0, -0.05, 0, 'shinL', 0, 0, 0); set(3, 'thighR', 0, -0.05, 0, 'shinR', 0, 0, 0); set(4, 'chest', 0.2, 0.2, -0.02, 'chest', -0.2, 0.2, -0.02);
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    for (let i = 0; i < 2; i++) { const T = this.tails[i]!, w = i ? 0.1 : 0.13, o = i ? -0.075 : -0.03; for (let j = 0; j < T.nx; j++) this.at('neck', o + (j / (T.nx - 1) - 0.5) * w, -0.022 - i * 0.012, -0.122 - 0.008 * Math.sin(j * 2.1), T.pin[j]!); T.update(live, time, C, 5, sn, cs); }
  }

  override shatter(nx: number, nz: number, force: number) {
    if (this.broken) return; super.shatter(nx, nz, force); this.arm?.shatter(nx, nz, force); this.flames.mesh.visible = false; this.fallT = this.world?.time ?? 0;
    // Nobody updates a dead hero, so the scarf falls on its own, on the game's clock.
    for (const T of this.tails) { T.free = true; let last = this.fallT; T.mesh.onBeforeRender = () => { const now = this.world?.time ?? last, dt = Math.min(0.05, now - last); if (dt < 0.004 || now - this.fallT > 5) return; last = now; T.update(dt, now, this.caps, 0, 0, 0); }; }
  }
  protected override revive() { super.revive(); this.arm?.revive(); this.fresh = true; this.flames.mesh.visible = true; for (const T of this.tails) { T.free = false; T.mesh.onBeforeRender = () => {}; } }
  protected override splitChance(p: Part) { return p.name === 'head' ? 0.15 : p.name === 'blade' ? 0.8 : 0.6; } // the helm usually rolls away whole
  point(name: string, out: THREE.Vector3) {
    switch (name) {
      case 'weaponTip': if (this.arm) return this.arm.point(name, out); return this.at('weapon', 0, 1.5, -0.03, out);
      case 'weaponBase': if (this.arm) return this.arm.point(name, out); return this.at('weapon', 0, 0.42, 0.1, out);
      case 'head': return this.at('head', 0, 0.2, 0.05, out);
      case 'hand': return this.at('handL', 0, -0.09, 0, out);
      default: return this.at('chest', 0, 0.16, 0, out);
    }
  }
  override dispose() { super.dispose(); this.arm?.dispose(); this.flames.dispose(); for (const t of this.tails) t.dispose(); }
}
export const createHero: CharacterFactory = (_def, seed, ctx) => new HeroView(seed, ctx);
