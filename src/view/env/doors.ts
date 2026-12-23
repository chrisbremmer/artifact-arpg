// The kiln door: a wheel of fired clay and iron that rolls aside into its slot, with the next glaze's light behind it.
import * as THREE from 'three';
import { Rng, hash2 } from '../../core/rng.ts';
import type { Door } from '../../sim/types.ts';
import { GLAZE, type CeramicMaterial, type LightHandle, type ViewCtx } from '../contracts.ts';
import { Geo, block, castLow, hex, mix, mul, smooth, tube, vec, type RGB } from './geo.ts';
import { SET } from './layout.ts';
import { CLAYS } from './pots.ts';
import { STONES } from './masonry.ts';

const R = 1.4, IRON = hex('#25242c'), N0 = -SET - 0.78;
let discGeo: THREE.BufferGeometry | null = null;
/** Faces +z, centred on its axle. */
function disc(): THREE.BufferGeometry {
  if (discGeo) return discGeo; const g = new Geo(), r = new Rng(61), T = 0.17;
  // Outer ring of wedge bricks, inner ring, boss; mortar plate behind.
  const ring = (r0: number, r1: number, n: number, z: number, ph: number, cols: RGB[]) => { for (let k = 0; k < n; k++) { const wd = Math.PI * 2 / n, a = (k + ph) * wd; g.at(0, 0, z, 0, 0, a); block(g, r, 1, r1 - r0 - 0.025, T * 2, mul(mix(r.pick(cols), hex('#4a3c38'), 0.5), r.range(0.7, 1.1)), { bevel: 0.035, rough: 0.74, wear: 1.2, nx: 8, bx: 0.035 / (wd * r1), bend: q => { const rr = (r0 + r1) / 2 + q.y, u = -q.x * (wd - 0.022 / rr); q.x = Math.sin(u) * -rr; q.y = Math.cos(u) * rr; } }); g.pop(); } };
  ring(1.02, R, 14, 0, 0, [CLAYS[0]!, CLAYS[1]!, CLAYS[5]!]); ring(0.56, 1.0, 9, 0.02, 0.4, [CLAYS[2]!, CLAYS[0]!]); ring(0.26, 0.54, 6, 0.05, 0.1, [CLAYS[1]!, CLAYS[5]!]);
  const c = g.v(0, 0, 0.03, 0, 0, 1, mul(CLAYS[5]!, 0.25), 0.3, 0.9, 0, 0.0), rim: number[] = []; for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2; rim.push(g.v(Math.cos(a) * (R - 0.05), Math.sin(a) * (R - 0.05), 0.03, 0, 0, 1, mul(CLAYS[5]!, 0.25), 0.3, 0.9, 0, 0)); } for (let k = 0; k < 40; k++) g.tri(c, rim[k]!, rim[k + 1]!);
  // Iron: hoop, two crossing straps with rivets, a hub.
  for (const [rr, q] of [[1.01, 0.035], [0.55, 0.028]] as const) { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 56; i++) pts.push(vec(Math.cos(i / 56 * 6.2832) * rr, Math.sin(i / 56 * 6.2832) * rr, T + 0.015)); tube(g, pts, () => q, 7, IRON, { rough: 0.42 }); }
  for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + 0.3; g.at(0, 0, T + 0.05, 0, 0, a); block(g, r, R * 1.92, 0.12, 0.05, IRON, { bevel: 0.015, rough: 0.42, wear: 0.6 }); for (let i = -4; i <= 4; i++) { if (!i) continue; g.at(i * 0.29, 0, 0.035); block(g, r, 0.055, 0.055, 0.04, mul(IRON, 1.5), { bevel: 0.018, rough: 0.35 }); g.pop(); } g.pop(); }
  g.at(0, 0, T + 0.09); for (let k = 0; k < 10; k++) { g.at(0, 0, 0, 0, 0, k * 0.6283); g.at(0, 0.13, 0); block(g, r, 0.1, 0.13, 0.13, mul(IRON, 1.3), { bevel: 0.03, rough: 0.38 }); g.pop(); g.pop(); } g.at(0, 0, 0.03); block(g, r, 0.2, 0.2, 0.14, mul(IRON, 1.2), { bevel: 0.05, rough: 0.35 }); g.pop(); g.pop();
  return (discGeo = g.build(true));
}

const GLOW = /* glsl */`varying vec2 vU; uniform vec3 uCol; uniform float uK, uT; uniform int uMode;
float h( vec2 p ) { return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 43758.5 ); }
float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + 1. ), f.x ), f.y ); }
void main() {
	float a;
	if ( uMode == 0 ) { vec2 p = vU * 2. - 1.; a = exp( - dot( p, p ) * 1.1 ) * ( .8 + .35 * n( vU * 3. + vec2( 0., - uT * .5 ) ) ); }
	else { float s = vU.y, w = mix( .42, 1., s ), x = abs( vU.x * 2. - 1. ) / w; a = ( 1. - smoothstep( .35, 1., x ) ) * pow( 1. - s, 1.7 ) * ( .55 + .6 * n( vec2( vU.x * 9. / w, s * 2. - uT * .15 ) ) ) * .3; }
	gl_FragColor = vec4( uCol * a * uK, 1. );
}`;
export interface DoorView { update(dt: number, t: number): void; dispose(): void }
export function createDoor(ctx: ViewCtx, d: Door, root: THREE.Group, stone: Geo, seed: number): DoorView {
  const mat = ctx.mats.ceramic({ seed: 3.3 }) as CeramicMaterial, m = castLow(new THREE.Mesh(disc(), mat)), g = new THREE.Group(); m.receiveShadow = true; m.name = 'door';
  // d.facing points into the room: local +z.
  g.position.set(d.x, 0, d.z); g.rotation.y = d.facing; m.position.set(0, R - 0.07, N0); g.add(m); root.add(g);
  const r = new Rng(hash2(seed, 7)); stone.push(new THREE.Matrix4().makeRotationY(d.facing).setPosition(d.x, 0, d.z));
  // Threshold, the rail the wheel runs in, and a short tunnel.
  stone.at(0, -0.06, -0.52); block(stone, r, 2.75, 0.17, 0.86, STONES[3]!, { bevel: 0.05, rough: 0.5, wear: 1.6 }); stone.pop();
  for (let i = 0; i < 3; i++) { stone.at(-0.95 + i * 0.95, -0.075, -1.28); block(stone, r, 0.93, 0.18, 0.7, mul(r.pick(STONES), 0.95), { bevel: 0.035, rough: 0.45 }); stone.pop(); }
  for (let k = 0; k < 6; k++) { const z = -1.75 - k * 0.55; for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI; stone.at(Math.cos(a) * 1.5, 1.32 + Math.sin(a) * 1.5, z, 0, 0, a); block(stone, r, 0.34, 0.6, 0.53, mul(r.pick(STONES), 0.8), { bevel: 0.045, ao: 0.7 }); stone.pop(); } for (const s of [-1, 1]) for (const y of [0.2, 0.68, 1.12]) { stone.at(s * 1.5, y, z); block(stone, r, 0.34, 0.46, 0.53, mul(r.pick(STONES), 0.8), { bevel: 0.045, ao: 0.7 }); stone.pop(); } for (let i = 0; i < 3; i++) { stone.at(-0.93 + i * 0.93, -0.09, z); block(stone, r, 0.9, 0.18, 0.53, mul(r.pick(STONES), 0.9), { bevel: 0.035, rough: 0.45 }); stone.pop(); } }
  stone.pop();
  const mk = (mode: number) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Color() }, uK: { value: 0 }, uT: { value: 0 }, uMode: { value: mode } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: GLOW });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), mk(0)), spill = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.2).rotateX(-Math.PI / 2).rotateY(Math.PI), mk(1));
  back.position.set(0, 1.35, -4.6); spill.position.set(0, 0.03, 1.95); g.add(back, spill); back.name = spill.name = 'doorglow'; back.visible = spill.visible = false;
  const col = new THREE.Color(), hot = new THREE.Color(); let open = d.open ? 1 : 0, glow = open, lamp: LightHandle | null = null, was = d.open, dust = 0, key: string | null | undefined;
  const c = Math.cos(d.facing), s = Math.sin(d.facing), wx = (x: number, z: number) => d.x + x * c + z * s, wz = (x: number, z: number) => d.z - x * s + z * c;
  return {
    update(dt, t) {
      if (key !== d.reward) { key = d.reward; const q = d.reward && d.reward !== 'grog' ? GLAZE[d.reward] : null; col.set(q ? q.base : '#ff9a4a'); hot.set(q ? q.hot : '#ffd9a0'); col.lerp(hot, 0.3); mat.u.fire.value.copy(col).multiplyScalar(1.6); (back.material.uniforms.uCol!.value as THREE.Color).copy(col).lerp(hot, 0.4); (spill.material.uniforms.uCol!.value as THREE.Color).copy(col); lamp?.remove(); lamp = null; }
      if (d.open && !was) { was = true; ctx.engine.shake(0.22); for (let i = 0; i < 5; i++) ctx.vfx.burst('dust', wx(-1 + i * 0.5, -0.7), 0.15, wz(-1 + i * 0.5, -0.7), { count: 7, scale: 1.2 }); }
      if (!d.open) was = false;
      const to = d.open ? 1 : 0; if (open !== to) { open = to ? Math.min(1, open + dt / 1.5) : Math.max(0, open - dt / 0.8); dust -= dt; if (dust < 0) { dust = 0.13; const x = -2.9 * ease(open); ctx.vfx.burst('dust', wx(x, -SET + 0.1), 0.06, wz(x, -SET + 0.1), { count: 3, scale: 0.7 }); } }
      // A breath: it leans, then the weight takes it.
      const e = ease(open), x = -2.95 * e; m.position.x = x; m.rotation.z = x / -R; m.visible = open < 0.999;
      glow += (to - glow) * (1 - Math.exp(-dt * 1.8)); mat.u.crack.value = d.open ? 0.55 : 0; const k = glow * smooth(0.02, 0.5, open);
      back.visible = spill.visible = k > 0.004; back.material.uniforms.uK!.value = 5.5 * k; spill.material.uniforms.uK!.value = k; back.material.uniforms.uT!.value = spill.material.uniforms.uT!.value = t;
      if (k > 0.01 && !lamp) lamp = ctx.engine.addLight({ x: wx(0, -1.35), y: 1.5, z: wz(0, -1.35), color: hot.clone().lerp(col, 0.6), intensity: 0, radius: 9, flicker: 0.06 }); if (lamp) lamp.intensity = 34 * k;
    },
    dispose() { lamp?.remove(); lamp = null; mat.dispose(); back.geometry.dispose(); spill.geometry.dispose(); back.material.dispose(); spill.material.dispose(); },
  };
}
const ease = (t: number) => { const u = Math.min(1, t * 1.04); return u < 0.12 ? -0.02 * Math.sin(u / 0.12 * Math.PI) : ((v: number) => v * v * (3 - 2 * v))((u - 0.12) / 0.88 > 1 ? 1 : (u - 0.12) / 0.88); };
