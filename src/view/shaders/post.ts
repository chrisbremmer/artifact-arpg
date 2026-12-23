// Post chain shaders (GLSL3, RawShaderMaterial). World positions are rebuilt from depth and three camera basis vectors.
import { HASH } from './noise.ts';
import { GROUND_GLSL, MOON_MAP_GLSL } from './globals.ts';

/** The picture fills only the corner uS of every texture, so its resolution can follow the frame rate without new textures.
 *  vUv is a texture coordinate (0..uS); screen position is vUv / uS. uTo: the corner this pass draws. uLim: the last texel of its source. */
export const FS_VERT = 'uniform vec2 uTo; in vec3 position; out vec2 vUv; void main() { vUv = ( position.xy * .5 + .5 ) * uTo; gl_Position = vec4( position.xy, 0., 1. ); }';
export const FS_HEAD = `precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow; precision highp samplerCubeShadow;
#define saturate(a) clamp( a, 0., 1. )
in vec2 vUv; out vec4 o; uniform vec2 uS, uLim;\n` + HASH;

/** uCam: camera position; uRight/uUp are scaled by tan(fov/2) so ray = fwd + right*x + up*y has unit depth. */
const DEPTH = /* glsl */`
uniform sampler2D tDepth; uniform vec3 uCam, uRight, uUp, uFwd; uniform vec2 uNF;
float linZ( float d ) { return uNF.x * uNF.y / ( uNF.y - d * ( uNF.y - uNF.x ) ); }
float zAt( vec2 uv ) { return linZ( textureLod( tDepth, min( uv, uS ), 0. ).r ); }
vec3 ray( vec2 uv ) { uv = uv / uS * 2. - 1.; return uFwd + uRight * uv.x + uUp * uv.y; }
vec3 wpos( vec2 uv ) { return uCam + ray( uv ) * zAt( uv ); }
`;
/** The passes below full resolution march through a half-size copy of linear depth: a quarter of the memory to walk over. */
const HALF = 'uniform highp sampler2D tHalf; float zHalf( vec2 uv ) { return textureLod( tHalf, min( uv, uS ), 0. ).r; } \n'
  // Positions are rebuilt exactly where the copied texel was, or flat ground would shade itself.
  + 'vec2 snap( vec2 uv ) { return ( floor( uv * vec2( textureSize( tHalf, 0 ) ) ) * 2. + .5 ) / vec2( textureSize( tDepth, 0 ) ); } vec3 wHalf( vec2 uv ) { return uCam + ray( snap( uv ) ) * zHalf( uv ); }\n';
export const HALF_FRAG = FS_HEAD + DEPTH + 'void main() { o = vec4( linZ( texelFetch( tDepth, min( ivec2( gl_FragCoord.xy ) * 2, ivec2( uLim * vec2( textureSize( tDepth, 0 ) ) ) ), 0 ).r ) ); }';
const PACK = 'vec2 pk( float z ) { float v = saturate( z / 64. ) * 255.; return vec2( floor( v ) / 255., fract( v ) ); } float upk( vec2 p ) { return ( p.x * 255. + p.y ) / 255. * 64.; }\n';

/** Ground-truth style ambient occlusion with cosine-weighted horizons. Output: occlusion, packed depth. */
export const AO_FRAG = FS_HEAD + DEPTH + HALF + PACK + /* glsl */`
uniform vec2 uPx; uniform float uProj; // uPx: one full-res texel; uProj: pixels per metre at 1 m, in uv height
void main() {
	vec2 at = snap( vUv ); float z = zAt( at ); if ( z > uNF.y * .97 ) { o = vec4( 1., pk( 63.9 ), 1. ); return; }
	vec3 P = uCam + ray( at ) * z;
	vec3 r = wpos( at + vec2( uPx.x, 0. ) ) - P, l = P - wpos( at - vec2( uPx.x, 0. ) ), u = wpos( at + vec2( 0., uPx.y ) ) - P, d = P - wpos( at - vec2( 0., uPx.y ) );
	vec3 N = normalize( cross( dot( r, r ) < dot( l, l ) ? r : l, dot( u, u ) < dot( d, d ) ? u : d ) );
	vec3 V = normalize( uCam - P ), R = normalize( uRight ), U = normalize( uUp );
	float n0 = ign( gl_FragCoord.xy ), n1 = fract( n0 * 7.13 + .37 * mod( gl_FragCoord.x + 2. * gl_FragCoord.y, 4. ) ), vis = 0.;
	vec2 rad = vec2( uProj * uPx.x / uPx.y, uProj ) * ( .95 / z );
	const int SL = AO_SLICES, ST = 4;
	for ( int s = 0; s < SL; s ++ ) {
		float ph = 3.14159265 * ( float( s ) + n0 ) / float( SL ); vec2 w = vec2( cos( ph ), sin( ph ) );
		vec3 dv = R * w.x + U * w.y, od = dv - V * dot( dv, V ), ax = normalize( cross( od, V ) );
		vec3 pn = N - ax * dot( N, ax ); float pl = length( pn ), cn = saturate( dot( pn, V ) / pl ), n = sign( dot( od, pn ) ) * acos( cn );
		vec2 hz = vec2( -1. );
		for ( int i = 0; i < ST; i ++ ) {
			float t = ( float( i ) + n1 ) / float( ST ); t = t * t + .012;
			vec2 off = w * rad * t;
			for ( int k = 0; k < 2; k ++ ) {
				vec3 q = wHalf( vUv + ( k == 0 ? off : - off ) ) - P; float len = length( q );
				float c = dot( q, V ) / max( len, 1e-4 );
				c = mix( c, -1., smoothstep( .35, 1.15, len ) );
				if ( k == 0 ) hz.x = max( hz.x, c ); else hz.y = max( hz.y, c );
			}
		}
		float h0 = n + clamp( - acos( hz.y ) - n, -1.5708, 1.5708 ), h1 = n + clamp( acos( hz.x ) - n, -1.5708, 1.5708 );
		vis += pl * .25 * ( ( cn + 2. * h0 * sin( n ) - cos( 2. * h0 - n ) ) + ( cn + 2. * h1 * sin( n ) - cos( 2. * h1 - n ) ) );
	}
	o = vec4( saturate( vis / float( SL ) ), pk( z ), 1. );
}`;
export const AO_BLUR = FS_HEAD + PACK + /* glsl */`
uniform sampler2D tMap; uniform vec2 uDir;
void main() {
	vec4 c = texture( tMap, vUv ); float z = upk( c.yz ), s = c.x, w = 1.;
	for ( int i = -3; i <= 3; i ++ ) { if ( i == 0 ) continue; vec4 q = textureLod( tMap, min( vUv + uDir * float( i ), uLim ), 0. ); float k = exp( - float( i * i ) * .14 ) * saturate( 1. - abs( upk( q.yz ) - z ) * 5. ); s += q.x * k; w += k; }
	o = vec4( s / w, c.yz, 1. );
}`;

/** Quarter-res scattering: raymarched moonlight against its shadow map, low mist, and flames with real shadows in the air. */
export const FOG_FRAG = FS_HEAD + DEPTH + HALF + 'uniform vec4 uKiln[10];\n' + GROUND_GLSL + MOON_MAP_GLSL + /* glsl */`
uniform sampler2DShadow tMoon; uniform samplerCubeShadow tHero; uniform sampler3D kNoise;
uniform mat4 uMoonMat; uniform vec3 uMoonCol, uHeroPos, uHeroCol, uAmb; uniform vec2 uHeroNF; uniform float kTime, uDust;
uniform vec4 uLP[4]; uniform vec3 uLC[4];
float mist( vec3 p ) {
	float n = textureLod( kNoise, p * vec3( .075, .16, .075 ) + vec3( kTime * .009, - kTime * .004, kTime * .006 ), 0. ).a, m = textureLod( kNoise, p * .29 - vec3( kTime * .013, 0., 0. ), 0. ).a;
	float wisps = smoothstep( .3, .78, n * .7 + m * .3 );
	return .004 * uDust + exp( - max( p.y, 0. ) * 1.9 ) * .034 * wisps + .005 * wisps * exp( - max( p.y - 1., 0. ) * .3 );
}
float heroShadow( vec3 v ) {
	vec3 a = abs( v ); float m = max( max( a.x, a.y ), a.z ), n = uHeroNF.x, f = uHeroNF.y; if ( m < n || m > f ) return 1.;
	return texture( tHero, vec4( v, f / ( f - n ) - n * f / ( ( f - n ) * m ) - .002 ) );
}
void main() {
	float z = zHalf( vUv ); vec3 rd = ray( vUv ); float k = length( rd ); rd /= k; float tEnd = min( z * k, 60. );
	const float TOP = 8.;
	float t0 = max( ( TOP - uCam.y ) / rd.y, 0. ), t1 = min( tEnd, ( -1.2 - uCam.y ) / rd.y ), j = ign( gl_FragCoord.xy );
	vec3 L = vec3( 0. ); float T = 1.;
	float cosM = dot( rd, uKiln[6].xyz ), g = .45, ph = ( 1. - g * g ) / pow( 1. + g * g - 2. * g * cosM, 1.5 ) * .25 + .12;
	if ( t1 > t0 ) {
		float dt = ( t1 - t0 ) / float( FOG_STEPS );
		for ( int i = 0; i < FOG_STEPS; i ++ ) {
			vec3 p = uCam + rd * ( t0 + ( float( i ) + j ) * dt );
			float d = mist( p ), m = kilnMoonMap( p );
			vec4 s = uMoonMat * vec4( p, 1. ); s.xyz /= s.w;
			float sh = all( lessThan( abs( s.xy - .5 ), vec2( .5 ) ) ) ? texture( tMoon, vec3( s.xy, s.z - .002 ) ) : 1.;
			float ext = d * dt;
			L += T * ext * ( uMoonCol * ph * m * sh * 6. + uAmb );
			T *= exp( - ext );
		}
	}
	// Flames: equi-angular steps cluster where the light is, so few are enough.
	// The glow falls off as 1 / (r^2 + 1.7^2), not 1 / r^2: a wide warm pool with no bright core, or it hides the hero standing behind it.
	vec3 q = uHeroPos - uCam; float tc = dot( q, rd ), h = sqrt( max( dot( q, q ) - tc * tc, 0. ) + 2.9 );
	float a0 = atan( max( t0, tc - 7. ) - tc, h ), a1 = atan( min( tEnd, tc + 7. ) - tc, h );
	if ( a1 > a0 && uHeroCol.r > .001 ) {
		float acc = 0.;
		for ( int i = 0; i < 8; i ++ ) {
			float a = mix( a0, a1, ( float( i ) + j ) / 8. ), t = tc + h * tan( a ); vec3 p = uCam + rd * t;
			acc += heroShadow( p - uHeroPos ) * ( .0014 + mist( p ) * .06 ) * smoothstep( 7., 2.5, length( p - uHeroPos ) );
		}
		L += uHeroCol * vec3( 1., .8, .55 ) * acc / 8. * ( a1 - a0 ) / h * T * mix( .16, .5, smoothstep( 1.5, 4.5, h ) ); // a hint of warmth; more of it greys the colours round the hero
	}
	for ( int i = 0; i < 4; i ++ ) {
		if ( uLP[i].w <= 0. ) continue;
		q = uLP[i].xyz - uCam; tc = dot( q, rd ); h = sqrt( max( dot( q, q ) - tc * tc, .03 ) );
		float R = uLP[i].w; if ( h > R ) continue; float c = sqrt( R * R - h * h );
		float b = atan( min( tEnd - tc, c ), h ) - atan( - c, h );
		if ( b > 0. ) L += uLC[i] * .0011 * min( b / h, 5. ) * smoothstep( R, R * .3, h ); // capped, or a burst of hits fogs the whole fight
	}
	o = vec4( L, T );
}`;
export const FOG_BLUR = FS_HEAD + DEPTH + HALF + /* glsl */`
uniform sampler2D tMap; uniform vec2 uDir;
void main() {
	float z = zHalf( vUv ); vec4 s = textureLod( tMap, vUv, 0. ); float w = 1.;
	for ( int i = -3; i <= 3; i ++ ) { if ( i == 0 ) continue; vec2 u = min( vUv + uDir * float( i ), uLim ); float k = exp( - float( i * i ) * .13 ) * saturate( 1.2 - abs( zHalf( u ) - z ) * .5 ); s += textureLod( tMap, u, 0. ) * k; w += k; }
	o = s / w;
}`;

/** Wet-floor reflections. The floor is y = 0 and puddles are a function of world x, z, so no G-buffer is needed. */
export const SSR_FRAG = FS_HEAD + DEPTH + HALF + /* glsl */`
uniform sampler2D tMap; uniform sampler3D kNoise; uniform mat4 uVP; uniform float kTime, uWetness; 
PUDDLE
void main() {
	o = vec4( 0. );
	float z = zHalf( vUv ); vec3 P = uCam + ray( vUv ) * z;
	if ( abs( P.y ) > .06 ) return;
	float pud = kPuddle( P.xz, uWetness ), wet = smoothstep( -.02, .06, pud ); if ( wet <= 0. ) return;
	vec2 rp = ( textureLod( kNoise, vec3( P.xz * .55 + kTime * .012, kTime * .05 ), 0. ).xy - .5 ) * .05;
	vec3 N = normalize( vec3( rp.x, 1., rp.y ) ), V = normalize( P - uCam ), D = reflect( V, N );
	float j = .5 + .5 * ign( gl_FragCoord.xy ), t = .03, prev = 0.;
	for ( int i = 0; i < SSR_STEPS; i ++ ) {
		float st = .07 + t * .16; t += st * ( i == 0 ? j : 1. );
		vec3 q = P + D * t; vec4 c = uVP * vec4( q, 1. ); vec2 uv = ( c.xy / c.w * .5 + .5 ) * uS;
		if ( any( greaterThan( abs( c.xy ), vec2( c.w ) ) ) ) return;
		float dz = c.w - zHalf( uv );
		if ( dz > 0. && dz < st * 1.6 + .25 ) {
			float lo = prev, hi = t; // refine
			for ( int k = 0; k < 6; k ++ ) { float m = .5 * ( lo + hi ); c = uVP * vec4( P + D * m, 1. ); uv = ( c.xy / c.w * .5 + .5 ) * uS; if ( c.w > zHalf( uv ) ) hi = m; else lo = m; }
			vec2 e = smoothstep( .5, .4, abs( uv / uS - .5 ) );
			float fr = .1 + .9 * pow( 1. - max( dot( - V, N ), 0. ), 4. );
			vec3 col = min( textureLod( tMap, uv, 0. ).rgb, vec3( 12. ) );
			o = vec4( col, 1. ) * wet * e.x * e.y * fr * exp( - hi * .28 );
			return;
		}
		prev = t;
	}
}`;

/** Small bokeh blur for reflections; a = coverage so empty texels do not darken edges. Most of the screen is dry: the outer half finds that out. */
export const SSR_BLUR = FS_HEAD + /* glsl */`
uniform sampler2D tMap; uniform vec2 uPx;
void main() { vec4 s = textureLod( tMap, vUv, 0. ); float r = ign( gl_FragCoord.xy ) * 6.283; for ( int i = 7; i >= 0; i -- ) { if ( i == 3 && s.a == 0. ) break; float a = r + float( i ) * 2.4, d = sqrt( ( float( i ) + .7 ) / 8. ); s += textureLod( tMap, min( vUv + vec2( cos( a ), sin( a ) * 1.6 ) * d * 3. * uPx, uLim ), 0. ); } o = s / 9.; }`;

/** First bloom step, straight to a quarter of the size: four filtered reads cover all sixteen pixels. Guards against NaN, soft threshold,
 *  weighted by brightness so single hot pixels do not flicker. */
export const BLOOM_PRE = FS_HEAD + /* glsl */`
uniform sampler2D tMap; uniform vec2 uPx;
vec4 s( vec2 d ) { vec3 c = textureLod( tMap, min( vUv + d * uPx, uLim ), 0. ).rgb; if ( ! ( c.r + c.g + c.b < 1e4 ) ) c = vec3( 0. ); float l = max( c.r, max( c.g, c.b ) ); c *= smoothstep( .35, 1.9, l ); return vec4( c, 1. ) / ( 1. + l * .35 ); }
void main() { vec4 c = s( vec2( -1., -1. ) ) + s( vec2( 1., -1. ) ) + s( vec2( -1., 1. ) ) + s( vec2( 1., 1. ) ); o = vec4( c.rgb / c.a, 1. ); }`;
export const BLOOM_DOWN = FS_HEAD + /* glsl */`
uniform sampler2D tMap; uniform vec2 uPx;
#define S(x,y) textureLod( tMap, min( vUv + vec2( x, y ) * uPx, uLim ), 0. ).rgb
void main() { vec3 c = S( 0., 0. ) * .125 + ( S( -2., 0. ) + S( 2., 0. ) + S( 0., -2. ) + S( 0., 2. ) ) * .0625 + ( S( -2., -2. ) + S( 2., -2. ) + S( -2., 2. ) + S( 2., 2. ) ) * .03125 + ( S( -1., -1. ) + S( 1., -1. ) + S( -1., 1. ) + S( 1., 1. ) ) * .125; o = vec4( c, 1. ); }`;
/** All levels added up in one pass at a quarter of the size. Each coarse level is read through a cubic B-spline (four filtered reads),
 *  so its pixels never show. Wide levels weigh nearly as much as narrow ones: a soft veil, not a hard ring. */
export const BLOOM_MIX = FS_HEAD + /* glsl */`
uniform sampler2D t0, t1, t2, t3, t4;
vec3 soft( sampler2D t ) {
	vec2 n = vec2( textureSize( t, 0 ) ), p = vUv * n - .5, f = fract( p ), g = 1. - f; p -= f;
	vec2 w0 = g * g * g / 6., w1 = 2. / 3. - .5 * f * f * ( 2. - f ), w3 = f * f * f / 6., w2 = 1. - w0 - w1 - w3, a = w0 + w1, b = w2 + w3, top = uS + .5 / n;
	vec2 u = min( ( p - .5 + w1 / a ) / n, top ), v = min( ( p + 1.5 + w3 / b ) / n, top );
	return ( textureLod( t, u, 0. ).rgb * a.x + textureLod( t, vec2( v.x, u.y ), 0. ).rgb * b.x ) * a.y + ( textureLod( t, vec2( u.x, v.y ), 0. ).rgb * a.x + textureLod( t, v, 0. ).rgb * b.x ) * b.y;
}
void main() { o = vec4( textureLod( t0, vUv, 0. ).rgb * .8 + soft( t1 ) * .736 + soft( t2 ) * .677 + soft( t3 ) * .623 + soft( t4 ) * .716, 1. ); }`;

/** uOn: which of AO, reflections and fog ran this frame. */
export const FINAL_FRAG = FS_HEAD + DEPTH + PACK + /* glsl */`
uniform sampler2D tMap, tAO, tFog, tBloom, tSSR; uniform vec2 uPx, uFogPx, uAoPx; uniform vec3 uOn; uniform float uBloom, kTime, uAspect, uDebug, uGrain; uniform vec3 uShade, uLift; uniform vec4 uFx; uniform vec2 uFx2; // hurt, lowHp, death, flash; slow, -
float lum( vec3 c ) { return dot( c, vec3( .2126, .7152, .0722 ) ); }
// Filmic shoulder with a gentle toe. White at about 9.
float curve( float x ) { x = max( x, 0. ); return x * ( x * 2.2 + .02 ) / ( x * ( x * 2.14 + .9 ) + .2 ); }
// Fire must climb deep orange -> orange -> gold -> cream. Per-channel curves alone go lemon; hue-preserving alone goes flat. Blend, then desaturate late and warm.
vec3 tone( vec3 c ) {
	float pk = max( max( c.r, c.g ), max( c.b, 1e-5 ) ), m = curve( pk );
	vec3 hue = c / pk * m, chan = vec3( curve( c.r ), curve( c.g ), curve( c.b ) );
	vec3 r = mix( hue, chan, .5 );
	return mix( r, vec3( m ) * vec3( 1., .965, .88 ), smoothstep( 1.6, 14., pk ) * .62 * ( c.b > c.r ? .6 : 1. ) );
}
vec3 fetch( vec2 uv ) {
	vec3 c = texture( tMap, uv ).rgb;
	return c.r + c.g + c.b < 1e4 ? c : vec3( 0. );
}
void main() {
	vec2 cc = vUv / uS - .5; float r2 = dot( cc * vec2( uAspect, 1. ), cc * vec2( uAspect, 1. ) );
	vec3 c;
	float ca = uFx.x * .006 + uFx2.x * .0025 + uFx.w * .003;
	if ( ca > .0002 ) { vec2 d = cc * ca * ( .3 + 2.2 * r2 ); c = vec3( fetch( vUv + d ).r, fetch( vUv ).g, fetch( vUv - d ).b ); } else c = fetch( vUv );
	float z = zAt( vUv );
	bool flat_ = false; // everything around this pixel is one surface
	if ( uOn.x > 0. ) { // depth-aware upsample
		float s = 0., w = 1e-4, far = 0.; for ( int i = 0; i < 4; i ++ ) { vec4 q = textureLod( tAO, min( vUv + ( vec2( i & 1, i >> 1 ) - .5 ) * uAoPx, uS ), 0. ); float e = abs( upk( q.yz ) - z ), k = 1. / ( .02 + e ); far = max( far, e ); s += q.x * k; w += k; }
		flat_ = far < .25;
		float ao = s / w; ao = pow( ao, 1.25 );
		// lit surfaces keep their light; occluded ones pick up a little of their own colour instead of going grey
		c *= mix( mix( vec3( ao ), vec3( 1. ), .35 * saturate( c / ( lum( c ) + .05 ) * .5 ) ), vec3( 1. ), saturate( lum( c ) * .55 ) );
		if ( uDebug == 1. ) { o = vec4( vec3( ao ), 1. ); return; }
	}
	if ( uOn.y > 0. ) { vec3 s = textureLod( tSSR, vUv, 0. ).rgb; c += s; if ( uDebug == 3. ) { o = vec4( s, 1. ); return; } }
	if ( uOn.z > 0. ) {
		vec4 s = vec4( 0. ); float w = 1e-4;
		if ( flat_ ) { s = textureLod( tFog, vUv, 0. ); w = 1.; } else for ( int i = 0; i < 4; i ++ ) { vec2 u = vUv + ( vec2( i & 1, i >> 1 ) - .5 ) * uFogPx; float k = 1. / ( .15 + abs( zAt( u ) - z ) ); s += textureLod( tFog, u, 0. ) * k; w += k; }
		s /= w; c = c * s.a + s.rgb; if ( uDebug == 2. ) { o = vec4( s.rgb * 3., 1. ); return; }
	}
	vec3 bl = textureLod( tBloom, vUv, 0. ).rgb * uBloom; if ( uDebug == 4. ) { o = vec4( bl, 1. ); return; }
	c += bl * vec3( 1., .93, .86 );
	c *= 1.12;

	// ---- moods, in scene light
	float hurt = uFx.x, low = uFx.y, death = uFx.z;
	float edge = smoothstep( .12, .95, r2 ), beat = .72 + .28 * pow( .5 + .5 * sin( kTime * 5.2 ), 3. );
	c = mix( c, c * vec3( 1.25, .32, .2 ) + vec3( .3, .02, .008 ) * edge, saturate( hurt * ( .25 + edge ) + low * beat * edge * .8 ) );
	c += vec3( 1.5, 1.2, .85 ) * uFx.w * uFx.w * .8; c *= 1. + uFx.w * .5;

	c = tone( c );
	// ---- grade: shadows lean to the biome's own dark (blue slate in the Breakage), highlights lean cream, mid contrast up a touch
	float l = lum( c );
	c = mix( c, c * uShade + uLift, ( 1. - smoothstep( 0., .34, l ) ) * .75 );
	c = mix( c, c * vec3( 1.035, 1., .95 ), smoothstep( .35, .9, l ) );
	c = mix( vec3( lum( c ) ), c, 1.02 );
	// death: the world goes to cold ash, only fire keeps its colour
	float warm = smoothstep( .12, .5, c.r - c.b ); float dl = lum( c );
	c = mix( c, mix( vec3( dl ) * vec3( .74, .84, 1.02 ), c, warm * .85 ), death ); c *= 1. - death * .35 * edge;
	c = mix( c, mix( vec3( dl ) * vec3( .9, .97, 1.08 ), c, .72 ), uFx2.x * .8 );
	c = mix( c, mix( vec3( dl ), c, .55 ), low * .45 * ( 1. - warm ) );
	c *= 1. - ( .34 + .2 * uFx2.x + .15 * low ) * smoothstep( .1, 1.05, r2 );

	c = saturate( c );
	c = mix( c * 12.92, 1.055 * pow( max( c, 1e-5 ), vec3( 1. / 2.4 ) ) - .055, step( .0031308, c ) );
	// grain: triangular, strongest in the lower mids; also dithers the dark gradients
	vec2 gp = gl_FragCoord.xy + floor( fract( kTime * 23.7 ) * 512. ) * vec2( 1., 7. );
	float gr = h12( gp ) + h12( gp + 91.7 ) - 1.;
	float l1 = lum( c ); o = vec4( c + gr * mix( .0025, .0055 + .012 * ( 1. - l1 ) * smoothstep( .0, .12, l1 ), uGrain ), mix( l1, 1., uGrain ) );
}`;

/** Edge smoothing on the finished picture, for tiers without MSAA. Finds the edge's direction from luma (in alpha), walks along it
 *  both ways to its ends, and shifts the sample across the edge by how far along it this pixel sits. Then the grain. */
export const FXAA_FRAG = FS_HEAD + /* glsl */`
uniform sampler2D tMap; uniform vec2 uPx; uniform float kTime, uGrain;
#define L(x,y) textureLod( tMap, vUv + vec2( x, y ) * uPx, 0. ).a
void main() {
	vec4 m = textureLod( tMap, vUv, 0. ); float n = L( 0., 1. ), s = L( 0., -1. ), e = L( 1., 0. ), w = L( -1., 0. );
	float hi = max( m.a, max( max( n, s ), max( e, w ) ) ), lo = min( m.a, min( min( n, s ), min( e, w ) ) ), range = hi - lo; vec3 c = m.rgb;
	if ( range > max( .035, hi * .11 ) ) {
		float ne = L( 1., 1. ), nw = L( -1., 1. ), se = L( 1., -1. ), sw = L( -1., -1. );
		float eh = abs( nw + sw - 2. * w ) + 2. * abs( n + s - 2. * m.a ) + abs( ne + se - 2. * e ), ev = abs( nw + ne - 2. * n ) + 2. * abs( w + e - 2. * m.a ) + abs( sw + se - 2. * s );
		bool hz = eh >= ev; float a = hz ? s : w, b = hz ? n : e, ga = abs( a - m.a ), gb = abs( b - m.a ), g = max( ga, gb ) * .25;
		vec2 across = hz ? vec2( 0., uPx.y ) : vec2( uPx.x, 0. ), along = hz ? vec2( uPx.x, 0. ) : vec2( 0., uPx.y ); if ( ga >= gb ) across = - across;
		float mid = .5 * ( m.a + ( ga >= gb ? a : b ) ); vec2 p = vUv + across * .5; float dp = 0., dn = 0., lp = 0., ln = 0.; bool pd = false, nd = false;
		for ( int i = 0; i < 9; i ++ ) {
			float st = i < 4 ? 1. : i < 7 ? 2. : 4.;
			if ( ! pd ) { dp += st; lp = textureLod( tMap, p + along * dp, 0. ).a - mid; pd = abs( lp ) >= g; }
			if ( ! nd ) { dn += st; ln = textureLod( tMap, p - along * dn, 0. ).a - mid; nd = abs( ln ) >= g; }
			if ( pd && nd ) break;
		}
		bool nearP = dp < dn; float shift = ( ( nearP ? lp : ln ) < 0. ) != ( m.a - mid < 0. ) ? .5 - min( dp, dn ) / ( dp + dn ) : 0.;
		float sub = saturate( abs( ( 2. * ( n + s + e + w ) + ne + nw + se + sw ) / 12. - m.a ) / range ); sub = sub * sub * ( 3. - 2. * sub ); shift = max( shift, sub * sub * .6 );
		c = textureLod( tMap, vUv + across * shift, 0. ).rgb;
	}
	float l = dot( c, vec3( .2126, .7152, .0722 ) ); if ( uGrain == 0. ) { o = vec4( c, l ); return; } // the upscaler comes next
	vec2 gp = gl_FragCoord.xy + floor( fract( kTime * 23.7 ) * 512. ) * vec2( 1., 7. ); float gr = h12( gp ) + h12( gp + 91.7 ) - 1.;
	o = vec4( c + gr * ( .0055 + .012 * ( 1. - l ) * smoothstep( .0, .12, l ) ), 1. );
}`;

/** Scale the smoothed picture up to the canvas without the blur of plain filtering. Twelve pixels around the spot are weighed by a
 *  sharp kernel (close to Lanczos, two lobes) that is stretched along the local edge and squeezed across it, so slanted edges stay
 *  clean. The result may not leave the range of the four nearest, which stops halos. Then the grain, at full resolution. */
export const UPSCALE_FRAG = FS_HEAD + /* glsl */`
uniform sampler2D tMap; uniform float kTime;
void main() {
	vec2 p = vUv * vec2( textureSize( tMap, 0 ) ) - .5, f = fract( p ); ivec2 b = ivec2( floor( p ) ), hi = ivec2( uLim * vec2( textureSize( tMap, 0 ) ) );
	#define T(x,y) texelFetch( tMap, clamp( b + ivec2( x, y ), ivec2( 0 ), hi ), 0 )
	vec4 c00 = T( 0, 0 ), c10 = T( 1, 0 ), c01 = T( 0, 1 ), c11 = T( 1, 1 ), a = T( 0, -1 ), c = T( 1, -1 ), d = T( -1, 0 ), e = T( 2, 0 ), g = T( -1, 1 ), h = T( 2, 1 ), i = T( 0, 2 ), j = T( 1, 2 );
	// slope of brightness at the four nearest, blended to this spot
	vec2 s00 = vec2( c10.a - d.a, c01.a - a.a ), s10 = vec2( e.a - c00.a, c11.a - c.a ), s01 = vec2( c11.a - g.a, i.a - c00.a ), s11 = vec2( h.a - c01.a, j.a - c10.a );
	vec4 w = vec4( ( 1. - f.x ) * ( 1. - f.y ), f.x * ( 1. - f.y ), ( 1. - f.x ) * f.y, f.x * f.y );
	vec2 s = s00 * w.x + s10 * w.y + s01 * w.z + s11 * w.w; float m = length( s ), all = length( s00 ) * w.x + length( s10 ) * w.y + length( s01 ) * w.z + length( s11 ) * w.w;
	float edge = smoothstep( .5, .95, m / ( all + 1e-4 ) ) * smoothstep( .02, .12, m ); vec2 n = m > 1e-4 ? s / m : vec2( 1., 0. );
	float across = 1. + .1 * edge, along = 1. - .38 * edge; vec4 sum = vec4( 0. );
	#define K(q,X,Y) { vec2 v = vec2( X, Y ) - f; v = vec2( dot( v, n ) * across, dot( v, vec2( - n.y, n.x ) ) * along ); float r = min( dot( v, v ), 4. ), t = 1. - r * .25; t *= t; sum += vec4( q.rgb, 1. ) * ( ( 1. - r ) * t * t ); }
	K( c00, 0., 0. ) K( c10, 1., 0. ) K( c01, 0., 1. ) K( c11, 1., 1. ) K( a, 0., -1. ) K( c, 1., -1. ) K( d, -1., 0. ) K( e, 2., 0. ) K( g, -1., 1. ) K( h, 2., 1. ) K( i, 0., 2. ) K( j, 1., 2. )
	vec3 q = sum.rgb / sum.a; q += .3 * ( q - ( c00 + c10 + c01 + c11 + a + c + d + e + g + h + i + j ).rgb / 12. ); // a little sharper, for the detail 80% lost
	q = clamp( q, min( min( c00.rgb, c10.rgb ), min( c01.rgb, c11.rgb ) ), max( max( c00.rgb, c10.rgb ), max( c01.rgb, c11.rgb ) ) );
	vec2 gp = gl_FragCoord.xy + floor( fract( kTime * 23.7 ) * 512. ) * vec2( 1., 7. ); float gr = h12( gp ) + h12( gp + 91.7 ) - 1., l = dot( q, vec3( .2126, .7152, .0722 ) );
	o = vec4( q + gr * ( .0055 + .012 * ( 1. - l ) * smoothstep( .0, .12, l ) ), 1. );
}`;
