// Room view of the environment workbench: a generated room, a stand-in hero, orbiting nothing, breaking things on request.
import * as THREE from 'three';
import { generateRoom } from '../src/sim/room.ts';
import type { Room, SimEvent, WorldView } from '../src/sim/types.ts';
import type { Engine, Materials, Vfx } from '../src/view/contracts.ts';
import { createEnv } from '../src/view/env/env.ts';
import type { KilnEngine } from '../src/view/engine.ts';
import { createPhysics } from '../src/view/physics.ts';

export async function run(o: { engine: Engine; mats: Materials; vfx: Vfx; q: URLSearchParams; num: (k: string, d: number) => number; fire: THREE.Color }) {
  const { engine, mats, vfx, q, num, fire } = o, physics = await createPhysics();
  const t0 = performance.now(), room: Room = generateRoom(num('seed', 7), num('index', 0)), env = createEnv({ engine, mats, physics, vfx });
  (engine as KilnEngine).setMood(env.mood); vfx.setMood(env.mood); env.build(room); physics.setRoom(room); (engine as unknown as { setMoon?(x: number, z: number, r: number): void }).setMoon?.(room.moon.x, room.moon.z, room.moon.r); console.log('build ms', Math.round(performance.now() - t0), 'moon', JSON.stringify(room.moon), 'door', JSON.stringify(room.doors[0]), 'entry', JSON.stringify(room.entry), 'size', room.w, room.d);
  const hero = { x: num('x', room.moon.x), z: num('z', room.moon.z), y: 0, id: 0, kind: 'hero', def: 'hero', dead: false, radius: .4, height: 1.9, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, facing: 0, pfacing: 0, mass: 1, hp: 1, maxHp: 1, poise: 1, maxPoise: 1, move: { name: 'idle', t: 0, dur: 1, hitAt: [], n: 0 }, speed: 0, statuses: [], flash: 0, hitstop: 0, spawnT: 0, boons: [], aimX: 0, aimZ: 0, seams: 0, dashes: 2, maxDashes: 2, dashCd: 0, emberOut: 0, charge: 0, invuln: 0, combo: 0, grog: 0, weapon: 'sherdblade', embered: false, elite: false, seed: 1 };
  hero.px = hero.x; hero.pz = hero.z;
  const world = { time: 0, hero, actors: [], room, projectiles: [], telegraphs: [], zones: [], pickups: [], phase: 'fight', offers: [], kills: 0, runTime: 0, heat: 0 } as unknown as WorldView;
  if (q.get('hero') !== '0') { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.3, 1.3, 8, 24), new THREE.MeshStandardMaterial({ color: '#e8dfd0', emissive: '#ff8a2a', emissiveIntensity: .25 })); m.position.set(hero.x, .95, hero.z); engine.scene.add(m); }
  engine.follow(hero.x, hero.z, 0, true);
  const fireEvent = (ev: SimEvent) => { env.onEvent(ev, world); vfx.onEvent(ev, world); };
  Object.assign(window, { world, env, room, physics, fireEvent, breakAll: (n = 99) => { for (const p of room.props) if (!p.broken && n-- > 0) { p.broken = true; fireEvent({ e: 'propBreak', id: p.id, def: p.def, x: p.x, z: p.z, nx: .7, nz: -.7, force: 6 }); } },
    tick: (dt: number, t: number) => { world.time = t; physics.syncActors(world); physics.step(dt); env.update(world, dt, t); vfx.update(world, 1, dt, t); engine.follow(hero.x, hero.z, dt, true); engine.heroLight(hero.x, 1.25, hero.z, fire, num('fire', 1)); },
    info: () => ({ calls: engine.renderer.info.render.calls, tris: engine.renderer.info.render.triangles, stats: engine.stats }) });
  const s = new Map<string, number>(); engine.scene.traverse(x => { const m = x as THREE.InstancedMesh; if (m.isMesh) { const n = (m.geometry.index?.count ?? 0) / 3 * (m.isInstancedMesh ? m.count : 1); s.set(m.name || m.type, (s.get(m.name || m.type) ?? 0) + n); } }); console.log('tris', JSON.stringify([...s]));
}
