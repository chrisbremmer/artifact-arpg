// Character workbench. ?def=hero|waster|slipjar  &mode=rest|sheet|live|shatter  &move=slash1  &n=8  &cam=game|close  &yaw=&dist=&y=  &seams= &hp= &glaze=
import * as THREE from 'three';
import { createEngine } from '../src/view/engine.ts';
import { createMaterials } from '../src/view/materials.ts';
import { createVfx } from '../src/view/vfx.ts';
import { createCharacter } from '../src/view/characters/index.ts';
import type { CeramicMaterial, Materials, Physics, ViewCtx } from '../src/view/contracts.ts';

const q = new URLSearchParams(location.search), S = (k: string, d: string) => q.get(k) ?? d, N = (k: string, d: number) => +(q.get(k) ?? d);
const canvas = document.getElementById('gl') as HTMLCanvasElement, engine = createEngine(canvas), { scene, camera } = engine;

function fallback(): Materials {
  const gold = new THREE.MeshStandardMaterial({ color: '#ffb640', metalness: 1, roughness: 0.3 });
  return { gold, stone: new THREE.MeshStandardMaterial({ color: '#2a2f3a', roughness: 0.7 }), ceramic() {
    const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.12 }) as CeramicMaterial, v = (x: number) => ({ value: x });
    m.u = { flash: v(0), crack: v(0), seams: v(0), fire: { value: new THREE.Color('#ff8a2a') }, glaze: { value: new THREE.Color() }, glazeAmt: v(0), dissolve: v(0), wet: v(0) };
    m.onBeforeCompile = s => {
      s.uniforms.uFire = m.u.fire; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSurf; varying vec4 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aSurf;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vS; uniform vec3 uFire;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vS.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=uFire*vS.w*vS.w*3.;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat=vS.z;').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vS.x;reflectedLight.indirectSpecular*=vS.x;reflectedLight.directDiffuse*=mix(1.,vS.x,.35);');
    }; return m;
  } };
}
let mats: Materials; try { mats = createMaterials(engine); } catch (e) { console.log('fallback materials', e); mats = fallback(); }
const vfx = createVfx(engine), ctx: ViewCtx = { engine, mats, physics: null as unknown as Physics, vfx };
export { ctx, createCharacter, scene, camera, S, N, q, THREE };

if (!q.has('nofloor')) { const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), mats.stone); floor.receiveShadow = true; scene.add(floor); }
if (q.has('bright')) { scene.add(new THREE.HemisphereLight('#c8d4ff', '#80705f', 1.5)); const k = new THREE.DirectionalLight('#fff1dd', 2.5); k.position.set(4, 7, 6); scene.add(k); }

/** Put the camera anywhere: yaw/pitch in degrees around a point. Applied inside the render, after the engine's own rig (near plane is 3 m, so go close with a small fov). */
let aim: [number, number, number, number, number, number, number] | null = null;
export function look(yaw: number, pitch: number, dist: number, x: number, y: number, z: number, fov = 30) { aim = [yaw, pitch, dist, x, y, z, fov]; }
scene.onBeforeRender = () => {
  if (!aim) return; const [yaw, pitch, dist, x, y, z, fov] = aim, a = yaw * Math.PI / 180, p = pitch * Math.PI / 180; if (camera.fov !== fov) { camera.fov = fov; }
  camera.updateProjectionMatrix(); camera.position.set(x + Math.sin(a) * Math.cos(p) * dist, y + Math.sin(p) * dist, z + Math.cos(a) * Math.cos(p) * dist); camera.lookAt(x, y, z); camera.updateMatrixWorld();
};
/** Grid of renders copied into one 2D canvas; each cell calls draw(i) to pose things and aim the camera. */
export function sheet(cols: number, rows: number, draw: (i: number) => string | void) {
  const W = innerWidth, H = innerHeight, d = devicePixelRatio, cw = Math.floor(W / cols), ch = Math.floor(H / rows), out = document.createElement('canvas'); out.id = 'out'; out.width = W * d; out.height = H * d; document.body.append(out); const g = out.getContext('2d')!;
  canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'; engine.resize(); g.font = `${12 * d}px monospace`;
  for (let i = 0; i < cols * rows; i++) { const label = draw(i); engine.render(1 / 60, i * 0.1); engine.render(1 / 60, i * 0.1 + 0.02); const x = i % cols * cw * d, y = Math.floor(i / cols) * ch * d; g.drawImage(canvas, x, y, cw * d, ch * d); if (label) { g.fillStyle = '#9fb4d8'; g.fillText(label, x + 6 * d, y + 14 * d); } }
}
engine.resize(); addEventListener('resize', () => engine.resize());
const mode = S('mode', 'rest');
if (mode === 'rest') { // sculpt only, no animation
  const { Body } = await import('../src/view/characters/body.ts'), { loadModel } = await import('../src/view/models/load.ts'), { RIGS } = await import('../src/view/models/rigs.ts');
  const def = S('def', 'hero'), pack = (await import(`../src/gen/${def}.ts`)).default, model = loadModel(def, pack, RIGS[def]!), body = new Body(model, ctx, 1); scene.add(body.root); body.mat.u.fire.value.set(1, 0.42, 0.1).multiplyScalar(N('fire', 1)); body.seams(N('seams', 9));
  if (q.has('only')) for (const b of body.bones) if (!S('only', '').split(',').includes(b.name)) b.scale.setScalar(1e-4); // look at one bone's piece (children vanish too)
  engine.heroLight(N('lx', 0), N('ly', 2.1), N('lz', 0.5), new THREE.Color('#ff9a4a'), N('light', 0.35));
  const yaws = S('yaws', '20,110,200,290').split(',').map(Number); sheet(yaws.length, 1, i => { look(yaws[i]!, N('pitch', 12), N('dist', 9), N('x', 0), N('y', 0.98), N('z', 0), N('fov', 14)); });
}
