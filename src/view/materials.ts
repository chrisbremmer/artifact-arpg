// The one look. ceramic() is the hero shader; floorMaterial, wallMaterial and rubbleMaterial are the stone family.
import * as THREE from 'three';
import type { CeramicMaterial, CeramicOpts, Engine, Materials } from './contracts.ts';
import type { KilnEngine } from './engine.ts';
import * as CE from './shaders/ceramic.ts';
import * as ST from './shaders/stone.ts';
import type { Textures } from './textures.ts';

export interface StoneOpts { /** 0 dry .. 1 flooded. */ wetness?: number; tint?: THREE.ColorRepresentation; side?: THREE.Side }
/** Ceramic uniforms beyond the contract. top/bottom: model-space height range for the poured glaze and the dissolve. cell: fractures per metre. */
export type CeramicExtra = { top: { value: number }; bottom: { value: number }; cell: { value: number } };

let tex: Textures | null = null, shared: KilnEngine['shared'] | null = null;
function ready(): { tex: Textures; shared: KilnEngine['shared'] } { if (!tex || !shared) throw new Error('call createMaterials(engine) first'); return { tex, shared }; }

type Shader = THREE.WebGLProgramParametersWithUniforms;
const hook = (s: string, pairs: [string, string][]) => { for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error('shader hook missing: ' + a); s = s.replace(a, () => b); } return s; };

const compileCeramic = (sh: Shader) => {
  sh.vertexShader = hook(sh.vertexShader, [['#include <common>', '#include <common>\n' + CE.CERAMIC_VERT_PARS], ['#include <begin_vertex>', CE.CERAMIC_VERT]]);
  sh.fragmentShader = hook(sh.fragmentShader, [
    ['#include <common>', '#include <common>\n' + CE.CERAMIC_PARS + CE.SPEC_AA],
    ['#include <color_fragment>', '#include <color_fragment>\n' + CE.CERAMIC_SURFACE],
    ['#include <roughnessmap_fragment>', CE.CERAMIC_ROUGH], ['#include <metalnessmap_fragment>', CE.CERAMIC_METAL],
    ['#include <normal_fragment_maps>', CE.CERAMIC_NORMAL], ['#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal = kNc;'],
    ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += kEmit;'], ['#include <lights_physical_fragment>', CE.CERAMIC_LIGHTS], ['#include <aomap_fragment>', CE.CERAMIC_AO],
  ]);
  const X = new URLSearchParams(location.search).get('x'); // TEMP bench
  const L = (n: string) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(...(n === 'p' ? ['i < NUM_POINT_LIGHTS', 'i < 1'] : ['i < NUM_DIR_LIGHTS', 'i < 0']) as [string, string])); };
  if (X === '4') L('p'); if (X === '5') L('d');
  if (X === '1') sh.fragmentShader = sh.fragmentShader.replace('discard;', '');
  if (X === '2') sh.fragmentShader = sh.fragmentShader.replace('discard;', '').replace('KEdge e = kEdges( cp, normalize( cross( kdx, kdy ) + 1e-9 ), uCrack, uSeams );', 'KEdge e; e.gold=9.; e.open=9.;');
  if (X === '3') sh.fragmentShader = sh.fragmentShader.replace('discard;', '').replace('void main() {', 'void main() { if (vViewPosition.z > 0.) { gl_FragColor = vec4(.1); return; }');
};

export function createMaterials(engine: Engine): Materials {
  const k = engine as KilnEngine; tex = k.textures; shared = k.shared;
  const t = tex, sh = shared;
  let n = 0;
  return {
    ceramic(opts: CeramicOpts = {}) {
      const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.7, clearcoat: 1 }) as CeramicMaterial;
      const u: CeramicMaterial['u'] & CeramicExtra = {
        flash: { value: 0 }, crack: { value: 0 }, seams: { value: 0 }, fire: { value: new THREE.Color(1, 0.4, 0.1) }, glaze: { value: new THREE.Color('#d0281a') }, glazeAmt: { value: 0 },
        dissolve: { value: 0 }, wet: { value: 0 }, top: { value: 1.9 }, bottom: { value: 0 }, cell: { value: 4.4 },
      };
      m.u = u;
      const uniforms = {
        uFlash: u.flash, uCrack: u.crack, uSeams: u.seams, uFire: u.fire, uGlaze: u.glaze, uGlazeAmt: u.glazeAmt, uDissolve: u.dissolve, uWet: u.wet, uTop: u.top, uBottom: u.bottom, uCell: u.cell,
        uSeed: { value: opts.seed ?? n++ * 0.37 }, kNoise: { value: t.noise }, kDetail: { value: t.detail }, kTime: sh.kTime,
      };
      m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms); compileCeramic(s); };
      m.customProgramCacheKey = () => 'kiln-ceramic'; // same source for every instance, so programs are shared
      return m;
    },
    stone: floorMaterial(),
    gold: goldMaterial(),
  };
}

function stone(kind: 'floor' | 'wall' | 'rubble', surface: string, o: StoneOpts): THREE.MeshStandardMaterial {
  const { tex: t, shared: sh } = ready();
  const m = new THREE.MeshStandardMaterial({ side: o.side ?? THREE.FrontSide });
  const uniforms = { kNoise: { value: t.noise }, kDetail: { value: t.detail }, kSA: { value: kind === 'floor' ? t.floorA : t.wallA }, kSN: { value: kind === 'floor' ? t.floorN : t.wallN },
    kTime: sh.kTime, kMoonSpot: sh.kMoonSpot, uWetness: { value: o.wetness ?? (kind === 'floor' ? 0.75 : 0.6) }, uTint: { value: new THREE.Color(o.tint ?? '#ffffff') } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = hook(s.vertexShader, [['#include <common>', '#include <common>\n' + ST.STONE_VERT_PARS], ['#include <begin_vertex>', '#include <begin_vertex>\n' + ST.STONE_VERT]]);
    s.fragmentShader = hook(s.fragmentShader, [
      ['#include <common>', '#include <common>\n' + ST.STONE_PARS], ['#include <color_fragment>', '#include <color_fragment>\n' + surface],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = S.r;'], ['#include <normal_fragment_maps>', ST.STONE_NORMAL],
      ['#include <lights_physical_fragment>', ST.STONE_LIGHTS], ['#include <aomap_fragment>', ST.STONE_AO],
    ]);
  };
  const obc = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { obc(s, r); const X = new URLSearchParams(location.search).get('y');
    if (X === '4') s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('i < NUM_POINT_LIGHTS', 'i < 1'));
    if (X === '5') s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('i < NUM_DIR_LIGHTS', 'i < 0'));
    if (X === '3') s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if (vViewPosition.z > 0.) { gl_FragColor = vec4(.1); return; }'); };
  m.customProgramCacheKey = () => 'kiln-' + kind;
  return m;
}
/** Wet flagstones in world x/z, with puddles where the ground is low. For any roughly horizontal surface. */
export const floorMaterial = (o: StoneOpts = {}): THREE.MeshStandardMaterial => stone('floor', ST.FLOOR_SURFACE, o);
/** Coursed masonry in world space, triplanar, with seeping wet runs. For walls, pillars and ledges; needs no UVs. */
export const wallMaterial = (o: StoneOpts = {}): THREE.MeshStandardMaterial => stone('wall', ST.WALL_SURFACE, o);
/** Broken stone in object space, for loose or moving pieces and InstancedMesh. */
export const rubbleMaterial = (o: StoneOpts = {}): THREE.MeshStandardMaterial => stone('rubble', ST.RUBBLE_SURFACE, o);
/** Hammered warm gold, object space. */
export function goldMaterial(): THREE.MeshStandardMaterial {
  const { tex: t } = ready();
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(1, 0.66, 0.22), metalness: 1, roughness: 0.27, envMapIntensity: 1.6 });
  m.onBeforeCompile = s => {
    s.uniforms.kNoise = { value: t.noise };
    s.vertexShader = hook(s.vertexShader, [['#include <common>', '#include <common>\nvarying vec3 kO;'], ['#include <begin_vertex>', '#include <begin_vertex>\nkO = transformed;']]);
    s.fragmentShader = hook(s.fragmentShader, [
      ['#include <common>', '#include <common>\nvarying vec3 kO; uniform highp sampler3D kNoise;' + CE.SPEC_AA],
      ['#include <color_fragment>', '#include <color_fragment>\nvec4 kn = texture( kNoise, kO * 2.6 ); diffuseColor.rgb *= .86 + .28 * kn.a;'],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = roughness + ( kn.a - .5 ) * .3;'],
      ['#include <normal_fragment_maps>', 'normal = normalize( normal - ( viewMatrix * vec4( ( kn.xyz - .5 ) * .55, 0. ) ).xyz );'],
      ['#include <lights_physical_fragment>', ST.STONE_LIGHTS],
    ]);
  };
  m.customProgramCacheKey = () => 'kiln-gold';
  return m;
}
