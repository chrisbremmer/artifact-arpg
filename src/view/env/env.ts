// The Breakage: a vaulted cistern under a mountain of discarded pottery. Builds a Room, animates it, breaks it.
import * as THREE from 'three';
import type { Room } from '../../sim/types.ts';
import type { EnvView, ViewCtx } from '../contracts.ts';
import { Geo } from './geo.ts';
import { TINTS, heaps } from './heaps.ts';
import { layout, type Layout } from './layout.ts';
import { farWalls, nearEdges, paving, pillar, type Bay } from './masonry.ts';
import { foci, seeThrough, stoneMat } from './mats.ts';

export function createEnv(ctx: ViewCtx): EnvView {
  const root = new THREE.Group(); root.name = 'env'; ctx.engine.scene.add(root);
  const M = { floor: stoneMat(true), wall: stoneMat(false), clay: ctx.mats.ceramic(), sherd: ctx.mats.ceramic({ instanced: true }), pillar: seeThrough(stoneMat(false)), mosaic: seeThrough(ctx.mats.ceramic()) };
  let L: Layout, bays: Bay[] = [];
  const mesh = (g: Geo, m: THREE.Material, cast: boolean, name: string) => { if (!g.count) return null; const o = new THREE.Mesh(g.build(), m); o.castShadow = cast; o.receiveShadow = true; o.name = name; o.matrixAutoUpdate = false; root.add(o); return o; };
  function build(room: Room) {
    root.traverse(o => { if (o !== root && (o as THREE.Mesh).isMesh && !(o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.Mesh).geometry.dispose(); if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); }); root.clear();
    L = layout(room); const seed = room.seed;
    const wall = new Geo(), near = new Geo(), floor = new Geo(), pil = new Geo(), mos = new Geo();
    bays = farWalls(wall, L, seed); nearEdges(near, L, seed); paving(floor, L, seed, null);
    for (const p of room.pillars) pillar(pil, mos, p, seed, TINTS);
    const H = heaps(L, bays, M.sherd, seed);
    mesh(wall, M.wall, true, 'wall'); mesh(near, M.wall, false, 'near'); mesh(floor, M.floor, false, 'floor'); mesh(pil, M.pillar, true, 'pillar'); mesh(mos, M.mosaic, false, 'mosaic');
    mesh(H.ground, M.clay, false, 'silt'); mesh(H.clay, M.clay, false, 'giants'); mesh(H.stone, M.wall, true, 'rubble'); for (const m of H.meshes) root.add(m);
  }
  return {
    build,
    update(world) { const h = world.hero; foci.value[0]!.set(h.x, 1, h.z, 1.9); },
    onEvent() {}, propMesh() { return null; },
  };
}
