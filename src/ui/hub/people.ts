// The four who live here, moving. Each keeps to its own work until someone comes near, then turns to them. `talk` opens mouths and lids.
import * as THREE from 'three';
import type { ViewCtx } from '../../view/contracts.ts';
import type { Pack } from '../../view/models/format.ts';
import type { Rig } from '../../view/models/rigs.ts';
import type { CeramicExtra } from '../../view/materials.ts';
import { loadModel } from '../../view/models/load.ts';
import { Body } from '../../view/characters/body.ts';
import { clamp, damp, euler, Foot, lerp, smooth, Solver, Spring, wrap } from '../../view/characters/rig.ts';
import menderPack from '../../gen/mender.ts';
import pipPack from '../../gen/pip.ts';
import grogPack from '../../gen/oldgrog.ts';
import urnPack from '../../gen/voices.ts';
import * as RIG from './rigs.ts';

const V = THREE.Vector3, q = new THREE.Quaternion(), p = new V(), pole = new V(), a = new V(), b = new V();
const EMBER = new THREE.Color('#ff8a2a'), VOICE = new THREE.Color('#ffb060');
/** What everyone needs to know about the room this frame. */
export interface Mood { hx: number; hz: number; dt: number; t: number; /** Lid and mouth movement of whoever is speaking, 0..1. */ voice: number }

export abstract class Person {
  body: Body; s: Solver; id: Record<string, number>; x: number; z: number; yaw: number; home: number; /** Speaking now. */ talking = false; /** Hero within a few steps. */ near = 0; protected v = 0;
  protected fire: THREE.Color; protected heat = 1; private flash = 0;
  constructor(ctx: ViewCtx, name: string, pack: Pack, rig: Rig, at: { x: number; z: number; facing: number }, seed: number, fire = EMBER) {
    const m = loadModel(name, pack, rig); this.body = new Body(m, ctx, seed); this.s = new Solver(rig); this.id = this.s.id; this.x = at.x; this.z = at.z; this.yaw = this.home = at.facing; this.fire = fire; this.body.root.name = name; ctx.engine.scene.add(this.body.root);
  }
  hit() { this.flash = 1; }
  protected abstract pose(m: Mood): void;
  update(m: Mood) {
    const d = Math.hypot(m.hx - this.x, m.hz - this.z); this.near += ((d < 3.4 ? 1 : 0) - this.near) * damp(5, m.dt); this.v += ((this.talking ? m.voice : 0) - this.v) * damp(26, m.dt);
    this.pose(m); this.s.write(this.body.bones); const r = this.body.root; r.position.x = this.x; r.position.z = this.z; r.rotation.y = this.yaw; r.updateMatrixWorld(true);
    this.flash *= Math.exp(-m.dt * 16); const u = this.body.mat.u; u.flash.value = this.flash > 0.02 ? this.flash : 0; u.fire.value.copy(this.fire).multiplyScalar(this.heat * (0.93 + 0.05 * Math.sin(m.t * 7.3 + this.x) + 0.04 * Math.sin(m.t * 12.7)));
  }
  /** Angle to the hero relative to home, held to what the neck allows. */
  protected look(m: Mood, most: number) { return clamp(wrap(Math.atan2(m.hx - this.x, m.hz - this.z) - this.home), -most, most) * this.near; }
  point(bone: string, x: number, y: number, z: number, out: THREE.Vector3) { return out.set(x, y, z).applyMatrix4(this.body.bone(bone).matrixWorld); }
  set visible(on: boolean) { this.body.root.visible = on; }
}

/** Two hands, a brush, and work that is never finished. */
export class Mender extends Person {
  /** 0..1 while the brush is on the shard. */ ink = 0; private lx = new Spring(1.6, 0.8); private lift = new Spring(1.8, 0.75); private say = new Spring(1.3, 0.7); private turn = new Spring(1, 0.9);
  constructor(ctx: ViewCtx, at: { x: number; z: number; facing: number }) { super(ctx, 'mender', menderPack, RIG.mender, at, 7); (this.body.mat.u as typeof this.body.mat.u & CeramicExtra).rim.value.setRGB(0.8, 0.42, 0.17); }
  protected pose({ dt, t, hx, hz }: Mood) {
    const s = this.s, I = this.id, br = Math.sin(t * 1.1), look = this.turn.step(this.look({ hx, hz } as Mood, 0.5), dt), talk = this.say.step(this.talking ? 1 : 0, dt);
    // One stroke takes about four seconds: down, along the crack, up, back to the bowl of gold.
    const c = (t * 0.19) % 1, stroke = smooth(0.1, 0.16, c) * smooth(0.72, 0.64, c), along = smooth(0.12, 0.7, c), dip = smooth(0.78, 0.86, c) * smooth(1, 0.93, c), up = this.lift.step(1 - Math.max(stroke, dip) + talk, dt); this.ink = stroke * (1 - clamp(talk));
    s.joint(I.body!); s.p[I.body!]!.y += 0.006 * br; s.turn(I.body!, 0.03 * talk, look * 0.12, 0); s.p[I.body!]!.y = 0.006 * br; s.turn(I.hood!, 0.32 - 0.24 * talk + 0.03 * br, look * 0.75, 0.05 * Math.sin(t * 0.6) * talk);
    // Right hand: over the crack, wandering with it. In talk it rises and the brush marks the words.
    const w = 0.022 * Math.sin(along * 17) * stroke, gx = -0.12 + 0.3 * along * (1 - dip) - 0.26 * dip, gz = 0.83 + w + 0.06 * dip;
    p.set(lerp(gx - 0.09, -0.44 + 0.06 * Math.sin(t * 2.1), clamp(talk)), 1.035 + 0.055 * up + 0.2 * clamp(talk) + 0.03 * this.v, lerp(gz - 0.13, 0.62, clamp(talk))); pole.set(-0.8, -0.35, -0.2); s.limb(I.armR!, I.foreR!, I.handR!, p, pole, -1);
    s.q[I.handR!]!.copy(euler(lerp(-1.02, -1.5, clamp(talk)) + 0.12 * this.v, lerp(0.34, 0.1, clamp(talk)), lerp(0.18, -0.5, clamp(talk)), q)); s.p[I.brush!]!.set(0.052, -0.155, -0.082).applyQuaternion(s.q[I.handR!]!).add(s.p[I.handR!]!); s.q[I.brush!]!.copy(euler(-0.5 + 0.18 * stroke - 0.25 * talk, 0, 0.4 - 0.35 * talk, q));
    // Left hand: holds the piece still, thumb over the edge. In talk it opens.
    const l = this.lx.step(talk, dt); p.set(0.3 + 0.12 * l, 1.0 + 0.12 * l + 0.004 * br, 0.64 + 0.04 * l); pole.set(0.8, -0.35, -0.2); s.limb(I.armL!, I.foreL!, I.handL!, p, pole, -1); s.q[I.handL!]!.copy(euler(-1.5 - 0.1 * l + 0.04 * Math.sin(t * 0.9), -0.45 + 0.25 * l, -0.12 + 1.25 * l + 0.1 * this.v * l, q));
  }
  tip(out: THREE.Vector3) { return this.point('brush', 0, -0.17, 0, out); }
}

/** Never still, never polite. Paces in front of the rack; hops when shouted over; can be knocked down. */
export class Pip extends Person {
  private L = new Foot(); private R = new Foot(); private hop = 0; private hv = 0; private lean = new Spring(3.2, 0.3); private roll = new Spring(3, 0.28); private lid = new Spring(6, 0.25); private down = 0; private downT = 0; private wait = 1; private tx: number; private tz: number; private vx = 0; private vz = 0; private ox: number; private oz: number; private beat = 0; stay = false;
  constructor(ctx: ViewCtx, at: { x: number; z: number; facing: number }) { super(ctx, 'pip', pipPack, RIG.pip, at, 3); this.tx = this.ox = at.x; this.tz = this.oz = at.z; }
  /** Stand somewhere else for this visit. */ post(x: number, z: number) { this.x = this.tx = this.ox = x; this.z = this.tz = this.oz = z; this.L = new Foot(); this.R = new Foot(); }
  jump(v = 2.2) { if (this.hop <= 0 && !this.downT) this.hv = v; this.lid.v += 9; }
  knock(nx: number, nz: number, over: boolean) { this.hit(); const f = nx * Math.sin(this.yaw) + nz * Math.cos(this.yaw), r = nx * Math.cos(this.yaw) - nz * Math.sin(this.yaw); this.lean.v += f * 9; this.roll.v -= r * 9; this.lid.v += 16; if (over) this.downT = 2.6; }
  protected pose(m: Mood) {
    const { dt, t } = m, s = this.s, I = this.id; this.downT = Math.max(0, this.downT - dt); this.down += ((this.downT > 0.5 ? 1 : 0) - this.down) * damp(this.downT > 0.5 ? 9 : 5, dt);
    const busy = this.near > 0.4 || this.stay || this.downT > 0; if (busy) { this.tx = this.x; this.tz = this.z; this.wait = 0.8; } else if ((this.wait -= dt) < 0) { this.wait = 1.4 + 1.8 * Math.abs(Math.sin(t * 7.1)); this.tz = this.oz + 1.05 * Math.sin(t * 3.7); this.tx = this.ox + 0.25 * Math.sin(t * 5.3); }
    const dx = this.tx - this.x, dz = this.tz - this.z, d = Math.hypot(dx, dz), go = d > 0.05 ? Math.min(1.15, d * 4) : 0, vx = d ? dx / d * go : 0, vz = d ? dz / d * go : 0; this.vx += (vx - this.vx) * damp(9, dt); this.vz += (vz - this.vz) * damp(9, dt); this.x += this.vx * dt; this.z += this.vz * dt;
    // Nobody stands inside a teapot. Spoken to, Pip comes out beside the hero, where the camera sees both; else Pip only gives way.
    if (this.stay && !this.downT) { const left = m.hx > -5.5, k = left ? -0.78 : 0.78, gx = m.hx + k - 0.22, gz = m.hz - k - 0.22, w = damp(6, dt); this.vx = (gx - this.x) * 3; this.vz = (gz - this.z) * 3; const v = Math.hypot(this.vx, this.vz); if (v < 0.4) this.vx = this.vz = 0; this.x += (gx - this.x) * w; this.z += (gz - this.z) * w; }
    else { const ex = this.x - m.hx, ez = this.z - m.hz, e = Math.hypot(ex, ez), R = 0.72; if (e < R && !this.downT) { const g = (R - e) * damp(7, dt), ux = (e > 1e-3 ? ex / e : -1) - 0.55, uz = (e > 1e-3 ? ez / e : 0) - 0.3, l = Math.hypot(ux, uz) || 1; this.x = Math.max(-6.7, this.x + ux / l * g); this.z += uz / l * g; } }
    const sp = Math.hypot(this.vx, this.vz), to = sp > 0.25 ? Math.atan2(this.vx, this.vz) : busy ? Math.atan2(m.hx - this.x, m.hz - this.z) : this.home + 0.7 * Math.sin(t * 0.7); this.yaw += wrap(to - this.yaw) * damp(sp > 0.25 ? 9 : 6, dt);
    if (this.hop > 0 || this.hv > 0) { this.hv -= 13 * dt; this.hop += this.hv * dt; if (this.hop <= 0) { this.hop = this.hv = 0; this.lid.v += 7; } }
    if (this.talking) { this.beat -= dt; if (this.beat < 0 && this.v > 0.5) { this.beat = 0.9; this.lean.v += 1.6 * Math.sin(t * 9); this.roll.v += 1.4 * Math.sin(t * 5); } }
    const c = Math.cos(this.yaw), k = Math.sin(this.yaw), bob = 0.012 * Math.sin(t * 2.4) + 0.022 * this.v + 0.02 * Math.abs(Math.sin(t * 9)) * Math.min(1, sp), le = this.lean.step(0.13 * Math.min(1, sp) + 0.07 * this.near, dt), ro = this.roll.step(0.05 * Math.sin(t * 1.3) + 0.1 * Math.sin(t * 9) * Math.min(1, sp), dt), D = this.down;
    for (const [f, o, sd, i] of [[this.L, this.R, 1, 0], [this.R, this.L, -1, 1]] as const) f.step(this.x + c * 0.105 * sd, this.z - k * 0.105 * sd, this.yaw + 0.15 * sd, this.vx, this.vz, dt, o, 0.055 + 0.01 * i, 0.12);
    s.joint(I.body!); const by = lerp(0.44 + bob, 0.235, D) + this.hop; s.turn(I.body!, le + 0.05 * this.v - 1.45 * D, 0, ro); s.p[I.body!]!.set(0, by, -0.1 * D);
    s.turn(I.lid!, -this.lid.step(0.05 + 0.5 * this.v + 0.5 * D, dt) * 0.75, 0, 0.06 * Math.sin(t * 17) * this.v);
    for (const [n, f] of [['L', this.L], ['R', this.R]] as const) {
      const ex = f.x - this.x, ez = f.z - this.z, sd = n === 'L' ? 1 : -1; a.set(ex * c - ez * k, f.y + 0.042 + this.hop * 0.75, ex * k + ez * c); b.set(0.1 * sd, 0.3 + 0.06 * Math.sin(t * 15 + sd * 1.6), 0.3); a.lerp(b, D); // on its back the feet wave
      pole.set(0.25 * sd, 0.1, 1); s.limb(I['leg' + n]!, I['shin' + n]!, I['foot' + n]!, a, pole, 1); s.q[I['foot' + n]!]!.copy(euler(f.pitch - 1.2 * D, wrap(f.yaw - this.yaw), 0, q));
    }
    this.heat = 1.1 + 1.1 * this.v + 0.5 * D;
  }
}

/** Grinds. Stops to look at you as if working out the weight. */
export class OldGrog extends Person {
  private turn = new Spring(0.9, 0.8); private lid = new Spring(5, 0.3); private lean = new Spring(1.4, 0.7); private stop = new Spring(1.6, 0.9); /** 0..1, how hard the pestle bears down. */ grind = 0;
  constructor(ctx: ViewCtx, at: { x: number; z: number; facing: number }) { super(ctx, 'oldgrog', grogPack, RIG.oldgrog, at, 5); }
  protected pose(m: Mood) {
    const { dt, t } = m, s = this.s, I = this.id, br = Math.sin(t * 0.9), st = this.stop.step(this.talking ? 1 : 0, dt), w = t * 3.4, G = 1 - clamp(st), look = this.turn.step(this.look(m, 0.7), dt); this.grind = G * Math.max(0, Math.sin(w));
    s.turn(I.body!, this.lean.step(-0.2 + 0.14 * st, dt), look * 0.6, 0.02 * Math.sin(w) * G + 0.02 * br); s.p[I.body!]!.set(0, 0.26 + 0.012 * this.v, 0.1 + 0.04 * st); s.turn(I.sack!, 0, -look * 0.12, 0.01 * br); s.s[I.sack!]!.set(1 + 0.008 * br, 1, 1 + 0.008 * br);
    s.turn(I.lid!, -this.lid.step(0.24 + 0.3 * this.v, dt), 0, 0.03 * Math.sin(t * 11) * this.v);
    // The mortar stands on the counter at his right; the left hand rests by the scales, or weighs an argument.
    p.set(-0.3 + 0.05 * Math.cos(w) * G, 1.1 + 0.03 * Math.abs(Math.sin(w * 0.5)) * G, 0.86 + 0.05 * Math.sin(w) * G); pole.set(-1, -0.2, -0.1); s.limb(I.armR!, I.foreR!, I.fistR!, p, pole, -1); s.q[I.fistR!]!.copy(euler(0.12 * Math.sin(w) * G, 0.2, -0.12 * Math.cos(w) * G, q)); s.joint(I.pestle!);
    p.set(0.44, 0.98 + 0.2 * st + 0.07 * this.v * st, 0.72 + 0.08 * st); pole.set(1, -0.2, -0.1); s.limb(I.armL!, I.foreL!, I.fistL!, p, pole, -1); s.q[I.fistL!]!.copy(euler(-1.2 - 0.3 * st, -0.2, 1.1 * st + 0.2 * Math.sin(t * 2.2) * st, q));
    this.heat = 1.6 + 0.6 * this.near + 1.4 * this.v;
  }
}

/** Does not move. Whoever is inside does. */
export class Voices extends Person {
  private lid = new Spring(9, 0.18); /** Lit from within by a thrown Ember. */ glow = 0; private next = 2;
  constructor(ctx: ViewCtx, at: { x: number; z: number; facing: number }) { super(ctx, 'voices', urnPack, RIG.voices, at, 9, VOICE.clone()); }
  protected pose({ dt, t }: Mood) {
    const s = this.s, I = this.id; if ((this.next -= dt) < 0) { this.next = 2.5 + 3 * Math.abs(Math.sin(t * 3.3)); this.lid.v += 0.5; } if (this.v > 0.6) this.lid.v += dt * 26 * Math.sin(t * 31); this.glow = Math.max(0, this.glow - dt * 0.35); const l = this.lid.step(0, dt);
    s.turn(I.body!, 0.012 * Math.sin(t * 23) * this.v, 0, 0.012 * Math.sin(t * 19) * this.v); s.turn(I.lid!, l * 0.35, 0, l * 0.5); s.p[I.lid!]!.y += Math.abs(l) * 0.09;
    this.heat = 0.42 + 0.14 * Math.sin(t * 0.8) + 0.2 * this.near + 1.5 * this.v + 3.2 * this.glow;
  }
}
