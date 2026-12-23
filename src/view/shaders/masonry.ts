// Tileable stone, evaluated once per texel. Height in roughly centimetres drives normal, occlusion and dirt.
const COMMON = /* glsl */`
float sdBox( vec2 p, vec2 b, float r ) { vec2 q = abs( p ) - b + r; return length( max( q, 0. ) ) + min( max( q.x, q.y ), 0. ) - r; }
struct Slab { float d; vec2 id; vec2 c; vec2 half_; }; // distance to the slab outline (negative inside), its id and centre
// Courses of uneven depth, each split into slabs of uneven width. x in tile units 0..N.
Slab slabs( vec2 x, float N, float rows, float seed, float gap, float round_ ) {
	Slab s; s.d = 9.;
	float rh = N / rows;
	float row = floor( x.y / rh );
	for ( int j = -1; j <= 1; j ++ ) {
		float r = mod( row + float( j ), rows );
		float y0 = ( row + float( j ) ) * rh + ( h12( vec2( r, seed ) ) - .5 ) * rh * .7;
		float y1 = ( row + float( j ) + 1. ) * rh + ( h12( vec2( mod( r + 1., rows ), seed ) ) - .5 ) * rh * .7;
		float cols = floor( rows * ( .62 + .5 * h12( vec2( r, seed + 5. ) ) ) + .5 ), cw = N / cols;
		float xo = x.x + h12( vec2( r, seed + 9. ) ) * cw, col = floor( xo / cw );
		for ( int i = -1; i <= 1; i ++ ) {
			float c = mod( col + float( i ), cols );
			float x0 = ( col + float( i ) ) * cw + ( h12( vec2( c, r + seed * 3. ) ) - .5 ) * cw * .72;
			float x1 = ( col + float( i ) + 1. ) * cw + ( h12( vec2( mod( c + 1., cols ), r + seed * 3. ) ) - .5 ) * cw * .72;
			vec2 ce = vec2( x0 + x1, y0 + y1 ) * .5, ha = vec2( x1 - x0, y1 - y0 ) * .5 - gap;
			vec2 q = vec2( xo, x.y ) - ce;
			vec3 h = h32( vec2( c, r ) + seed );
			q += ( h.x - .5 ) * .05 * vec2( q.y, - q.x ); // slightly turned
			float d = sdBox( q, ha, round_ * ( .5 + h.y ) );
			if ( d < s.d ) { s.d = d; s.id = vec2( c, r ); s.c = q; s.half_ = ha; }
		}
	}
	return s;
}
`;
const OUT = /* glsl */`
void main() {
	vec3 al; float ro, ao; float h = height( vUv, al, ro, ao, true );
	float e = 1. / RES; vec3 a2; float r2, o2;
	float hx = height( vUv + vec2( e, 0 ), a2, r2, o2, false ) - height( vUv - vec2( e, 0 ), a2, r2, o2, false );
	float hy = height( vUv + vec2( 0, e ), a2, r2, o2, false ) - height( vUv - vec2( 0, e ), a2, r2, o2, false );
	vec2 g = vec2( hx, hy ) * RES / ( 2. * SIZE ) * .01; // cm to m
	vec3 n = normalize( vec3( - g, 1. ) );
	o0 = vec4( sqrt( al ), ro ); // sqrt: cheap gamma so darks survive 8 bits
	o1 = vec4( n.xy * .5 + .5, clamp( h / 8. + .75, 0., 1. ), ao );
}`;
/** 8 m tile. */
export const FLAGS_GLSL = '#define RES 2048.\n#define SIZE 8.\n' + COMMON + /* glsl */`
float height( vec2 uv, out vec3 al, out float ro, out float ao, bool full ) {
	vec2 x = uv * SIZE;
	vec2 wob = vec2( fbm2( uv * 24., 24., 1., 4 ), fbm2( uv * 24., 24., 2., 4 ) );
	Slab s = slabs( x + wob * .06, SIZE, 7., 3., .014, .07 );
	vec3 id = h32( s.id * 1.7 + 4. ), id2 = h32( s.id * 2.3 + 31. );
	float grit = fbm2( uv * 64., 64., 5., 5 ), lump = fbm2( uv * 12., 12., 7., 4 ), fine = gn2( uv * 512., 512., 9. );
	float in_ = - s.d; // metres inside the outline
	float chip = max( 0., fbm2( uv * 40., 40., 12., 3 ) - .1 ) * .22; // broken arrises
	float bevel = smoothstep( 0., .055 + .05 * id.z, in_ - chip );
	bevel = 1. - ( 1. - bevel ) * ( 1. - bevel );
	// wear: dished centre, slight tilt per slab, a few cracked across
	vec2 u = s.c / s.half_;
	float dish = .35 * ( dot( u, u ) - .6 );
	vec2 tilt = ( id2.xy - .5 ) * 3.2;
	float ca = id.x * 6.28, cl = abs( dot( s.c, vec2( cos( ca ), sin( ca ) ) ) + .16 * fbm2( uv * 20., 20., 21., 4 ) * 2. + ( id.y - .5 ) * .3 );
	float crack = id2.z > .68 ? 1. - smoothstep( .004, .016, cl ) : 0.;
	float crackSoft = id2.z > .68 ? 1. - smoothstep( .0, .07, cl ) : 0.;
	float pit = smoothstep( .28, .5, fbm2( uv * 90., 90., 15., 3 ) );
	float top = dish + dot( tilt, s.c ) + lump * 1.1 + grit * .55 + fine * .05 - pit * .5 + ( id.y - .5 ) * 1.4;
	float joint = - 3.2 + lump * .8 + grit * 1.2 + fine * .1;
	float h = mix( joint, top, bevel ) - crack * 1.6 - crackSoft * .35;
	if ( full ) {
		vec3 cool = vec3( .112, .126, .152 ), light_ = vec3( .215, .225, .245 ), warm = vec3( .185, .165, .15 );
		al = mix( cool, light_, clamp( id.z * 1.1 - .05 + lump * .7, 0., 1. ) ) * ( .8 + .4 * id2.y );
		al = mix( al, warm, smoothstep( .62, 1., id.x ) * .55 );
		al *= 1. + grit * .75 + fine * .1;
		al *= 1. - pit * .35;
		al += vec3( .06, .06, .058 ) * ( 1. - smoothstep( .0, .05, abs( in_ - .045 - chip ) ) ) * bevel; // worn pale edge
		vec3 grime = vec3( .035, .033, .032 ) * ( 1. + grit );
		al = mix( grime, al, smoothstep( .0, .85, bevel ) );
		float moss = smoothstep( .08, .4, fbm2( uv * 7., 7., 33., 4 ) + ( 1. - bevel ) * .22 );
		al = mix( al, vec3( .045, .062, .05 ), moss * .4 );
		al *= 1. - crack * .75;
		ro = clamp( .62 + grit * .3 - lump * .22 + ( 1. - bevel ) * .25 + pit * .2 - id2.x * .12, .3, 1. );
		ao = clamp( smoothstep( -.02, .09, in_ - chip ) * .75 + .25, 0., 1. ) * ( 1. - crack * .6 ) * ( 1. - crackSoft * .15 );
	}
	return h;
}` + OUT;
/** 4 m tile, x along the wall, y up. */
export const WALL_GLSL = '#define RES 1024.\n#define SIZE 4.\n' + COMMON + /* glsl */`
float height( vec2 uv, out vec3 al, out float ro, out float ao, bool full ) {
	vec2 x = uv * SIZE;
	vec2 wob = vec2( fbm2( uv * 14., 14., 1., 4 ), fbm2( uv * 14., 14., 2., 4 ) );
	Slab s = slabs( x + wob * .045, SIZE, 8., 8., .006, .04 );
	vec3 id = h32( s.id * 1.3 + 9. ), id2 = h32( s.id * 2.9 + 3. );
	float grit = fbm2( uv * 40., 40., 5., 5 ), lump = fbm2( uv * 9., 9., 7., 4 ), fine = gn2( uv * 256., 256., 9. );
	float in_ = - s.d, chip = max( 0., fbm2( uv * 26., 26., 12., 3 ) - .05 ) * .2;
	float bevel = smoothstep( 0., .06, in_ - chip ); bevel = 1. - ( 1. - bevel ) * ( 1. - bevel );
	float pit = smoothstep( .25, .5, fbm2( uv * 50., 50., 15., 3 ) );
	float top = lump * 2. + grit * 1. + fine * .08 - pit * .8 + ( id.y - .5 ) * 2.6 + dot( ( id2.xy - .5 ) * 5., s.c );
	float h = mix( - 2.4 + grit * 1.4 + lump, top, bevel );
	if ( full ) {
		al = mix( vec3( .1, .118, .152 ), vec3( .19, .205, .24 ), clamp( id.z * .8 + lump * .8, 0., 1. ) );
		al = mix( al, vec3( .2, .145, .115 ), step( .84, id.x ) * .6 ); // the odd fired-clay block
		al *= 1. + grit * .8 + fine * .1; al *= 1. - pit * .35;
		al = mix( vec3( .062, .062, .068 ) * ( 1. + grit ), al, smoothstep( 0., .7, bevel ) );
		ro = clamp( .74 + grit * .3 + ( 1. - bevel ) * .2 - lump * .15, .4, 1. );
		ao = clamp( smoothstep( -.02, .06, in_ - chip ) * .6 + .4, 0., 1. );
	}
	return h;
}` + OUT;
