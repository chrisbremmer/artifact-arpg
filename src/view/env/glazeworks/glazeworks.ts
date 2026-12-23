// The Glazeworks: tiled halls where colour was made, and still leaks. Builds a Room, animates it, breaks it.
import * as THREE from 'three';
import { Rng, hash2 } from '../../../core/rng.ts';
import type { Room } from '../../../sim/types.ts';
import type { EnvView, LightHandle, ViewCtx } from '../../contracts.ts';
import { goldMaterial, stillCeramic } from '../../materials.ts';
import { createDoor, type DoorView } from '../doors.ts';
import { Flames, drops, swaying } from '../dressing.ts';
import { createFader, type Ghosted } from '../fade.ts';
import { Geo, castLow, mul, noise } from '../geo.ts';
import { layout, type Layout } from '../layout.ts';
import { ghost } from '../mats.ts';
import { PropField, coals } from '../props.ts';
import { findCentre, findGutter, grate, gutterEdges, tiles, wheel, GUT } from './floor.ts';
import { disc, liquidMat, pool, tileMat } from './glaze.ts';
import { HUES, MOOD, hueOf } from './palette.ts';
import { works } from './props.ts';
import { findWells, furnish, onWell, tanks, well, type Works } from './works.ts';
import { farWalls, nearEdges, pillar, type Sets } from './walls.ts';

/** Static geometry is cut into squares this wide, so the camera and each shadow view skip what they cannot see. */
const CELL = 9, CHIP: Partial<Record<string, string>> = { crate: '#6a5648', shelf: '#6a5648' };
/** Copper: the gold shader with colour per vertex, for tarnish. */
function copperMat(): THREE.MeshStandardMaterial { const m = goldMaterial(); m.color.set(1, 1, 1); m.vertexColors = true; m.roughness = 0.54; m.envMapIntensity = 0.9; return m; }
/** The pool as one smooth shape round the water tiles: about metres to its shore, positive inside. */
export function poolShape(L: Layout): { inside: (x: number, z: number) => number; box: [number, number, number, number]; mid: { x: number; z: number } } | null {
  const { room } = L, cells: [number, number][] = []; for (let j = 0; j < room.d; j++) for (let i = 0; i < room.w; i++) if (room.grid[j * room.w + i] === 2) cells.push([room.ox + i + 0.5, room.oz + j + 0.5]); if (cells.length < 4) return null;
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, mx = 0, mz = 0; for (const [x, z] of cells) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); mx += x / cells.length; mz += z / cells.length; }
  const S = 0.85, norm = 1 / (Math.PI * S * S), inside = (x: number, z: number) => { let f = 0; for (const [a, b] of cells) { const d = (a - x) * (a - x) + (b - z) * (b - z); if (d < 7) f += Math.exp(-d / (S * S)); } f *= norm; const lim = Math.min(0.995, Math.max(0.005, f)); return Math.log(lim / (1 - lim)) * 0.27 + 0.05 * noise(x * 1.1, z * 1.1, 4); };
  return { inside, box: [x0 - 1.2, z0 - 1.2, x1 + 1.2, z1 + 1.2], mid: { x: mx, z: mz } };
}
interface Ghosts { tile: Ghosted; clay: Ghosted; copper: Ghosted }

export function createGlazeworks(ctx: ViewCtx): EnvView {
  const root = new THREE.Group(), stat = new THREE.Group(); root.name = 'glazeworks'; ctx.engine.scene.add(root);
  const time = { value: 0 }, { engine, vfx, physics } = ctx, M = { floor: tileMat(true), tile: tileMat(false), clay: stillCeramic({ seed: 1 }), copper: copperMat(), liquid: liquidMat(), props: stillCeramic({ seed: 3 }), hang: swaying(stillCeramic({ seed: 5 }), time), glow: stillCeramic({ seed: 6 }) };
  M.glow.u.fire.value.set('#ff8a30').multiplyScalar(1.5);
  const field = new PropField(M.props, works()), flames = new Flames(time), coalGeo = (() => { const g = new Geo(); coals(g, new Rng(4), 1); return g.build(); })(), fader = createFader(engine);
  const ghosts: Ghosts[] = [], ghostly = (i: number): Ghosts => (ghosts[i] ??= { tile: ghost(tileMat(false)), clay: ghost(stillCeramic({ seed: 1 })), copper: ghost(copperMat()) });
  { // Hidden, but compiled with everything else before play.
    const spare = new THREE.Group(), g = new Geo(); g.v(0, 0, 0, 0, 1, 0, [0, 0, 0]); const b = g.build(); b.setAttribute('aSway', new THREE.Float32BufferAttribute(2, 2)); spare.visible = false; const q = ghostly(0);
    for (const m of [M.floor, M.tile, M.clay, M.copper, M.liquid, M.hang, q.tile.mat, q.clay.mat, q.copper.mat]) { const o = new THREE.Mesh(b, m); o.receiveShadow = true; spare.add(o); } root.add(spare);
  }
  root.add(stat, field.mesh, field.group, flames.mesh);
  let doors: DoorView[] = [], lamps: LightHandle[] = [], fires: { x: number; y: number; z: number; grow: number; t: number }[] = [], steam: { x: number; y: number; z: number; t: number }[] = [], chipT = 0;
  const mesh = (g: Geo, m: THREE.Material, cast: boolean, name: string, sway?: number[], cell = CELL) => {
    if (!g.count) return; const aSway = sway && new THREE.Float32BufferAttribute(sway, 2);
    for (const b of g.chunks(cell, cast)) { if (aSway) b.setAttribute('aSway', aSway); const o = new THREE.Mesh(b, m); if (cast) castLow(o); o.receiveShadow = true; o.name = name; o.matrixAutoUpdate = false; stat.add(o); }
  };
  function ignite(x: number, z: number, instant = false) {
    const o = new THREE.Mesh(coalGeo, M.glow); o.position.set(x, 0.012, z); o.name = 'coals'; stat.add(o); fires.push({ x, y: 0.88, z, grow: instant ? 1 : 0, t: 0 });
    lamps.push(engine.addLight({ x, y: 1.55, z, color: '#ff8a34', intensity: 26, radius: 8.5, flicker: 0.16 }));
    if (!instant) { vfx.burst('ember', x, 1, z, { count: 34, speed: 3, ny: 1 }); vfx.burst('smoke', x, 1.1, z, { count: 5 }); engine.light(x, 1.6, z, '#ffc070', 60, 9, 0.35); }
  }
  function build(room: Room) {
    for (const d of doors) d.dispose(); for (const l of lamps) l.remove(); doors = []; lamps = []; fires = []; steam = []; flames.clear(); fader.clear();
    for (const o of [...stat.children] as THREE.Mesh[]) if (o.isMesh && o.geometry !== coalGeo) o.geometry.dispose(); stat.clear();
    const L = layout(room), wells = findWells(room); L.runs = L.runs.filter(q => !wells.some(w => onWell(w, q))); const seed = room.seed, hue = hueOf(hash2(seed, 3)), P = poolShape(L), pick = hash2(seed, 17) % 5, slicks = (room.hazards ?? []).filter(h => h.def === 'slick');
    const centre = findCentre(L, (x, z, m) => (P ? P.inside(x, z) > -m : false) || slicks.some(h => Math.hypot(h.x - x, h.z - z) < h.r * 1.1 + m), wells);
    const W: Works = { tile: new Geo(), clay: new Geo(), copper: new Geo(), liquid: new Geo(), hang: new Geo(), sway: [], glow: new Geo(), lamps: [], steam: [], decor: [], drips: [] }, low: Works = { ...W, tile: new Geo(), clay: new Geo(), copper: new Geo(), liquid: new Geo() }, floor = new Geo(), flat = new Geo(), trim = new Geo();
    const slickAt = (s: { x: number; z: number; r: number }, i: number) => (x: number, z: number) => { const dx = x - s.x, dz = z - s.z, l = Math.hypot(dx, dz) || 1e-4; return s.r * (1 + 0.1 * noise(dx / l * 1.6, dz / l * 1.6, i * 7 + 2)) - l; };
    const wet = (x: number, z: number) => { let d = P ? P.inside(x, z) : -9; slicks.forEach((s, i) => { d = Math.max(d, slickAt(s, i)(x, z)); }); return d; };
    const G = findGutter(L, P?.mid ?? null, centre, P ? P.inside : () => -1), bays = farWalls(W, L, seed, hue, G);
    nearEdges(low, L, seed, hue); tiles(floor, { L, seed, hue, centre, gutter: G?.gutter ?? null, wet });
    if (centre) { if (pick < 3) wheel(flat, trim, centre, seed); else { grate(flat, trim, centre, seed); disc(W.liquid, centre.x, -0.048, centre.z, centre.r * 0.96, mul(hue.base, 0.55), { glow: 0.4, vein: 0.6 }); } }
    if (P) pool(W.liquid, P.box, P.inside, hue.base, { flow: 1 });
    slicks.forEach((s, i) => pool(W.liquid, [s.x - s.r * 1.2, s.z - s.r * 1.2, s.x + s.r * 1.2, s.z + s.r * 1.2], (x, z) => Math.min(slickAt(s, i)(x, z), P ? 0.04 - P.inside(x, z) : 9), HUES[s.seed % 3]!.base, { step: 0.2, y: 0.013, lip: 0.014, flow: 0.5, vein: 1.4 }));
    if (G) { gutterEdges(trim, floor, G.gutter); const q = G.gutter, a = q.ax === 'x', n = Math.ceil((q.to - q.from) / 0.3), row = (u: number) => [-1, -0.45, 0.45, 1].map(v => W.liquid.v(a ? u : q.at + v * GUT, Math.abs(v) === 1 ? -0.012 : -0.02, a ? q.at + v * GUT : u, a ? 0 : -v * 0.2, 1, a ? -v * 0.2 : 0, hue.base, Math.abs(v) === 1 ? 0.1 : 0.4, 5, 1.2, 0.8)); let was = row(q.from); for (let i = 1; i <= n; i++) { const now = row(q.from + (q.to - q.from) * i / n); for (let k = 0; k < 3; k++) if (a) W.liquid.quad(was[k]!, was[k + 1]!, now[k + 1]!, now[k]!); else W.liquid.quad(was[k]!, now[k]!, now[k + 1]!, was[k + 1]!); was = now; } }
    room.pillars.forEach((p, i) => {
      const s: Sets = { tile: new Geo(), clay: new Geo(), copper: new Geo() }, top = pillar(s, p, seed, hue, (hash2(seed, 29) + (hash2(seed, 31) % 3 ? 0 : i)) % 2 ? 'pipe' : 'drum'), h = ghostly(i);
      fader.add(p, top, (['tile', 'clay', 'copper'] as const).filter(k => s[k].count).map(k => { const o = new THREE.Mesh(s[k].build(true), M[k]); castLow(o); o.receiveShadow = true; o.name = 'pillar'; stat.add(o); return { mesh: o, solid: M[k], ghost: h[k] }; }));
    });
    furnish(L, bays, seed, hue, W); wells.forEach((w, i) => well(W, w, seed + i, HUES[(HUES.indexOf(hue) + 1 + i) % 3]!)); tanks(low, L, seed, hue);
    const stone = new Geo(); for (const d of room.doors) doors.push(createDoor(ctx, d, stat, stone, seed)); W.tile.add(stone, [1.25, 1.05, 1.5]);
    mesh(floor, M.floor, false, 'floor', undefined, 14); mesh(flat, M.clay, false, 'centre', undefined, 99); mesh(trim, M.copper, false, 'trim', undefined, 99); mesh(W.liquid, M.liquid, false, 'liquid', undefined, 14);
    mesh(W.tile, M.tile, true, 'wall'); mesh(W.clay, M.clay, true, 'runs'); mesh(W.copper, M.copper, true, 'copper'); mesh(W.hang, M.hang, true, 'hanging', W.sway); mesh(W.glow, M.glow, false, 'lanterns', undefined, 99);
    mesh(low.tile, M.tile, false, 'edge'); mesh(low.clay, M.clay, false, 'tanks', undefined, 12); mesh(low.copper, M.copper, false, 'hoops', undefined, 12); mesh(low.liquid, M.liquid, false, 'tank glaze', undefined, 14);
    if (W.drips.length) stat.add(...drops(W.drips, time)); field.build(room, W.decor);
    for (const l of W.lamps) lamps.push(engine.addLight({ ...l, color: '#ff9446', intensity: 9, radius: 5.5, flicker: 0.07 })); W.steam.forEach((s, i) => steam.push({ ...s, t: 1 + i * 1.7 }));
    for (const p of room.props) if (p.def === 'brazier' && p.lit) ignite(p.x, p.z, true);
    stat.traverse(o => { o.updateMatrix(); });
  }
  return {
    mood: MOOD, build,
    update(world, dt, t) {
      time.value = t; chipT = Math.max(0, chipT - dt); fader.update(world, dt); field.update(t); for (const d of doors) d.update(dt, t);
      for (let i = 0; i < fires.length; i++) { const f = fires[i]!; f.grow = Math.min(1, f.grow + dt * 2.2); flames.set(i, f.x, f.y, f.z, 1.05 * (0.35 + 0.65 * f.grow) * (0.94 + 0.06 * Math.sin(t * 7 + i * 2))); f.t -= dt; if (f.t < 0) { f.t = 0.22; vfx.burst('ember', f.x, f.y + 0.2, f.z, { count: 1, ny: 1, speed: 0.8, scale: 0.8 }); } }
      for (const s of steam) { s.t -= dt; if (s.t < 0) { const on = (t * 0.23 + s.x) % 1 < 0.3; s.t = on ? 0.12 : 0.6; if (on) vfx.burst('smoke', s.x, s.y, s.z, { count: 1, ny: 0.6, speed: 0.9, scale: 0.55, color: '#8f86b0' }); } } // a joint that hisses, then holds its breath
    },
    onEvent(ev, world) {
      if (ev.e === 'propHit') { field.hit(ev.id, ev.nx, ev.nz); vfx.burst('chip', ev.x, 0.6, ev.z, { nx: ev.nx, nz: ev.nz, count: 4, scale: 0.7, color: '#c0a28c' }); }
      else if (ev.e === 'propBreak') {
        field.shatter(ev.id, ev.nx, ev.nz, ev.force, physics, (mass, sp, x, y, z) => { if (chipT <= 0 && sp > 2) { chipT = 0.05; vfx.burst(mass > 1 ? 'dust' : 'chip', x, y, z, { count: 2, scale: 0.6 }); } });
        const big = ev.def === 'jarL' || ev.def === 'urn' || ev.def === 'column' || ev.def === 'shelf', wetc = ev.def === 'urn' || ev.def === 'crate', tint = wetc ? '#' + new THREE.Color().setRGB(...HUES[(world.room.props.find(p => p.id === ev.id)?.seed ?? 0) % 3]!.base).getHexString() : undefined;
        vfx.burst('dust', ev.x, 0.35, ev.z, { nx: ev.nx, nz: ev.nz, count: big ? 12 : 6, scale: big ? 1.4 : 0.9, ...(ev.def === 'crate' && tint ? { color: tint } : {}) }); vfx.burst('chip', ev.x, big ? 0.7 : 0.35, ev.z, { nx: ev.nx, nz: ev.nz, count: big ? 18 : 10, color: CHIP[ev.def] ?? '#c0a28c', speed: 4 });
        if (ev.def === 'urn' && tint) vfx.burst('slip', ev.x, 0.5, ev.z, { nx: ev.nx, nz: ev.nz, count: 16, color: tint, speed: 3.5 });
      } else if (ev.e === 'ignite') { const p = world.room.props.find(q => q.id === ev.id); if (p?.def === 'brazier' && !fires.some(f => f.x === p.x && f.z === p.z)) ignite(p.x, p.z); }
    },
    propMesh: p => field.copy(p.id),
  };
}
