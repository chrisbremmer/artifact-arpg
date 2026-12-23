// Glazeworks workbench: one generated room, no game. ?seed= &index= &x= &z= (hero) &cam=x,y,z,tx,ty,tz (free camera) &q=low|medium|high &slick=1 &old=1 (the Breakage, to compare)
// The clock stands still: go({ x, z, zoom, t }) draws one frame, so software renderers can use it. &live=1 lets it run.
import * as THREE from 'three';
import { generateRoom } from '../src/sim/room.ts';
import type { Room, SimEvent, WorldView } from '../src/sim/types.ts';
import type { Quality } from '../src/view/contracts.ts';
import { createEngine } from '../src/view/engine.ts';
import { createEnv } from '../src/view/env/env.ts';
import { createGlazeworks } from '../src/view/env/glazeworks/glazeworks.ts';
import { createMaterials } from '../src/view/materials.ts';
import { createPhysics } from '../src/view/physics.ts';
import { createVfx } from '../src/view/vfx.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? +q.get(k)! : d), engine = createEngine(document.getElementById('c') as HTMLCanvasElement);
engine.setQuality((q.get('q') ?? 'high') as Quality); engine.adapt = false; const mats = createMaterials(engine), vfx = createVfx(engine), physics = await createPhysics(), ctx = { engine, mats, physics, vfx }, env = q.has('old') ? createEnv(ctx) : createGlazeworks(ctx); engine.setMood(env.mood); vfx.setMood(env.mood);
const hero = { x: 0, z: 0, y: 0, id: 0, kind: 'hero', def: 'hero', dead: false, radius: 0.4, height: 1.9, statuses: [], boons: [], px: 0, pz: 0, py: 0, pfacing: 0, facing: 0, move: { name: 'idle', t: 0, dur: 1, hitAt: [], n: 0 }, speed: 0, dashes: 2, charge: 0, emberOut: 0, invuln: 0, hp: 1, maxHp: 1 }, fire = new THREE.Color('#ffa05a');
let world: WorldView, clock = 1; const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.3, 8, 24), new THREE.MeshStandardMaterial({ color: '#e8dfd0', emissive: '#ff8a2a', emissiveIntensity: 0.2 })); engine.scene.add(man);
function load(seed: number, index: number) {
  const room: Room = generateRoom(seed, index); if (q.has('slick')) { const h = [{ def: 'slick', x: room.entry.x - 3, z: room.entry.z - 1, r: 1.9, seed: 1 }]; Object.assign(room, { hazards: h }); }
  const t0 = performance.now(); env.build(room); const ms = Math.round(performance.now() - t0); physics.clear(); physics.setRoom(room); engine.setMoon(room.moon.x, room.moon.z, room.moon.r);
  world = { time: 0, hero, actors: [], room, projectiles: [], telegraphs: [], zones: [], pickups: [], phase: 'fight', offers: [], kills: 0, runTime: 0, heat: 0 } as unknown as WorldView; hero.x = num('x', room.moon.x); hero.z = num('z', room.moon.z);
  const n = new Map<string, number>(); engine.scene.traverse(x => { const m = x as THREE.InstancedMesh; if (m.isMesh && m.visible) { const k = m.name || m.type, c = m.geometry.drawRange.count; n.set(k, (n.get(k) ?? 0) + (Number.isFinite(c) ? c : m.geometry.index?.count ?? 0) / 3 * (m.isInstancedMesh ? m.count : 1)); } });
  return { ms, tris: Object.fromEntries([...n].map(([k, v]) => [k, Math.round(v)])), moon: room.moon, door: room.doors[0], entry: room.entry, pillars: room.pillars.length };
}
const say = (ev: SimEvent) => { env.onEvent(ev, world); vfx.onEvent(ev, world); };
function frame(dt: number) { clock += dt; world.time = clock; man.position.set(hero.x, 0.95, hero.z); physics.syncActors(world); physics.step(dt); env.update(world, dt, clock); vfx.update(world, 1, dt, clock); engine.follow(hero.x, hero.z, dt, true); engine.heroLight(hero.x + 1.4, 2.9, hero.z + 1.4, fire, num('fire', 1)); }
function go(o: { x?: number; z?: number; zoom?: number; t?: number; steps?: number } = {}) { hero.x = hero.px = o.x ?? hero.x; hero.z = hero.pz = o.z ?? hero.z; engine.zoom(o.zoom ?? 0.88); const n = o.steps ?? 1; for (let i = 0; i < n; i++) frame((o.t ?? 0.02) / n); engine.render(0.02, clock); return { calls: engine.stats.calls, tris: engine.stats.tris }; }
const cam = q.get('cam')?.split(',').map(Number); if (cam) { const c = engine.camera, up = c.updateMatrixWorld.bind(c); c.updateMatrixWorld = f => { c.position.set(cam[0]!, cam[1]!, cam[2]!); c.up.set(0, 1, 0); c.lookAt(cam[3]!, cam[4]!, cam[5]!); up(f); }; }
console.log(JSON.stringify(load(num('seed', 7), num('index', 6)))); go();
Object.assign(window, { engine, env, load, go, say, get room() { return world.room; }, lightUp: () => { for (const p of world.room.props) if (p.def === 'brazier' && !p.lit) { p.lit = true; say({ e: 'ignite', id: p.id, x: p.x, z: p.z }); } }, breakAll: (n = 99) => { for (const p of world.room.props) if (!p.broken && p.def !== 'brazier' && n-- > 0) { p.broken = true; say({ e: 'propBreak', id: p.id, def: p.def, x: p.x, z: p.z, nx: 0.7, nz: -0.7, force: 6 }); } }, ready: true });
if (q.has('live')) { let last = performance.now(); const loop = (t: number) => { const dt = Math.min(0.05, (t - last) / 1000); last = t; frame(dt); engine.render(dt, clock); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
