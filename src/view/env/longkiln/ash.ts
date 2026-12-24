// Ash falling like snow. One draw; every flake's place is worked out in the vertex shader, wrapped round the camera's focus, so nothing is updated but two uniforms.
import * as THREE from 'three';

const VERT = /* glsl */`attribute vec4 aSeed; uniform float uT; uniform vec3 uAt, uShaft, uSky; uniform vec4 uFire; varying vec2 vP; varying vec3 vC; varying float vA;
const vec3 BOX = vec3( 26., 8.5, 26. );
void main() {
	float slow = .55 + .6 * fract( aSeed.w * 7.31 ), t = uT * slow;
	vec3 p = aSeed.xyz * BOX + vec3( .22 * t + .5 * sin( t * .7 + aSeed.w * 40. ), - .42 * t, .1 * t + .4 * cos( t * .55 + aSeed.w * 23. ) );
	vec3 lo = vec3( uAt.x - BOX.x * .5, 0., uAt.z - BOX.z * .5 ); p = lo + mod( p - lo, BOX );
	vec3 e = min( p - lo, lo + BOX - p ); vA = smoothstep( 0., 2., min( e.x, e.z ) ) * smoothstep( 0., .35, p.y ) * smoothstep( 0., 1.5, e.y + step( p.y, 4. ) * 9. );
	// Grey in the dark, silver in the dawn shaft, warm beside the hero.
	vec2 s = p.xz + vec2( .496, .24 ) * p.y - uShaft.xy; float lit = 1. - smoothstep( uShaft.z * .6, uShaft.z * 1.15, length( s ) ), d = distance( p, uFire.xyz );
	vC = vec3( .13, .118, .118 ) + uSky * .64 * lit * .75 + vec3( 1., .5, .2 ) * uFire.w * .55 / ( .8 + d * d * .6 );
	vA *= smoothstep( .5, 1.6, d ); // never in front of the hero's face
	float a = t * ( 1. + 2. * fract( aSeed.w * 3.7 ) ) + aSeed.w * 60., w = ( .028 + .05 * fract( aSeed.w * 13.7 ) * fract( aSeed.w * 5.1 ) ), tip = .35 + .65 * abs( sin( a * .8 ) ); vP = position.xy;
	vec4 c = viewMatrix * vec4( p, 1. ); vec2 q = position.xy * vec2( 1., tip ) * w; c.xy += mat2( cos( a ), sin( a ), - sin( a ), cos( a ) ) * q; gl_Position = projectionMatrix * c;
}`;
const FRAG = /* glsl */`varying vec2 vP; varying vec3 vC; varying float vA; void main() { float a = ( 1. - smoothstep( .45, 1., length( vP ) + .22 * sin( vP.x * 5. + vP.y * 3. ) ) ) * vA * .8; gl_FragColor = vec4( vC * a, a ); }`;

export interface Ashfall { mesh: THREE.Mesh; at: THREE.Vector3; shaft: THREE.Vector3; /** Colour of the light it falls through. */ sky: THREE.Color; fire: THREE.Vector4 }
export function ashfall(count: number, time: { value: number }): Ashfall {
  const base = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(), a = new Float32Array(count * 4); g.index = base.index; g.setAttribute('position', base.getAttribute('position')!);
  for (let i = 0; i < a.length; i++) a[i] = (Math.floor(i / 4) * [0.7548777, 0.5698403, 0.4301597, 0.6180339][i % 4]! + 0.5) % 1;
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count; const at = new THREE.Vector3(), shaft = new THREE.Vector3(0, 0, 1), fire = new THREE.Vector4(), sky = new THREE.Color();
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uT: time, uAt: { value: at }, uShaft: { value: shaft }, uSky: { value: sky }, uFire: { value: fire } }, transparent: true, depthWrite: false, premultipliedAlpha: true })); mesh.frustumCulled = false; mesh.name = 'ashfall'; return { mesh, at, shaft, sky, fire };
}
