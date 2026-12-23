// Hub looks only. ?x=&z= where the camera looks, &zoom=, &story=json, &speak=pip, &q=low. window.film(secs) steps the clock, look([x,y,z,tx,ty,tz], fov) frees the camera.
import * as THREE from 'three';
import { createEngine } from '../src/view/engine.ts';
import { createMaterials } from '../src/view/materials.ts';
import { createVfx } from '../src/view/vfx.ts';
import { createPhysics } from '../src/view/physics.ts';
import { createEnv } from '../src/view/env/env.ts';
import { createCharacter } from '../src/view/characters/index.ts';
import { createScene } from '../src/ui/hub/scene.ts';
import { createHubWorld } from '../src/ui/hub/world.ts';
import { readStory } from '../src/story/index.ts';
import type { ViewCtx, Quality } from '../src/view/contracts.ts';
const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? +q.get(k)! : d);
const engine = createEngine(document.getElementById('c') as HTMLCanvasElement), mats = createMaterials(engine), physics = await createPhysics(), vfx = createVfx(engine), ctx: ViewCtx = { engine, mats, physics, vfx };
if (q.has('q')) engine.setQuality(q.get('q') as Quality);
const story = readStory(JSON.parse(q.get('story') ?? '{}')), w = createHubWorld({ seams: 3, weapon: story.pick.weapon }), env = createEnv(ctx), scene = createScene(ctx), hero = createCharacter('hero', 1, ctx), fire = new THREE.Color('#ffa05a'), P = new THREE.Vector3(); engine.scene.add(hero.root);
env.build(w.room); physics.setRoom(w.room); engine.setMoon(w.room.moon.x, w.room.moon.z, w.room.moon.r); scene.show(true); scene.dress(story); w.stand(num('hx', 1.2), num('hz', 1.6), num('hf', -2.4));
let cam: number[] | null = null; { const c = engine.camera, up = c.updateMatrixWorld.bind(c); c.updateMatrixWorld = f => { if (cam) { c.position.set(cam[0]!, cam[1]!, cam[2]!); c.up.set(0, 1, 0); c.lookAt(cam[3]!, cam[4]!, cam[5]!); } up(f); }; }
/** Free camera: position, target, lens. Nothing gives the game's own camera back. */
const look = (c: number[] | null, fov = 30) => { cam = c; engine.camera.near = c ? 0.4 : 3; engine.camera.fov = fov; engine.camera.updateProjectionMatrix(); }; let speak: string | null = q.get('speak');
engine.zoom(num('zoom', 0.88)); engine.follow(num('x', 0), num('z', 0), 0, true); let time = num('t', 0);
const film = (secs: number, dt = 1 / 30) => { for (let i = 0, n = Math.max(1, Math.round(secs / dt)); i < n; i++) { time += dt; env.update(w, dt, time); hero.update(w.hero, w, 1, dt, time); scene.update({ hx: w.hero.x, hz: w.hero.z, dt, t: time, voice: speak ? Math.max(0, Math.sin(time * 14)) : 0 }, speak as 'pip' | null); vfx.update(w, 1, dt, time); hero.point('chest', P); engine.heroLight(P.x + 1.4, 2.6, P.z + 1.4, fire, 1); engine.follow(num('x', 0), num('z', 0), dt); } for (let i = 0; i < 4; i++) engine.render(dt, time + i * 0.01); };
Object.assign(window, { say: (s: string | null) => { speak = s; }, look, film, scene, w, engine, env, THREE, ready: true }); film(1);
