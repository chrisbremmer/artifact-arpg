// Every texture is computed on the GPU at start-up (a few ms in total) and kept there.
import * as THREE from 'three';
import { PERIODIC, SITE } from './shaders/noise.ts';
import { kiln, MAP_SIZE, MOON_GLSL } from './shaders/globals.ts';
import { PAVING_BAKE } from './shaders/stone.ts';
import { FLAGS_GLSL, WALL_GLSL } from './shaders/masonry.ts';

export interface Textures {
  /** 64^3 tile. rgb = gradient of a (encoded *0.5+0.5, scaled by 1/8), a = fbm 0..1. */
  noise: THREE.Data3DTexture;
  /** 128^3 tile. r = hairline crackle (0 on the line), g = speckle, b = fine grain, a = blotches. */
  detail: THREE.Data3DTexture;
  /** 64^3 over 8^3 cells of the fracture pattern: which eight neighbours' walls lie closest, 16 bits each (cell offset + 2, three bits an axis), nearest first. */
  cells: THREE.Data3DTexture;
  /** 1024^2, five metres of paving, tiles: the whole rubble pattern of a level stone in two flat reads. [0] brightness / 2, large noise, small noise, grain; [1] rg = slope * 1.25 + 0.5. */
  paving: THREE.Texture[];
  /** Tileable masonry sets, made on first use (55 MB, and a built room needs neither): a = albedo rgb + roughness, n = normal xy, height, occlusion. */
  floorA: THREE.Texture; floorN: THREE.Texture; wallA: THREE.Texture; wallN: THREE.Texture;
}
const VERT = 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4( position.xy, 0., 1. ); }';

export function createFullscreen(): { mesh: THREE.Mesh; scene: THREE.Scene; cam: THREE.OrthographicCamera } {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(g); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false; scene.add(mesh);
  return { mesh, scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
}

/** Everything drawn once into a texture, to be drawn again when the browser drops the graphics context and gives it back (phones do this to pages in the background). */
export const redraws: (() => void)[] = [];

/** What the floor needs to know that never moves: moonlight, water level and slow tint, worked out once per room and not per pixel. */
export function createGroundMap(renderer: THREE.WebGLRenderer, noise: THREE.Data3DTexture, spot: { value: THREE.Vector4 }): { texture: THREE.Texture; /** 1: no water anywhere. */ dry: { value: number }; bake(): void } {
  const dry = { value: 0 };
  const fs = createFullscreen(), rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  fs.mesh.material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uKiln: { value: kiln }, kNoise: { value: noise }, kMoonSpot: spot, uDry: dry }, vertexShader: VERT, fragmentShader: 'precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 o; uniform sampler3D kNoise; uniform vec4 kMoonSpot; uniform float uDry;\n' + MOON_GLSL + /* glsl */`
    void main() {
      vec2 w = ( vUv - .5 ) * ${MAP_SIZE.toFixed(1)};
      float n = textureLod( kNoise, vec3( w * .043, .37 ), 0. ).a * .72 + textureLod( kNoise, vec3( w * .16, .81 ), 0. ).a * .28;
      float rain = 1. - smoothstep( .3, 1.5, length( w - kMoonSpot.xy ) / max( kMoonSpot.z, .1 ) ); // rain falls in where the moon does
      o = vec4( kilnMoon( vec3( w.x, 0., w.y ) ) - uKiln[6].w, n + rain * .07 - .605 - uDry, textureLod( kNoise, vec3( w.x, 0., w.y ) * .07, 0. ).a, 1. );
    }` });
  return { texture: rt.texture, dry, bake() { const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(fs.scene, fs.cam); renderer.setRenderTarget(was); } };
}

export function createTextures(renderer: THREE.WebGLRenderer): Textures {
  const fs = createFullscreen(), prev = renderer.getRenderTarget();
  const mat = (body: string, out = 'vec4') => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { z: { value: 0 } }, vertexShader: VERT,
    fragmentShader: 'precision highp float; precision highp int; in vec2 vUv; uniform float z; layout(location=0) out ' + out + ' o0;\n' + PERIODIC + body });
  const volume = (n: number, body: string) => {
    const rt = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false }), t = rt.texture, m = mat(body);
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapNearestFilter; /* half the reads of trilinear, and noise hides the step */ t.generateMipmaps = false;
    const draw = () => {
      fs.mesh.material = m; t.generateMipmaps = false;
      for (let i = 0; i < n; i++) { m.uniforms.z.value = (i + 0.5) / n; if (i === n - 1) t.generateMipmaps = true; renderer.setRenderTarget(rt, i); renderer.render(fs.scene, fs.cam); }
      m.dispose();
    };
    draw(); redraws.push(draw); return t;
  };
  const noise = volume(64, /* glsl */`
    float f( vec3 p ) { return .5 * gn3( p * 4., 4. ) + .28 * gn3( p * 8. + 3., 8. ) + .16 * gn3( p * 16. + 5., 16. ); }
    void main() { vec3 p = vec3( vUv, z ); float e = 1. / 128., c = f( p );
      vec3 g = vec3( f( p + vec3( e, 0, 0 ) ) - f( p - vec3( e, 0, 0 ) ), f( p + vec3( 0, e, 0 ) ) - f( p - vec3( 0, e, 0 ) ), f( p + vec3( 0, 0, e ) ) - f( p - vec3( 0, 0, e ) ) ) / ( 2. * e );
      o0 = vec4( g / 16. + .5, c * .9 + .5 ); }`);
  const detail = volume(128, /* glsl */`
    float crackle( vec3 x, float per ) { // distance to the nearest cell wall
      vec3 ip = floor( x ), fp = x - ip, mr, mg; float md = 9.;
      for ( int k = 0; k < 27; k ++ ) { vec3 g = vec3( k % 3, ( k / 3 ) % 3, k / 9 ) - 1.; vec3 r = g + h33( mod( ip + g, per ) + 3. ) - fp; float d = dot( r, r ); if ( d < md ) { md = d; mr = r; mg = g; } }
      md = 9.;
      for ( int k = 0; k < 27; k ++ ) { vec3 g = mg + vec3( k % 3, ( k / 3 ) % 3, k / 9 ) - 1.; vec3 r = g + h33( mod( ip + g, per ) + 3. ) - fp, q = r - mr; if ( dot( q, q ) > 1e-4 ) md = min( md, dot( .5 * ( mr + r ), normalize( q ) ) ); }
      return md; }
    float speck( vec3 x, float per ) { vec3 ip = floor( x ); float s = 0.;
      for ( int k = 0; k < 27; k ++ ) { vec3 g = ip + vec3( k % 3, ( k / 3 ) % 3, k / 9 ) - 1.; vec3 h = h33( mod( g, per ) + 11. ), h2 = h33( mod( g, per ) + 41. ); float r = .1 + .32 * h2.x * h2.x; s = max( s, ( h2.y < .55 ? 1. : 0. ) * ( 1. - smoothstep( r * .5, r, length( g + h - x ) ) ) ); }
      return s; }
    void main() { vec3 p = vec3( vUv, z ); vec3 w = p + .012 * vec3( gn3( p * 10., 10. ), gn3( p * 10. + 4., 10. ), gn3( p * 10. + 8., 10. ) );
      o0 = vec4( crackle( w * 9., 9. ) * 3., speck( p * 22., 22. ), .5 + .5 * gn3( p * 40., 40. ), .5 + .5 * ( .7 * gn3( p * 5. + 2., 5. ) + .4 * gn3( p * 11., 11. ) ) ); }`);
  const cells = (() => {
    const n = 64, rt = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false, format: THREE.RGBAIntegerFormat, type: THREE.UnsignedIntType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), t = rt.texture;
    t.internalFormat = 'RGBA32UI'; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = false;
    const m = mat(SITE + /* glsl */`
    void main() {
      vec3 x = vec3( vUv, z ) * 8., ip = floor( x ), fp = x - ip, mr; float md = 99., bd[8]; uint id[8]; int mk = 0;
      for ( int k = 0; k < 125; k ++ ) { vec3 g = vec3( k % 5, ( k / 5 ) % 5, k / 25 ) - 2., r = g + kSite( ip + g ) - fp; float d = dot( r, r ); if ( d < md ) { md = d; mr = r; mk = k; } }
      for ( int i = 0; i < 8; i ++ ) { bd[i] = 99.; id[i] = 0u; }
      for ( int k = 0; k < 125; k ++ ) {
        ivec3 c = ivec3( k % 5, ( k / 5 ) % 5, k / 25 ); vec3 g = vec3( c ) - 2., r = g + kSite( ip + g ) - fp, q = r - mr; float d = k == mk ? -1. : dot( .5 * ( mr + r ), normalize( q ) );
        uint v = uint( c.x | c.y << 3 | c.z << 6 );
        for ( int i = 0; i < 8; i ++ ) if ( d < bd[i] ) { float e = bd[i]; uint w = id[i]; bd[i] = d; id[i] = v; d = e; v = w; }
      }
      o0 = uvec4( id[0] | id[1] << 16, id[2] | id[3] << 16, id[4] | id[5] << 16, id[6] | id[7] << 16 ); }`, 'uvec4');
    const draw = () => { fs.mesh.material = m; for (let i = 0; i < n; i++) { m.uniforms.z.value = (i + 0.5) / n; renderer.setRenderTarget(rt, i); renderer.render(fs.scene, fs.cam); } m.dispose(); };
    draw(); redraws.push(draw); return t;
  })();
  const paving = (() => {
    const rt = new THREE.WebGLRenderTarget(1024, 1024, { count: 2, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapNearestFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    const m = mat('layout(location=1) out vec4 o1; precision highp sampler3D; uniform sampler3D kNoise, kDetail;\n' + PAVING_BAKE); m.uniforms.kNoise = { value: noise }; m.uniforms.kDetail = { value: detail };
    const draw = () => { fs.mesh.material = m; renderer.setRenderTarget(rt); renderer.render(fs.scene, fs.cam); m.dispose(); };
    draw(); redraws.push(draw); return rt.textures;
  })();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const masonry = (n: number, body: string) => {
    const rt = new THREE.WebGLRenderTarget(n, n, { count: 2, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso });
    const m = mat('layout(location=1) out vec4 o1;\n' + body);
    const f = createFullscreen(), draw = () => { const was = renderer.getRenderTarget(); f.mesh.material = m; renderer.setRenderTarget(rt); renderer.render(f.scene, f.cam); renderer.setRenderTarget(was); m.dispose(); f.mesh.geometry.dispose(); };
    draw(); redraws.push(draw);
    return rt.textures;
  };
  let flags: THREE.Texture[] | null = null, wall: THREE.Texture[] | null = null; const F = () => (flags ??= masonry(2048, FLAGS_GLSL)), W = () => (wall ??= masonry(1024, WALL_GLSL));
  renderer.setRenderTarget(prev); fs.mesh.geometry.dispose();
  return { noise: noise as unknown as THREE.Data3DTexture, detail: detail as unknown as THREE.Data3DTexture, paving, cells: cells as unknown as THREE.Data3DTexture,
    get floorA() { return F()[0]!; }, get floorN() { return F()[1]!; }, get wallA() { return W()[0]!; }, get wallN() { return W()[1]!; } };
}
