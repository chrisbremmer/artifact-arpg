// Long Kiln workbench. ?seed= &index=12..17 &x= &z= (hero) &zoom= &q=low|medium|high &handheld &vents &cam=x,y,z,tx,ty,tz (free camera)
import * as THREE from 'three';
import { generateRoom } from '../src/sim/room.ts';
import type { SimEvent, WorldView } from '../src/sim/types.ts';
import type { Quality } from '../src/view/contracts.ts';
import { createCharacter } from '../src/view/characters/index.ts';
import { createEngine } from '../src/view/engine.ts';
import { createLongKiln } from '../src/view/env/longkiln/longkiln.ts';
import { createMaterials } from '../src/view/materials.ts';
import { createPhysics } from '../src/view/physics.ts';
import { createVfx } from '../src/view/vfx.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? +q.get(k)! : d);
const engine = createEngine(document.getElementById('c') as HTMLCanvasElement); engine.handheld = q.has('handheld'); engine.setQuality((q.get('q') ?? 'high') as Quality);
const mats = createMaterials(engine), vfx = createVfx(engine), physics = await createPhysics(), ctx = { engine, mats, physics, vfx }, env = createLongKiln(ctx), index = num('index', 12);
const room = Object.assign(generateRoom(num('seed', 7), index), { biome: 'longkiln' as const }), t0 = performance.now(), { moon } = room;
if (q.has('vents')) Object.assign(room, { vents: [-1, 1].map(s => ({ x: moon.x + s * 3, z: moon.z + 2.5, r: 1.2, phase: 0.3 + s * 0.2 })) });
engine.setMood(env.mood); vfx.setMood(env.mood); env.build(room); physics.setRoom(room); engine.setMoon(moon.x, moon.z, moon.r); if (q.has('zoom')) engine.zoom(num('zoom', 1));
const body = { y: 0, py: 0, dead: false, vx: 0, vy: 0, vz: 0, mass: 1, hp: 1, maxHp: 1, poise: 1, maxPoise: 1, speed: 0, statuses: [], flash: 0, hitstop: 0, spawnT: 0, elite: false, embered: false, facing: 0.8, pfacing: 0.8, move: { name: 'idle', t: 0, dur: 1, hitAt: [], n: 0 } };
const hero = { ...body, id: 1, kind: 'hero', def: 'hero', radius: 0.4, height: 1.9, x: num('x', moon.x), z: num('z', moon.z), px: 0, pz: 0, boons: [], aimX: 0, aimZ: 0, seams: 0, dashes: 2, maxDashes: 2, dashCd: 0, emberOut: 0, charge: 0, invuln: 0, combo: 0, grog: 0, weapon: 'sherdblade', seed: 1 }; hero.px = hero.x; hero.pz = hero.z;
const world = { time: 0, hero, actors: [], room, projectiles: [], telegraphs: [], zones: [], pickups: [], phase: 'fight', offers: [], kills: 0, runTime: 0, heat: 0 } as unknown as WorldView, view = createCharacter('hero', 1, ctx); engine.scene.add(view.root); if (q.get('hero') === '0') view.root.visible = false;
const fire = new THREE.Color('#ffa05a'), chest = new THREE.Vector3(), fireEvent = (e: SimEvent) => { env.onEvent(e, world); vfx.onEvent(e, world); };
console.log('build ms', Math.round(performance.now() - t0), 'moon', JSON.stringify(moon), 'door', JSON.stringify(room.doors[0]), 'entry', JSON.stringify(room.entry));
const tick = (dt: number, t: number) => { world.time = t; physics.syncActors(world); physics.step(dt); env.update(world, dt, t); view.update(world.hero, world, 1, dt, t); vfx.update(world, 1, dt, t); engine.follow(hero.x, hero.z, dt, true); view.point('chest', chest); engine.heroLight(chest.x + 1.4, Math.max(2.6, chest.y + 2), chest.z + 1.4, fire, num('fire', 1)); };
const cam = q.get('cam')?.split(',').map(Number); if (cam) { const c = engine.camera, up = c.updateMatrixWorld.bind(c); c.updateMatrixWorld = f => { c.position.set(cam[0]!, cam[1]!, cam[2]!); c.up.set(0, 1, 0); c.lookAt(cam[3]!, cam[4]!, cam[5]!); up(f); }; }
const weigh = () => { const s: Record<string, number> = {}; engine.scene.traverse(x => { const m = x as THREE.InstancedMesh; if (m.isMesh && m.name) { const r = m.geometry.drawRange.count, n = Math.min(r, m.geometry.index?.count ?? 0) / 3 * (m.isInstancedMesh ? m.count : 1); s[m.name] = Math.round((s[m.name] ?? 0) + n); } }); return s; };
/** Tools stop the clock with film(seconds), which steps and draws once. */
let held = false, clock = 0, last = performance.now(); const loop = (now: number) => { if (held) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt; tick(dt, clock); engine.render(dt, clock); requestAnimationFrame(loop); };
Object.assign(window, { engine, env, room, world, physics, fireEvent, weigh, film: (secs: number) => { held = true; for (let i = Math.max(1, Math.round(secs * 60)); i--;) { clock += 1 / 60; tick(1 / 60, clock); } engine.render(1 / 60, clock); return { calls: engine.stats.calls, tris: engine.stats.tris, programs: engine.renderer.info.programs?.length }; },
  at: (x: number, z: number) => { hero.x = hero.px = x; hero.z = hero.pz = z; }, breakAll: (n = 99) => { for (const p of room.props) if (!p.broken && p.hp < 9000 && n-- > 0) { p.broken = true; fireEvent({ e: 'propBreak', id: p.id, def: p.def, x: p.x, z: p.z, nx: 0.7, nz: -0.7, force: 6 }); } } });
requestAnimationFrame(loop);
