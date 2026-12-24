// The Long Kiln: a dragon kiln climbing through rock, broken open and still hot at the core. Builds a Room, animates it, breaks it.
import * as THREE from 'three';
import { Rng, hash2 } from '../../../core/rng.ts';
import type { Room } from '../../../sim/types.ts';
import type { EnvView, LightHandle, ViewCtx } from '../../contracts.ts';
import type { KilnEngine } from '../../engine.ts';
import { stillCeramic } from '../../materials.ts';
import { dishFor } from '../dish.ts';
import { createDoor, type DoorView } from '../doors.ts';
import { Flames, swaying } from '../dressing.ts';
import { createFader, type Ghosted } from '../fade.ts';
import { Geo, castLow, mix, mul } from '../geo.ts';
import { layout } from '../layout.ts';
import { ghost, stoneMat, wrap } from '../mats.ts';
import { PropField, coals } from '../props.ts';
import { ashfall } from './ash.ts';
import { below, hill, litter } from './below.ts';
import { ashBed, hearth, paving } from './floor.ts';
import { BRICKS, FIREBRICK, ashAt, themeFor, THEMES, tint, type Theme } from './look.ts';
import { flueColumn } from './flue.ts';
import { vault, type Mouth } from './vault.ts';
import { createVents } from './vents.ts';
import { saggarColumn, ware } from './ware.ts';

const CELL = 9, ASHEN = '#5f5b58', CHIP: Record<string, string> = { crate: '#a08a6c', shelf: '#a08a6c', plates: '#b09a7c', column: '#8a5a40' };
/** A fading column also darkens: thinned bricks in full firelight would be the brightest thing in the room. */
const dim = (g: Ghosted): Ghosted => { wrap(g.mat, 'dim', s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb *= 1. - .72 * uFade * smoothstep( .1, 1.4, vSeeY );'); }); return g; };
/** Bricks next to a fire glow cherry red. Only walls: on the floor, red is a warning. */
const hot = (m: THREE.MeshStandardMaterial, heat: { value: number }) => wrap(m, 'hot', s => { s.uniforms.uHeat = heat; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHeat;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3( 1., .2, .035 ) * uHeat * vSurf.w * vSurf.w * ( .55 + .9 * n2.a );'); });
export function createLongKiln(ctx: ViewCtx): EnvView & { /** Where the room's large feature stands, for the workbench. */ readonly stage: { x: number; z: number; dx: number; dz: number } | null } {
  const { engine, mats, vfx, physics } = ctx, root = new THREE.Group(), stat = new THREE.Group(), time = { value: 0 }; root.name = 'longkiln'; engine.scene.add(root);
  const heat = { value: 1 }, M = { wall: hot(stoneMat(false), heat), floor: stoneMat(true), ash: stillCeramic({ seed: 1, bare: true }), clay: stillCeramic({ seed: 1 }), props: stillCeramic({ seed: 3 }), core: stillCeramic({ seed: 6 }), hang: swaying(stillCeramic({ seed: 5 }), time) };
  const glow = new THREE.Color('#ff9238'); M.props.u.fire.value.copy(glow).multiplyScalar(1.6);
  const lib = ware(), field = new PropField(M.props, lib), flames = new Flames(time), flakes = ashfall((engine as KilnEngine).handheld ? 130 : 380, time), vents = createVents(), fader = createFader(engine);
  const coalGeo = (() => { const g = new Geo(); g.at(0, 0.06, 0); coals(g, new Rng(4), 1); g.pop(); return g.build(); })();
  const ghosts: { brick: Ghosted; clay: Ghosted }[] = [], ghostly = (i: number) => { if (ghosts[i]) return ghosts[i]!; const cold = stillCeramic({ seed: 4 }); cold.u.fire.value.setScalar(0); return (ghosts[i] = { brick: dim(ghost(stoneMat(false))), clay: dim(ghost(cold)) }); };
  { const spare = new THREE.Group(), g = new Geo(); g.v(0, 0, 0, 0, 1, 0, [0, 0, 0]); const b = g.build(); spare.visible = false; spare.add(new THREE.Mesh(b, ghostly(0).brick.mat), new THREE.Mesh(b, ghostly(0).clay.mat)); for (const m of spare.children) m.receiveShadow = true; root.add(spare); } // hidden, but compiled with the room
  root.add(stat, field.mesh, field.group, flames.mesh, flakes.mesh, vents.group);
  interface Fire { x: number; y: number; z: number; dx: number; dz: number; size: number; grow: number; t: number; mouth: boolean }
  let stage: Mouth | null = null, theme: Theme = THEMES[0]!, doors: DoorView[] = [], lamps: LightHandle[] = [], fires: Fire[] = [], chipT = 0;
  const mesh = (g: Geo, m: THREE.Material, cast: boolean, name: string, cell = CELL, sway?: number[]) => {
    if (!g.count) return; const aSway = sway && new THREE.Float32BufferAttribute(sway, 2);
    for (const b of g.chunks(cell, cast)) { if (aSway) b.setAttribute('aSway', aSway); const o = new THREE.Mesh(b, m); if (cast) castLow(o); o.receiveShadow = true; o.name = name; o.matrixAutoUpdate = false; stat.add(o); }
  };

  function ignite(x: number, z: number, instant = false) {
    const o = new THREE.Mesh(coalGeo, M.core); o.position.set(x, 0, z); o.name = 'coals'; o.updateMatrix(); stat.add(o); fires.push({ x, y: 0.9, z, dx: 0, dz: 0, size: 0.95, grow: instant ? 1 : 0, t: 0, mouth: false });
    lamps.push(engine.addLight({ x, y: 1.6, z, color: '#ff9240', intensity: 22, radius: 8, flicker: 0.16 }));
    if (!instant) { vfx.burst('ember', x, 1, z, { count: 34, speed: 3, ny: 1 }); vfx.burst('smoke', x, 1.1, z, { count: 5 }); engine.light(x, 1.6, z, '#ffc070', 60, 9, 0.35); }
  }
  function open(m: Mouth) {
    if (m.size > 1) { // the chamber's great fire lights half the room
      if (theme.feature === 'furnace') for (const [s, k] of [[-0.95, 1.35], [0, 1.8], [0.95, 1.4]] as const) fires.push({ x: m.x + m.dz * s, y: m.y, z: m.z + m.dx * s, dx: m.dx, dz: m.dz, size: k, grow: 1, t: 0, mouth: true });
      lamps.push(engine.addLight({ x: m.x + m.dx * 2.6, y: 1.9, z: m.z + m.dz * 2.6, color: theme.feature === 'heart' ? '#ffd08a' : theme.feature === 'slide' ? '#c3d0ea' : '#ffac58', intensity: 17 * m.size, radius: 13, flicker: theme.feature === 'slide' ? 0 : 0.07 })); return;
    }
    fires.push({ x: m.x, y: 0.12, z: m.z, dx: m.dx, dz: m.dz, size: 0.85, grow: 1, t: 0, mouth: true }); lamps.push(engine.addLight({ x: m.x + m.dx * 1.15, y: 0.95, z: m.z + m.dz * 1.15, color: '#ffa850', intensity: 15, radius: 6.5, flicker: 0.1 })); }
  function build(room: Room) {
    for (const d of doors) d.dispose(); for (const l of lamps) l.remove(); doors = []; lamps = []; fires = []; flames.clear(); fader.clear();
    for (const o of stat.children as THREE.Mesh[]) if (o.isMesh && o.geometry !== coalGeo) o.geometry.dispose(); stat.clear();
    theme = themeFor(room); (engine as KilnEngine).setMood(theme.mood); vfx.setMood(theme.mood); const L = layout(room), seed = room.seed, heart = dishFor(L), W = vault(L, theme, lib, seed), floor = new Geo(), ash = new Geo(), rock = new Geo(), low = new Geo();
    paving(floor, L, theme, seed, heart); ashBed(ash, L, theme, heart, W.mouths); if (heart) hearth(W.clay, floor, heart, theme, seed, room.hazards); below(rock, low, W.core, L, seed); hill(rock, L, seed); litter(low, W.clay, L, W.bays, seed);
    tint(W.brick, theme.clay, theme.wall, theme.lit); tint(floor, theme.earth, theme.ground, 0.42); tint(low, theme.clay, theme.wall * 0.6);
    room.pillars.forEach((p, i) => {
      const g = new Geo(), inside = new Geo(), saggars = theme.pillar === 'saggars', r = new Rng(hash2(seed, i + 500)); if (saggars) saggarColumn(g, p, r); else { flueColumn(g, inside, p, r); tint(g, theme.clay, theme.wall, theme.lit); }
      const solid = saggars ? M.clay : M.wall, s = castLow(new THREE.Mesh(g.build(true), solid)); s.receiveShadow = true; s.name = 'pillar'; stat.add(s); const G = ghostly(i); const parts = [{ mesh: s, solid: solid as THREE.Material, ghost: saggars ? G.clay : G.brick }];
      if (inside.count) { const fire = new THREE.Mesh(inside.build(), M.core); fire.receiveShadow = true; fire.name = 'flue'; stat.add(fire); parts.push({ mesh: fire, solid: M.core, ghost: G.clay }); } // its fire goes out with it
      fader.add(p, s.geometry.boundingBox!.max.y, parts);
    });
    for (const d of room.doors) { // the shared door, its tunnel rebuilt in this kiln's brick
      const g = new Geo(), r = new Rng(hash2(seed, 77)); doors.push(createDoor(ctx, d, stat, g, seed)); const c = g.c.a;
      for (let i = 0, col = BRICKS[0]!; i < g.count; i++) { if (i % 56 === 0) col = mix(r.pick(BRICKS), r.pick(FIREBRICK), 0.35); const k = (c[i * 3]! + c[i * 3 + 1]! + c[i * 3 + 2]!) / 3 / 0.115, q = mul(col, k); c.set(q, i * 3); } W.brick.add(g);
    }
    mesh(W.brick, M.wall, true, 'vault'); mesh(low, M.wall, false, 'below'); mesh(rock, M.wall, false, 'rock', 14); mesh(floor, M.floor, false, 'floor', 14); mesh(ash, M.ash, false, 'ash', 22); mesh(W.clay, M.clay, true, 'ironwork'); mesh(W.core, M.core, false, 'core', 99); mesh(W.hang, M.hang, true, 'hanging', CELL, W.sway);
    field.build(room, W.decor); vents.build(room); for (const m of W.mouths) open(m); stage = W.stage; for (const p of room.props) if (p.def === 'brazier' && p.lit) ignite(p.x, p.z, true);
    flakes.shaft.set(room.moon.x, room.moon.z, room.moon.r); flakes.sky.set(theme.mood.moon); stat.traverse(o => { o.updateMatrix(); });
  }
  const puff = (x: number, z: number, count: number, scale: number) => { const k = ashAt(x, z, theme); if (k > 0.35) vfx.burst('dust', x, 0.08, z, { count: Math.max(1, Math.round(count * k)), scale: scale * (0.5 + 0.5 * k), color: ASHEN }); };
  return {
    get mood() { return theme.mood; }, get stage() { return stage; }, build,
    update(world, dt, t) {
      time.value = t; chipT = Math.max(0, chipT - dt); fader.update(world, dt); field.update(t); vents.update(world, dt, t); for (const d of doors) d.update(dt, t);
      const h = world.hero; flakes.at.set(h.x, 0, h.z); flakes.fire.set(h.x, 1.4, h.z, h.dead ? 0 : 1); M.core.u.fire.value.copy(glow).multiplyScalar(3.1 * (1 + 0.1 * Math.sin(t * 1.7) + 0.05 * Math.sin(t * 7.3))); heat.value = 1.1 + 0.25 * Math.sin(t * 1.7); // the whole kiln draws one breath
      for (let i = 0; i < fires.length; i++) { const f = fires[i]!; f.grow = Math.min(1, f.grow + dt * 2.2); flames.set(i, f.x, f.y, f.z, f.size * (0.35 + 0.65 * f.grow) * (0.94 + 0.06 * Math.sin(t * 7 + i * 2))); f.t -= dt; if (f.t < 0) { f.t = f.mouth ? 0.5 : 0.24; vfx.burst('ember', f.x + f.dx * 0.6, f.y + (f.mouth ? 0.5 : 0.2), f.z + f.dz * 0.6, { count: 1, nx: f.dx, nz: f.dz, ny: 1, speed: 0.9, scale: 0.7 }); } }
    },
    onEvent(ev, world) {
      if (ev.e === 'propHit') { field.hit(ev.id, ev.nx, ev.nz); vfx.burst('chip', ev.x, 0.6, ev.z, { nx: ev.nx, nz: ev.nz, count: 4, scale: 0.7, color: '#b08a68' }); }
      else if (ev.e === 'propBreak') {
        field.shatter(ev.id, ev.nx, ev.nz, ev.force, physics, (mass, sp, x, y, z) => { if (chipT <= 0 && sp > 2) { chipT = 0.05; vfx.burst(mass > 1 ? 'dust' : 'chip', x, y, z, { count: 2, scale: 0.6 }); } });
        const big = ev.def === 'jarL' || ev.def === 'urn' || ev.def === 'column' || ev.def === 'shelf'; vfx.burst('dust', ev.x, 0.35, ev.z, { nx: ev.nx, nz: ev.nz, count: big ? 12 : 6, scale: big ? 1.4 : 0.9, color: ASHEN }); vfx.burst('chip', ev.x, big ? 0.7 : 0.35, ev.z, { nx: ev.nx, nz: ev.nz, count: big ? 18 : 10, color: CHIP[ev.def] ?? '#a8704c', speed: 4 });
      } else if (ev.e === 'ignite') { const p = world.room.props.find(q => q.id === ev.id); if (p?.def === 'brazier' && !fires.some(f => f.x === p.x && f.z === p.z)) ignite(p.x, p.z); }
      else if (ev.e === 'dash') { puff(ev.x, ev.z, 5, 0.9); puff(ev.x + ev.nx * 1.6, ev.z + ev.nz * 1.6, 3, 0.7); } else if (ev.e === 'slam') puff(ev.x, ev.z, 12, 1.4); else if (ev.e === 'step') { if (ev.heavy) puff(ev.x, ev.z, 2, 0.6); }
    },
    propMesh: p => field.copy(p.id),
  };
}
