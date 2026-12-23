// What every character shares: interpolation, surface uniforms, hit reactions, breaking into physics pieces.
import * as THREE from 'three';
import type { Actor, WorldView } from '../../sim/types.ts';
import type { CeramicMaterial, CharacterView, ViewCtx } from '../contracts.ts';
import type { Model, Part } from '../models/load.ts';
import { castLow } from '../env/geo.ts';
import { Body } from './body.ts';
import { clamp, damp, lerp, Solver, Spring, wrap } from './rig.ts';

const v = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), rnd = Math.random;
export const FIRE = new THREE.Color('#ff8a2a');

// Pieces lose their inner glow at once after a break, so they never outshine the living, even when their owner is gone.
const ASH = new THREE.Color(0.3, 0.31, 0.36); // dead clay goes grey, so what is broken never reads as what still stands
interface Cooling { mat: CeramicMaterial; t: number }
const cooling: Cooling[] = []; let cooled = -1;
function cool(time: number, dt: number) { if (time === cooled) return; cooled = time; for (let i = cooling.length; i--;) { const k = cooling[i]!; k.t += dt; k.mat.u.fire.value.multiplyScalar(Math.exp(-dt * (k.t < 0.12 ? 2 : 8))); k.mat.u.flash.value *= Math.exp(-dt * 12); if (k.t > 0.25 && k.t < 3) k.mat.color.lerp(ASH, 1 - Math.exp(-dt * 3.5)); if (k.t > 6) { k.mat.u.fire.value.setRGB(0, 0, 0); cooling.splice(i, 1); } } }

const hulls = new WeakMap<THREE.BufferGeometry, Float32Array>();
export function hull(g: THREE.BufferGeometry): Float32Array {
  let h = hulls.get(g); if (!h) { const p = g.attributes.position!.array, n = p.length / 3, k = Math.min(n, 60); h = new Float32Array(k * 3); for (let i = 0; i < k; i++) { const s = Math.floor(i * n / k) * 3; h[i * 3] = p[s]!; h[i * 3 + 1] = p[s + 1]!; h[i * 3 + 2] = p[s + 2]!; } hulls.set(g, h); } return h;
}

const bulk = (p: Part) => p.group === 'gold' || p.group === 'cloth' ? 0 : p.size.x * p.size.y * p.size.z;
export abstract class Figure implements CharacterView {
  root = new THREE.Group(); body: Body; solver: Solver; ctx: ViewCtx; seed: number; model: Model;
  x = 0; y = 0; z = 0; yaw = 0; /** Extra turn on top of the heading, for spins. */ spin = 0; vx = 0; vz = 0; scale = 1; broken = false; private first = true; private lastFlash = 0; protected spawnMax = 0;
  /** Additive recoil in the character's own axes, kicked by hits. */
  recoilX = new Spring(4.2, 0.32); recoilZ = new Spring(4.2, 0.32); squash = new Spring(5, 0.35);
  constructor(model: Model, seed: number, ctx: ViewCtx) { this.model = model; this.ctx = ctx; this.seed = seed; this.solver = new Solver(model.rig); this.body = new Body(model, ctx, seed); this.root.add(this.body.root); }
  protected abstract animate(a: Actor, world: WorldView, dt: number, time: number): void;
  /** Runs once the bones have world matrices: cloth, flames, lights. */
  protected late(_a: Actor, _world: WorldView, _dt: number, _time: number): void {}
  protected revive() { this.broken = false; this.body.root.visible = true; }
  update(a: Actor, world: WorldView, alpha: number, dt: number, time: number) {
    cool(time, dt); if (this.broken && !a.dead) this.revive();
    this.x = lerp(a.px, a.x, alpha); this.y = lerp(a.py, a.y, alpha); this.z = lerp(a.pz, a.z, alpha); const f = a.pfacing + wrap(a.facing - a.pfacing) * alpha;
    this.yaw = this.first ? f : this.yaw + wrap(f - this.yaw) * damp(38, dt); this.vx = a.vx; this.vz = a.vz; this.spawnMax = Math.max(this.spawnMax, a.spawnT);
    // A blow throws the upper body along its direction; the springs do the rest.
    if (a.flash > this.lastFlash + 1e-4) { const s = Math.sin(this.yaw), k = Math.cos(this.yaw), l = Math.hypot(a.vx, a.vz) || 1, p = clamp(l / 5, 0.5, 1.6) * this.give(a); this.recoilX.v += (a.vx * s + a.vz * k) / l * p; this.recoilZ.v -= (a.vx * k - a.vz * s) / l * p; this.squash.v += 1.6; } this.lastFlash = a.flash;
    const live = a.hitstop > 0 ? 0 : dt; this.recoilX.step(0, live); this.recoilZ.step(0, live); this.squash.step(0, live);
    const u = this.body.mat.u; u.flash.value = clamp(a.flash / 0.05); this.first = false;
    if (!this.broken) this.animate(a, world, live, time);
    const r = this.body.root; r.position.set(this.x, this.y, this.z); r.rotation.y = this.yaw + this.spin; r.scale.setScalar(this.scale);
    if (a.hitstop > 0) { r.position.x += 0.012 * Math.sin(time * 190); r.position.z += 0.012 * Math.cos(time * 230); } // a body frozen on impact still rattles
    if (!this.broken) this.solver.write(this.body.bones); r.updateMatrixWorld(true);
    if (this.body.blade) for (const k of ['flash', 'crack', 'seams', 'dissolve'] as const) this.body.blade.u[k].value = u[k].value * (k === 'crack' ? 0.35 : 1);
    this.late(a, world, dt, time);
  }
  protected give(_a: Actor) { return 5; }
  /** Bone-space point to world. */
  at(bone: string, x: number, y: number, z: number, out: THREE.Vector3) { return out.set(x, y, z).applyMatrix4(this.body.bone(bone).matrixWorld); }
  abstract point(name: string, out: THREE.Vector3): THREE.Vector3;

  shatter(nx: number, nz: number, force: number) {
    if (this.broken) return; this.broken = true; const { physics, vfx, engine } = this.ctx, u = this.body.mat.u; this.body.root.updateMatrixWorld(true); this.body.root.visible = false;
    u.crack.value = Math.max(u.crack.value, 0.8); u.dissolve.value = 0; cooling.push({ mat: this.body.mat, t: 0 }); const F = clamp(force, 2, 16), sc = this.scale;
    c.set(this.x, this.y + 0.9 * sc, this.z);
    const gold = this.body.skins.gold, shown = gold ? gold.geometry.drawRange.count : 0;
    // Only the biggest pieces become bodies; the small ones are the burst of chips below. The hero keeps every piece.
    const floor = this.pieces < this.model.parts.length ? this.model.parts.map(bulk).sort((a, b) => b - a)[this.pieces]! : -1;
    for (const p of this.model.parts) {
      if (p.group === 'gold' || p.group === 'cloth' || bulk(p) <= floor) continue; const bone = this.body.bones[p.bone]!; if (bone.scale.x < 0.05) continue;
      const split = p.sherds.length > 0 && rnd() < this.splitChance(p), list = split ? p.sherds : [p], mat = p.group === 'blade' ? this.body.blade! : this.body.mat;
      for (const s of list) {
        const mesh = new THREE.Mesh(s.geo, mat); if (Math.max(s.size.x, s.size.y, s.size.z) * sc > 0.3) castLow(mesh); mesh.receiveShadow = true; mesh.applyMatrix4(bone.matrixWorld); engine.scene.add(mesh);
        if (!split && shown) for (const g of this.model.parts) if (g.group === 'gold' && g.bone === p.bone && (p.group === 'blade' || !g.name.includes('Blade'))) { const k = new THREE.Mesh(g.geo, this.body.gold); mesh.add(k); }
        v.copy(s.center).applyMatrix4(bone.matrixWorld).sub(c); const l = v.length() || 1, away = (0.8 + 0.22 * F) * (0.6 + rnd() * 0.8), along = F * (0.25 + 0.5 * rnd()), up = 1.2 + rnd() * (1.6 + F * 0.16), vol = s.size.x * s.size.y * s.size.z * sc ** 3, spin = 5 + F * 0.8;
        physics.body(mesh, { shape: 'hull', size: [s.size.x * sc, s.size.y * sc, s.size.z * sc], points: hull(s.geo), mass: clamp(vol * 260, 0.25, 30), vel: [v.x / l * away + nx * along, v.y / l * away * 0.6 + up, v.z / l * away + nz * along], spin: [(rnd() - 0.5) * spin, (rnd() - 0.5) * spin, (rnd() - 0.5) * spin], bounce: 0.25, life: this.keep + rnd() * this.keep });
      }
    }
    // The fire that lived inside gets out.
    const o = { nx, ny: 1, nz, count: Math.round(26 * sc), scale: 1.2 * sc, speed: 3 + F * 0.25 }; vfx.burst('ember', c.x, c.y, c.z, o); vfx.burst('chip', c.x, c.y, c.z, { ...o, count: Math.round(22 * sc), speed: 4 + F * 0.4 }); vfx.burst('dust', c.x, c.y - 0.4, c.z, { ...o, count: 10, scale: 1.6 * sc }); vfx.burst('smoke', c.x, c.y, c.z, { ...o, count: 5, scale: 1.2 * sc });
    engine.light(c.x, c.y, c.z, FIRE, 26 * sc, 6, 0.4);
  }
  /** How many parts survive a break as loose pieces. */
  protected pieces = 9;
  /** Seconds the pieces lie around before they sink. */
  protected keep = 2.2;
  protected splitChance(_p: Part) { return 0.6; }
  dispose() { this.root.removeFromParent(); this.body.skeleton.dispose(); if (!this.broken) { this.body.mat.dispose(); this.body.blade?.dispose(); } }
}
void q; void m;
