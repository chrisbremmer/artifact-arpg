// Environment variants of the shared materials. They wrap materials.ts (never redefine lighting) to add what a built
// room needs: per-stone colour and baked AO, puddles on real slab heights, and a ghost version for pillars that stand in the way.
import * as THREE from 'three';
import { rubbleMaterial } from '../materials.ts';

type Hook = (sh: THREE.WebGLProgramParametersWithUniforms) => void;
export function wrap<M extends THREE.Material>(m: M, key: string, extra: Hook): M {
  const prev = m.onBeforeCompile, k0 = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s, r) => { prev.call(m, s, r); extra(s); }; m.customProgramCacheKey = () => k0() + '|' + key; return m;
}
const swap = (s: string, a: string, b: string) => { if (!s.includes(a)) { console.warn('env shader hook missing: ' + a.slice(0, 60)); return s; } return s.replace(a, () => b); };

/** A copy of a pillar's material that thins to a ghost above the foot. Only pillars that hide something wear it: its discard
 *  keeps the GPU from rejecting what lies behind. fade: 0 solid .. 1 ghost. */
export function ghost<M extends THREE.Material>(m: M): { mat: M; fade: { value: number } } {
  const fade = { value: 0 };
  return { fade, mat: wrap(m, 'ghost', s => {
    s.uniforms.uFade = fade;
    s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nvarying float vSeeY;'), '#include <project_vertex>', '#include <project_vertex>\nvSeeY = ( modelMatrix * vec4( transformed, 1. ) ).y;');
    s.fragmentShader = swap(swap(s.fragmentShader, '#include <common>', `#include <common>
varying float vSeeY; uniform float uFade;
// Offset by one so the pixels that stay are not the ones the half-size depth copy looks at, which would smear mist and shade over the ghost.
float seeBayer( vec2 p ) { ivec2 q = ( ivec2( p ) + 1 ) & 3; int i = q.x + q.y * 4; const float b[16] = float[16]( 0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5. ); return ( b[i] + .5 ) / 16.; }`),
    '#include <clipping_planes_fragment>', `if ( 1. - .88 * uFade * smoothstep( .25, .9, vSeeY ) < seeBayer( gl_FragCoord.xy ) ) discard;
#include <clipping_planes_fragment>`);
  }) };
}

/** Cut stone: rubble texture modulating vertex colour. puddles: world-space standing water that follows real height. */
export function stoneMat(puddles: boolean): THREE.MeshStandardMaterial {
  const m = rubbleMaterial({ wetness: 0.6 }); m.vertexColors = true; m.defines = { ...m.defines, KILN_FIXED: '', ...(puddles ? { KILN_PAVING: '' } : {}) };
  return wrap(m, puddles ? 'env-floor' : 'env-stone', s => {
    s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 aSurf; varying vec4 vSurf;'), '#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf;');
    s.fragmentShader = swap(swap(s.fragmentShader, '#include <common>', '#include <common>\nvarying vec4 vSurf;'), 'diffuseColor.rgb = S.a * uTint;', `
{
	// Noise is the costly part of this shader, so the three samples the rubble took (n1, n2, d) are used again here.
	${puddles ? 'vec4 kg = kGround( kW.xz ); float slow = kg.b;' : 'float slow = texture( kNoise, kW * .07 ).a;'}
	float lum; if ( level ) {${puddles ? ' lum = pv.r * 2.; n1.a = pv.g; n2.a = pv.b; d.b = pv.a;' : ''} } else lum = dot( S.a, vec3( .35, .45, .2 ) ) / .17; // the rubble pattern as a multiplier
	S.a = vColor.rgb * mix( 1., lum, .75 ) * ( .74 + .52 * slow ) * mix( vec3( .92, .98, 1.1 ), vec3( 1.1, 1., .88 ), n1.a );
	S.a *= 1. - .45 * smoothstep( .35, 0., vSurf.x ) ; S.ao = vSurf.x; S.r = clamp( vSurf.y + ( n2.a - .5 ) * .3, .2, 1. );
	if ( kWN.y < .95 ) { float seep = smoothstep( .5, .66, textureLod( kNoise, kW * vec3( .5, .13, .5 ) + .3, 0. ).a ) * ( 1. - kWN.y ) * .7; S.a *= 1. - .45 * seep; S.r = mix( S.r, .28, seep ); }
	${puddles ? 'if ( level ) { pn = ( pn - .5 ) * .8; kNw = normalize( kNw - vec3( pn.x, 0., pn.y ) ); } else ' : ''}kNw = normalize( kNw - ( n2.xyz - .5 ) * ${puddles ? '.16' : '.26'} - ( d.xyz - .5 ) * vec3( .16, 0., .16 ) );
${puddles ? `
	float lvl = ( kg.g + .075 ) * 34. - 1.7, depth = lvl - kW.y * 85. + ( d.b - .5 ) * .4, up = smoothstep( .3, .8, kWN.y );
	float film = smoothstep( -1.3, .2, depth ) * up, water = smoothstep( 0., .5, depth ) * up;
	S.a *= 1. - .5 * film; S.r = mix( S.r, .16, film * .8 ); S.a = mix( S.a, S.a * vec3( .5, .62, .66 ) * exp( - clamp( depth, 0., 9. ) * .12 ), water );
	if ( water > 0. ) { vec2 rp = ( textureLod( kNoise, vec3( kW.xz * .55 + kTime * .012, kTime * .05 ), 0. ).xy - .5 ) * .06;
	kNw = normalize( mix( kNw, vec3( rp.x, 1., rp.y ), water ) ); S.r = mix( S.r, .07, water ); S.ao = mix( S.ao, 1., water * .8 ); }` : ''}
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
