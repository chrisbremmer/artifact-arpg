// Tall things that stand on the floor thin to a ghost while they hide the hero, a live actor or a hostile warning.
import type * as THREE from 'three';
import type { WorldView } from '../../sim/types.ts';
import type { Engine } from '../contracts.ts';

export interface Ghosted { mat: THREE.Material; fade: { value: number } }
/** One mesh of a pillar: what it normally wears, and the ghost material (mats.ts) it changes into. */
export interface FadePart { mesh: THREE.Mesh; solid: THREE.Material; ghost: Ghosted }
interface Post { x: number; z: number; r: number; top: number; fade: number; parts: FadePart[] }
export interface Fader { add(at: { x: number; z: number; r: number }, top: number, parts: FadePart[]): void; clear(): void; update(world: WorldView, dt: number): void }

export function createFader(engine: Engine): Fader {
  const posts: Post[] = [], cam = engine.camera.position;
  /** Does this pillar stand between the camera and a disc on the floor (or a body h tall)? */
  const hides = (p: Post, x: number, z: number, r: number, h: number, slack: number) => {
    const cx = cam.x - x, cz = cam.z - z, l = Math.hypot(cx, cz) || 1, dx = p.x - x, dz = p.z - z, along = (dx * cx + dz * cz) / l, side = Math.abs(dx * cz - dz * cx) / l;
    return along > 0 && side < p.r + r * 0.8 + slack && h + Math.max(0, along - p.r - r) * (cam.y - h) / l < p.top + slack;
  };
  const wanted = (p: Post, w: WorldView) => {
    const s = p.fade > 0.01 ? 0.25 : 0, h = w.hero; if (!h.dead && hides(p, h.x, h.z, h.radius, h.height * 0.35, s)) return true;
    for (const a of w.actors) if (!a.dead && hides(p, a.x, a.z, a.radius, a.height * 0.35, s)) return true;
    for (const t of w.telegraphs) { const m = t.shape === 'line' ? t.len * 0.5 : 0; if (t.hostile && hides(p, t.x + Math.sin(t.facing) * m, t.z + Math.cos(t.facing) * m, t.shape === 'line' ? t.width * 0.5 : t.r * 0.7, 0, s)) return true; }
    return false;
  };
  return {
    add(at, top, parts) { posts.push({ x: at.x, z: at.z, r: at.r, top, fade: 0, parts }); for (const q of parts) q.ghost.fade.value = 0; },
    clear() { posts.length = 0; },
    update(world, dt) {
      for (const p of posts) {
        const was = p.fade, to = wanted(p, world) ? 1 : 0; p.fade = to > was ? Math.min(1, was + dt * 8) : Math.max(0, was - dt * 3.5); if (p.fade === was) continue;
        for (const q of p.parts) { q.ghost.fade.value = p.fade; q.mesh.material = p.fade > 0 ? q.ghost.mat : q.solid; }
      }
    },
  };
}
