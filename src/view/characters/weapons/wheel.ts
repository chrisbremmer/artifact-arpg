// The wheel: carried like a shield, thrown like a discus. While it is away the hero fights with the feet and keeps the right hand ready for it.
import * as THREE from 'three';
import pack from '../../../gen/wheel.ts';
import type { Hero, WorldView } from '../../../sim/types.ts';
import { wheelOf } from '../../../sim/weapons/wheel.ts';
import type { World } from '../../../sim/world.ts';
import type { ViewCtx } from '../../contracts.ts';
import { loadModel } from '../../models/load.ts';
import { RIGS } from '../../models/rigs.ts';
import { carry, IDLE, mk, RUN, type Pose } from '../hero-moves.ts';
import { clamp, damp, lerp, V, type Clip } from '../rig.ts';
import { Arm, type Scene } from './kit.ts';

const DISC = 0.1, UP = Math.PI / 2;
/** On the arm: the bar level, the disc outside, edge down past the hip. */
const HOLD: Pose = { gx: -0.36, gy: -0.42, gz: 0.08, wa: 0.12, wp: 0.12, er: UP, lx: 0.3, ly: -0.34, lz: 0.24, lh: 0 };
const CARRY: Pose = { gx: -0.38, gy: -0.38, gz: -0.12, wa: 0.05, wp: 0.3, er: UP, lx: 0.3, ly: -0.33, lz: 0.12, lh: 0 };
/** Empty-handed: a boxer's guard, right hand open and forward. */
const BARE: Pose = { gx: -0.2, gy: -0.16, gz: 0.36, wa: 0.3, wp: 0.9, er: UP, lx: 0.2, ly: -0.24, lz: 0.32, lh: 0 }, BARE_RUN: Pose = { ...BARE, gx: -0.3, gy: -0.3, gz: 0.1 };
const LOW: Pose = { ...IDLE, ...HOLD, hy: -0.12, hry: 0, sy: 0, sx: 0.1, ny: 0, lfx: 0.16, lfz: 0.16, rfx: -0.18, rfz: -0.16 };
const clips = {
  idle: mk({ ...LOW, hy: -0.06, hry: -0.2, sy: 0.02, ny: 0.18 }, [{ t: 0 }]),
  run: mk({ ...RUN, ...CARRY, sy: -0.04 }, [{ t: 0 }]),
  // Coiled right down over the back leg, then the whole body unwinds and lets go.
  hurl: mk(LOW, [
    { t: 0, hy: -0.22, hz: -0.08, hry: -0.6, sy: -0.95, sx: 0.14, ny: 1.2, gx: -0.4, gy: -0.16, gz: 0.1, wa: -1.7, wp: 0, er: 0, lx: 0.2, ly: -0.1, lz: 0.46, lfz: 0.26, rfz: -0.24 },
    { t: 1, e: 'i', hy: -0.14, hz: 0.12, hry: 0.2, sy: 0.35, sx: 0.12, ny: -0.5, gx: -0.12, gy: -0.12, gz: 0.56, wa: 0.1, lx: 0.44, ly: -0.2, lz: -0.1, rfz: 0.34, lfz: -0.26 },
    { t: 2, e: 'o', hry: 0.42, sy: 0.75, ny: -1, gx: 0.12, gy: -0.1, gz: 0.44, wa: 1.2, lz: -0.3 },
    { t: 3, e: 'io', hy: -0.1, hz: 0.03, hry: 0.1, sy: 0.15, ny: -0.2, ...BARE },
  ]),
  // One arm up and open, feet set against the weight that is coming.
  catch: mk({ ...LOW, ...BARE }, [
    { t: 0, hy: -0.12, hz: 0, sy: 0.16, sx: 0.06, ny: -0.1, gx: -0.2, gy: 0.02, gz: 0.52, wa: 0.6, wp: 0.6, lx: 0.4, ly: -0.24, lz: -0.02, lfz: 0.26, rfz: -0.24 },
    { t: 3, e: 'io', hy: -0.16, hz: -0.04, gy: 0.08, gz: 0.54 },
  ]),
  // Lifted overhead flat, then put into the floor.
  plant: mk(LOW, [
    { t: 0, hy: 0.0, hz: -0.05, hry: 0, hrx: -0.08, sx: -0.24, nx: 0.2, gx: -0.12, gy: 0.36, gz: 0.2, wa: 0, wp: 0.3, er: 0, lx: 0.2, ly: 0.3, lz: 0.24, rfz: 0.24, lfz: -0.18 },
    { t: 1, e: 'i', hy: -0.4, hz: 0.12, hrx: 0.4, sx: 0.62, nx: -0.5, gx: -0.12, gy: -0.36, gz: 0.44, wp: -0.05, lx: 0.24, ly: -0.36, lz: 0.4, rfz: 0.4, lfz: -0.32 },
    { t: 1.8, e: 'o', hy: -0.42 },
    { t: 3, e: 'io', hy: -0.12, hz: 0, hrx: 0, sx: 0.1, nx: 0, ...BARE },
  ]),
  // A stamp to the chest with the sole.
  kick: mk({ ...LOW, ...BARE, air: 1 }, [
    { t: 0, hy: -0.08, hz: 0, hry: -0.1, hrx: -0.05, sx: 0.12, lfx: 0.09, lfz: 0.02, rfx: -0.1, rfy: 0.5, rfz: 0.2, rfp: -0.1 },
    { t: 1, e: 'i', hy: -0.04, hz: 0.1, hry: 0.24, hrx: -0.3, sx: -0.1, nx: 0.25, gx: -0.4, gy: -0.24, gz: 0.0, lx: 0.36, ly: -0.2, lz: 0.24, rfx: -0.04, rfy: 0.86, rfz: 0.86, rfp: -0.6 },
    { t: 2, e: 'l', hz: 0.14, hrx: -0.34, rfz: 0.92 },
    { t: 3, e: 'io', hy: -0.12, hz: 0.04, hry: 0, hrx: 0, sx: 0.12, nx: 0, ...BARE, rfx: -0.17, rfy: 0, rfz: 0.24, rfp: 0, lfz: -0.14, air: 0 },
  ]),
  // Behind the disc like a door off its hinges.
  ram: mk({ ...LOW, air: 1 }, [
    { t: 0, hy: -0.26, hrx: 0.34, hry: 0.2, sy: 0.2, sx: 0.24, nx: -0.4, ny: -0.3, gx: -0.1, gy: -0.18, gz: 0.36, wa: UP, wp: 0, er: UP, lx: 0.2, ly: -0.2, lz: 0.3, lfx: 0.12, lfy: 0.08, lfz: 0.34, rfx: -0.13, rfy: 0.14, rfz: -0.5, rfp: 0.9 },
    { t: 1, e: 'i', hy: -0.24, hz: 0.12, gz: 0.52, lz: 0.44 },
    { t: 2, e: 'l', hy: -0.22, hz: 0.12, hrx: 0.26, lfy: 0, lfz: 0.2, rfz: -0.34 },
    { t: 3, e: 'io', hy: -0.1, hz: 0, hry: -0.1, hrx: 0.02, sy: 0, sx: 0.1, nx: 0, ny: 0.1, ...HOLD, lfz: 0.16, rfz: -0.18, rfy: 0, rfp: 0, air: 0 },
  ]),
  // Both feet off the floor, one of them arriving first.
  flykick: mk({ ...LOW, ...BARE, air: 1 }, [
    { t: 0, hy: 0.02, hrx: 0.05, hry: -0.1, sx: 0.2, lfx: 0.09, lfy: 0.24, lfz: -0.2, lfp: 0.8, rfx: -0.08, rfy: 0.62, rfz: 0.2 },
    { t: 1, e: 'i', hy: 0.1, hz: 0.06, hrx: -0.42, hry: 0.34, sx: -0.06, nx: 0.36, ny: -0.2, gx: -0.42, gy: -0.24, gz: -0.08, lx: 0.34, ly: -0.06, lz: 0.3, lfy: 0.52, lfz: 0.12, lfp: 0.4, rfx: 0, rfy: 0.98, rfz: 0.86, rfp: -0.6 },
    { t: 2, e: 'l', hy: 0.04, rfz: 0.9 },
    { t: 3, e: 'io', hy: -0.18, hz: 0, hry: 0, hrx: 0.05, sx: 0.14, nx: 0, ny: 0, ...BARE, lfy: 0, lfz: -0.18, lfp: 0, rfx: -0.17, rfy: 0, rfz: 0.26, rfp: 0, air: 0 },
  ]),
};
const bare: Record<string, Clip> = { ...carry(BARE, BARE_RUN), idle: mk({ ...LOW, ...BARE, hy: -0.07, hry: -0.12, sy: -0.06, ny: 0.14 }, [{ t: 0 }]), run: mk({ ...RUN, ...BARE_RUN }, [{ t: 0 }]) };
const FADE = { idle: 0.13, run: 0.1, hurl: 0.045, catch: 0.05, plant: 0.06, kick: 0.045, ram: 0.05, flykick: 0.045 };
const X = new V(1, 0, 0), n = new V(), p = new V(), side = new V(), a = new V(), b = new V(), q = new THREE.Quaternion(), turn = new THREE.Quaternion();
const HOT = new THREE.Color(1, 0.3, 0.05);

export class WheelArm extends Arm {
  private angle = 0; private spin = 0; private was = 'home'; private blend = 1; private fromP = new V(); private fromQ = new THREE.Quaternion(); private lastP = new V(); private lastQ = new THREE.Quaternion(); private glow = 0;
  constructor(seed: number, ctx: ViewCtx) { super(loadModel('wheel', pack, RIGS.wheel!), seed, ctx, HOLD, CARRY, clips, FADE); }
  override clip(name: string, h: Hero, w: WorldView) { return wheelOf(w as World).mode === 'home' ? super.clip(name, h, w) : bare[name] ?? super.clip(name, h, w); }
  protected pose(s: Scene) {
    const W = wheelOf(s.world as World), P = W.p, home = W.mode === 'home' || !P, m = s.hero.move.name; if (W.mode !== this.was) { if (home !== (this.was === 'home')) { this.fromP.copy(this.lastP); this.fromQ.copy(this.lastQ); this.blend = 0; } this.was = W.mode; }
    const want = home ? (m === 'ram' ? 24 : m === 'hurl' ? 10 : 0) : W.mode === 'plant' ? 38 : W.mode === 'out' ? 30 : 24; this.spin += (want - this.spin) * damp(home ? 9 : 14, s.dt); this.angle = (this.angle + this.spin * s.dt) % 6.28318; turn.setFromAxisAngle(X, this.angle);
    if (home) { p.copy(s.R.p); q.copy(s.R.q); if (this.spin > 0.5) q.multiply(turn); else this.angle *= Math.exp(-8 * s.dt); }
    else {
      p.set(lerp(P.px, P.x, s.alpha), lerp(P.py, P.y, s.alpha), lerp(P.pz, P.z, s.alpha)); const k = W.mode === 'plant' ? 0 : 0.02; // lies nearly flat and dips into the way it flies
      n.set(P.vx * k, 1, P.vz * k).normalize(); if (W.mode === 'plant') n.set(0.05 * Math.sin(s.time * 31), 1, 0.05 * Math.cos(s.time * 27)).normalize(); q.setFromUnitVectors(X, n).multiply(turn); p.addScaledVector(n, -DISC);
    }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + s.dt / 0.07); const k = this.blend * this.blend * (3 - 2 * this.blend); p.lerpVectors(this.fromP, p, k); turn.copy(this.fromQ).slerp(q, k); q.copy(turn); } this.lastP.copy(p); this.lastQ.copy(q); this.set('wheel', p, q);
    // The worn spiral lights up with every clean catch, and flares when the moment to press is near.
    const near = P && W.mode === 'back' ? clamp(1 - Math.hypot(P.x - s.hero.x, P.z - s.hero.z) / 4.5) : 0, to = 0.35 + W.power * 0.75 + near * 1.5 + (W.mode === 'plant' ? 0.8 : 0); this.glow += (to - this.glow) * damp(14, s.dt); this.body.mat.u.fire.value.copy(HOT).multiplyScalar(this.glow * (home ? Math.max(0.3, s.heat) : 1));
    if (P && W.mode !== 'plant' && W.mode !== 'home') { const l = Math.hypot(P.vx, P.vz) || 1; side.set(P.vz / l, 0, -P.vx / l); a.copy(p).addScaledVector(n, DISC); b.copy(a).addScaledVector(side, 0.5); a.addScaledVector(side, -0.5); this.ctx.vfx.trail(7110, a, b, P.glaze, 0.35 + 0.18 * W.power); }
    else if (P && W.mode === 'plant' && Math.random() < s.dt * 34) { const r = Math.random() * 6.28, x = Math.sin(r), z = Math.cos(r); this.ctx.vfx.burst('spark', P.x + x * 0.5, 0.12, P.z + z * 0.5, { nx: z, ny: 0.35, nz: -x, count: 4, scale: 0.7, speed: 1 }); }
    if (home && m === 'ram') { a.set(0, 0.5, 0).applyQuaternion(s.R.q).add(s.R.p); b.set(0, -0.5, 0).applyQuaternion(s.R.q).add(s.R.p); this.ribbon(s, 7111, b, a, 0.8); }
  }
  point(_n: 'weaponTip' | 'weaponBase', out: THREE.Vector3) { return out.copy(this.lastP); }
}
