// Keeps one figure findable in a crowd. Two passes over the figure's own skinned geometry, both in a colour nothing else in the
// game uses: a silhouette wherever something stands in front of it, and a line of even width around it.
import * as THREE from 'three';

const LINE = new THREE.Color(0.62, 1.15, 1.12), HIDDEN = new THREE.Color(0.3, 0.76, 0.74);
/** px: how far the shape grows, as a share of the picture's height. back: metres it is pushed away from the camera (towards it if negative). */
function flat(color: THREE.Color, px: number, back: number, o: THREE.MeshBasicMaterialParameters, glassy = false) {
  const m = new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, side: THREE.DoubleSide, depthWrite: false, ...o });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', /* glsl */`#include <project_vertex>
	vec4 oP = projectionMatrix * vec4( mvPosition.xyz * ( 1. + float( ${back} ) / max( length( mvPosition.xyz ), .1 ) ), 1. ); gl_Position.z = oP.z / oP.w * gl_Position.w;
	gl_Position.xy += normalize( transformedNormal.xy + 1e-5 ) * vec2( projectionMatrix[0][0] / projectionMatrix[1][1], 1. ) * float( ${px} ) * 2. * gl_Position.w;`);
    if (glassy) { // see-through in the middle, brighter where the shape turns away
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vFace;\nvoid main() {').replace('#include <fog_vertex>', '#include <fog_vertex>\n\tvFace = abs( normalize( transformedNormal ).z );');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vFace;\nvoid main() {').replace('#include <opaque_fragment>', 'float rim = 1. - smoothstep( .15, .8, vFace ); outgoingLight *= .75 + .6 * rim; diffuseColor.a = .42 + .5 * rim;\n#include <opaque_fragment>');
    }
  };
  m.customProgramCacheKey = () => `outline${px}/${back}`; return m;
}
export class Outline {
  private meshes: THREE.SkinnedMesh[] = []; private line = flat(LINE, 0.0036, 0.22, { transparent: true }); private hidden = flat(HIDDEN, 0.0012, -0.12, { depthFunc: THREE.GreaterDepth, side: THREE.FrontSide, /* blends, yet stays in the opaque list so the hero draws over it */ blending: THREE.CustomBlending }, true);
  /** skins: the meshes to trace. bare: one that gets the line but no silhouette, since scraps of blade alone read as a fault. They must be drawn after the silhouette, so their render order goes up. */
  constructor(root: THREE.Object3D, skins: THREE.SkinnedMesh[], bare?: THREE.SkinnedMesh) {
    for (const k of skins) {
      k.renderOrder = 2;
      for (const [mat, order] of [[this.hidden, 1], [this.line, 40 /* over sparks and flashes */]] as const) { if (k === bare && mat === this.hidden) continue; const m = new THREE.SkinnedMesh(k.geometry, mat); m.bind(k.skeleton, k.bindMatrix); m.boundingSphere = k.boundingSphere; m.renderOrder = order; m.name = 'outline'; this.meshes.push(m); root.add(m); }
    }
  }
  get on() { return this.meshes[0]!.visible; }
  set on(v: boolean) { for (const m of this.meshes) m.visible = v; }
}
