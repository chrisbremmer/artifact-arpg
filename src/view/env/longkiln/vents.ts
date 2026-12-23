// Vents: iron-hard clay grates in the floor that breathe out fire. The simulation decides when; this shows it. Grate and glow warn, then a column of flame.
import * as THREE from 'three';
import { Rng } from '../../../core/rng.ts';
import type { Room, WorldView } from '../../../sim/types.ts';
import type { ViewCtx } from '../../contracts.ts';
import { stillCeramic } from '../../materials.ts';
import { Flames } from '../dressing.ts';
import { Geo, block, mix, mul, slab, tube, vec, type P2 } from '../geo.ts';
import { ASH, DARK, FIREBRICK, IRON, SOOT } from './look.ts';

export interface Vent { x: number; z: number; r: number; phase: number }
export const ventsOf = (room: Room): readonly Vent[] => (room as Room & { vents?: readonly Vent[] }).vents ?? [];
const MAX = 6, TONGUES = 5;

/** Unit grate, one metre in radius: a ring of fire-brick round seven thick bars over a shaft. */
function grate(): THREE.BufferGeometry {
  const g = new Geo(), r = new Rng(88); for (let k = 0; k < 14; k++) { const a0 = k / 14 * 6.2832 + 0.012, a1 = (k + 1) / 14 * 6.2832 - 0.012, p: P2[] = [[0.74, a0], [1, a0], [1, (a0 + a1) / 2], [1, a1], [0.74, a1]].map(([q, a]): P2 => [Math.cos(a!) * q!, Math.sin(a!) * q!]); slab(g, p, mix(mul(r.pick(FIREBRICK), r.range(0.6, 0.85)), ASH, 0.2), { top: 0.016 + r.range(0, 0.008), depth: 0.12, bevel: 0.03, rough: 0.8 }); }
  for (let k = -3; k <= 3; k++) { const x = k * 0.2, l = Math.sqrt(0.75 * 0.75 - x * x); g.at(x, 0.0, 0); block(g, r, 0.105, 0.07, l * 2, mul(IRON, 1.3), { bevel: 0.022, rough: 0.55, wear: 1.3 }); g.pop(); } for (const z of [-0.32, 0.32]) tube(g, [vec(-0.68, -0.02, z), vec(0.68, -0.02, z)], () => 0.03, 6, IRON, { rough: 0.55 });
  const m = g.v(0, -0.055, 0, 0, 1, 0, DARK, 1, 0.9, 0, 1), rim: number[] = []; for (let k = 0; k < 20; k++) rim.push(g.v(Math.cos(k / 20 * 6.2832) * 0.76, -0.055, Math.sin(k / 20 * 6.2832) * 0.76, 0, 1, 0, SOOT, 1, 0.9, 0, 0.5)); for (let k = 0; k < 20; k++) g.tri(m, rim[(k + 1) % 20]!, rim[k]!); return g.build();
}
export interface Vents { group: THREE.Group; build(room: Room): void; update(w: WorldView, dt: number, t: number): void; blast(x: number, z: number, r: number): void }
export function createVents(ctx: ViewCtx, time: { value: number }): Vents {
  const group = new THREE.Group(), geo = grate(), flames = Array.from({ length: Math.ceil(MAX * TONGUES / 16) }, () => new Flames(time)), hot = new THREE.Color('#ff8a30'); group.name = 'vents';
  const slots = Array.from({ length: MAX }, () => { const mat = stillCeramic({ seed: 1 }), mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.visible = false; mesh.name = 'vent'; group.add(mesh); return { mesh, mat, x: 0, z: 0, r: 1, heat: 0, burn: 0, puff: 0 }; }); for (const f of flames) group.add(f.mesh); let n = 0;
  return {
    group,
    build(room) { const v = ventsOf(room); n = Math.min(MAX, v.length); slots.forEach((s, i) => { s.mesh.visible = i < n; s.heat = s.burn = 0; if (i >= n) return; const o = v[i]!; s.x = o.x; s.z = o.z; s.r = o.r; s.mesh.position.set(o.x, 0, o.z); s.mesh.rotation.y = o.phase * 6.28; s.mesh.scale.set(o.r * 0.82, 1, o.r * 0.82); }); for (const f of flames) f.clear(); },
    update(w, dt, t) {
      for (let i = 0; i < n; i++) {
        const s = slots[i]!; let want = 0; for (const q of w.telegraphs) if (q.hostile && q.shape === 'circle' && Math.abs(q.x - s.x) + Math.abs(q.z - s.z) < 0.1) want = 0.25 + 0.75 * Math.min(1, q.t / q.dur);
        s.heat += (Math.max(want, s.burn) - s.heat) * (1 - Math.exp(-dt * (want > s.heat ? 14 : 2.2))); s.burn = Math.max(0, s.burn - dt / 0.6); (s.mat.u.fire.value as THREE.Color).copy(hot).multiplyScalar(0.1 + 4.5 * s.heat * s.heat * (0.9 + 0.1 * Math.sin(t * 31 + i)));
        s.puff -= dt; if (want > 0 && s.puff < 0) { s.puff = 0.07; ctx.vfx.burst(want > 0.6 ? 'ember' : 'smoke', s.x, 0.1, s.z, { count: 1, ny: 1, speed: 1 + want * 2, scale: 0.6 }); }
        for (let k = 0; k < TONGUES; k++) { const a = k * 2.4 + i, q = k ? s.r * 0.5 : 0, j = i * TONGUES + k; flames[j >> 4]!.set(j & 15, s.x + Math.cos(a) * q, 0, s.z + Math.sin(a) * q, s.burn > 0.01 ? s.r * (k ? 1.9 : 2.7) * Math.min(1, s.burn * 1.6) : 0); }
      }
    },
    blast(x, z, r) { const s = slots.find((q, i) => i < n && Math.abs(q.x - x) + Math.abs(q.z - z) < 0.1); if (s) s.burn = 1; ctx.engine.light(x, 1.4, z, '#ff9a40', 80, 8, 0.55); ctx.vfx.burst('ember', x, 0.3, z, { count: 26, ny: 1, speed: 5, scale: 1.1 }); ctx.vfx.burst('dust', x, 0.2, z, { count: 10, scale: r, color: '#8a8580' }); ctx.vfx.burst('smoke', x, 1.6, z, { count: 5, ny: 1 }); },
  };
}
