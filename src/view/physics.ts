// Cosmetic rigid bodies (Rapier). Debris only: nothing here feeds back into the simulation.
//
// Conventions the contract leaves open:
//  - `size` is always the FULL bounding extents in metres: box [w,h,d]; ball [diameter,..]; capsule [diameter, total height,..]; hull ignored.
//  - The body starts at the mesh's current world pose; the mesh must already be in the scene. Its parent may have any fixed transform.
//  - `points` (hull) are in mesh-local space. Too many points are thinned to the outermost ones; a bad hull becomes a box.
//  - `joint` anchor is a world-space point. `limits` is the largest bend in radians from the pose at creation.
//  - When a piece's life ends it leaves the solver, sinks through the floor and is removed from its parent. Geometry is not disposed.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { Tile } from '../sim/types.ts';
import type { Prop, Room, WorldView } from '../sim/types.ts';
import type { BodyHandle, Physics } from './contracts.ts';

const H = 1 / 60, MAX_SUB = 3, CAP = 150, SLOTS = 320, G = -14, SINK_T = 1.1, VMAX = 24, SMAX = 40;
const WALL_H = 6, FREE = 0, LIVE = 1, SINK = 2;
type OnHit = (speed: number, x: number, y: number, z: number) => void;

interface Slot extends BodyHandle {
  i: number; gen: number; state: number; mesh: THREE.Object3D | null; rb: RAPIER.RigidBody | null; mass: number; age: number; life: number;
  sinkT: number; drop: number; onHit: OnHit | undefined; cool: number; still: boolean; steps: number; identityParent: boolean; seq: number; size: number;
}
interface Link { a: Slot; b: Slot; ga: number; gb: number; j: RAPIER.ImpulseJoint; limit: number; rel: THREE.Quaternion }

const fin = (v: number | undefined, d = 0) => (Number.isFinite(v) ? (v as number) : d);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export async function createPhysics(): Promise<Physics> {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: G, z: 0 });
  world.timestep = H; world.numSolverIterations = 2;

  // Pose history per slot: x y z qx qy qz qw at the last two steps, plus the last step's velocity.
  const cur = new Float32Array(SLOTS * 7), prev = new Float32Array(SLOTS * 7), vel = new Float32Array(SLOTS * 3);
  const slots: Slot[] = [];
  for (let i = 0; i < SLOTS; i++) slots.push({ i, gen: 0, state: FREE, mesh: null, rb: null, mass: 1, age: 0, life: 0, sinkT: 0, drop: 0, onHit: undefined, cool: 0, still: false, steps: 0, identityParent: true, seq: 0, size: 0, alive: false, remove() { retire(this); } });
  let live = 0, seq = 0, acc = 0, hitBudget = 0;
  const links: Link[] = [];
  let statics: RAPIER.RigidBody | null = null;
  const actors = new Map<number, { rb: RAPIER.RigidBody; seen: number }>();
  const props = new Map<number, RAPIER.RigidBody>();
  let stamp = 0;

  const v3 = { x: 0, y: 0, z: 0 }, v3b = { x: 0, y: 0, z: 0 }, q4 = { x: 0, y: 0, z: 0, w: 1 };
  const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4();
  const ONE = new THREE.Vector3(1, 1, 1);
  const set = (x: number, y: number, z: number) => { v3.x = x; v3.y = y; v3.z = z; return v3; };

  function dropBody(s: Slot) {
    if (!s.rb) return;
    for (let k = links.length - 1; k >= 0; k--) if (links[k]!.a === s || links[k]!.b === s) links.splice(k, 1); // Rapier frees the joint with the body
    world.removeRigidBody(s.rb); s.rb = null; live--;
  }
  /** Gone at once. */
  function retire(s: Slot) {
    if (s.state === FREE) return;
    dropBody(s);
    s.mesh?.removeFromParent();
    s.mesh = null; s.onHit = undefined; s.state = FREE; s.alive = false; s.gen++;
  }
  /** Leaves the solver and slides under the floor. */
  function sink(s: Slot, t: number) {
    if (s.state !== LIVE) return;
    dropBody(s); s.state = SINK; s.sinkT = s.drop = t; s.alive = false;
    for (let k = 0; k < 7; k++) prev[s.i * 7 + k] = cur[s.i * 7 + k]!;
  }
  function oldest(state: number): Slot | null {
    let best: Slot | null = null;
    for (const s of slots) if (s.state === state && (!best || s.seq < best.seq)) best = s;
    return best;
  }

  // Hulls get at most one support point per direction, which keeps contact generation cheap.
  const DIRS: number[] = [];
  for (let i = 0; i < 18; i++) { const y = 1 - (2 * (i + 0.5)) / 18, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push(Math.cos(a) * r, y, Math.sin(a) * r); }
  function hull(pts: Float32Array, sc: THREE.Vector3): RAPIER.ColliderDesc | null {
    const n = Math.floor(pts.length / 3); if (n < 4) return null;
    const pick = new Set<number>();
    if (n <= 18) for (let i = 0; i < n; i++) pick.add(i);
    else for (let d = 0; d < DIRS.length; d += 3) {
      let bi = 0, bv = -Infinity;
      for (let i = 0; i < n; i++) { const v = pts[i * 3]! * DIRS[d]! + pts[i * 3 + 1]! * DIRS[d + 1]! + pts[i * 3 + 2]! * DIRS[d + 2]!; if (v > bv) { bv = v; bi = i; } }
      pick.add(bi);
    }
    const out = new Float32Array(pick.size * 3); let o = 0;
    for (const i of pick) { out[o++] = fin(pts[i * 3]) * sc.x; out[o++] = fin(pts[i * 3 + 1]) * sc.y; out[o++] = fin(pts[i * 3 + 2]) * sc.z; }
    // Flat or tiny hulls make the solver unhappy: refuse them.
    let ex = 0;
    for (let a = 0; a < 3; a++) { let lo = Infinity, hi = -Infinity; for (let i = a; i < out.length; i += 3) { lo = Math.min(lo, out[i]!); hi = Math.max(hi, out[i]!); } if (hi - lo > 0.012) ex++; }
    if (ex < 3 || pick.size < 4) return null;
    try { return RAPIER.ColliderDesc.convexHull(out); } catch { return null; }
  }
  function pointBox(pts: Float32Array, sc: THREE.Vector3, out: [number, number, number]) {
    for (let a = 0; a < 3; a++) { let m = 0.01; for (let i = a; i < pts.length; i += 3) m = Math.max(m, Math.abs(fin(pts[i]))); out[a] = m * 2 * Math.abs(sc.getComponent(a)); }
  }

  const DEAD: BodyHandle = { alive: false, remove() {} };
  const box3: [number, number, number] = [0.1, 0.1, 0.1];

  const body: Physics['body'] = (mesh, o) => {
    if (!mesh) return DEAD;
    if (live >= CAP) { const s = oldest(LIVE); if (s) sink(s, 0.5); }
    let s = slots.find(q => q.state === FREE);
    if (!s) { s = oldest(SINK) ?? oldest(LIVE)!; retire(s); }
    mesh.updateWorldMatrix(true, false); mesh.matrixWorld.decompose(P, Q, S);
    if (!Number.isFinite(P.x + P.y + P.z)) P.set(0, 1, 0);
    if (!Number.isFinite(Q.x + Q.y + Q.z + Q.w) || Q.lengthSq() < 0.5) Q.identity();
    Q.normalize();
    const m = clamp(fin(o.mass, 1), 0.01, 500), sz = box3;
    for (let a = 0; a < 3; a++) sz[a] = clamp(Math.abs(fin(o.size?.[a], 0.1)), 0.02, 6);
    let cd: RAPIER.ColliderDesc | null = null;
    if (o.shape === 'hull' && o.points) { cd = hull(o.points, S); if (!cd) pointBox(o.points, S, sz); }
    if (o.shape === 'ball') cd = RAPIER.ColliderDesc.ball(sz[0] / 2);
    if (o.shape === 'capsule') cd = RAPIER.ColliderDesc.capsule(Math.max(0.005, sz[1] / 2 - sz[0] / 2), sz[0] / 2);
    cd ??= RAPIER.ColliderDesc.cuboid(Math.max(0.012, sz[0] / 2), Math.max(0.012, sz[1] / 2), Math.max(0.012, sz[2] / 2));
    cd.setMass(m).setFriction(0.75).setRestitution(clamp(fin(o.bounce, 0.22), 0, 0.95)).setCollisionGroups(0x0002_0007);
    const vx = clamp(fin(o.vel?.[0]), -VMAX, VMAX), vy = clamp(fin(o.vel?.[1]), -VMAX, VMAX), vz = clamp(fin(o.vel?.[2]), -VMAX, VMAX);
    const rd = RAPIER.RigidBodyDesc.dynamic().setTranslation(P.x, Math.max(P.y, 0.02), P.z).setRotation(Q).setLinvel(vx, vy, vz)
      .setAngvel({ x: clamp(fin(o.spin?.[0]), -SMAX, SMAX), y: clamp(fin(o.spin?.[1]), -SMAX, SMAX), z: clamp(fin(o.spin?.[2]), -SMAX, SMAX) })
      .setLinearDamping(0.12).setAngularDamping(o.shape === 'ball' ? 1.2 : 0.7);
    const rb = world.createRigidBody(rd); world.createCollider(cd, rb);
    s.rb = rb; s.mesh = mesh; s.mass = m; s.age = 0; s.life = fin(o.life, o.life === Infinity ? Infinity : 22); s.onHit = o.onHit; s.cool = 0; s.still = false; s.steps = 0; s.seq = ++seq; s.size = Math.max(sz[0], sz[1], sz[2]);
    s.state = LIVE; s.alive = true; live++;
    s.identityParent = !mesh.parent || isIdentity(mesh.parent.matrixWorld);
    const c = s.i * 7; cur[c] = P.x; cur[c + 1] = P.y; cur[c + 2] = P.z; cur[c + 3] = Q.x; cur[c + 4] = Q.y; cur[c + 5] = Q.z; cur[c + 6] = Q.w;
    for (let k = 0; k < 7; k++) prev[c + k] = cur[c + k]!;
    vel[s.i * 3] = vx; vel[s.i * 3 + 1] = vy; vel[s.i * 3 + 2] = vz;
    // Slots are reused, so callers get a handle tied to this generation.
    const gen = s.gen, slot = s;
    return handleFor(slot, gen);
  };
  const owner = new WeakMap<BodyHandle, { s: Slot; gen: number }>();
  function handleFor(s: Slot, gen: number): BodyHandle {
    const h: BodyHandle = { get alive() { return s.gen === gen && s.state === LIVE; }, remove() { if (s.gen === gen) retire(s); } } as BodyHandle;
    owner.set(h, { s, gen }); return h;
  }
  function isIdentity(m: THREE.Matrix4) { const e = m.elements; for (let i = 0; i < 16; i++) if (Math.abs(e[i]! - (i % 5 === 0 ? 1 : 0)) > 1e-5) return false; return true; }

  // ---------- Room ----------
  function setRoom(room: Room) {
    clear();
    if (statics) { world.removeRigidBody(statics); statics = null; }
    for (const p of props.values()) world.removeRigidBody(p); props.clear();
    for (const a of actors.values()) world.removeRigidBody(a.rb); actors.clear();
    statics = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const { w, d, ox, oz, grid } = room;
    const add = (cd: RAPIER.ColliderDesc) => world.createCollider(cd.setFriction(0.8).setRestitution(0.2).setCollisionGroups(0x0001_0002), statics!);
    add(RAPIER.ColliderDesc.cuboid(w / 2 + 12, 1, d / 2 + 12).setTranslation(ox + w / 2, -1, oz + d / 2));
    // Only void tiles that touch the floor matter. Merge them greedily into rectangles.
    const open = (i: number, j: number) => i >= 0 && j >= 0 && i < w && j < d && grid[j * w + i] !== Tile.Void;
    const W = w + 2, D = d + 2, solid = new Uint8Array(W * D);
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      if (open(i - 1, j - 1)) continue;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (open(i - 1 + a, j - 1 + b)) solid[j * W + i] = 1;
    }
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      if (!solid[j * W + i]) continue;
      let ww = 1; while (i + ww < W && solid[j * W + i + ww]) ww++;
      let dd = 1; grow: while (j + dd < D) { for (let a = 0; a < ww; a++) if (!solid[(j + dd) * W + i + a]) break grow; dd++; }
      for (let b = 0; b < dd; b++) solid.fill(0, (j + b) * W + i, (j + b) * W + i + ww);
      add(RAPIER.ColliderDesc.cuboid(ww / 2, WALL_H / 2, dd / 2).setTranslation(ox + i - 1 + ww / 2, WALL_H / 2, oz + j - 1 + dd / 2));
    }
    for (const p of room.pillars) add(RAPIER.ColliderDesc.cylinder(WALL_H / 2, Math.max(0.1, fin(p.r, 0.5))).setTranslation(p.x, WALL_H / 2, p.z));
    for (const p of room.props) addProp(p);
  }
  const PROP_H: Record<string, number> = { jarS: 0.5, jarM: 0.9, jarL: 1.4, crate: 0.9, urn: 1.2, brazier: 1.1, shelf: 1.8, plates: 0.5, column: 3 };
  function addProp(p: Prop) {
    if (p.broken || !p.solid || !(p.r > 0)) return;
    const h = PROP_H[p.def] ?? 1, rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(fin(p.x), h / 2, fin(p.z)));
    world.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, p.r * 0.92).setCollisionGroups(0x0001_0002), rb);
    props.set(p.id, rb);
  }

  function capsule(id: number, x: number, y: number, z: number, r: number, h: number) {
    if (!Number.isFinite(x + y + z)) return;
    r = clamp(fin(r, 0.4), 0.1, 3); h = clamp(fin(h, 1.8), r * 2 + 0.02, 8);
    set(x, y + h / 2, z);
    let a = actors.get(id);
    if (!a) {
      const rb = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(v3.x, v3.y, v3.z));
      world.createCollider(RAPIER.ColliderDesc.capsule(h / 2 - r, r).setFriction(0.2).setRestitution(0).setCollisionGroups(0x0004_0002), rb);
      actors.set(id, (a = { rb, seen: 0 }));
    }
    a.seen = stamp; a.rb.setNextKinematicTranslation(v3);
  }
  function syncActors(w: WorldView) {
    stamp++;
    const h = w.hero; if (!h.dead) capsule(h.id, h.x, h.y, h.z, h.radius, h.height);
    for (const a of w.actors) if (!a.dead && !(a.spawnT > 0)) capsule(a.id, a.x, a.y, a.z, a.radius, a.height);
    for (const [id, a] of actors) if (a.seen !== stamp) { world.removeRigidBody(a.rb); actors.delete(id); }
    for (const p of w.room.props) if (p.broken) { const rb = props.get(p.id); if (rb) { world.removeRigidBody(rb); props.delete(p.id); } }
  }

  // ---------- Step ----------
  function substep() {
    world.step();
    for (const l of links) limit(l);
    for (const s of slots) {
      if (s.state !== LIVE) continue;
      const rb = s.rb!, c = s.i * 7, sleeping = rb.isSleeping();
      if (sleeping && s.still) continue;
      for (let k = 0; k < 7; k++) prev[c + k] = cur[c + k]!;
      if (sleeping) { s.still = true; continue; }
      s.still = false; s.steps++;
      rb.translation(v3); rb.rotation(q4);
      if (!Number.isFinite(v3.x + v3.y + v3.z + q4.w) || v3.y < -4) { retire(s); continue; }
      cur[c] = v3.x; cur[c + 1] = v3.y; cur[c + 2] = v3.z; cur[c + 3] = q4.x; cur[c + 4] = q4.y; cur[c + 5] = q4.z; cur[c + 6] = q4.w;
      // A contact is a change of velocity that gravity does not explain. No event queue, no garbage.
      rb.linvel(v3b);
      const v = s.i * 3, dv = Math.hypot(v3b.x - vel[v]!, v3b.y - vel[v + 1]! - G * H, v3b.z - vel[v + 2]!);
      vel[v] = v3b.x; vel[v + 1] = v3b.y; vel[v + 2] = v3b.z;
      if (s.cool > 0) s.cool -= H;
      else if ((s.onHit || api.onContact) && dv > 1.1 && s.steps > 1 && hitBudget >= 1) { hitBudget--; s.cool = 0.11; try { s.onHit?.(dv, v3.x, v3.y, v3.z); api.onContact?.(dv, v3.x, v3.y, v3.z, s.size); } catch (e) { console.error(e); s.onHit = undefined; } }
    }
  }
  function limit(l: Link) {
    if (!(l.limit > 0)) return;
    const a = l.a.i * 7, b = l.b.i * 7;
    Q.set(cur[a + 3]!, cur[a + 4]!, cur[a + 5]!, cur[a + 6]!); Q2.set(cur[b + 3]!, cur[b + 4]!, cur[b + 5]!, cur[b + 6]!);
    // World rotation that takes b from its rest pose (relative to a) to where it is now.
    QA.copy(Q).multiply(l.rel); QB.copy(Q2).multiply(QA.invert()); if (QB.w < 0) QB.set(-QB.x, -QB.y, -QB.z, -QB.w);
    const ang = 2 * Math.acos(clamp(QB.w, -1, 1)), over = ang - l.limit; if (over <= 0) return;
    const sn = Math.hypot(QB.x, QB.y, QB.z) || 1, k = (-Math.min(over, 1) * 0.06 * Math.min(l.a.mass, l.b.mass)) / sn;
    l.b.rb?.applyTorqueImpulse(set(QB.x * k, QB.y * k, QB.z * k), true); l.a.rb?.applyTorqueImpulse(set(-QB.x * k, -QB.y * k, -QB.z * k), true);
  }
  const QA = new THREE.Quaternion(), QB = new THREE.Quaternion();

  function step(dt: number) {
    dt = clamp(fin(dt), 0, 0.1); if (dt === 0) return;
    hitBudget = Math.min(5, hitBudget + dt * 26);
    acc = Math.min(acc + dt, H * MAX_SUB + H * 0.99);
    let n = 0; while (acc >= H && n++ < MAX_SUB) { acc -= H; substep(); }
    const t = clamp(acc / H, 0, 1);
    for (const s of slots) {
      if (s.state === FREE) continue;
      const c = s.i * 7; let drop = 0;
      if (s.state === SINK) {
        s.sinkT -= dt; if (s.sinkT <= 0) { retire(s); continue; }
        const k = 1 - s.sinkT / s.drop; drop = -k * k * 0.7;
      } else { s.age += dt; if (s.age > s.life) { sink(s, SINK_T); continue; } if (s.still) continue; }
      P.set(prev[c]! + (cur[c]! - prev[c]!) * t, prev[c + 1]! + (cur[c + 1]! - prev[c + 1]!) * t + drop, prev[c + 2]! + (cur[c + 2]! - prev[c + 2]!) * t);
      Q.set(prev[c + 3]!, prev[c + 4]!, prev[c + 5]!, prev[c + 6]!); Q2.set(cur[c + 3]!, cur[c + 4]!, cur[c + 5]!, cur[c + 6]!); Q.slerp(Q2, t);
      const m = s.mesh!;
      if (s.identityParent) { m.position.copy(P); m.quaternion.copy(Q); }
      else if (m.parent) { M.compose(P, Q, ONE); M2.copy(m.parent.matrixWorld).invert().multiply(M); M2.decompose(m.position, m.quaternion, S); }
    }
  }

  function impulse(x: number, y: number, z: number, r: number, strength: number, dir?: [number, number]) {
    if (!(r > 0) || !Number.isFinite(x + y + z + strength + r)) return;
    const dx = fin(dir?.[0]), dz = fin(dir?.[1]), r2 = r * r;
    for (const s of slots) {
      if (s.state !== LIVE) continue;
      const c = s.i * 7; let ax = cur[c]! - x, az = cur[c + 2]! - z; const ay = cur[c + 1]! - y, d2 = ax * ax + ay * ay + az * az;
      if (d2 > r2) continue;
      const d = Math.sqrt(d2) || 0.01, f = 1 - (d / r) * 0.8;
      // Strength is a speed for a 1 kg piece; heavier pieces fly less, but not in strict proportion, which reads better.
      const v = clamp((strength * f) / Math.pow(s.mass, 0.35), -16, 16), wob = ((s.seq * 0.618) % 1) - 0.5;
      ax = ax / d + dx * 1.2 - az * wob * 0.6 / d; az = az / d + dz * 1.2 + ax * wob * 0.6;
      const k = v * s.mass / Math.max(1, Math.hypot(ax, az));
      s.rb!.applyImpulse(set(ax * k, Math.abs(k) * (0.45 + 0.3 * (wob + 0.5)), az * k), true);
      const tq = k * 0.02; s.rb!.applyTorqueImpulse(set(az * tq, wob * tq, -ax * tq), true);
      s.still = false;
    }
  }

  function joint(a: BodyHandle, b: BodyHandle, anchor: [number, number, number], limits?: number) {
    const A = owner.get(a), B = owner.get(b);
    if (!A || !B || A === B || !a.alive || !b.alive || !anchor || !Number.isFinite(anchor[0] + anchor[1] + anchor[2])) return;
    const local = (s: Slot) => {
      const c = s.i * 7; Q.set(cur[c + 3]!, cur[c + 4]!, cur[c + 5]!, cur[c + 6]!);
      P.set(anchor[0] - cur[c]!, anchor[1] - cur[c + 1]!, anchor[2] - cur[c + 2]!).applyQuaternion(Q.clone().invert()); return { x: P.x, y: P.y, z: P.z };
    };
    const la = local(A.s), qa = Q.clone(), lb = local(B.s), qb = Q.clone();
    const j = world.createImpulseJoint(RAPIER.JointData.spherical(la, lb), A.s.rb!, B.s.rb!, true); j.setContactsEnabled(false);
    links.push({ a: A.s, b: B.s, ga: A.gen, gb: B.gen, j, limit: fin(limits), rel: qa.invert().multiply(qb) });
  }

  function clear() { for (const s of slots) retire(s); links.length = 0; acc = 0; }

  const api: Physics = { setRoom, syncActors, body, joint, impulse, step, clear, count: () => live }; return api;
}
