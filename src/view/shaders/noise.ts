// Shared GLSL noise. The 3D textures are baked once on the GPU by textures.ts from the periodic functions here.
export const HASH = /* glsl */`
vec3 h33( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }
vec3 h32( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( .1031, .1030, .0973 ) ); q += dot( q, q.yxz + 33.33 ); return fract( ( q.xxy + q.yzz ) * q.zyx ); }
float h12( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( .06711056, .00583715 ) ) ) ); }
`;
/** The one point in each cell of the fracture pattern, which repeats every 8 cells. Shared by the lookup table and the shader. */
export const SITE = 'vec3 kSite( vec3 c ) { return h33( mod( c, 8. ) + 7. ); }\n';
/** Tileable gradient noise in 2D and 3D; per = period in lattice cells. Range about -1..1. */
export const PERIODIC = HASH + /* glsl */`
float gn3( vec3 x, float per ) {
	vec3 i = floor( x ), f = x - i, u = f * f * f * ( f * ( f * 6. - 15. ) + 10. );
	float r = 0.;
	for ( int k = 0; k < 8; k ++ ) {
		vec3 o = vec3( k & 1, ( k >> 1 ) & 1, ( k >> 2 ) & 1 );
		vec3 g = h33( mod( i + o, per ) + 7. ) * 2. - 1.;
		vec3 w = mix( 1. - u, u, o );
		r += w.x * w.y * w.z * dot( g, f - o );
	}
	return r * 1.5;
}
float gn2( vec2 x, float per, float s ) {
	vec2 i = floor( x ), f = x - i, u = f * f * f * ( f * ( f * 6. - 15. ) + 10. );
	float r = 0.;
	for ( int k = 0; k < 4; k ++ ) {
		vec2 o = vec2( k & 1, k >> 1 );
		vec2 g = h32( mod( i + o, per ) + s * 17.3 ).xy * 2. - 1.;
		vec2 w = mix( 1. - u, u, o );
		r += w.x * w.y * dot( g, f - o );
	}
	return r * 1.6;
}
float fbm2( vec2 x, float per, float s, int oct ) { float a = .5, r = 0.; for ( int i = 0; i < oct; i ++ ) { r += a * gn2( x, per, s + float( i ) ); x *= 2.; per *= 2.; a *= .5; } return r; }
`;
