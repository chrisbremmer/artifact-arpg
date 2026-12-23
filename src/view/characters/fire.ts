// Flames: a handful of soft licking tongues drawn as one instanced, additive mesh. Each leans away from motion.
import * as THREE from 'three';

const VERT = /* glsl */`
attribute vec4 iPos;   // base point, width
attribute vec4 iLean;  // sideways drag at the tip (world xyz), height
attribute vec4 iTone;  // heat, seed, flicker speed, opening at the base
varying vec2 vUv; varying vec4 vTone;
void main() {
	vUv = uv; vTone = iTone; float h = uv.y;
	vec3 up = normalize( mix( vec3( 0., 1., 0. ), vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] ), .45 ) );
	vec3 p = iPos.xyz + up * h * iLean.w + iLean.xyz * h * h;
	vec3 along = normalize( up * iLean.w + iLean.xyz * 2. * h ), to = normalize( cameraPosition - p ), side = normalize( cross( along, to ) );
	p += side * ( uv.x - .5 ) * iPos.w * 2.;
	gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. );
}`;
const FRAG = /* glsl */`
uniform float uTime; uniform vec3 uColor; varying vec2 vUv; varying vec4 vTone;
float h2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h2( i ), h2( i + vec2( 1., 0. ) ), f.x ), mix( h2( i + vec2( 0., 1. ) ), h2( i + 1. ), f.x ), f.y ); }
void main() {
	float t = uTime * vTone.z, y = vUv.y, x = ( vUv.x - .5 ) * 2.; vec2 s = vec2( vTone.y * 17., vTone.y * 5. );
	float sway = ( n2( vec2( y * 1.6 - t * 1.5, s.x ) ) - .5 ) * 1.1 * y + ( n2( vec2( y * 4. - t * 2.6, s.y ) ) - .5 ) * .5 * y;
	float tear = n2( vec2( x * 2.4 + s.x, y * 3.2 - t * 2.4 ) ) * .62 + n2( vec2( x * 5.5 + s.y, y * 6.5 - t * 4.1 ) ) * .38;
	float w = mix( vTone.w, .5, smoothstep( 0., .28, y ) ) * pow( 1. - y, .75 ) * 1.25;            // body: narrow mouth, belly, point
	float d = 1. - abs( x - sway ) / max( w, .001 );                                              // 1 on the axis, 0 at the edge
	float f = d + ( tear - .62 ) * ( .6 + 2.3 * y ) - y * y * .55;
	float a = smoothstep( 0., .22, f ) * smoothstep( 1., .82, y ) * smoothstep( 0., .04, y );
	if ( a < .004 ) discard;
	float core = smoothstep( .22, .95, f ) * ( 1. - y * .75 );
	vec3 c = mix( uColor * vec3( .9, .5, .32 ), uColor * 1.6, smoothstep( .05, .4, f ) ); c = mix( c, vec3( 1., .82, .5 ) * dot( uColor, vec3( .45, .45, .1 ) ) * 3.6, core );
	gl_FragColor = vec4( c * a * vTone.x, 1. );
}`;
export class Flames {
  mesh: THREE.Mesh; private pos: THREE.InstancedBufferAttribute; private lean: THREE.InstancedBufferAttribute; private tone: THREE.InstancedBufferAttribute; private mat: THREE.ShaderMaterial; private n: number; private lag: Float32Array; private old: Float32Array;
  constructor(n: number) {
    this.n = n; const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1, 1, 8); g.index = p.index; g.attributes.position = p.attributes.position!; g.attributes.uv = p.attributes.uv!; g.instanceCount = n;
    const A = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; }; g.setAttribute('iPos', this.pos = A()); g.setAttribute('iLean', this.lean = A()); g.setAttribute('iTone', this.tone = A());
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(1, 0.42, 0.1) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.lag = new Float32Array(n * 3); this.old = new Float32Array(n * 3).fill(NaN);
  }
  get color(): THREE.Color { return this.mat.uniforms.uColor!.value as THREE.Color; }
  /** Place tongue i at a world point. Its tip trails behind any movement. */
  set(i: number, p: THREE.Vector3, width: number, height: number, heat: number, mouth: number, dt: number) {
    const L = this.lag, O = this.old, k = i * 3, a = 1 - Math.exp(-14 * dt), h = 1 / Math.max(dt, 1e-3), P = [p.x, p.y, p.z] as const;
    for (let c = 0; c < 3; c++) { const vel = Number.isNaN(O[k + c]!) || dt <= 0 ? 0 : (P[c]! - O[k + c]!) * h, to = Math.max(-1, Math.min(1, -vel * 0.085)) * (c === 1 ? 0.3 : 1); L[k + c]! += (to - L[k + c]!) * a; O[k + c] = P[c]!; }
    this.pos.setXYZW(i, p.x, p.y, p.z, width); this.lean.setXYZW(i, L[k]! * height * 1.5, L[k + 1]! * height, L[k + 2]! * height * 1.5, height); this.tone.setXYZW(i, heat, i * 0.37 + 0.13, 1 + 0.13 * (i % 3), mouth);
  }
  update(time: number) { this.mat.uniforms.uTime!.value = time % 1000; this.pos.needsUpdate = this.lean.needsUpdate = this.tone.needsUpdate = true; }
  hide(i: number) { this.pos.setW(i, 0); this.tone.setX(i, 0); }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.mesh.removeFromParent(); } get count() { return this.n; }
}
