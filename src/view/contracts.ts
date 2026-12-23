// CONTRACT between the presentation modules. game.ts creates them, in this order, and calls them once per frame:
//   physics.step -> env.update -> each CharacterView.update -> vfx.update -> engine.render
import type * as THREE from 'three';
import type { Actor, GlazeId, Prop, Room, SimEvent, WorldView } from '../sim/types.ts';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';

/** src/view/engine.ts */
export interface Engine {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  /** Follow target, lead and screen shake. dir is the world direction of the kick. */
  follow(x: number, z: number, dt: number, snap?: boolean): void;
  kick(nx: number, nz: number, amount: number): void;     // directional, decays in ~120 ms
  shake(amount: number): void;                            // trauma 0..1
  punch(amount: number): void;                            // brief zoom-in
  /** Screen effects, 0..1, eased by the engine. */
  fx: { hurt: number; lowHp: number; death: number; flash: number; slow: number };
  /** Hero fire: the shadow-casting key light. level 0..1. */
  heroLight(x: number, y: number, z: number, color: THREE.Color, level: number): void;
  /** Transient light from a fixed pool (no shader recompiles). Brightest near the camera focus win. */
  light(x: number, y: number, z: number, color: THREE.ColorRepresentation, intensity: number, radius: number, life: number): void;
  /** Persistent light from the same pool. Returns a handle that can be moved and removed. */
  addLight(l: { x: number; y: number; z: number; color: THREE.ColorRepresentation; intensity: number; radius: number; flicker?: number }): LightHandle;
  /** Mouse position (client px) to the ground plane y=0. */
  pick(clientX: number, clientY: number, out: { x: number; z: number }): void;
  project(x: number, y: number, z: number, out: { x: number; y: number }): void;
  setQuality(q: Quality): void; quality: Quality;
  resize(): void;
  render(dt: number, time: number): void;
  stats: { cpuMs: number; gpuMs: number; fps: number; calls: number; tris: number };
}
/** The light and air of a biome. Only uniforms change, so switching compiles nothing. */
export interface Mood {
  /** Light through the roof holes, and the fill from above and below. */
  moon: string; moonK: number; sky: string; ground: string; fill: number;
  /** Light the mist gives off by itself, linear rgb. */
  mist: [number, number, number];
  /** What the final grade does to shadows: multiply, then add. */
  shade: [number, number, number]; lift: [number, number, number];
  /** Fill light on smoke, dust and clay. */
  air: string;
  /** No puddles: the floor stays matt and the reflection pass is skipped. */
  dry: boolean;
}
export const BREAKAGE: Mood = { moon: '#8fb4ff', moonK: 3.4, sky: '#36527c', ground: '#1a1820', fill: 0.95, mist: [0.03, 0.05, 0.09], shade: [0.86, 1, 1.14], lift: [0.0008, 0.0022, 0.005], air: '#33415f', dry: false };
export interface LightHandle { x: number; y: number; z: number; intensity: number; remove(): void }

/** src/view/materials.ts: the only place materials are defined, so everything shares one look. */
export interface Materials {
  /** Fired clay / glaze for baked models. Reads vertex attributes: color (albedo), aSurf (x AO, y roughness, z glaze mask 0..1, w emissive/inner-fire mask). */
  ceramic(opts?: CeramicOpts): CeramicMaterial;
  stone: THREE.Material; gold: THREE.Material;
}
export interface CeramicOpts { instanced?: boolean; seed?: number }
/** Uniforms every ceramic object may drive. */
export type CeramicMaterial = THREE.MeshPhysicalMaterial & { u: {
  flash: { value: number };          // 0..1 white-hot hit flash
  crack: { value: number };          // 0..1 how far fire-lit cracks have opened
  seams: { value: number };          // 0..1 how much of the crack network is mended in gold
  fire: { value: THREE.Color };      // inner fire colour * intensity, shines through cracks and aSurf.w
  glaze: { value: THREE.Color }; glazeAmt: { value: number };   // boon glaze poured over the body, from the top down
  dissolve: { value: number };       // 0..1, for arrivals: rises out of dust
  wet: { value: number };
} };

/** src/view/physics.ts: Rapier, cosmetic only. Never feeds back into the simulation. */
export interface Physics {
  /** Static floor and walls for the room, plus moving capsules for actors so debris reacts to them. */
  setRoom(room: Room): void;
  syncActors(world: WorldView): void;
  /** Rigid piece that uses `mesh`. Sleeping pieces are cheap; oldest are recycled past the cap. */
  body(mesh: THREE.Object3D, o: { shape: 'box' | 'ball' | 'capsule' | 'hull'; size: [number, number, number]; points?: Float32Array; mass: number; vel: [number, number, number]; spin: [number, number, number]; life?: number; bounce?: number; onHit?: (speed: number, x: number, y: number, z: number) => void }): BodyHandle;
  joint(a: BodyHandle, b: BodyHandle, anchor: [number, number, number], limits?: number): void;
  /** Push loose pieces: explosions, dashes, slams. */
  impulse(x: number, y: number, z: number, r: number, strength: number, dir?: [number, number]): void;
  step(dt: number): void; clear(): void;
  /** Called when any piece lands or is knocked, with its largest side in metres. A few times a second at most per piece. */
  onContact?: (speed: number, x: number, y: number, z: number, size: number) => void;
  count(): number;
}
export interface BodyHandle { alive: boolean; remove(): void }

/** src/view/characters/*.ts */
export interface CharacterView {
  /** Outlined, and seen through whatever stands in front. Only the hero has it. */
  traced?: boolean;
  root: THREE.Object3D;
  /** alpha interpolates px/pz -> x/z. */
  update(a: Actor, world: WorldView, alpha: number, dt: number, time: number): void;
  /** Break apart into physics pieces. The view hides the body; pieces stay. */
  shatter(nx: number, nz: number, force: number): void;
  /** World position of a named point: 'weaponTip', 'weaponBase', 'chest', 'head', 'hand'. */
  point(name: string, out: THREE.Vector3): THREE.Vector3;
  dispose(): void;
}
export type CharacterFactory = (def: string, seed: number, ctx: ViewCtx) => CharacterView;

/** src/view/env/*.ts */
export interface EnvView {
  /** Give it to engine.setMood and vfx.setMood before build. */
  mood: Mood;
  build(room: Room): void;
  update(world: WorldView, dt: number, time: number): void;
  onEvent(ev: SimEvent, world: WorldView): void;   // propBreak -> pieces, ignite -> brazier fire, cleared -> doors
  propMesh(p: Prop): THREE.Object3D | null;
}

/** src/view/vfx.ts */
export interface Vfx {
  onEvent(ev: SimEvent, world: WorldView): void;
  /** Call for the hero every frame while a swing is active; builds the ribbon from blade base and tip. */
  trail(id: number, base: THREE.Vector3, tip: THREE.Vector3, glaze: GlazeId | null, strength: number): void;
  burst(name: BurstName, x: number, y: number, z: number, o?: { nx?: number; ny?: number; nz?: number; color?: THREE.ColorRepresentation; count?: number; scale?: number; speed?: number }): void;
  update(world: WorldView, alpha: number, dt: number, time: number): void;   // also draws telegraphs, zones, projectiles, pickups
  setMood(m: Mood): void;
  /** The steady ring at the hero's feet. */
  ring: boolean;
  clear(): void;
}
export type BurstName = 'spark' | 'chip' | 'dust' | 'ember' | 'smoke' | 'slip' | 'gold' | 'arc' | 'shock';

export interface ViewCtx { engine: Engine; mats: Materials; physics: Physics; vfx: Vfx }
export const GLAZE: Record<GlazeId, { base: string; hot: string; name: string }> = {
  oxblood: { base: '#d0281a', hot: '#ff7a3c', name: 'Oxblood' }, cobalt: { base: '#2f6bff', hot: '#9fd0ff', name: 'Cobalt' },
  tenmoku: { base: '#7a3b12', hot: '#ffa04a', name: 'Tenmoku' }, celadon: { base: '#7fd6b0', hot: '#d8fff0', name: 'Celadon' },
  ash: { base: '#cfc8bd', hot: '#ffffff', name: 'Ash' }, lustre: { base: '#ffc64a', hot: '#fff0b0', name: 'Lustre' }, raku: { base: '#ff6ad5', hot: '#28e0c8', name: 'Raku' },
};
