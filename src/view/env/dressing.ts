// What fills the architecture: pots in niches, walls of stacked jar mouths, drains, sconces, chains, roots, water.
import * as THREE from 'three';
import { Rng, hash2 } from '../../core/rng.ts';
import { Geo, block, clamp01, curve, hex, mix, mul, noise, tube, vec, type RGB } from './geo.ts';
import { SET, type Layout } from './layout.ts';
import { STONES, type Bay } from './masonry.ts';
import { CLAYS, GLAZES, Shell, pot, type PotSpec } from './pots.ts';
import { archFor, type Decor } from './props.ts';
import type { PropDef } from '../../sim/types.ts';
import { TINTS, drift } from './heaps.ts';
import { wrap } from './mats.ts';

const IRON = hex('#25242c'), ROOT = hex('#4a3a2c');
export interface Dressing { clay: Geo; stone: Geo; hang: Geo; sway: number[]; coals: Geo; lamps: { x: number; y: number; z: number }[]; decor: Decor[]; drips: { x: number; z: number; y0: number; y1: number }[] }
export function dress(L: Layout, bays: Bay[], seed: number): Dressing {
  const D: Dressing = { clay: new Geo(), stone: new Geo(), hang: new Geo(), sway: [], coals: new Geo(), lamps: [], decor: [], drips: [] }, r = new Rng(hash2(seed, 301)), w = { x: 0, z: 0 }, m = new THREE.Matrix4();
  const place = (b: Bay, def: PropDef, s: number, y: number, n: number, sc: number, dark = 1, rx = 0, rz = 0) => { m.compose(vec(s, y, n), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, r.range(0, 6.28), rz)), vec(sc, sc, sc)); const t = r.range(0.8, 1.1) * dark; D.decor.push({ arch: archFor(def, r.int(1, 1e6)), m: new THREE.Matrix4().multiplyMatrices(b.run.m, m), tint: [t * r.range(0.95, 1.06), t, t * r.range(0.93, 1.03)] }); };
  let sconce = 0, lit = 0;
  bays.forEach((b, bi) => {
    D.clay.push(b.run.m); D.stone.push(b.run.m); D.hang.push(b.run.m); D.coals.push(b.run.m);
    if (b.kind === 'niche') {
      // Two stone shelves loaded with the best survivors.
      const N = -SET - 0.55; for (const y of [0.42, 1.72]) { D.stone.at(b.c, y - 0.08, N + 0.02); block(D.stone, r, b.w * 2 - 0.04, 0.15, 0.78, mul(STONES[3]!, 0.9), { bevel: 0.03, ao: 0.75, rough: 0.6 }); D.stone.pop(); }
      place(b, r.pick(['jarL', 'urn'] as const), b.c + r.range(-0.12, 0.12), 0.42, N, 0.86); for (const s of [-1, 1]) place(b, r.pick(['jarM', 'jarS'] as const), b.c + s * b.w * 0.68, 0.42, N + 0.12, 0.88);
      for (let k = 0; k < 4; k++) place(b, k === 1 ? 'jarM' : 'jarS', b.c + (k - 1.5) * b.w * 0.48, 1.72, N + r.range(-0.02, 0.08), r.range(0.82, 1));
    } else if (b.kind === 'pots') potWall(D.clay, r, b);
    else if (b.kind === 'drain') drain(D, r, b, L);
    else if (b.kind === 'plain' && b.h > 3.4 && b.s1 - b.s0 > 1.6) { for (let k = 0; k < 3; k++) { const s = r.range(b.s0 + 0.4, b.s1 - 0.4), n = -SET + 0.42; place(b, k ? 'jarS' : 'jarM', s, drift(b, s, n) - 0.12, n, 0.95, 1, r.range(-0.5, 0.5), r.range(-0.5, 0.5)); } }
    if (b.kind === 'breach') { for (let k = 0; k < 4; k++) { const s = b.c + r.range(-1.1, 1.1), n = -SET + r.range(0.15, 0.5); place(b, k ? 'jarS' : 'jarM', s, drift(b, s, n) - 0.1, n, 1, 0.95, r.range(0.6, 1.8), r.range(-0.6, 0.6)); } }
    if (b.h > 4.4 && b.kind !== 'door' && b.kind !== 'drain' && sconce++ % 2 === 0) { const s = b.s1 + 0.47; L.world(b.run, s, -0.3, w); if (s < b.run.len - 0.2) { bracket(D, r, s, 2.55, -0.02); if (lit++ < 4) { L.world(b.run, s, 0.28, w); D.lamps.push({ x: w.x, y: 2.95, z: w.z }); } } }
    // Chains from the string course; roots prising the masonry apart from above.
    if (b.h > 4.4) {
      for (let k = 0, n = b.kind === 'door' ? 0 : r.int(0, 2); k < n; k++) chain(D, r, r.chance(0.5) ? b.s0 + r.range(0.1, 0.5) : b.s1 - r.range(0.1, 0.5), 4.05 + r.range(0, 0.6), -SET + r.range(0.32, 0.6), r.range(1.1, 2.6), bi + k);
      for (let k = 0, n = r.int(2, 5); k < n; k++) root(D, r, r.range(b.s0, b.s1), Math.min(b.h, 5.6) + 0.1, r.range(1, b.kind === 'door' ? 1.6 : 2.7));
    }
    D.clay.pop(); D.stone.pop(); D.hang.pop(); D.coals.pop();
  });
  // Loose drips from the unseen vault, favouring the pool.
  const R = L.room; for (let k = 0; k < 900 && D.drips.length < 26; k++) { const x = r.range(R.ox, R.ox + R.w), z = r.range(R.oz, R.oz + R.d); if (L.floor(x, z) && (L.water(x, z) || r.chance(0.02))) D.drips.push({ x, z, y0: 9, y1: L.water(x, z) ? -0.035 : 0.012 }); }
  return D;
}
/** Jars laid on their sides and mortared in, mouths out: how the builders lightened their vaults. */
function potWall(g: Geo, r: Rng, b: Bay) {
  const inside = (s: number, y: number, p: number) => (y < b.spring ? Math.abs(s - b.c) < b.w - p : Math.hypot(s - b.c, y - b.spring) < b.w - p), Q = 0.19;
  for (let j = 0; j < 13; j++) for (let i = -5; i <= 5; i++) {
    const s = b.c + (i + (j % 2) * 0.5) * Q * 2.06, y = 0.24 + j * Q * 1.8; if (!inside(s, y, Q * 0.8)) continue;
    const gl = r.chance(0.4) ? r.pick([GLAZES.celadon!, GLAZES.slate!, GLAZES.honey!, GLAZES.cobalt!, GLAZES.bone!]) : null, q = Q * r.range(0.86, 1.02), out = r.range(-0.03, 0.12);
    const sp: PotSpec = { prof: [[q * 0.86, 0], [q, 0.1], [q * 0.96, 0.24], [q * 0.66, 0.34], [q * 0.62, 0.39], [q * 0.8, 0.44]], wall: 0.024, clay: mul(r.pick(CLAYS), r.range(0.7, 1.05)), glaze: gl, line: 0.45, drip: 0.1, seed: r.range(0, 30) };
    g.at(s, y, -SET - 0.62 + out, Math.PI / 2 + r.range(-0.07, 0.07), 0, r.range(-0.07, 0.07)); if (r.chance(0.1)) { g.pop(); continue; } pot(g, new Shell(sp), 18, 7); g.pop();
  }
  g.at(b.c, 1.6, -SET - 0.66); block(g, r, b.w * 2.05, 3.5, 0.2, hex('#4a4038'), { bevel: 0.02, ao: 0.4, rough: 0.8 }); g.pop();
}
function drain(D: Dressing, r: Rng, b: Bay, L: Layout) {
  const y = 1.75, sp: PotSpec = { prof: [[0.4, -0.7], [0.4, 0], [0.4, 0.26], [0.44, 0.3], [0.5, 0.32], [0.52, 0.38], [0.5, 0.45]], wall: 0.07, clay: mul(CLAYS[1]!, 0.85), glaze: GLAZES.moss!, line: 0.72, drip: 0.05, seed: 4 };
  D.clay.at(b.c, y, -SET, Math.PI / 2 + 0.05); pot(D.clay, new Shell(sp), 40, 14); D.clay.pop();
  for (let k = 0; k < 14; k++) { const a = (k + 0.5) / 14 * Math.PI * 2; D.stone.at(b.c + Math.cos(a) * 0.68, y + Math.sin(a) * 0.68, -SET - 0.1, 0, 0, a); block(D.stone, r, 0.26, 0.29, 0.5, mix(r.pick(STONES), STONES[5]!, 0.4), { bevel: 0.04 }); D.stone.pop(); }
  for (let k = 0; k < 4; k++) { const x = -0.27 + k * 0.18; tube(D.clay, [vec(b.c + x, y - 0.55, -SET + 0.33), vec(b.c + x, y + 0.55, -SET + 0.33)], () => 0.022, 6, IRON, { rough: 0.45 }); }
  const w = { x: 0, z: 0 }; for (let k = 0; k < 3; k++) { L.world(b.run, b.c + r.range(-0.12, 0.12), -SET + 0.52 + k * 0.04, w); D.drips.push({ x: w.x, z: w.z, y0: y - 0.4, y1: 0.1 }); }
  // Basin the water falls into, and lime running down the wall.
  D.stone.at(b.c, 0.09, -SET + 0.46); for (let k = 0; k < 7; k++) { const a = k / 6 * Math.PI; D.stone.at(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.32, 0, -a + Math.PI / 2, 0); block(D.stone, r, 0.36, 0.24, 0.13, mul(STONES[4]!, 0.95), { bevel: 0.035, rough: 0.4 }); D.stone.pop(); } D.stone.pop();
}
/** Iron cage holding a handful of coals. */
function bracket(D: Dressing, r: Rng, s: number, y: number, n: number) {
  const g = D.clay; g.at(s, y, n + 0.02); block(g, r, 0.16, 0.42, 0.05, IRON, { bevel: 0.015, rough: 0.42 }); g.pop();
  tube(g, curve([vec(s, y - 0.12, n + 0.04), vec(s, y - 0.1, n + 0.16), vec(s, y + 0.02, n + 0.27), vec(s, y + 0.14, n + 0.28)], 10), () => 0.02, 6, IRON, { rough: 0.42 });
  for (const [dy, q] of [[0.14, 0.08], [0.24, 0.135], [0.34, 0.155]] as const) { const p: THREE.Vector3[] = []; for (let i = 0; i <= 20; i++) p.push(vec(s + Math.cos(i * 0.31416) * q, y + dy, n + 0.28 + Math.sin(i * 0.31416) * q)); tube(g, p, () => 0.012, 5, IRON, { rough: 0.42 }); }
  for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, c = Math.cos(a), d = Math.sin(a); tube(g, [vec(s + c * 0.06, y + 0.13, n + 0.28 + d * 0.06), vec(s + c * 0.14, y + 0.25, n + 0.28 + d * 0.14), vec(s + c * 0.17, y + 0.42, n + 0.28 + d * 0.17)], () => 0.01, 5, IRON, { rough: 0.42 }); }
  for (let k = 0; k < 9; k++) { const f = D.coals.count; D.coals.at(s + r.range(-0.07, 0.07), y + 0.22 + r.range(0, 0.09), n + 0.28 + r.range(-0.07, 0.07), r.range(0, 3), r.range(0, 3)); block(D.coals, r, 0.08, 0.07, 0.08, hex('#1b1614'), { bevel: 0.02 }); D.coals.pop(); for (let v = f; v < D.coals.count; v++) D.coals.s.a[v * 4 + 3] = r.range(0.3, 0.95); }
}
const mark = (D: Dressing, top: number, len: number, ph: number, from: number, amp: number) => { for (let i = from; i < D.hang.count; i++) { const k = clamp01((top - D.hang.p.a[i * 3 + 1]!) / len); D.sway.push(k * k * amp, ph); } };
function chain(D: Dressing, r: Rng, s: number, y: number, n: number, len: number, ph: number) {
  const g = D.hang, from = g.count, LK = 0.105, c = Math.round(len / LK);
  for (let k = 0; k < c; k++) { const p: THREE.Vector3[] = [], cy = y - k * LK - 0.06, tw = (k % 2) * Math.PI / 2 + r.range(-0.15, 0.15); for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.2832, u = Math.cos(a) * 0.036, v = Math.sin(a) * 0.052 + Math.sign(Math.sin(a)) * 0.022; p.push(vec(s + u * Math.cos(tw), cy + v, n + u * Math.sin(tw))); } tube(g, p, () => 0.0125, 5, mul(IRON, 1.15), { rough: 0.4 }); }
  if (r.chance(0.6)) tube(g, curve([vec(s, y - len, n), vec(s, y - len - 0.13, n), vec(s + 0.09, y - len - 0.23, n), vec(s + 0.15, y - len - 0.13, n), vec(s + 0.13, y - len - 0.06, n)], 14), t => 0.022 * (1 - t * 0.6), 6, IRON, { rough: 0.4 });
  mark(D, y, len, ph * 1.7, from, 0.1 * len);
}
function root(D: Dressing, r: Rng, s: number, y: number, len: number) {
  const g = D.hang, from = g.count, ph = r.range(0, 6), n0 = -SET + 0.12; let br = 0;
  const go = (p: THREE.Vector3, l: number, q: number) => { const pts = [p.clone()], sd = r.range(0, 99), c = p.clone(), n = 7; for (let i = 1; i <= n; i++) { c.y -= l / n; c.x += noise(sd, i * 0.7) * 0.13; c.z = Math.max(n0 - 0.05, c.z + noise(sd + 5, i * 0.7) * 0.07); pts.push(c.clone()); if (br < 5 && i > 1 && i < 6 && r.chance(0.35)) { br++; go(c.clone(), l * r.range(0.25, 0.5), q * 0.55); } } tube(g, curve(pts, 16), t => q * (1 - 0.85 * t) + 0.003, 5, t => mul(ROOT, 0.8 + 0.5 * t), { rough: 0.85, ao: 0.9 }); };
  go(vec(s, y, n0), len, r.range(0.018, 0.045)); mark(D, y, len, ph, from, 0.045);
}

/** Bends hanging things in a slow draught; each vertex carries how far it may move. */
export function swaying<M extends THREE.Material>(m: M, time: { value: number }): M {
  return wrap(m, 'sway', s => { s.uniforms.uSwayT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSway; uniform float uSwayT;').replace('#include <project_vertex>', 'transformed += vec3( sin( uSwayT * .9 + aSway.y ) + .35 * sin( uSwayT * 2.3 + aSway.y * 2. ), 0., .8 * sin( uSwayT * .7 + aSway.y * 1.3 ) ) * aSway.x;\n#include <project_vertex>'); });
}

// ---------- Water ----------
const RIP_V = `attribute vec4 aDrop; varying vec2 vP; varying float vA; uniform float uT; void main() { // aDrop: x, z, height, phase
	float per = 2.2 + fract( aDrop.w * 7.7 ) * 3.; float t = fract( uT / per + aDrop.w ) * per, k = clamp( ( t - .75 ) / 1.3, 0., 1. ); vP = position.xz * 2.; vA = k > 0. && k < 1. ? k : -1.;
	gl_Position = projectionMatrix * viewMatrix * vec4( aDrop.x + position.x * 1.5 * step( 0., vA ), aDrop.z, aDrop.y + position.z * 1.5 * step( 0., vA ), 1. ); }`;
const RIP_F = `varying vec2 vP; varying float vA; void main() { float r = length( vP ), w = .035 + .05 * vA, a = 0.; for ( int i = 0; i < 3; i ++ ) { float q = vA - float( i ) * .17; if ( q > 0. ) a += exp( - pow( ( r - q * .95 ) / w, 2. ) ) * ( 1. - float( i ) * .28 ); }
	a *= ( 1. - vA ) * ( 1. - smoothstep( .8, 1., r ) ); vec2 d = vP / max( r, .01 ); gl_FragColor = vec4( vec3( .56, .7, 1. ) * a * ( .16 + .34 * max( 0., dot( d, vec2( -.8, -.6 ) ) ) ), 1. ); }`;
const DROP_V = `attribute vec4 aDrop; attribute float aTop; varying float vU2; uniform float uT; void main() {
	float per = 2.2 + fract( aDrop.w * 7.7 ) * 3., t = fract( uT / per + aDrop.w ) * per, h = aTop - aDrop.z, fall = sqrt( 2. * h / 9.8 ), s = t - ( .75 - fall ), y = aTop - 4.9 * s * s; vU2 = position.y;
	vec4 c = viewMatrix * vec4( aDrop.x, max( y, aDrop.z ) + position.y * min( .32, .05 * max( s, 0. ) * 9.8 ), aDrop.y, 1. ); c.x += position.x * .014; gl_Position = projectionMatrix * c; if ( s < 0. || s > fall ) gl_Position = vec4( 2., 2., 2., 1. ); }`;
export function drops(list: Dressing['drips'], time: { value: number }): THREE.Mesh[] {
  const n = list.length, a = new Float32Array(n * 4), top = new Float32Array(n); list.forEach((d, i) => { a.set([d.x, d.z, d.y1, (i * 0.6180339) % 1], i * 4); top[i] = d.y0; });
  const mk = (base: THREE.BufferGeometry, v: string, f: string, name: string) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.getAttribute('position')!); g.setAttribute('aDrop', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aTop', new THREE.InstancedBufferAttribute(top, 1)); g.instanceCount = n; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: { uT: time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.name = name; return m; };
  return [mk(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), RIP_V, RIP_F, 'ripples'), mk(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), DROP_V, 'varying float vU2; void main() { gl_FragColor = vec4( vec3( .6, .75, 1. ) * .5 * ( 1. - vU2 ), 1. ); }', 'drops')];
}

// ---------- Flames ----------
const FL_V = `attribute vec4 aFire; varying vec2 vU; varying float vS; void main() { vU = uv; vS = aFire.w; vec4 c = viewMatrix * vec4( aFire.xyz, 1. ); vec3 up = ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz; c.xyz += vec3( position.x, 0., 0. ) * abs( aFire.w ) + up * position.y * abs( aFire.w ) * 1.35 + vec3( 0., 0., .25 ); gl_Position = projectionMatrix * c; }`;
const FL_F = `varying vec2 vU; varying float vS; uniform float uT;
float h( vec2 p ) { return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 43758.5 ); }
float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + 1. ), f.x ), f.y ); }
void main() { float t = uT * 1.5 + vS * 40.; vec2 p = vec2( vU.x * 2. - 1., vU.y ); p.x += ( n( vec2( p.y * 2.6 - t * 1.6, vS * 9. ) ) - .5 ) * .7 * p.y;
	float f = n( vec2( p.x * 3.2, p.y * 2.4 - t * 2.1 ) ) * .62 + n( vec2( p.x * 7., p.y * 5. - t * 3.6 ) ) * .38;
	float w = ( .78 - .66 * p.y ) * smoothstep( -.02, .16, p.y ), d = 1. - abs( p.x ) / max( w, .02 ), a = clamp( d * 1.5 + ( f - .62 ) * 2.3 - p.y * .75, 0., 1. ); a *= a;
	vec3 c = mix( vec3( 1., .16, .015 ), vec3( 1., .5, .1 ), smoothstep( .1, .5, a ) ); c = mix( c, vec3( 1., .82, .42 ), smoothstep( .45, 1., a ) ); gl_FragColor = vec4( c * a * 3.4, 1. ); }`;
/** All flames in one draw. set(i, x, y, z, size) places one; size 0 hides it. */
export class Flames {
  mesh: THREE.Mesh; private a = new THREE.InstancedBufferAttribute(new Float32Array(64), 4);
  constructor(time: { value: number }) { const b = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), g = new THREE.InstancedBufferGeometry(); g.index = b.index; g.setAttribute('position', b.getAttribute('position')!); g.setAttribute('uv', b.getAttribute('uv')!); g.setAttribute('aFire', this.a); g.instanceCount = 16; this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: FL_V, fragmentShader: FL_F, uniforms: { uT: time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.mesh.frustumCulled = false; this.mesh.name = 'flames'; }
  set(i: number, x: number, y: number, z: number, size: number) { if (i < 16) { this.a.setXYZW(i, x, y, z, size); this.a.needsUpdate = true; } }
  clear() { (this.a.array as Float32Array).fill(0); this.a.needsUpdate = true; }
}
export { TINTS }; export type { RGB };
