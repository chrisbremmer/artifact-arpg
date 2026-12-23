// Scene-wide lighting that every three.js lit material gets, by patching ShaderChunk once before anything compiles:
//  - the moon only shines through broken holes in the roof (uKiln), plus a faint floor of light everywhere
//  - soft, contact-hardening shadows for the hero fire and wide PCF for the moon
//  - lights out of range skip the BRDF
import * as THREE from 'three';

/** vec4 uKiln[10]: 0..5 roof holes (x, z on the ground, radius, strength); 6 direction to the moon, light outside the holes; 7 time, moon intensity, -, -;
 *  8 and 9 measuring switches, 0 = normal: no hero shadow, no moon shadow, flat ceramic, flat stone; no direct light, no stone noise, -, -.
 *  A typed array survives three's per-material uniform cloning by reference, so one write reaches every material. */
export const kiln = new Float32Array(40);
export const HOLES = 6;
/** Metres of ground the baked map covers, centred on the room. */
export const MAP_SIZE = 56;

export const MOON_GLSL = /* glsl */`
uniform vec4 uKiln[10];
const vec2 KTURN[6] = vec2[6]( TURNS ); // cos, sin of i * 1.9: each hole is a differently turned, squashed slot
// How much moon reaches a world position: follow the ray down to y = 0 and test it against the roof holes.
float kilnMoon( vec3 wp ) {
	vec2 q = wp.xz - uKiln[6].xz * ( wp.y / uKiln[6].y );
	vec2 w = q + 0.16 * vec2( sin( q.y * 3.1 + q.x * 1.3 ), sin( q.x * 2.7 - q.y * 1.7 ) ) + 0.05 * sin( q.yx * 9.0 + 1.0 );
	float m = 0.0;
	for ( int i = 0; i < 6; i ++ ) {
		vec4 h = uKiln[i];
		vec2 d = w - h.xy;
		vec2 t = KTURN[i];
		d = mat2( t.x, t.y, - t.y, t.x ) * d * vec2( 1.0, 1.35 );
		float l = length( d );
		m += h.w * ( 1.0 - smoothstep( h.z * 0.72, h.z * 1.08, l ) );
	}
	return uKiln[6].w + min( m, 1.0 );
}
`.replace('TURNS', () => Array.from({ length: 6 }, (_, i) => `vec2( ${Math.cos(i * 1.9).toFixed(7)}, ${Math.sin(i * 1.9).toFixed(7)} )`).join(', '));
/** The baked map of the ground (textures.ts), one read, for anything that has kMap bound. */
export const GROUND_GLSL = /* glsl */`
uniform sampler2D kMap; // r moonlight through the roof, g how far under water the ground lies, b slow tint noise
vec4 kGround( vec2 xz ) { return textureLod( kMap, xz / MAP_SIZE + .5, 0. ); }
`.replace('MAP_SIZE', () => MAP_SIZE.toFixed(1));
/** kilnMoon from that map. */
export const MOON_MAP_GLSL = 'float kilnMoonMap( vec3 wp ) { return uKiln[6].w + kGround( wp.xz - uKiln[6].xz * ( wp.y / uKiln[6].y ) ).r; }\n';

/** Lighting for ceramic, stone and gold, in place of three's (KILN_LIT). The same GGX model written for what this scene has: point light 0
 *  is the hero with a shadow, the rest are the pool, brightest first and dark ones last, then the moon, the sky and the environment.
 *  Clay and coat share the half vector and Fresnel, and energy lost to multiple scattering is added back once. */
const LIT = /* glsl */`
vec3 geometryPosition = - vViewPosition, geometryNormal = normal, geometryViewDir = normalize( vViewPosition );
{
	vec3 V = geometryViewDir, N = normal, f0 = material.specularColorBlended, dif = vec3( 0. ), spc = vec3( 0. ), L, C, H;
	float nv = clamp( dot( N, V ), 1e-3, 1. ), al = material.roughness * material.roughness, a2 = al * al, nl, d, f;
	#ifdef USE_CLEARCOAT
		vec3 Nc = clearcoatNormal, cs = vec3( 0. ); bool coat = material.clearcoat > 0.;
		float cv = clamp( dot( Nc, V ), 1e-3, 1. ), cl = material.clearcoatRoughness * material.clearcoatRoughness, c2 = cl * cl;
		#define K_FACING ( max( dot( L, N ), dot( L, Nc ) ) > 0. )
		#define K_COAT if ( coat ) { nl = saturate( dot( Nc, L ) ); d = saturate( dot( Nc, H ) ); d = d * d * ( c2 - 1. ) + 1.; cs += C * ( nl * c2 / ( d * d * max( mix( 2. * nl * cv, nl + cv, cl ), 1e-4 ) ) * f ); }
	#else
		#define K_FACING ( dot( L, N ) > 0. )
		#define K_COAT
	#endif
	// The visibility term is Hammon's fit to Smith GGX: no square roots.
	#define K_LIGHT { H = normalize( L + V ); f = 1. - saturate( dot( V, H ) ); d = f * f; f = .04 + .96 * d * d * f; nl = saturate( dot( N, L ) ); d = saturate( dot( N, H ) ); d = d * d * ( a2 - 1. ) + 1.; \
		dif += C * ( nl * ( 1. - f ) ); spc += C * ( nl * a2 / ( d * d * max( mix( 2. * nl * nv, nl + nv, al ), 1e-4 ) ) ) * ( f0 + ( 1. - f0 ) * ( ( f - .04 ) / .96 ) ); K_COAT }
	if ( uKiln[9].x == 0. ) { // measuring switch
	#if NUM_POINT_LIGHTS > 0
	{
		PointLight p = pointLights[ 0 ]; L = p.position - geometryPosition; float l = length( L ); L /= l;
		if ( l < p.distance && K_FACING ) {
			C = p.color * getDistanceAttenuation( l, p.distance, p.decay );
			#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
				PointLightShadow s = pointLightShadows[ 0 ];
				if ( receiveShadow && uKiln[8].x == 0. ) C *= getPointShadow( pointShadowMap[ 0 ], s.shadowMapSize, s.shadowIntensity, s.shadowBias, s.shadowRadius, vPointShadowCoord[ 0 ], s.shadowCameraNear, s.shadowCameraFar );
			#endif
			if ( C.r > 1e-4 ) K_LIGHT
		}
		for ( int i = 1; i < NUM_POINT_LIGHTS; i ++ ) {
			p = pointLights[ i ]; if ( p.color.r + p.color.g + p.color.b <= 0. ) break;
			L = p.position - geometryPosition; l = dot( L, L ); if ( l >= p.distance * p.distance || ! K_FACING ) continue;
			l = sqrt( l ); L /= l; C = p.color * getDistanceAttenuation( l, p.distance, p.decay ); K_LIGHT
		}
	}
	#endif
	#if NUM_DIR_LIGHTS > 0
		L = directionalLights[ 0 ].direction;
		if ( K_FACING ) {
			C = directionalLights[ 0 ].color * kilnMoonMap( ( ( vec4( geometryPosition, 1. ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz );
			#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
				DirectionalLightShadow m = directionalLightShadows[ 0 ];
				if ( receiveShadow && uKiln[8].y == 0. ) C *= getShadow( directionalShadowMap[ 0 ], m.shadowMapSize, m.shadowIntensity, m.shadowBias, m.shadowRadius, vDirectionalShadowCoord[ 0 ] );
			#endif
			if ( C.b > 1e-4 ) K_LIGHT
		}
	#endif
	}
	vec2 ab = texture2D( dfgLUT, vec2( material.roughness, nv ) ).rg; vec3 ms = 1. + f0 * ( 1. / ( ab.x + ab.y ) - 1. );
	reflectedLight.directDiffuse = dif * material.diffuseContribution * RECIPROCAL_PI; reflectedLight.directSpecular = spc * ms * ( .5 * RECIPROCAL_PI );
	vec3 irr = ambientLightColor + getIBLIrradiance( N );
	#if NUM_HEMI_LIGHTS > 0
		irr += getHemisphereLightIrradiance( hemisphereLights[ 0 ], N );
	#endif
	reflectedLight.indirectDiffuse = irr * material.diffuseContribution * ( RECIPROCAL_PI * ( 1. - .04 * ab.x - ab.y ) );
	reflectedLight.indirectSpecular = getIBLRadiance( V, N, material.roughness ) * ( f0 * ab.x + ab.y ) * ms;
	#ifdef USE_CLEARCOAT
		clearcoatSpecularDirect = cs * ( .5 * RECIPROCAL_PI );
		if ( coat ) { ab = texture2D( dfgLUT, vec2( material.clearcoatRoughness, cv ) ).rg; clearcoatSpecularIndirect = getIBLRadiance( V, Nc, material.clearcoatRoughness ) * ( .04 * ab.x + ab.y ); }
	#endif
}
#ifdef USE_CLEARCOAT
	vec3 geometryClearcoatNormal = clearcoatNormal;
#endif
`;

/** For the benchmark: paint a material family one flat colour. s: which component of uKiln[8]. */
export const flatSwitch = (s: 'z' | 'w', color: string) => `#include <clipping_planes_fragment>\n\tif ( uKiln[8].${s} > 0. ) { gl_FragColor = vec4( ${color}, 1. ); return; }`;

let done = false;
export function patchShaderChunks(): void {
  if (done) return; done = true;
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  const sub = (chunk: string, from: string, to: string) => {
    if (!C[chunk].includes(from)) throw new Error(`three.js changed: ${chunk} has no "${from.slice(0, 60)}"`);
    C[chunk] = C[chunk].replaceAll(from, to);
  };
  for (const lib of Object.values(THREE.ShaderLib)) (lib.uniforms as Record<string, THREE.IUniform>).uKiln = { value: kiln };

  C.lights_pars_begin += MOON_GLSL;
  // Surfaces facing away from a light, or out of its range, skip everything about it: falloff, shadow taps and both speculars.
  const L = C.lights_fragment_begin, re = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  const wrap = (s: string, from: string, test: string) => { const a = s.indexOf(from), b = s.indexOf(re, a); if (a < 0 || b < 0) throw new Error('three.js changed: ' + from); return s.slice(0, a) + test + ' {\n' + s.slice(a, b + re.length) + '\n}' + s.slice(b + re.length); };
  const facing = 'max( dot( kilnL, geometryNormal ), dot( kilnL, geometryClearcoatNormal ) ) > 0.0';
  let l = wrap(L, 'getPointLightInfo( pointLight,', `kilnL = pointLight.position - geometryPosition; if ( ( pointLight.distance == 0.0 || dot( kilnL, kilnL ) < pointLight.distance * pointLight.distance ) && ${facing} )`);
  l = wrap(l, 'getDirectionalLightInfo( directionalLight,', `kilnL = directionalLight.direction; if ( ${facing} )`);
  C.lights_fragment_begin = l.replace('IncidentLight directLight;', 'IncidentLight directLight; vec3 kilnL;');
  sub('lights_fragment_begin', '( directLight.visible && receiveShadow ) ? getPointShadow(', '( directLight.visible && receiveShadow && uKiln[8].x == 0.0 ) ? getPointShadow(');
  sub('lights_fragment_begin', '( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', '( directLight.visible && receiveShadow && uKiln[8].y == 0.0 ) ? getShadow( directionalShadowMap');
  // Bare clay has no coat: do not light one.
  sub('lights_physical_pars_fragment', 'clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat(', 'if ( material.clearcoat > 0.0 ) clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat(');
  sub('lights_fragment_maps', 'clearcoatRadiance += getIBLRadiance(', 'if ( material.clearcoat > 0.0 ) clearcoatRadiance += getIBLRadiance(');
  sub('lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );', /* glsl */`getDirectionalLightInfo( directionalLight, directLight );
		#if UNROLLED_LOOP_INDEX == 0
		directLight.color *= kilnMoon( ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz );
		#endif`);
  // Skip lights that do not reach this pixel, or whose shadow is complete.
  sub('lights_fragment_begin', 'RE_Direct( directLight, geometryPosition,', 'if ( directLight.color.r + directLight.color.g + directLight.color.b > 1e-4 ) RE_Direct( directLight, geometryPosition,');

  // Disk points as constants, turned once per pixel: the stock helper runs a sine, a cosine and a square root for every read.
  const disk = (n: number) => `vec2[${n}]( ${Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + 0.5) / n), t = i * 2.399963229728653; return `vec2( ${(Math.cos(t) * r).toFixed(6)}, ${(Math.sin(t) * r).toFixed(6)} )`; }).join(', ')} )`;
  const TURN = 'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;';
  sub('shadowmap_pars_fragment', TURN, TURN + ' mat2 turn = mat2( cos( phi ), sin( phi ), - sin( phi ), cos( phi ) );');
  C.shadowmap_pars_fragment = `const vec2 KD8[8] = ${disk(8)}; const vec2 KD4[4] = ${disk(4)};\n` + C.shadowmap_pars_fragment;

  // Directional: 8 rotated taps instead of 5, smoother at the wide radius the moon uses. The outer four go first; where they all
  // agree the pixel is fully lit or fully dark and the inner four are skipped. Only penumbrae pay for all eight.
  const pcf = C.shadowmap_pars_fragment, a = pcf.indexOf('shadow = (\n'), b = pcf.indexOf(') * 0.2;', a);
  if (a < 0 || b < 0) throw new Error('three.js changed: PCF block');
  C.shadowmap_pars_fragment = pcf.slice(0, a) + /* glsl */`shadow = 0.0;
				for ( int i = 4; i < 8; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + ( turn * KD8[ i ] ) * radius, shadowCoord.z ) );
				if ( shadow > 0.001 && shadow < 3.999 ) {
					for ( int i = 0; i < 4; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + ( turn * KD8[ i ] ) * radius, shadowCoord.z ) );
					shadow *= 0.125;
				} else shadow *= 0.25;` + pcf.slice(b + ') * 0.2;'.length);

  // Point: estimate how close the blocker is to the light by testing a receiver pulled to 45% of the distance. Blockers near the
  // flame give wide, faint penumbrae; blockers near the surface stay crisp. Works with comparison samplers, so filtering stays free.
  const p = C.shadowmap_pars_fragment, s = p.indexOf('float texelSize = shadowRadius / shadowMapSize.x;'), e = p.indexOf('shadow *= 0.2;', s);
  if (s < 0 || e < 0) throw new Error('three.js changed: point shadow block');
  C.shadowmap_pars_fragment = p.slice(0, s) + /* glsl */`
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2; mat2 turn = mat2( cos( phi ), sin( phi ), - sin( phi ), cos( phi ) );
			float unit = shadowRadius / shadowMapSize.x, near = 0.0;
			// The widest ring first: where it is all lit or all dark, so is everything inside it. That is most of the screen, for 5 reads and not 8 to 12.
			// The middle one keeps shadows thinner than the ring.
			shadow = texture( shadowMap, vec4( bd3D, depthA + depthB / max( max( absDir.x, absDir.y ), absDir.z ) ) );
			for ( int i = 7; i >= 4; i -- ) {
				vec2 o = ( turn * KD8[ i ] ) * unit * 5.0; vec3 direction = bd3D + tangent * o.x + bitangent * o.y; vec3 ad = abs( direction );
				shadow += texture( shadowMap, vec4( direction, depthA + depthB / max( max( ad.x, ad.y ), ad.z ) ) );
			}
			if ( shadow < 0.001 || shadow > 4.999 ) shadow *= 0.2; else {
			for ( int i = 0; i < 4; i ++ ) {
				vec2 o = ( turn * KD4[ i ] ) * unit * 4.0;
				vec3 direction = bd3D + tangent * o.x + bitangent * o.y;
				vec3 ad = abs( direction );
				near += 1.0 - texture( shadowMap, vec4( direction, depthA + depthB / ( 0.45 * max( max( ad.x, ad.y ), ad.z ) ) ) );
			}
			float spread = unit * mix( 1.0, 5.0, near * 0.25 );
			shadow = 0.0;
			for ( int i = 7; i >= 0; i -- ) {
				vec2 o = ( turn * KD8[ i ] ) * spread;
				vec3 direction = bd3D + tangent * o.x + bitangent * o.y;
				vec3 ad = abs( direction );
				shadow += texture( shadowMap, vec4( direction, depthA + depthB / max( max( ad.x, ad.y ), ad.z ) ) );
			}
			shadow *= 0.125; }` + p.slice(e + 'shadow *= 0.2;'.length);

  C.lights_physical_pars_fragment += `\n#ifdef KILN_LIT\n${MOON_MAP_GLSL}\n#endif\n`;
  C.lights_fragment_begin = `#ifdef KILN_LIT\n${LIT}\n#else\n${C.lights_fragment_begin}\n#endif`;
  for (const k of ['lights_fragment_maps', 'lights_fragment_end']) C[k] = `#ifndef KILN_LIT\n${C[k]}\n#endif`;

  // A single absurd texel would crawl through MSAA and bloom.
  sub('opaque_fragment', 'gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'gl_FragColor = vec4( outgoingLight.r + outgoingLight.g + outgoingLight.b < 1e6 ? clamp( outgoingLight, 0.0, 40.0 ) : vec3( 0.0 ), diffuseColor.a );');
}
