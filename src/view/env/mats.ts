// Environment variants of the shared materials. They wrap materials.ts (never redefine lighting) to add what a built
// room needs: per-stone colour and baked AO, puddles on real slab heights, and a screen-door fade near the hero.
import * as THREE from 'three';
import { rubbleMaterial } from '../materials.ts';

type Hook = (sh: THREE.WebGLProgramParametersWithUniforms) => void;
const FOCI = 6;
/** Points that must stay visible: hero first, then the nearest enemies. xyz world position at chest height, w radius (0 = off). */
export const foci = { value: Array.from({ length: FOCI }, () => new THREE.Vector4(0, 0, 0, 0)) };
export function wrap<M extends THREE.Material>(m: M, key: string, extra: Hook): M {
  const prev = m.onBeforeCompile, k0 = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s, r) => { prev.call(m, s, r); extra(s); }; m.customProgramCacheKey = () => k0() + '|' + key; return m;
}
const swap = (s: string, a: string, b: string) => { if (!s.includes(a)) { console.warn('env shader hook missing: ' + a.slice(0, 60)); return s; } return s.replace(a, () => b); };

/** Dithers away anything that stands between the camera and a focus point. */
export function seeThrough<M extends THREE.Material>(m: M): M {
  return wrap(m, 'see', s => {
    s.uniforms.uFoci = foci;
    s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vSeeV; varying float vSeeY;'), '#include <project_vertex>', '#include <project_vertex>\nvSeeV = mvPosition.xyz; vSeeY = ( modelMatrix * vec4( transformed, 1. ) ).y;');
    s.fragmentShader = swap(swap(s.fragmentShader, '#include <common>', `#include <common>
varying vec3 vSeeV; varying float vSeeY; uniform vec4 uFoci[${FOCI}];
float seeBayer( vec2 p ) { ivec2 q = ivec2( p ) & 3; int i = q.x + q.y * 4; const float b[16] = float[16]( 0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5. ); return ( b[i] + .5 ) / 16.; }`),
    '#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
{
	float keep = 1.;
	for ( int i = 0; i < ${FOCI}; i ++ ) {
		vec4 f = uFoci[i]; if ( f.w <= 0. ) continue;
		vec3 c = ( viewMatrix * vec4( f.xyz, 1. ) ).xyz; // compare where the two sight lines pass at the focus depth
		vec2 d = vSeeV.xy / vSeeV.z - c.xy / c.z; float r = length( d * vec2( 1., .8 ) ) * - c.z / f.w;
		keep = min( keep, mix( 1., smoothstep( .55, 1.15, r ), smoothstep( .1, .7, vSeeV.z - c.z ) ) );
	}
	keep = max( keep, .06 * step( vSeeY, .5 ) );
	if ( keep < seeBayer( gl_FragCoord.xy ) ) discard;
}`);
  });
}

/** Cut stone: rubble texture modulating vertex colour. puddles: world-space standing water that follows real height. */
export function stoneMat(puddles: boolean): THREE.MeshStandardMaterial {
  const m = rubbleMaterial({ wetness: 0.6 }); m.vertexColors = true;
  return wrap(m, puddles ? 'env-floor' : 'env-stone', s => {
    s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 aSurf; varying vec4 vSurf;'), '#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf;');
    s.fragmentShader = swap(swap(s.fragmentShader, '#include <common>', '#include <common>\nvarying vec4 vSurf;'), 'diffuseColor.rgb = S.a * uTint;', `
{
	vec4 q1 = texture( kNoise, kW * .55 + .1 ), q2 = texture( kNoise, kW * 1.9 + .4 ), qd = texture( kDetail, kW * 1.4 ), big = texture( kNoise, kW * .07 );
	float lum = dot( S.a, vec3( .35, .45, .2 ) ) / .17; // the rubble pattern as a multiplier
	S.a = vColor.rgb * mix( 1., lum, .75 ) * ( .74 + .52 * big.a ) * mix( vec3( .92, .98, 1.1 ), vec3( 1.1, 1., .88 ), q1.a );
	S.a *= 1. - .45 * smoothstep( .35, 0., vSurf.x ) ; S.ao = vSurf.x; S.r = clamp( vSurf.y + ( q2.a - .5 ) * .3, .2, 1. );
	float seep = smoothstep( .5, .66, texture( kNoise, kW * vec3( .5, .13, .5 ) + .3 ).a ) * abs( 1. - kWN.y ) * .7; S.a *= 1. - .45 * seep; S.r = mix( S.r, .28, seep );
	kNw = normalize( kNw - ( q2.xyz - .5 ) * ${puddles ? '.3' : '.45'} - ( qd.xyz - .5 ) * vec3( .16, 0., .16 ) );
${puddles ? `
	float lvl = kPuddle( kW.xz, .75 ) * 34. - 1.7, depth = lvl - kW.y * 85. + ( qd.b - .5 ) * .4, up = smoothstep( .3, .8, kWN.y );
	float film = smoothstep( -1.3, .2, depth ) * up, water = smoothstep( 0., .5, depth ) * up;
	S.a *= 1. - .5 * film; S.r = mix( S.r, .16, film * .8 ); S.a = mix( S.a, S.a * vec3( .5, .62, .66 ) * exp( - clamp( depth, 0., 9. ) * .12 ), water );
	vec2 rp = ( texture( kNoise, vec3( kW.xz * .55 + kTime * .012, kTime * .05 ) ).xy - .5 ) * .06;
	kNw = normalize( mix( kNw, vec3( rp.x, 1., rp.y ), water ) ); S.r = mix( S.r, .07, water ); S.ao = mix( S.ao, 1., water * .8 );` : ''}
}
diffuseColor.rgb = S.a * uTint;`);
  });
}

/** The pool: dark standing water with slow ripples, clear enough at the edge to see the drowned slabs. */
export function waterMat(): THREE.MeshStandardMaterial {
  const m = rubbleMaterial({ wetness: 0 }); m.transparent = true; m.depthWrite = true;
  return wrap(m, 'env-water', s => {
    s.fragmentShader = swap(s.fragmentShader, 'diffuseColor.rgb = S.a * uTint;', `
{
	vec3 a = texture( kNoise, vec3( kW.xz * .5 + kTime * .015, kTime * .06 ) ).xyz - .5, b = texture( kNoise, vec3( kW.zx * 1.3 - kTime * .02, kTime * .09 + .5 ) ).xyz - .5;
	kNw = normalize( vec3( ( a.x + b.y ) * .1, 1., ( a.y + b.x ) * .1 ) ); S.r = .06; S.ao = 1.; S.a = vec3( .006, .012, .016 );
}
diffuseColor = vec4( S.a, .62 );`);
  });
}
