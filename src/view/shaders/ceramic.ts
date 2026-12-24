// The hero shader: fired clay, glaze, fire-lit cracks and kintsugi, all in the object's rest space so it never swims.
import { GROUND_GLSL } from './globals.ts';
import { HASH, SITE } from './noise.ts';

export const CERAMIC_VERT_PARS = /* glsl */`
attribute vec3 aRest; attribute vec4 aSurf;
varying vec3 kRest; varying vec4 kSurf; flat varying vec3 kOff;
uniform float uSeed;
`;
/** Replaces <begin_vertex>. Missing attributes read as (0,0,0,1), which is how defaults are detected. */
export const CERAMIC_VERT = /* glsl */`
#include <begin_vertex>
kRest = dot( aRest, aRest ) == 0.0 ? position : aRest;
kSurf = aSurf == vec4( 0., 0., 0., 1. ) ? vec4( 1., .72, 0., 0. ) : aSurf;
#ifdef USE_COLOR
	if ( color.r + color.g + color.b == 0. ) vColor.rgb = vec3( 1. );
#endif
float kId = uSeed;
#ifdef USE_INSTANCING
	kId += float( gl_InstanceID ) * 1.618;
#endif
kOff = fract( vec3( .7548, .5698, .3247 ) * kId * 7.13 ) * 8.;
`;

export const CERAMIC_PARS = HASH + GROUND_GLSL + SITE + /* glsl */`
varying vec3 kRest; varying vec4 kSurf; flat varying vec3 kOff;
uniform highp sampler3D kNoise, kDetail; uniform highp usampler3D kCells;
uniform float kTime, uFlash, uCrack, uSeams, uGlazeAmt, uDissolve, uWet, uTop, uBottom, uCell;
uniform vec3 uFire, uGlaze, uRim; uniform vec4 uBare; uniform float uLit;

// Surface gradient bump (Mikkelsen) from an analytic height gradient: no 2x2 derivative blocks.
vec3 kBump( vec3 N, vec3 px, vec3 py, vec2 dH ) {
	vec3 r1 = cross( py, N ), r2 = cross( N, px ); float det = dot( px, r1 );
	return normalize( abs( det ) * N - sign( det ) * ( dH.x * r1 + dH.y * r2 ) );
}
// Voronoi walls in 3D. Each wall carries a random rank so walls can open or be mended one at a time, as whole fractures.
struct KEdge { float open, gold; vec3 gOpen, gGold; float wOpen; float any; };
// kCells lists, for every eighth of a cell, the eight walls that can matter there, so this looks at 12 sites and not 54.
vec3 kCell( uint k ) { return vec3( k & 7u, ( k >> 3 ) & 7u, ( k >> 6 ) & 7u ) - 2.; }
KEdge kEdges( vec3 x, vec3 n, float crack, float seams ) {
	ivec3 v = ivec3( floor( x * 8. ) ); vec3 ip = vec3( v >> 3 ), fp = x - ip, mr, mo; uvec4 list = texelFetch( kCells, v & 63, 0 ); float md = 99.; uint mk = 0u;
	for ( int i = 0; i < 4; i ++ ) { // the nearest site is always among the first few
		uint k = ( list[ i >> 1 ] >> ( ( i & 1 ) * 16 ) ) & 511u; vec3 g = kCell( k ), o = kSite( ip + g ), r = g + o - fp; float d = dot( r, r );
		if ( d < md ) { md = d; mr = r; mo = o; mk = k; }
	}
	KEdge e; e.open = e.gold = e.any = 9.; e.wOpen = 0.; e.gOpen = e.gGold = vec3( 0. );
	for ( int i = 0; i < 8; i ++ ) {
		uint k = ( list[ i >> 1 ] >> ( ( i & 1 ) * 16 ) ) & 511u; if ( k == mk ) continue;
		vec3 g = kCell( k ), o = kSite( ip + g ), r = g + o - fp, q = r - mr; q *= inversesqrt( dot( q, q ) );
		float d = dot( .5 * ( mr + r ), q ), nq = dot( n, q );
		d *= inversesqrt( max( 1. - nq * nq, .04 ) ); // distance along the surface, so walls that graze it do not smear
		vec3 s = o + mo; float rank = fract( s.x * 5.31 + s.y * 7.77 + s.z * 3.13 );
		e.any = min( e.any, d );
		if ( rank < seams ) { if ( d < e.gold ) { e.gold = d; e.gGold = q; } }
		else { float w = smoothstep( 0., .35, crack * 1.35 - ( 1. - rank ) ); if ( w > 0. && d / w < e.open ) { e.open = d / w; e.wOpen = w; e.gOpen = q; } }
	}
	return e;
}
`;

/** Two leaner builds of this shader exist for scenery (stillCeramic in materials.ts):
 *  KILN_STILL never cracks, dissolves, gets poured on or gets wet. It has no discard, so tile-based GPUs can reject hidden pixels.
 *  KILN_BARE is unglazed clay: no glaze and no clearcoat.
 *  KILN_GRAIN is added only while a piece dissolves (materials.ts), for the same reason: characters are many layers deep.
 *  After <color_fragment>. Leaves its results in k* variables that the later hooks pick up. */
export const CERAMIC_SURFACE = /* glsl */`
vec3 kp = kRest + kOff, kdx = dFdx( kRest ), kdy = dFdy( kRest );
vec4 kn1 = texture( kNoise, kp * .9 ), kn2 = texture( kNoise, kp * 3.1 + .37 ), kd = texture( kDetail, kp * 2.3 );
vec3 kG1 = ( kn1.xyz - .5 ) * 16. * .9, kG2 = ( kn2.xyz - .5 ) * 16. * 3.1;
float kpx = max( length( kdx ), length( kdy ) ); // metres per pixel, to fade detail before it aliases
vec2 kDH = vec2( 0. ); // extra height slope already in screen space
vec3 kEmit = vec3( 0. ), kGrad = vec3( 0. ), kGradCoat; // kGrad: height gradient, metres per metre
float kAo = clamp( kSurf.x, 0., 1. ), kCav = 1. - kAo;

#ifdef KILN_GRAIN
// ---- arrival: grains knit together from the ground up
if ( uDissolve > 0. ) {
	float g = kn2.a * .5 + kd.b * .3 + kd.a * .2, y = clamp( ( kRest.y - uBottom ) / ( uTop - uBottom ), 0., 1. );
	float e = g * .55 + .45 - ( uDissolve * 1.65 - ( 1. - y ) * .6 );
	if ( e < 0. ) discard;
	kEmit += ( uFire + vec3( 1., .42, .1 ) ) * ( 2.6 * exp( - e * 34. ) + .5 * exp( - e * 9. ) );
}
#endif

// ---- fired clay
vec3 kAlb = max( diffuseColor.rgb, vec3( .001 ) ); // MSAA extrapolates past triangle edges, and pow() of a negative is NaN
float kRingP = kRest.y * 330. + ( kn1.a - .5 ) * 9., kRingF = 1. - smoothstep( .0022, .008, kpx );
float kRing = sin( kRingP ), kMask = smoothstep( .36, .62, kSurf.z + ( kn2.a - .5 ) * .22 ); // glaze edge wanders a little
kAlb *= .84 + .32 * kn1.a + .16 * ( kd.a - .5 ) + ( kd.b - .5 ) * .14;
kAlb = mix( kAlb, kAlb * vec3( .36, .3, .27 ), kd.g * .55 * ( 1. - .5 * kMask ) );
kAlb *= 1. + kRing * .035 * kRingF;
kAlb *= mix( vec3( .42, .36, .34 ), vec3( 1. ), smoothstep( 0., .85, kAo ) );
float kRough = clamp( kSurf.y + ( kn2.a - .5 ) * .22 + ( kd.b - .5 ) * .1, .2, 1. ), kMetal = 0., kCoat = 0., kCoatR = .1;
kGrad += kG1 * .006 + kG2 * .0022;
kGrad.y += cos( kRingP ) * .03 * kRingF;

// ---- glaze: glass that ran while molten. Thick in recesses and low down, thin and broken to bare clay on edges
float kThick = 0.;
#ifndef KILN_BARE
if ( kMask > 0. ) {
	kThick = clamp( .42 + kCav * 1.1 + ( kn1.a - .5 ) * .9, 0., 1.4 );
	vec3 g = pow( kAlb, vec3( mix( .82, 1.55, kThick ) ) );
	g = mix( g, kAlb * vec3( 1.05, .74, .5 ), ( 1. - smoothstep( .05, .3, kThick ) ) * .6 );
	float hair = 1. - smoothstep( .0, .05 + kpx * 14., kd.r );
	g *= 1. - hair * .22;
	kAlb = mix( kAlb, g, kMask ); kRough = mix( kRough, .3, kMask * .85 );
	kCoat = kMask * mix( .75, 1., smoothstep( .1, .6, kThick ) ); kCoatR = .07 + hair * .1 + kd.g * .04;
	kGrad *= 1. - kMask * .72;
	// a soft bead where the glaze stopped running
	kGrad += kG2 * .0035 * ( 1. - abs( kMask * 2. - 1. ) );
}

#endif

// ---- boon glaze poured over the body: it runs down in fingers of very different length, thins to the clay on every edge and pools in the hollows
float kPour = 0.;
#ifndef KILN_STILL
if ( uGlazeAmt > 0. ) {
	vec2 a = kRest.xz + kOff.xz;
	float n1 = texture( kNoise, vec3( a.x * 1.5, .21, a.y * 1.5 ) ).a, n2 = texture( kNoise, vec3( a.x * 4.2, .67, a.y * 4.2 ) ).a;
	float H = uTop - uBottom, drip = pow( smoothstep( .36, .8, n2 ), 1.4 ) * .42 + ( n1 - .5 ) * 1.1 - .12;
	float front = mix( uTop + .12 * H, uBottom - .1 * H, uGlazeAmt ) - drip * H * smoothstep( 0., .12, uGlazeAmt ) * ( 1. - .7 * smoothstep( .8, 1., uGlazeAmt ) );
	if ( uBare.w > 0. ) front += .6 * H * ( 1. - smoothstep( .75, 1.25, length( kRest - uBare.xyz ) / uBare.w + ( n2 - .5 ) * .5 ) ); // the face stays clear
	float s = kRest.y - front; // metres above the running edge
	vec2 ds = vec2( dFdx( s ), dFdy( s ) ); float dl = length( ds ) + 1e-6, rim = smoothstep( .15, .04, s ); s *= min( kpx / dl, 1. ); // now metres from the edge, sideways too
	kPour = smoothstep( - .5 * kpx, .5 * kpx + .001, s );
	float bead = exp( - max( s, 0. ) * 60. ) * kPour * rim;
	kDH += ds / dl * kpx * rim * kPour * ( 1.5 * exp( - max( s, 0. ) * 110. ) - .35 * exp( - abs( s - .02 ) * 110. ) );
	kAlb *= 1. - .45 * exp( min( s, 0. ) * 130. ) * ( 1. - kPour ); // contact shade under the rim of glaze
	float t = clamp( .34 + bead * .8 + kCav * 1.3 + ( kn1.a - .5 ) * 1.1 + ( n2 - .5 ) * .5, 0., 1.5 ), body = dot( kAlb, vec3( .3, .5, .2 ) );
	vec3 tint = mix( vec3( dot( uGlaze, vec3( .3, .59, .11 ) ) ), uGlaze, .8 ) * .4; // the interface colour is a light; fired glaze is deeper and duller
	vec3 g = pow( max( tint, vec3( .004 ) ), vec3( mix( .78, 1.3, t ) ) ) * ( .8 + .4 * kn2.a ) * ( .5 + 1.5 * min( body, .6 ) ); // paint and throwing rings show through
	float edge = 1. - smoothstep( .12, .5, t ); // breaks to the body colour where thin
	g = mix( g, g * .4 + kAlb * vec3( .8, .58, .44 ), edge * .85 );
	kAlb = mix( kAlb, g, kPour ); kRough = mix( kRough, .32, kPour ); kCoat = mix( kCoat, 1., kPour ); kCoatR = mix( kCoatR, .055, kPour );
	kGrad *= 1. - kPour * .45;
	kThick = mix( kThick, t, kPour );
}
#endif

kGradCoat = kGrad * mix( 1., .45, max( kMask, kPour ) );

// ---- fractures
float kGold = 0., kHeat = 0.;
#ifndef KILN_STILL
if ( uCrack + uSeams > 0. ) {
	vec3 cp = ( kRest + kOff ) * uCell; // gentle bends plus a little tooth: walls must stay long, clean fractures
	cp += .13 * sin( cp.yzx * 2.1 + kOff ) + .035 * sin( cp.zxy * 7.3 + kOff.yzx ) + ( vec3( kd.b, kd.a, kn2.a ) - .5 ) * .05;
	KEdge e = kEdges( cp, normalize( cross( kdx, kdy ) + 1e-9 ), uCrack, uSeams );
	float px = kpx * uCell;
	if ( e.gold < 1. ) { // kintsugi: a proud, slightly uneven bead of metal
		float w = max( .036 + .03 * ( kn2.a - .5 ), px * .85 ), t = e.gold / w;
		kGold = 1. - smoothstep( 1. - min( px / w, .6 ), 1. + min( px / w, .6 ), t );
		kGrad = mix( kGrad, kG2 * .004, kGold ) + e.gGold * min( t, 1. ) * 1.25 * kGold; // gGold points at the wall, where the bead is highest
		kGradCoat = mix( kGradCoat, kGrad, kGold );
		float groove = exp( - max( t - 1., 0. ) * 2.2 ) * ( 1. - kGold ); // lacquer line and contact shade beside the bead
		kAlb *= 1. - groove * .5;
	}
	if ( e.open < 9. && uCrack > 0. ) {
		float w = max( .02 + .075 * uCrack, px * .9 ), t = e.open / w, n = kn2.a * .6 + kd.b * .4;
		float flick = .74 + .3 * sin( kTime * 2.1 + kn1.a * 9. + kOff.x ) + .1 * sin( kTime * 7. + kn1.a * 40. ); // breathes slowly: mended gold never moves
		float core = 1. - smoothstep( .5, 1.05, t + ( n - .5 ) * .5 );
		float lip = exp( - max( t - 1., 0. ) * 1.1 ) * ( 1. - core );
		float halo = exp( - t * .42 ) * e.wOpen;
		float cut = ( 1. - kGold );
		kHeat = core * cut;
		kAlb *= 1. - ( lip * .85 + .5 * exp( - t * .5 ) * uCrack ) * cut * ( 1. - core ); kRough = mix( kRough, .95, max( lip * .6, core ) ); kCoat *= 1. - max( core, lip * .8 ) * cut;
		kGrad -= e.gOpen * lip * .95 * cut; kGradCoat -= e.gOpen * lip * .6 * cut;
		float hot = smoothstep( .62, .0, t + ( n - .5 ) * .4 ) * ( .35 + .65 * uCrack );
		vec3 fire = mix( uFire, vec3( 1., .13, .012 ) * ( uFire.r + 1.1 * min( uFire.r * 3., 1. ) ), .85 ); // much redder than gold, and out once the piece is cold
		vec3 hotCol = mix( fire, vec3( dot( fire, vec3( .5, .4, .1 ) ) ) * vec3( 1.8, .62, .14 ), hot * hot * hot * .6 );
		kEmit += cut * flick * ( hotCol * core * ( .6 + 2. * hot * hot * hot ) + fire * halo * ( .06 + .34 * uCrack ) * ( .25 + kAlb ) );
	}
}
if ( kGold > 0. ) {
	kAlb = mix( kAlb, vec3( 1., .69, .25 ) * ( .88 + .2 * kn2.a ), kGold ); kMetal = kGold; kRough = mix( kRough, .24 + .16 * kd.b, kGold ); kCoat *= 1. - kGold;
}

#endif

// ---- inner fire through mouths, eyes and thin walls
float kIn = clamp( kSurf.w, 0., 1. );
if ( kIn > .001 ) {
	float roil = .8 + .4 * ( texture( kNoise, kRest * 1.7 - vec3( 0., kTime * .35, 0. ) ).a - .5 ) * 2.;
	float h = kIn * kIn * roil;
	kEmit += mix( uFire, vec3( dot( uFire, vec3( .5, .4, .1 ) ) ) * vec3( 1.35, 1., .56 ), h * .55 ) * h * 3.2;
	kAlb *= 1. - .6 * kIn;
}
// ---- wet slip sheen
#ifndef KILN_STILL
if ( uWet > 0. ) { float w = uWet * smoothstep( .15, .55, kn1.a + kCav * .4 + uWet * .3 ); kAlb *= 1. - .42 * w * ( 1. - kGold ); kRough = mix( kRough, .22, w * .8 ); kCoat = max( kCoat, w * .9 * ( 1. - kGold ) ); kCoatR = mix( kCoatR, .12, w * .6 ); kGradCoat *= 1. - .6 * w; }
#endif
diffuseColor.rgb = kAlb;
`;
export const CERAMIC_ROUGH = 'float roughnessFactor = kRough;', CERAMIC_METAL = 'float metalnessFactor = kMetal;';
export const CERAMIC_NORMAL = /* glsl */`
vec3 kvx = dFdx( - vViewPosition ), kvy = dFdy( - vViewPosition );
#ifdef USE_CLEARCOAT
	vec3 kNc = kBump( nonPerturbedNormal, kvx, kvy, vec2( dot( kGradCoat, kdx ), dot( kGradCoat, kdy ) ) + kDH );
#endif
normal = kBump( nonPerturbedNormal, kvx, kvy, vec2( dot( kGrad, kdx ), dot( kGrad, kdy ) ) + kDH );
`;
/** Specular antialiasing: fold normal variance inside the pixel into roughness, so highlights widen instead of sparkling. */
export const SPEC_AA = /* glsl */`
float kAA( vec3 n, float r ) { vec3 a = dFdx( n ), b = dFdy( n ); float k = min( .5 * ( dot( a, a ) + dot( b, b ) ), .2 ); return sqrt( sqrt( min( r * r * r * r + k, 1. ) ) ); }
`;
export const CERAMIC_LIGHTS = /* glsl */`
#include <lights_physical_fragment>
material.roughness = kAA( normal, material.roughness );
#ifdef USE_CLEARCOAT
	material.clearcoat = clamp( kCoat, 0., 1. ); material.clearcoatRoughness = kAA( kNc, max( kCoatR, .05 ) );
#endif
`;
export const CERAMIC_AO = /* glsl */`
{
	float ao = mix( 1., kAo, .9 );
	reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= mix( ao * ao, 1., .15 ); reflectedLight.directDiffuse *= mix( 1., ao, .35 );
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect *= ao;
	#endif
}
#ifndef KILN_STILL
{
	float edge = 1. - saturate( dot( normal, geometryViewDir ) );
	totalEmissiveRadiance += uRim * edge * edge * edge * ( .3 + 1.7 * edge ); // keeps the hero's outline in a crowd
	// hit flash: the outline and whatever the light already catches go white-hot, the rest stays, so three struck bodies are still three
	if ( uFlash > 0. ) totalEmissiveRadiance += uFlash * ( vec3( 3.6, 2.7, 1.7 ) * smoothstep( .35, .95, edge ) + ( reflectedLight.directDiffuse + reflectedLight.directSpecular ) * 1.6 + diffuseColor.rgb * vec3( .8, .55, .35 ) );
}
#endif
`;
