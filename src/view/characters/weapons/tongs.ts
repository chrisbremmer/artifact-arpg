// Tongs: low, square stance, elbows in, both points always towards the enemy. Fast blows come from the hips; the grab goes in with the whole body.
import * as THREE from 'three';
import pack from '../../../gen/tongs.ts';
import type { ViewCtx } from '../../contracts.ts';
import { loadModel } from '../../models/load.ts';
import { RIVET } from '../../models/rigs/tongs.ts';
import { RIGS } from '../../models/rigs.ts';
import { IDLE, mk, RUN, type Pose } from '../hero-moves.ts';
import { V } from '../rig.ts';
import { Arm, type Fist, type Scene } from './kit.ts';

const HOLD: Pose = { gx: -0.36, gy: -0.36, gz: 0.16, wa: -0.22, wp: -0.12, er: 0, lx: 0.34, ly: -0.3, lz: 0.26, la: 0.12, lc: 0.2, le: 0, lh: 0, open: 0.12 };
const CARRY: Pose = { gx: -0.38, gy: -0.36, gz: -0.12, wa: -2.75, wp: -0.12, er: 0, lx: 0.38, ly: -0.36, lz: -0.06, la: 2.75, lc: -0.12, le: 0, lh: 0, open: 0.05 };
const LOW: Pose = { ...IDLE, ...HOLD, hy: -0.13, hry: 0, sy: 0, sx: 0.14, ny: 0, lfx: 0.17, lfz: 0.16, rfx: -0.18, rfz: -0.16 };
const clips = {
  idle: mk({ ...LOW, hy: -0.085, hry: -0.16, sy: -0.06, ny: 0.2 }, [{ t: 0 }]),
  run: mk({ ...RUN, ...CARRY }, [{ t: 0 }]),
  // Right hand, across from the right. The left stays up as a guard.
  jab1: mk(LOW, [
    { t: 0, hry: -0.35, sy: -0.55, ny: 0.8, gx: -0.4, gy: -0.12, gz: 0.18, wa: -0.95, wp: 0.12, lx: 0.24, ly: -0.2, lz: 0.32 },
    { t: 1, e: 'i', hz: 0.05, hry: -0.05, sy: -0.05, ny: 0.05, gx: -0.24, gy: -0.16, gz: 0.5, wa: -0.4, wp: 0, rfz: 0.24, lfz: -0.16 },
    { t: 2, e: 'l', hz: 0.1, hy: -0.16, hry: 0.3, sy: 0.5, ny: -0.7, gx: -0.02, gy: -0.2, gz: 0.52, wa: 0.75, wp: -0.05, lx: 0.32, ly: -0.26, lz: 0.02, la: -0.9 },
    { t: 3, e: 'o', hz: 0.04, hry: 0.2, sy: 0.3, ny: -0.45, gz: 0.4, wa: 0.7, lz: 0.06 },
  ]),
  // Left hand, back across from the left.
  jab2: mk(LOW, [
    { t: 0, hry: 0.32, sy: 0.55, ny: -0.8, gx: -0.14, gy: -0.24, gz: 0.38, lx: 0.42, ly: -0.12, lz: 0.12, la: 1.0, lc: 0.12, rfz: 0.22, lfz: -0.14 },
    { t: 1, e: 'i', hz: 0.06, hry: 0.05, sy: 0.05, ny: -0.05, lx: 0.24, ly: -0.16, lz: 0.5, la: 0.4, lc: 0, lfz: 0.26, rfz: -0.16 },
    { t: 2, e: 'l', hz: 0.1, hy: -0.16, hry: -0.32, sy: -0.52, ny: 0.75, lx: 0.02, ly: -0.2, lz: 0.52, la: -0.75, lc: -0.05, gx: -0.36, gy: -0.24, gz: 0.04, wa: 0.7 },
    { t: 3, e: 'o', hz: 0.04, hry: -0.22, sy: -0.32, ny: 0.5, lz: 0.4, la: -0.7 },
  ]),
  // Right hand overhead, a peck straight down.
  jab3: mk(LOW, [
    { t: 0, hy: -0.06, hry: -0.25, sy: -0.4, sx: -0.12, ny: 0.55, gx: -0.26, gy: 0.3, gz: 0.16, wa: -0.1, wp: 1.6, er: 0, lx: 0.24, ly: -0.24, lz: 0.34 },
    { t: 1, e: 'i', hy: -0.14, hz: 0.08, hry: 0.05, sy: 0.05, sx: 0.24, ny: -0.1, gx: -0.12, gy: 0.02, gz: 0.52, wa: 0, wp: 0.35, rfz: 0.28, lfz: -0.18 },
    { t: 2, e: 'l', hy: -0.24, hz: 0.12, sy: 0.16, sx: 0.44, nx: -0.3, gy: -0.3, gz: 0.5, wa: 0.05, wp: -0.5, lz: 0.02, lx: 0.36 },
    { t: 3, e: 'o', hy: -0.18, hz: 0.06, sx: 0.28, nx: -0.15, wp: -0.35 },
  ]),
  // Both, crossed at the wrists, thrown wide open.
  jab4: mk(LOW, [
    { t: 0, hy: -0.18, sx: 0.3, nx: -0.2, gx: 0.12, gy: -0.16, gz: 0.36, wa: 1.2, wp: 0.05, lx: -0.12, ly: -0.24, lz: 0.4, la: -1.2, lc: 0.05, lfz: 0.24, rfz: -0.2 },
    { t: 1, e: 'i', hy: -0.15, hz: 0.06, sx: 0.12, gx: -0.12, gz: 0.52, wa: 0.4, lx: 0.12, lz: 0.52, la: -0.4 },
    { t: 2, e: 'l', hy: -0.1, hz: 0.09, sx: -0.12, nx: 0.05, gx: -0.5, gy: -0.1, gz: 0.24, wa: -1.35, wp: 0.12, lx: 0.5, ly: -0.1, lz: 0.24, la: 1.35, lc: 0.12, open: 0.7 },
    { t: 3, e: 'o', hz: 0.02, sx: -0.06, gz: 0.16, lz: 0.16, open: 0.9 },
  ]),
  // Arms wide, then both slam shut on the same spot.
  snap: mk(LOW, [
    { t: 0, hy: -0.09, hz: -0.05, sx: -0.16, nx: 0.12, gx: -0.5, gy: 0.02, gz: 0.1, wa: -1.15, wp: 0.3, lx: 0.5, ly: 0.02, lz: 0.1, la: 1.15, lc: 0.3, open: 1, lfz: 0.24, rfz: -0.2 },
    { t: 0.6, e: 'o', hy: -0.06, hz: -0.08, sx: -0.24, gy: 0.08, gz: 0.04, wa: -1.35, lz: 0.04, ly: 0.08, la: 1.35 },
    { t: 1, e: 'i', hy: -0.26, hz: 0.16, hrx: 0.16, sx: 0.4, nx: -0.36, gx: -0.13, gy: -0.24, gz: 0.52, wa: 0.16, wp: -0.12, lx: 0.13, ly: -0.24, lz: 0.52, la: -0.16, lc: -0.12, open: 0, rfz: 0.36, lfz: -0.26 },
    { t: 2.3, e: 'o', hy: -0.28, sx: 0.44 },
    { t: 3, e: 'io', hy: -0.13, hz: 0.04, hrx: 0.04, sx: 0.16, nx: -0.1, gx: -0.24, gz: 0.36, lx: 0.24, lz: 0.36, open: 0.25 },
  ]),
  // Out of the dash: a flat dive behind both points.
  lunge: mk({ ...LOW, air: 1 }, [
    { t: 0, hy: -0.24, hrx: 0.36, sx: 0.24, nx: -0.45, gx: -0.22, gy: -0.24, gz: 0.2, wa: 0.05, wp: 0, lx: 0.22, ly: -0.24, lz: 0.2, la: -0.05, lc: 0, lfx: 0.12, lfy: 0.1, lfz: 0.36, rfx: -0.12, rfy: 0.16, rfz: -0.55, rfp: 0.9, open: 0.5 },
    { t: 1, e: 'i', hy: -0.28, hz: 0.12, hrx: 0.46, sx: 0.3, gx: -0.14, gy: -0.12, gz: 0.56, lx: 0.14, ly: -0.12, lz: 0.56, open: 0.35, lfy: 0, lfz: 0.42 },
    { t: 2, e: 'l', hz: 0.14, open: 0 },
    { t: 3, e: 'io', hy: -0.14, hz: 0.02, hrx: 0.06, sx: 0.14, nx: -0.1, gz: 0.36, lz: 0.36, lfz: 0.18, rfz: -0.2, rfy: 0, rfp: 0, air: 0 },
  ]),
  // The right hand reaches with jaws wide open, the left ready to close from the other side.
  grab: mk(LOW, [
    { t: 0, hy: -0.16, hz: -0.06, hry: -0.3, sy: -0.4, sx: 0.08, ny: 0.55, gx: -0.36, gy: -0.24, gz: 0.1, wa: -0.3, wp: 0.05, lx: 0.4, ly: -0.24, lz: 0.2, la: 0.4, open: 1 },
    { t: 1, e: 'i', hy: -0.24, hz: 0.16, hry: 0.1, sy: 0.12, sx: 0.36, ny: -0.2, nx: -0.25, gx: -0.2, gy: -0.16, gz: 0.56, wa: 0.05, lx: 0.24, ly: -0.16, lz: 0.5, la: -0.05, rfz: 0.4, lfz: -0.28 },
    { t: 2, e: 'l', hz: 0.18, open: 0.1 },
    { t: 3, e: 'io', hy: -0.13, hz: 0.02, hry: 0, sy: 0, sx: 0.14, ny: 0, nx: 0, gz: 0.3, lz: 0.32, open: 0.25 },
  ]),
  // Leaning back against the weight.
  hold: mk({ ...LOW, hy: -0.12, hz: -0.1, hrx: -0.06, sx: -0.16, nx: 0.12, gx: -0.25, gy: -0.12, gz: 0.4, wa: 0.16, wp: 0.24, lx: 0.25, ly: -0.12, lz: 0.4, la: -0.16, lc: 0.24, open: 0.55, lfz: 0.24, rfz: -0.24 }, [{ t: 0 }]),
  // A shot-putter's turn: down, round, away.
  throw: mk(LOW, [
    { t: 0, hy: -0.2, hz: -0.12, hry: -0.3, sy: -0.3, sx: -0.2, ny: 0.4, gx: -0.25, gy: -0.02, gz: 0.34, wa: 0, wp: 0.6, lx: 0.22, ly: -0.02, lz: 0.4, la: -0.2, lc: 0.6, open: 0.5 },
    { t: 1, e: 'i', hy: -0.18, hz: 0.18, hrx: 0.16, hry: 0.14, sy: 0.2, sx: 0.34, ny: -0.3, gx: -0.16, gy: 0, gz: 0.56, wa: -0.1, wp: 0.08, lx: 0.2, ly: 0, lz: 0.52, la: 0.1, lc: 0.08, open: 1, rfz: 0.36, lfz: -0.26 },
    { t: 1.9, e: 'o', hz: 0.2, sx: 0.4, wp: -0.1, lc: -0.1 },
    { t: 3, e: 'io', hy: -0.13, hz: 0.03, hrx: 0, hry: 0, sy: 0, sx: 0.14, ny: 0, gy: -0.3, ly: -0.3, gz: 0.3, lz: 0.32, open: 0.25 },
  ]),
};
const FADE = { idle: 0.12, run: 0.09, jab1: 0.035, jab2: 0.035, jab3: 0.045, jab4: 0.04, snap: 0.06, lunge: 0.04, grab: 0.05, hold: 0.07, throw: 0.05 };
const tilt = new THREE.Quaternion(), q = new THREE.Quaternion(), p = new V(), base = new V(), X = new V(1, 0, 0);

export class TongsArm extends Arm {
  private tips = [new V(), new V()];
  constructor(seed: number, ctx: ViewCtx) { super(loadModel('tongs', pack, RIGS.tongs!), seed, ctx, HOLD, CARRY, clips, FADE); this.dual = true; }
  private pair(hand: 'R' | 'L', f: Fist, open: number) {
    for (const s of [1, -1] as const) { tilt.setFromAxisAngle(X, s * open * 0.34); q.copy(f.q).multiply(tilt); p.set(0, RIVET, 0).applyQuaternion(f.q).add(f.p); base.set(0, RIVET, 0).applyQuaternion(q); this.set(hand + (s > 0 ? 'a' : 'b'), p.sub(base), q); }
  }
  protected pose(s: Scene) {
    const m = s.hero.move.name; this.pair('R', s.R, s.open); this.pair('L', s.L, s.open);
    const run = (i: number, f: Fist, k: number) => { base.set(0, 0.42, 0).applyQuaternion(f.q).add(f.p); this.tips[i]!.set(0, 1.02, 0).applyQuaternion(f.q).add(f.p); this.ribbon(s, 7101 + i, base, this.tips[i]!, k); };
    if (m === 'jab1' || m === 'jab3' || m === 'jab4' || m === 'snap' || m === 'lunge') run(0, s.R, m === 'snap' ? 0.9 : 0.55); if (m === 'jab2' || m === 'jab4' || m === 'snap' || m === 'lunge') run(1, s.L, m === 'snap' ? 0.9 : 0.55);
  }
  point(name: 'weaponTip' | 'weaponBase', out: THREE.Vector3) { return out.set(0, name === 'weaponTip' ? 0.95 : 0.4, 0).applyMatrix4(this.body.bone('Ra').matrixWorld); }
}
