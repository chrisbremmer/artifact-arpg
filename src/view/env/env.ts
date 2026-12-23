// The Breakage: a vaulted cistern under a mountain of discarded pottery. Builds a Room, animates it, breaks it.
import * as THREE from 'three';
import type { Actor, Room } from '../../sim/types.ts';
import type { EnvView, LightHandle, ViewCtx } from '../contracts.ts';
import { dish, dishFor } from './dish.ts';
import { createDoor, type DoorView } from './doors.ts';
import { Flames, dress, drops, swaying } from './dressing.ts';
import { Geo, castLow } from './geo.ts';
import { TINTS, heaps } from './heaps.ts';
import { layout } from './layout.ts';
import { farWalls, nearEdges, paving, pillar } from './masonry.ts';
import { foci, seeThrough, stoneMat, waterMat } from './mats.ts';
import { PropField, coals } from './props.ts';
import { Rng } from '../../core/rng.ts';
export { jarGeometry } from './props.ts';

const CHIP: Record<string, string> = { crate: '#6a5038', shelf: '#6a5038' };
/** Static geometry is cut into squares this wide, so the camera and each shadow view skip what they cannot see. */
const CELL = 9;
export function createEnv(ctx: ViewCtx): EnvView {
  const root = new THREE.Group(), stat = new THREE.Group(); root.name = 'env'; ctx.engine.scene.add(root);
  const time = { value: 0 }, { mats, engine, vfx, physics } = ctx;
  const M = { floor: stoneMat(true), wall: stoneMat(false), water: waterMat(), clay: mats.ceramic({ seed: 1 }), sherd: mats.ceramic({ instanced: true, seed: 2 }), props: mats.ceramic({ seed: 3 }), pillar: seeThrough(stoneMat(false)), mosaic: seeThrough(mats.ceramic({ seed: 4 })), hang: swaying(mats.ceramic({ seed: 5 }), time), coal: mats.ceramic({ seed: 6 }) };
  M.coal.u.fire.value.set('#ff7a22').multiplyScalar(1.5);
  const field = new PropField(M.props), flames = new Flames(time), coalGeo = (() => { const g = new Geo(); coals(g, new Rng(4), 1); return g.build(); })();
  root.add(stat, field.mesh, field.group, flames.mesh);
  let doors: DoorView[] = [], lamps: LightHandle[] = [], fires: { x: number; y: number; z: number; size: number; grow: number; t: number }[] = [], chipT = 0;
  const mesh = (g: Geo, m: THREE.Material, cast: boolean, name: string, sway?: number[]) => {
    if (!g.count) return; const aSway = sway && new THREE.Float32BufferAttribute(sway, 2);
    for (const b of g.chunks(CELL, cast)) { if (aSway) b.setAttribute('aSway', aSway); const o = new THREE.Mesh(b, m); if (cast) castLow(o); o.receiveShadow = true; o.name = name; o.matrixAutoUpdate = false; stat.add(o); }
  };

  function ignite(x: number, z: number, instant = false) {
    const o = new THREE.Mesh(coalGeo, M.coal); o.position.set(x, 0.012, z); o.name = 'coals'; stat.add(o);
    fires.push({ x, y: 0.88, z, size: 1.05, grow: instant ? 1 : 0, t: 0 });
    lamps.push(engine.addLight({ x, y: 1.55, z, color: '#ff8a34', intensity: 26, radius: 8.5, flicker: 0.16 }));
    if (!instant) { vfx.burst('ember', x, 1, z, { count: 34, speed: 3, ny: 1 }); vfx.burst('smoke', x, 1.1, z, { count: 5 }); engine.light(x, 1.6, z, '#ffc070', 60, 9, 0.35); }
  }
  function build(room: Room) {
    for (const d of doors) d.dispose(); for (const l of lamps) l.remove(); doors = []; lamps = []; fires = []; flames.clear();
    for (const o of [...stat.children] as THREE.InstancedMesh[]) { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh && o.geometry !== coalGeo) o.geometry.dispose(); } stat.clear();
    const L = layout(room), seed = room.seed, plate = dishFor(L);
    const wall = new Geo(), near = new Geo(), floor = new Geo(), pil = new Geo(), mos = new Geo(), gold = new Geo(), water = new Geo();
    const bays = farWalls(wall, L, seed); nearEdges(near, L, seed); const gaps = paving(floor, L, seed, plate);
    for (const p of room.pillars) pillar(pil, mos, p, seed, TINTS);
    const D = dress(L, bays, seed); if (plate) gaps.push(...dish(D.clay, gold, plate, seed));
    const H = heaps(L, bays, M.sherd, seed, gaps); D.stone.add(H.stone);
    for (const d of room.doors) doors.push(createDoor(ctx, d, stat, D.stone, seed));
    for (let j = 0; j < room.d; j++) for (let i = 0; i < room.w; i++) if (room.grid[j * room.w + i] === 2) { const x = room.ox + i, z = room.oz + j, q = [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]].map(v => water.v(v[0]!, -0.04, v[1]!, 0, 1, 0, [1, 1, 1])); water.quad(q[0]!, q[1]!, q[2]!, q[3]!); }
    mesh(wall, M.wall, true, 'wall'); mesh(near, M.wall, false, 'near'); mesh(floor, M.floor, false, 'floor'); mesh(pil, M.pillar, true, 'pillar'); mesh(mos, M.mosaic, false, 'mosaic'); mesh(gold, mats.gold, false, 'gold'); mesh(water, M.water, false, 'water');
    mesh(H.ground, M.clay, false, 'silt'); mesh(H.clay, M.clay, false, 'giants'); mesh(D.clay, M.clay, true, 'dressing'); mesh(D.stone, M.wall, true, 'stonework'); mesh(D.hang, M.hang, true, 'hanging', D.sway); mesh(D.coals, M.coal, false, 'embers');
    for (const m of H.meshes) stat.add(m); if (D.drips.length) stat.add(...drops(D.drips, time));
    field.build(room, D.decor);
    for (const l of D.lamps) { lamps.push(engine.addLight({ ...l, color: '#ff8a3c', intensity: 7, radius: 5, flicker: 0.12 })); fires.push({ x: l.x, y: l.y - 0.12, z: l.z, size: 0.34, grow: 1, t: 0 }); }
    for (const p of room.props) if (p.def === 'brazier' && p.lit) ignite(p.x, p.z, true);
    stat.traverse(o => { o.updateMatrix(); });
  }
  const near: Actor[] = [];
  return {
    build,
    update(world, dt, t) {
      time.value = t; chipT = Math.max(0, chipT - dt);
      const h = world.hero, F = foci.value; F[0]!.set(h.x, 1, h.z, 2);
      near.length = 0; for (const a of world.actors) if (!a.dead) near.push(a);
      for (let i = 1; i < F.length; i++) { // nearest enemies, by partial selection
        let b = -1, bd = 1e9; for (let k = i - 1; k < near.length; k++) { const a = near[k]!, q = (a.x - h.x) ** 2 + (a.z - h.z) ** 2; if (q < bd) { bd = q; b = k; } }
        if (b < 0) { F[i]!.w = 0; continue; } const a = near[b]!; near[b] = near[i - 1]!; near[i - 1] = a; F[i]!.set(a.x, a.height * 0.5, a.z, 1.35);
      }
      field.update(t); for (const d of doors) d.update(dt, t);
      for (let i = 0; i < fires.length; i++) { const f = fires[i]!; f.grow = Math.min(1, f.grow + dt * 2.2); flames.set(i, f.x, f.y, f.z, f.size * (0.35 + 0.65 * f.grow) * (0.94 + 0.06 * Math.sin(t * 7 + i * 2))); f.t -= dt; if (f.t < 0) { f.t = f.size > 0.5 ? 0.22 : 0.9; vfx.burst('ember', f.x, f.y + 0.2, f.z, { count: 1, ny: 1, speed: 0.8, scale: f.size > 0.5 ? 0.8 : 0.5 }); } }
    },
    onEvent(ev, world) {
      if (ev.e === 'propHit') { field.hit(ev.id, ev.nx, ev.nz); vfx.burst('chip', ev.x, 0.6, ev.z, { nx: ev.nx, nz: ev.nz, count: 4, scale: 0.7 }); }
      else if (ev.e === 'propBreak') {
        field.shatter(ev.id, ev.nx, ev.nz, ev.force, physics, (mass, sp, x, y, z) => { if (chipT <= 0 && sp > 2) { chipT = 0.05; vfx.burst(mass > 1 ? 'dust' : 'chip', x, y, z, { count: 2, scale: 0.6 }); } });
        const big = ev.def === 'jarL' || ev.def === 'urn' || ev.def === 'column' || ev.def === 'shelf'; vfx.burst('dust', ev.x, 0.35, ev.z, { nx: ev.nx, nz: ev.nz, count: big ? 12 : 6, scale: big ? 1.4 : 0.9 }); vfx.burst('chip', ev.x, big ? 0.7 : 0.35, ev.z, { nx: ev.nx, nz: ev.nz, count: big ? 18 : 10, color: CHIP[ev.def] ?? '#c98d68', speed: 4 });
      } else if (ev.e === 'ignite') { const p = world.room.props.find(q => q.id === ev.id); if (p?.def === 'brazier' && !fires.some(f => f.x === p.x && f.z === p.z)) ignite(p.x, p.z); }
    },
    propMesh: p => field.copy(p.id),
  };
}
