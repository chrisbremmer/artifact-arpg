// Uniforms and GLSL shared by every effect shader, plus the one helper that places decals safely in depth.
import * as THREE from 'three';

export interface Shared {
  uTime: { value: number }; uHero: { value: THREE.Vector4 }; uHeroCol: { value: THREE.Color }; uAmb: { value: THREE.Color };
  uMoon: { value: THREE.Vector4 }; /** The room's tiles, and where they lie (x, z, width, depth): warnings stop where the floor does. */ uFloor: { value: THREE.DataTexture }; uRoom: { value: THREE.Vector4 }; uMoonCol: { value: THREE.Color }; uL: { value: THREE.Vector4[] }; uLC: { value: THREE.Vector3[] };
  tSprite: { value: THREE.Texture | null }; tTile: { value: THREE.Texture | null }; tDecal: { value: THREE.Texture | null };
  [k: string]: { value: unknown };
}
export const makeShared = (): Shared => ({
  uTime: { value: 0 }, uHero: { value: new THREE.Vector4(0, 1, 0, 1) }, uHeroCol: { value: new THREE.Color('#ff9a48').multiplyScalar(2.6) },
  uAmb: { value: new THREE.Color('#33415f').multiplyScalar(0.9) }, uMoon: { value: new THREE.Vector4(0, 0, 0.01, 0) }, uFloor: { value: new THREE.DataTexture(new Uint8Array(4096), 64, 64, THREE.RedFormat) }, uRoom: { value: new THREE.Vector4(0, 0, 64, 64) }, uMoonCol: { value: new THREE.Color('#8fb4ff').multiplyScalar(0.9) },
  uL: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 1)) }, uLC: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
  tSprite: { value: null }, tTile: { value: null }, tDecal: { value: null },
});

export const COMMON = /* glsl */`
uniform float uTime; uniform vec4 uHero; uniform vec3 uHeroCol, uAmb, uMoonCol; uniform vec4 uMoon; uniform vec4 uL[4]; uniform vec3 uLC[4];
const vec3 MOON_DIR = vec3(-.42,.86,-.29);
// Cheap stand-in for the scene lights, so smoke, clay and dust sit in the room instead of floating over it.
vec3 sceneLight(vec3 p, vec3 n, float wrap){
  vec3 c = uAmb*(.55+.45*n.y);
  vec3 d = uHero.xyz-p; float l2 = dot(d,d);
  c += uHeroCol*uHero.w*max(0.,(dot(n,d)/sqrt(l2+.01)+wrap)/(1.+wrap))/(.8+l2*.32);
  float in_ = 1.-smoothstep(uMoon.z*.6,uMoon.z*1.25,length(p.xz-uMoon.xy));
  c += uMoonCol*(.12+uMoon.w*in_)*max(0.,(dot(n,MOON_DIR)+wrap)/(1.+wrap));
  for(int i=0;i<4;i++){ d = uL[i].xyz-p; l2 = dot(d,d); float w = clamp(1.-l2/(uL[i].w*uL[i].w),0.,1.); if(w>0.) c += uLC[i]*w*w*max(0.,(dot(n,d)/sqrt(l2+.01)+wrap)/(1.+wrap))/(.6+l2*.5); }
  return c;
}
// The same light as a base colour and its change along each axis of the normal: worked out at the corners, read for next to nothing per pixel.
void lightBasis(vec3 p, float wrap, out vec3 c, out vec3 cx, out vec3 cy, out vec3 cz){
  c = uAmb*.55; cx = vec3(0.); cy = uAmb*.45; cz = vec3(0.); float q = 1./(1.+wrap);
  vec3 d = uHero.xyz-p; float l2 = dot(d,d); vec3 k = uHeroCol*uHero.w*q/(.8+l2*.32); d /= sqrt(l2+.01); c += k*wrap; cx += k*d.x; cy += k*d.y; cz += k*d.z;
  k = uMoonCol*(.12+uMoon.w*(1.-smoothstep(uMoon.z*.6,uMoon.z*1.25,length(p.xz-uMoon.xy))))*q; c += k*wrap; cx += k*MOON_DIR.x; cy += k*MOON_DIR.y; cz += k*MOON_DIR.z;
  for(int i=0;i<4;i++){ d = uL[i].xyz-p; l2 = dot(d,d); float w = clamp(1.-l2/(uL[i].w*uL[i].w),0.,1.); k = uLC[i]*w*w*q/(.6+l2*.5); d /= sqrt(l2+.01); c += k*wrap; cx += k*d.x; cy += k*d.y; cz += k*d.z; }
}
// Specular of the hero fire and the moon on something wet.
vec3 wetSpec(vec3 p, vec3 n, float gloss){
  vec3 v = normalize(cameraPosition-p), d = uHero.xyz+vec3(0,.6,0)-p; float l2 = dot(d,d);
  vec3 h = normalize(d/sqrt(l2+.01)+v);
  vec3 c = uHeroCol*uHero.w*pow(max(dot(n,h),0.),gloss)*3./(1.+l2*.12);
  float in_ = 1.-smoothstep(uMoon.z*.8,uMoon.z*1.6,length(p.xz-uMoon.xy));
  // From this camera a flat floor mirrors the moon exactly, so outside the shaft there must be almost none of it.
  c += uMoonCol*(.025+.5*uMoon.w*in_*in_)*pow(max(dot(n,normalize(MOON_DIR+v)),0.),gloss)*2.;
  for(int i=0;i<4;i++){ d = uL[i].xyz-p; l2 = dot(d,d); float w = clamp(1.-l2/(uL[i].w*uL[i].w),0.,1.); if(w>0.) c += uLC[i]*w*w*pow(max(dot(n,normalize(d/sqrt(l2+.01)+v)),0.),gloss)*2.; }
  return c;
}
`;
/** Projects a floor point but takes its depth from slightly nearer the camera, so uneven flagstones never clip it. */
export const FLOOR_POS = /* glsl */`
vec4 floorPos(vec3 w, float pull){
  vec4 c = projectionMatrix*viewMatrix*vec4(w,1.); vec4 e = projectionMatrix*viewMatrix*vec4(w+normalize(cameraPosition-w)*pull,1.);
  c.z = e.z/e.w*c.w; return c;
}`;
export const OUT = `
#include <tonemapping_fragment>
#include <colorspace_fragment>`;

/** Premultiplied blending: alpha 0 adds light, alpha 1 covers. One state for fire and smoke alike. */
export function fxMaterial(shared: Shared, vertexShader: string, fragmentShader: string, extra: Record<string, { value: unknown }> = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...extra }, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
}

/** Quad (or any geometry) drawn n times from one interleaved buffer. Only the touched range is uploaded. */
export function instanced(base: THREE.BufferGeometry, max: number, layout: [string, number][]) {
  const stride = layout.reduce((a, l) => a + l[1], 0), data = new Float32Array(max * stride), buf = new THREE.InstancedInterleavedBuffer(data, stride, 1);
  buf.setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.InstancedBufferGeometry(); geo.index = base.index;
  for (const k of Object.keys(base.attributes)) geo.setAttribute(k, base.attributes[k]!);
  let o = 0; for (const [name, n] of layout) { geo.setAttribute(name, new THREE.InterleavedBufferAttribute(buf, n, o)); o += n; }
  geo.instanceCount = 0; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const range = { start: 0, count: 0 }; // reused, so uploads allocate nothing
  const flush = (lo: number, hi: number) => { 
    if (hi <= lo) return; let a = lo * stride, b = hi * stride;
    if (buf.updateRanges.length) { a = Math.min(a, range.start); b = Math.max(b, range.start + range.count); } // the last range was never drawn: keep it
    range.start = a; range.count = b - a; buf.updateRanges.length = 0; buf.updateRanges.push(range); buf.needsUpdate = true;
  };
  return { geo, data, stride, flush };
}
export const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
/** The same square without its corners, for pictures that stay inside a circle: a sixth fewer pixels to shade. */
export const octagon = () => { const g = new THREE.BufferGeometry(), t = Math.SQRT2 - 1; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-t, -1, 0, t, -1, 0, 1, -t, 0, 1, t, 0, t, 1, 0, -t, 1, 0, -1, t, 0, -1, -t, 0]), 3)); g.setIndex([0, 1, 4, 0, 4, 5, 1, 2, 3, 1, 3, 4, 5, 6, 7, 5, 7, 0]); return g; };
/** Linear rgb triple from a hex colour, scaled into HDR. */
export type RGB = readonly [number, number, number];
export const rgb = (hex: THREE.ColorRepresentation, k = 1): RGB => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
