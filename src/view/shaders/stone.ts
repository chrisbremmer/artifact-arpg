// World-space stone: wet flags for floors, triplanar masonry for walls, object-space broken stone for rubble.
import { GROUND_GLSL } from './globals.ts';
import { HASH } from './noise.ts';
import { SPEC_AA } from './ceramic.ts';

/** KILN_FIXED: built scenery never moves, so object space is world space and two varyings go. */
export const STONE_VERT_PARS = 'varying vec3 kW; varying vec3 kWN;\n#ifndef KILN_FIXED\nvarying vec3 kO; varying vec3 kON;\n#endif';
/** Appended after <worldpos_vertex>'s position is known. */
export const STONE_VERT = /* glsl */`
{
	vec4 wp = vec4( transformed, 1.0 ); vec3 on = objectNormal;
	#ifndef KILN_FIXED
		kO = transformed; kON = on;
		#ifdef USE_INSTANCING
			wp = instanceMatrix * wp; on = mat3( instanceMatrix ) * on; kO += float( gl_InstanceID ) * vec3( .37, .73, .19 );
		#endif
	#endif
	kW = ( modelMatrix * wp ).xyz; kWN = normalize( mat3( modelMatrix ) * on );
}`;
export const STONE_PARS = HASH + GROUND_GLSL + SPEC_AA + /* glsl */`
varying vec3 kW; varying vec3 kWN;
#ifdef KILN_FIXED
	#define kO kW
	#define kON kWN
#else
	varying vec3 kO; varying vec3 kON;
#endif
uniform highp sampler3D kNoise, kDetail; uniform sampler2D kSA, kSN, kPave, kPaveN; uniform float kTime, uWetness; uniform vec3 uTint;
struct KStone { vec3 a; float r; vec3 n; float h, ao; };
// Puddles gather where the ground is low. Shared with the reflection pass in post, so keep it a function of world x, z alone.
float kPuddle( vec2 w, float wet ) { return kGround( w ).g + wet * .1; }
`;
export const FLOOR_SURFACE = /* glsl */`
vec3 kNw = normalize( kWN ); KStone S;
{
	vec2 uv = kW.xz / 8.;
	vec4 a = texture( kSA, uv ), n = texture( kSN, uv );
	vec4 big = texture( kNoise, vec3( kW.xz * .06, .13 ) ), mid = texture( kNoise, vec3( kW.xz * .31, .57 ) ), fin = texture( kDetail, vec3( kW.xz * .9, .4 ) );
	S.a = a.rgb * a.rgb * ( .72 + .56 * big.a ) * mix( vec3( .93, .98, 1.08 ), vec3( 1.08, 1., .9 ), mid.a );
	S.h = ( n.b - .75 ) * 8.; S.ao = n.a; S.r = a.a; S.n = vec3( ( n.xy * 2. - 1. ) * vec2( 1., 1. ), 0. );
	// damp everywhere: darker, a little glossier, in patches
	float damp = uWetness * smoothstep( .3, .62, mid.a * .55 + big.a * .55 );
	S.a *= 1. - .38 * damp; S.r = mix( S.r, S.r * .42 + .03, damp );
	// standing water: level surface that drowns joints first, slab tops last
	float lvl = kPuddle( kW.xz, uWetness ) * 34. - 1.6, depth = lvl - S.h + ( fin.b - .5 ) * .35;
	float film = smoothstep( -1.1, .2, depth ) * uWetness, water = smoothstep( .0, .45, depth ) * min( uWetness * 1.6, 1. );
	S.a *= 1. - .45 * film; S.r = mix( S.r, .2, film * .8 );
	S.a = mix( S.a, S.a * vec3( .5, .62, .66 ) * exp( - max( depth, 0. ) * .12 ), water );
	vec2 rp = ( texture( kNoise, vec3( kW.xz * .55 + kTime * .012, kTime * .05 ) ).xy - .5 ) * .16;
	S.n.xy = mix( S.n.xy, rp * .07, water ); S.r = mix( S.r, .17, water ); S.ao = mix( S.ao, 1., water * .8 );
}
kNw = normalize( kNw + vec3( S.n.x, 0., S.n.y ) * abs( kNw.y ) );
diffuseColor.rgb = S.a * uTint;
`;
export const WALL_SURFACE = /* glsl */`
vec3 kNw = normalize( kWN ); KStone S;
{
	vec3 w = pow( abs( kNw ), vec3( 6. ) ); w /= w.x + w.y + w.z;
	vec4 A = vec4( 0. ), N = vec4( 0. ); vec3 bump = vec3( 0. );
	vec2 ux = kW.zy / 4., uy = kW.xz / 4., uz = kW.xy / 4. + vec2( .37, 0. );
	vec4 t;
	vec2 dx, dy;
	dx = dFdx( ux ); dy = dFdy( ux ); if ( w.x > .02 ) { A += w.x * textureGrad( kSA, ux, dx, dy ); t = textureGrad( kSN, ux, dx, dy ); N += w.x * t; bump += w.x * vec3( 0., t.y * 2. - 1., t.x * 2. - 1. ); }
	dx = dFdx( uz ); dy = dFdy( uz ); if ( w.z > .02 ) { A += w.z * textureGrad( kSA, uz, dx, dy ); t = textureGrad( kSN, uz, dx, dy ); N += w.z * t; bump += w.z * vec3( t.x * 2. - 1., t.y * 2. - 1., 0. ); }
	dx = dFdx( uy ); dy = dFdy( uy ); if ( w.y > .02 ) { A += w.y * textureGrad( kSA, uy, dx, dy ); t = textureGrad( kSN, uy, dx, dy ); N += w.y * t; bump += w.y * vec3( t.x * 2. - 1., 0., t.y * 2. - 1. ); }
	vec4 big = texture( kNoise, kW * .09 ), mid = texture( kNoise, kW * vec3( .5, .16, .5 ) + .3 );
	S.a = A.rgb * A.rgb * ( .7 + .6 * big.a ); S.r = A.a; S.h = N.b; S.ao = N.a;
	// seep: dark wet runs down the face, damp and moss toward the foot
	float run = smoothstep( .52, .68, mid.a * .75 + big.a * .3 ) * uWetness, foot = smoothstep( 1.4, 0., kW.y + ( mid.a - .5 ) * 1.2 );
	S.a *= 1. - .5 * run - .28 * foot; S.a = mix( S.a, vec3( .03, .046, .036 ), foot * .35 * smoothstep( .45, .6, big.a + ( 1. - S.ao ) * .2 ) );
	S.r = mix( S.r, .27, max( run, foot * .5 * uWetness ) );
	kNw = normalize( kNw + bump );
}
diffuseColor.rgb = S.a * uTint;
`;
/** What a level rubble stone looks like, for textures.paving. Frequencies are nudged so that five metres repeat. */
export const PAVING_BAKE = /* glsl */`
void main() {
	vec3 p = vec3( vUv.x, 0., vUv.y ) * 5.; vec4 n1 = textureLod( kNoise, p * .8 + .2, 0. ), n2 = textureLod( kNoise, p * 3., 0. ), d = textureLod( kDetail, p * 2.2, 0. );
	vec3 a = mix( vec3( .1, .115, .15 ), vec3( .235, .25, .285 ), smoothstep( .25, .75, n1.a * .6 + n2.a * .4 ) ) * ( .8 + .4 * d.b ) * ( 1. - .4 * d.g ) * ( 1. - .24 * smoothstep( .45, .65, n1.a ) );
	o0 = vec4( dot( a, vec3( .35, .45, .2 ) ) / .34, n1.a, n2.a, d.b );
	o1 = vec4( ( ( n1.xz - .5 ) * .192 + ( n2.xz - .5 ) * .384 + ( d.xz - .5 ) * .16 ) * 1.25 + .5, 0., 1. );
}`;
/** KILN_PAVING: level stones read the baked tile, their edges and sides still read the volumes. */
export const RUBBLE_SURFACE = /* glsl */`
vec3 kNw = normalize( kWN ); KStone S;
#ifdef KILN_PAVING
	vec4 pv = texture( kPave, kW.xz * .2 ); vec2 pn = texture( kPaveN, kW.xz * .2 ).xy; vec3 kdx = dFdx( kO ), kdy = dFdy( kO ); bool level = kWN.y > .95;
	if ( uKiln[9].y > 0. ) { pv = vec4( .5 ); pn = vec2( .5 ); }
	#define kTex(t,p,f) textureGrad( t, p, kdx * f, kdy * f )
#else
	const bool level = false;
	#define kTex(t,p,f) texture( t, p )
#endif
vec4 n1 = vec4( .5 ), n2 = n1, d = n1; // env/mats.ts reuses these
if ( uKiln[9].y == 0. && ! level ) { n1 = kTex( kNoise, kO * .8 + .2, .8 ); n2 = kTex( kNoise, kO * 2.9, 2.9 ); d = kTex( kDetail, kO * 2.1, 2.1 ); } // measuring switch
if ( ! level ) {
	S.a = mix( vec3( .1, .115, .15 ), vec3( .235, .25, .285 ), smoothstep( .25, .75, n1.a * .6 + n2.a * .4 ) ) * ( .8 + .4 * d.b );
	S.a *= 1. - .4 * d.g; S.r = .8 + ( n2.a - .5 ) * .3; S.ao = 1.; S.h = 0.;
	float damp = uWetness * smoothstep( .45, .65, n1.a ); S.a *= 1. - .4 * damp; S.r = mix( S.r, .35, damp );
	vec3 g = ( n1.xyz - .5 ) * 16. * .012 + ( n2.xyz - .5 ) * 16. * .014;
	g -= kON * dot( g, kON ); kNw = normalize( kNw - g ); // rubble is small and mostly unrotated-scale, so object axes will do
}
diffuseColor.rgb = S.a * uTint;
`;
export const STONE_NORMAL = 'normal = normalize( ( viewMatrix * vec4( kNw, 0. ) ).xyz );';
export const STONE_LIGHTS = '#include <lights_physical_fragment>\nmaterial.roughness = kAA( normal, material.roughness );';
export const STONE_AO = 'reflectedLight.indirectDiffuse *= S.ao; reflectedLight.indirectSpecular *= S.ao; reflectedLight.directDiffuse *= mix( 1., S.ao, .6 ); reflectedLight.directSpecular *= mix( 1., S.ao, .8 );';
