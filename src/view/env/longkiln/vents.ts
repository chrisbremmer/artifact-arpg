// Vents: clay grates in the floor. The simulation decides when they breathe (VENT in things.ts) and the shared effects draw the fire; this is the grate, and the shaft under it heating up first.
import * as THREE from 'three';
import { Rng } from '../../../core/rng.ts';
import { VENT } from '../../../sim/things.ts';
import type { Room, WorldView } from '../../../sim/types.ts';
import { stillCeramic } from '../../materials.ts';
import { Geo, block, mix, mul, slab, tube, vec, type P2 } from '../geo.ts';
import { ASH, DARK, FIREBRICK, IRON, SOOT } from './look.ts';

/** Unit grate, one metre in radius: a ring of fire-brick round seven thick bars over a shaft. */
function grate(): THREE.BufferGeometry {
  const g = new Geo(), r = new Rng(88), N = 14, rim: number[] = [];
  for (let k = 0; k < N; k++) { const a0 = k / N * 6.2832 + 0.012, a1 = (k + 1) / N * 6.2832 - 0.012, p: P2[] = [[0.76, a0], [1, a0], [1, (a0 + a1) / 2], [1, a1], [0.76, a1]].map(([q, a]): P2 => [Math.cos(a!) * q!, Math.sin(a!) * q!]); slab(g, p, mix(mul(r.pick(FIREBRICK), r.range(0.6, 0.85)), ASH, 0.2), { top: 0.018 + r.range(0, 0.008), depth: 0.12, bevel: 0.03, rough: 0.8 }); }
  for (let k = -3; k <= 3; k++) { const x = k * 0.2, l = Math.sqrt(0.76 * 0.76 - x * x); g.at(x, 0, 0); block(g, r, 0.105, 0.07, l * 2, mul(IRON, 1.3), { bevel: 0.022, rough: 0.55, wear: 1.3 }); g.pop(); }
  for (const z of [-0.32, 0.32]) tube(g, [vec(-0.68, -0.02, z), vec(0.68, -0.02, z)], () => 0.03, 6, IRON, { rough: 0.55 });
  const m = g.v(0, -0.05, 0, 0, 1, 0, DARK, 1, 0.9, 0, 1); for (let k = 0; k < 20; k++) rim.push(g.v(Math.cos(k / 20 * 6.2832) * 0.78, -0.05, Math.sin(k / 20 * 6.2832) * 0.78, 0, 1, 0, SOOT, 1, 0.9, 0, 0.5)); for (let k = 0; k < 20; k++) g.tri(m, rim[(k + 1) % 20]!, rim[k]!);
  return g.build();
}
export interface Vents { group: THREE.Group; build(room: Room): void; update(w: WorldView, dt: number, t: number): void }
export function createVents(): Vents {
  const group = new THREE.Group(), geo = grate(), hot = new THREE.Color('#ff8a30'); group.name = 'vents'; let n = 0;
  const slots = Array.from({ length: 6 }, () => { const mat = stillCeramic({ seed: 1 }), mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.visible = false; mesh.name = 'vent'; group.add(mesh); return { mesh, mat, x: 0, z: 0, heat: 0 }; });
  return {
    group,
    build(room) {
      n = 0; for (const s of slots) s.mesh.visible = false;
      for (const h of room.hazards) { if (h.def !== 'vent' || n >= slots.length) continue; const s = slots[n++]!; s.x = h.x; s.z = h.z; s.heat = 0; s.mesh.visible = true; s.mesh.position.set(h.x, 0, h.z); s.mesh.rotation.y = h.seed % 7; s.mesh.scale.set(h.r * 0.9, 1, h.r * 0.9); }
    },
    update(w, dt, t) {
      for (let i = 0; i < n; i++) {
        const s = slots[i]!; let want = 0;
        if (w.phase === 'fight') for (const z of w.zones) if (z.def === 'vent' && z.x === s.x && z.z === s.z) { const left = VENT.every - (z.t + (z.seed % 7) * 0.61) % VENT.every; want = left < VENT.warn ? 0.4 + 0.6 * (1 - left / VENT.warn) : VENT.every - left < 0.35 && z.t > VENT.warn ? 1.2 : 0; }
        s.heat += (want - s.heat) * (1 - Math.exp(-dt * (want > s.heat ? 14 : 2)));
        s.mat.u.fire.value.copy(hot).multiplyScalar(0.09 + 4.2 * s.heat * s.heat * (0.92 + 0.08 * Math.sin(t * 31 + i)));
      }
    },
  };
}
