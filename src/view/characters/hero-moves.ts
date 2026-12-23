// Every hero pose, keyed in beats (see Key in rig.ts): 0 start, 1 blade goes live, 2 blade goes dead, 3 end. Angles in radians, lengths in metres.
import { clip, type Clip } from './rig.ts';

/** hx hy hz: hips offset. hry hrx hrz: hips turn, lean, roll. sy sx sz: the same for spine and chest together. ny nx: head on top of that.
 *  gx gy gz: grip of the blade from the middle of the shoulders, in the chest's heading. wa wp: heading and climb of the blade (0,0 = straight ahead, + = to the left / up).
 *  er: which way the edge leads (0 towards the left, -pi/2 down, -pi towards the right). lx ly lz: left hand, like the grip. lh: left hand on the hilt.
 *  lf* rf*: feet from the point under the body, y above the ground, p = heel up. air: 0 feet are planted and step, 1 feet follow the keys. spin: turn of the whole figure. fire: inner fire.
 *  la lc le: heading, climb and edge of a weapon in the left hand, for a hero who holds two. open: how wide their jaws are. */
export const CH = ['hx', 'hy', 'hz', 'hry', 'hrx', 'hrz', 'sy', 'sx', 'sz', 'ny', 'nx', 'gx', 'gy', 'gz', 'wa', 'wp', 'er', 'lx', 'ly', 'lz', 'lh', 'lfx', 'lfy', 'lfz', 'lfp', 'rfx', 'rfy', 'rfz', 'rfp', 'air', 'spin', 'fire', 'la', 'lc', 'le', 'open'] as const;
export type Ch = typeof CH[number];
export const I = Object.fromEntries(CH.map((n, i) => [n, i])) as Record<Ch, number>;
export type Pose = Partial<Record<Ch, number>>;
const DOWN = -Math.PI / 2, RIGHT = -Math.PI, TAU = Math.PI * 2;

/** At rest: weight on the back leg, blade trailing low behind the right hip, face to the front. */
export const IDLE: Pose = { hy: -0.045, hz: -0.01, hry: -0.24, sy: -0.1, sx: 0.05, ny: 0.32, nx: 0.02, gx: -0.31, gy: -0.5, gz: 0.02, wa: -2.45, wp: -0.27, er: DOWN, lx: 0.32, ly: -0.5, lz: 0.1, lfx: 0.14, lfz: 0.13, rfx: -0.17, rfz: -0.15, fire: 1 };
export const RUN: Pose = { ...IDLE, hy: -0.09, hz: 0.03, hry: -0.06, hrx: 0.13, sy: -0.12, sx: 0.24, ny: 0.16, nx: -0.24, gx: -0.35, gy: -0.4, gz: -0.12, wa: -2.72, wp: -0.05, lx: 0.3, ly: -0.33, lz: 0.12, lfx: 0.09, rfx: -0.09, lfz: 0, rfz: 0 };
const ON_GUARD_R: Pose = { ...IDLE, lh: 0, hy: -0.1, lx: 0.36, ly: -0.3, lz: 0.16 };

export const mk = (base: Pose, keys: Parameters<typeof clip<Ch>>[2]) => clip<Ch>(CH, base, keys);
export const MOVES: Record<string, Clip> = {
  idle: mk(IDLE, [{ t: 0 }]),
  run: mk(RUN, [{ t: 0 }]),
  // Right to left, level, off the right foot. The left arm is thrown back for balance.
  slash1: mk(ON_GUARD_R, [
    { t: 0, hy: -0.12, hz: -0.05, hry: -0.5, sy: -0.55, sx: 0.08, ny: 0.8, gx: -0.33, gy: -0.13, gz: 0.1, wa: -2.35, wp: 0.2, er: 0, lx: 0.24, ly: -0.12, lz: 0.42, lfz: 0.2, rfz: -0.24 },
    { t: 0.45, e: 'o', hry: -0.58, sy: -0.7, ny: 0.95, wa: -2.3, wp: 0.24, hz: -0.07 },
    { t: 1, e: 'i', hy: -0.17, hz: 0.06, hry: -0.15, sy: -0.25, sx: 0.2, ny: 0.35, gx: -0.2, gy: -0.22, gz: 0.4, wa: -1.35, wp: 0.06, rfz: 0.32, lfz: -0.22, lx: 0.4, ly: -0.2, lz: 0.05 },
    { t: 2, e: 'l', hz: 0.12, hry: 0.38, sy: 0.5, sx: 0.24, ny: -0.6, gx: 0.02, gy: -0.27, gz: 0.4, wa: 1.35, wp: -0.1, lx: 0.44, ly: -0.24, lz: -0.28 },
    { t: 2.3, e: 'o', hry: 0.46, sy: 0.74, ny: -0.85, gx: 0.12, gy: -0.24, gz: 0.32, wa: 2.0, wp: -0.02 },
    { t: 3, e: 'io', hy: -0.1, hz: 0.04, hry: 0.3, sy: 0.55, sx: 0.12, ny: -0.6, wa: 1.8, wp: -0.12, gy: -0.32, lz: -0.12 },
  ]),
  // Back across from the left, both hands, climbing slightly.
  slash2: mk(ON_GUARD_R, [
    { t: 0, hy: -0.13, hz: 0, hry: 0.46, sy: 0.78, sx: 0.1, ny: -0.9, gx: 0.1, gy: -0.24, gz: 0.32, wa: 2.1, wp: -0.12, er: RIGHT, lh: 1, lx: 0.34, ly: -0.3, lz: 0.2, rfz: 0.22, lfz: -0.2 },
    { t: 0.45, e: 'o', hry: 0.52, sy: 0.86, ny: -1, wa: 2.3, hz: -0.03 },
    { t: 1, e: 'i', hy: -0.18, hz: 0.07, hry: 0.2, sy: 0.35, sx: 0.2, ny: -0.4, gx: 0.02, gy: -0.24, gz: 0.4, wa: 1.4, wp: -0.05, lfz: 0.34, rfz: -0.24 },
    { t: 2, e: 'l', hz: 0.12, hry: -0.34, sy: -0.48, sx: 0.16, ny: 0.6, gx: -0.2, gy: -0.16, gz: 0.38, wa: -1.4, wp: 0.14 },
    { t: 2.3, e: 'o', hry: -0.48, sy: -0.72, ny: 0.85, gx: -0.32, gy: -0.1, gz: 0.2, wa: -2.1, wp: 0.24, lh: 0.2, lx: 0.3, ly: -0.2, lz: 0.35 },
    { t: 3, e: 'io', hy: -0.08, hz: 0.03, hry: -0.35, sy: -0.4, sx: 0.08, ny: 0.6, gx: -0.34, gy: -0.38, gz: 0.08, wa: -2.4, wp: -0.05, er: DOWN, lh: 0, ly: -0.4 },
  ]),
  // Up on the toes with the plate behind the head, then the whole body folds over it.
  slam: mk({ ...ON_GUARD_R, lh: 1 }, [
    { t: 0, hy: -0.16, hz: -0.02, hry: -0.35, sy: -0.4, sx: 0.12, ny: 0.6, gx: -0.24, gy: -0.12, gz: 0.24, wa: -1.7, wp: 0.5, er: -2.3, lfz: 0.24, rfz: -0.22 },
    { t: 0.35, e: 'o', hy: -0.1, hry: -0.2, sy: -0.24, sx: -0.08, ny: 0.35, gx: -0.12, gy: 0.12, gz: 0.26, wa: -0.6, wp: 1.55, er: DOWN },
    { t: 0.72, e: 'o', hy: 0.035, hz: -0.05, hry: -0.08, hrx: -0.1, sy: -0.1, sx: -0.28, ny: 0.12, nx: 0.24, gx: -0.05, gy: 0.33, gz: 0.14, wa: 0, wp: 2.25, rfz: 0.42, lfz: -0.26 },
    { t: 1, e: 'i', hy: -0.32, hz: 0.2, hry: 0.06, hrx: 0.3, sy: 0.05, sx: 0.6, ny: 0, nx: -0.5, gx: -0.05, gy: -0.38, gz: 0.38, wa: 0, wp: -0.42 },
    { t: 1.6, e: 'o', hy: -0.36, wp: -0.45, sx: 0.66 },
    { t: 2.45, e: 'io', hy: -0.31, sx: 0.55, wp: -0.4 },
    { t: 3, e: 'io', hy: -0.14, hz: 0.06, hrx: 0.1, hry: -0.15, sy: -0.15, sx: 0.2, ny: 0.2, nx: -0.12, gx: -0.22, gy: -0.36, gz: 0.26, wa: -0.9, wp: -0.2, lh: 0, lx: 0.32, ly: -0.36, lz: 0.2 },
  ]),
  // Out of the dash: one full turn on the spot of travel, blade at arm's length.
  dashslash: mk({ ...ON_GUARD_R, air: 1, hrx: 0.1 }, [
    { t: 0, hy: -0.24, hz: 0, hrx: 0.24, hry: 0.3, sy: 0.6, sx: 0.2, ny: -0.5, gx: 0.05, gy: -0.24, gz: 0.38, wa: 2.0, wp: -0.05, er: RIGHT, lh: 1, lfx: 0.16, lfy: 0.05, lfz: 0.3, rfx: -0.15, rfy: 0.14, rfz: -0.38, rfp: 0.7, spin: 0 },
    { t: 1, e: 'i', hy: -0.2, hry: 0.2, sy: 0.35, gz: 0.44, wa: 1.95, wp: -0.02, spin: -0.3, lfy: 0, lfz: 0.16 },
    { t: 2, e: 'l', hy: -0.17, hry: 0, sy: 0.05, sx: 0.12, ny: 0.1, gx: -0.12, gz: 0.44, wa: 1.7, wp: 0.03, spin: -3.35, lh: 0.4, lx: 0.4, ly: -0.2, lz: -0.1, lfx: 0.15, lfz: 0.06, rfx: -0.2, rfy: 0.1, rfz: -0.05, rfp: 0.4 },
    { t: 2.5, e: 'o', hy: -0.19, hry: 0.25, sy: 0.4, ny: -0.5, gx: 0.04, gz: 0.38, wa: 1.95, wp: -0.05, spin: -TAU - 0.1, lh: 0, rfy: 0, rfp: 0, rfz: 0.24, rfx: -0.18, lfz: -0.18, lfx: 0.17 },
    { t: 3, e: 'io', hy: -0.1, hrx: 0.02, wa: 1.8, wp: -0.12, spin: -TAU, air: 0 },
  ]),
  // Drawn back and down on the right, coiled. The hero class adds the tremble.
  charge: mk(ON_GUARD_R, [
    { t: 0, hy: -0.12, hry: -0.45, sy: -0.4, ny: 0.75, gx: -0.3, gy: -0.3, gz: 0.16, wa: -2.2, wp: 0, er: 0, lh: 0.6, lx: 0.1, ly: -0.2, lz: 0.45, lfz: 0.28, rfz: -0.26, lfx: 0.17, rfx: -0.2 },
    { t: 1.2, e: 'o', hy: -0.23, hz: -0.09, hry: -0.62, sy: -0.66, sx: 0.16, ny: 1.1, gx: -0.34, gy: -0.3, gz: 0.08, wa: -2.6, wp: -0.12, lh: 0, lx: 0.12, ly: -0.1, lz: 0.5, fire: 1.35 },
    { t: 3, e: 'io', hy: -0.28, hz: -0.12, sy: -0.76, ny: 1.2, wa: -2.72, fire: 1.9 },
  ]),
  // The stored heat leaves with the blade: a rising cut with the whole length of the body.
  crescent: mk(ON_GUARD_R, [
    { t: 0, hy: -0.27, hz: -0.1, hry: -0.6, sy: -0.74, sx: 0.16, ny: 1.1, gx: -0.34, gy: -0.32, gz: 0.1, wa: -2.6, wp: -0.12, er: 0, lx: 0.12, ly: -0.1, lz: 0.5, lfz: 0.24, rfz: -0.26, fire: 1.9 },
    { t: 0.4, e: 'i', hy: -0.24, hry: -0.4, sy: -0.5, ny: 0.8, gx: -0.28, gz: 0.3, wa: -1.8, wp: -0.16, rfz: 0.36, lfz: -0.3 },
    { t: 1, e: 'l', hy: -0.15, hz: 0.14, hry: 0.2, sy: 0.2, sx: 0.12, ny: -0.3, gx: -0.02, gy: -0.12, gz: 0.44, wa: 0.45, wp: 0.12, lx: 0.44, ly: -0.2, lz: -0.2, fire: 2.2 },
    { t: 2, e: 'o', hy: -0.1, hry: 0.46, sy: 0.6, sx: -0.02, ny: -0.8, gx: 0.12, gy: 0.08, gz: 0.34, wa: 1.9, wp: 0.42, lz: -0.32, fire: 1 },
    { t: 2.35, e: 'o', hy: -0.09, hry: 0.5, sy: 0.7, ny: -0.9, wa: 2.15, wp: 0.4 },
    { t: 3, e: 'io', hz: 0.04, hry: 0.3, sy: 0.5, ny: -0.6, gx: 0.12, gy: -0.3, gz: 0.32, wa: 1.8, wp: -0.1, lz: -0.05 },
  ]),
  // Spits its own fire: head back, then helm, chest and open hand all go forward together.
  ember: mk(ON_GUARD_R, [
    { t: 0, hy: -0.08, hz: -0.05, hry: 0.06, sy: 0.12, sx: -0.16, ny: -0.1, nx: -0.34, lx: 0.2, ly: -0.14, lz: 0.14, wp: -0.2, fire: 2.4 },
    { t: 1, e: 'i', hy: -0.14, hz: 0.09, hry: 0.2, sy: 0.24, sx: 0.26, ny: -0.36, nx: 0.12, lx: 0.12, ly: 0.02, lz: 0.55, wa: -2.7, gz: -0.12, lfz: 0.3, rfz: -0.22, fire: 1.6 },
    { t: 1.5, e: 'o', hz: 0.05, sx: 0.12, nx: -0.05, ly: 0.07, lz: 0.5, fire: 1 },
    { t: 3, e: 'io', hz: 0, hry: 0, sy: 0.05, sx: 0.08, ny: 0, lx: 0.24, ly: -0.24, lz: 0.32, gz: -0.02 },
  ]),
  hurt: mk(ON_GUARD_R, [
    { t: 0, hy: -0.12, hz: -0.06, hry: 0, sy: 0.05, sx: -0.3, ny: 0.1, nx: -0.4, lx: 0.46, ly: -0.12, lz: 0.16, gx: -0.42, gy: -0.3, gz: 0.1, wa: -1.9, wp: 0.05, fire: 2.2 },
    { t: 1, e: 'oo', hy: -0.2, hz: -0.11, sx: -0.36, nx: 0.24, lfz: 0.22, rfz: -0.28 },
    { t: 3, e: 'io', hy: -0.1, hz: -0.02, hry: -0.2, sx: 0.16, nx: 0.08, lx: 0.34, ly: -0.36, gx: -0.33, gy: -0.44, gz: 0.04, wa: -2.35, wp: -0.2, fire: 1.2 },
  ]),
  // A comet: folded forward, blade streaming straight behind.
  dash: mk({ ...RUN, air: 1 }, [
    { t: 0, hy: -0.2, hz: 0.04, hrx: 0.46, hry: -0.1, sy: -0.2, sx: 0.32, ny: 0.22, nx: -0.62, gx: -0.32, gy: -0.36, gz: -0.24, wa: -2.95, wp: 0.06, lx: 0.3, ly: -0.42, lz: -0.2, lfx: 0.09, lfy: 0.17, lfz: 0.4, lfp: -0.1, rfx: -0.09, rfy: 0.13, rfz: -0.62, rfp: 1.05, fire: 1.5 },
    { t: 2.3, e: 'l', hy: -0.23, hrx: 0.5, lfz: 0.32, lfy: 0.12, rfz: -0.5, fire: 1.2 },
    { t: 3, e: 'io', hy: -0.15, hrx: 0.25, sx: 0.25, nx: -0.4, lfy: 0.02, lfz: 0.34, rfy: 0.1, rfz: -0.36 },
  ]),
  // Kneeling with the plate laid out beside, cold. The fire catches, the head comes up, then the rest.
  wake: mk({ ...ON_GUARD_R, air: 1 }, [
    { t: 0, hy: -0.55, hz: -0.04, hry: 0, hrx: 0.2, sy: 0, sx: 0.5, ny: 0, nx: 0.62, gx: -0.26, gy: -0.4, gz: 0.2, wa: -0.95, wp: -0.12, lx: 0.17, ly: -0.42, lz: 0.32, lfx: 0.13, lfz: 0.26, rfx: -0.13, rfz: -0.44, rfp: 1.15, rfy: 0.02, fire: 0.12 },
    { t: 0.55, e: 'io', sx: 0.54, nx: 0.66, fire: 0.3 },
    { t: 1.25, e: 'io', hy: -0.53, sx: 0.3, nx: -0.12, fire: 2 },
    { t: 2.2, e: 'io', hy: -0.24, hz: 0.04, hrx: 0.2, sx: 0.32, nx: -0.16, gx: -0.33, gy: -0.45, gz: 0.14, wa: -1.6, wp: -0.2, lx: 0.3, ly: -0.44, lz: 0.2, rfz: -0.34, rfp: 0.55, fire: 1.4 },
    { t: 3, e: 'io', ...IDLE, rfp: 0, rfy: 0, hrx: 0, air: 0 },
  ]),
  dead: mk({ ...ON_GUARD_R, air: 1 }, [
    { t: 0, hy: -0.15, sx: -0.2, nx: -0.3 },
    { t: 0.3, e: 'i', hy: -0.55, hrx: 0.3, sx: 0.7, nx: 0.7, gx: -0.3, gy: -0.42, gz: 0.2, wa: -1.1, wp: -0.12, lx: 0.24, ly: -0.52, lz: 0.2, lfz: 0.24, rfz: -0.44, rfp: 1.15, fire: 0 },
    { t: 3 },
  ]),
};
/** Seconds to blend into a move. Attacks and dashes answer at once; settling down takes its time. */
export const FADE: Record<string, number> = { idle: 0.26, run: 0.18, dash: 0.03, slash1: 0.045, slash2: 0.045, slam: 0.07, dashslash: 0.035, charge: 0.12, crescent: 0.04, ember: 0.035, hurt: 0.035, wake: 0.22, dead: 0.08 };

/** The moves every weapon shares, done while holding something else: the body keeps its keys, the hands keep `hold` (or `run`, when speed trails the arms behind). */
export function carry(hold: Pose, run: Pose): Record<string, Clip> {
  const out: Record<string, Clip> = {}, put = (name: string, pose: Pose, skip: readonly Ch[] = []) => { const c = MOVES[name]!; out[name] = { t: c.t, e: c.e, v: c.v.map(k => { const r = k.slice(); for (const [ch, x] of Object.entries(pose) as [Ch, number][]) if (!skip.includes(ch)) r[I[ch]] = x; return r; }) }; };
  put('ember', hold, ['lx', 'ly', 'lz']); put('hurt', hold); put('dash', run); put('wake', { ...hold, wp: Math.min(hold.wp ?? 0, 0.1) }, ['gx', 'gy', 'gz', 'lx', 'ly', 'lz']); return out;
}
