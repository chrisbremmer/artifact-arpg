// Workbench for engine + materials. URL params: crack seams flash glaze dissolve wet lowHp death hurt slow (0..1), q=low|medium|high|ultra, debug=1 ao 2 fog 3 ssr 4 bloom,
// zoom (camera distance scale), fx fz (focus), t (freeze time), still=1 (light does not orbit), color (glaze colour), bench=1 (measure), load=1 (12 actors, 60 props, busy lights).
// Keys: 1-8 toggle uniforms, q cycle quality, space hit, k kick, p punch, l light burst, d debug view.
import * as THREE from 'three';
import { createEngine } from '../src/view/engine.ts';
import { createMaterials, floorMaterial, rubbleMaterial, wallMaterial } from '../src/view/materials.ts';
import type { CeramicMaterial, Quality } from '../src/view/contracts.ts';

const P = new URLSearchParams(location.search), num = (k: string, d = 0) => P.has(k) ? +P.get(k)! : d;
const canvas = document.getElementById('c') as HTMLCanvasElement, info = document.getElementById('s')!;
const e = createEngine(canvas), mats = createMaterials(e), S = e.scene;
if (P.has('q')) e.setQuality(P.get('q') as Quality); else e.resize();
addEventListener('resize', () => e.resize());

/** Pot with real wall thickness, baked occlusion and a glaze line, from an outer profile of [radius, height]. */
function pot(profile: [number, number][], wall: number, o: { clay: string; glaze: string; line: number; mouth?: number; lod?: number }): THREE.BufferGeometry {
  const pts = new THREE.SplineCurve(profile.map(p => new THREE.Vector2(...p))).getPoints(o.lod ? 24 : 70), H = pts[pts.length - 1].y, all: THREE.Vector2[] = [new THREE.Vector2(0.001, 0), ...pts];
  const r1 = pts[pts.length - 1].x; for (let i = 1; i < 8; i++) { const a = i / 8 * Math.PI; all.push(new THREE.Vector2(r1 - wall / 2 + Math.cos(a) * wall / 2, H + Math.sin(a) * wall / 2)); }
  for (let i = pts.length - 1; i > 2; i--) all.push(new THREE.Vector2(Math.max(0.002, pts[i].x - wall), Math.max(wall, pts[i].y))); all.push(new THREE.Vector2(0.001, wall));
  const g = new THREE.LatheGeometry(all, o.lod ? 36 : 72), p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), surf = new Float32Array(n * 4), clay = new THREE.Color(o.clay), gz = new THREE.Color(o.glaze), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const row = i % all.length, y = p.getY(i), inside = row > pts.length + 4, a = Math.atan2(p.getX(i), p.getZ(i));
    const line = o.line * H + 0.05 * H * Math.sin(a * 3 + 1) + 0.035 * H * Math.sin(a * 7), g01 = THREE.MathUtils.smoothstep(y, line - 0.02, line + 0.02);
    c.copy(clay).lerp(gz, g01); col.set([c.r, c.g, c.b], i * 3);
    surf.set([inside ? 0.25 + 0.6 * (y / H) ** 3 : Math.min(1, 0.45 + y / (0.18 * H)), inside ? 0.9 : 0.74, inside ? 0 : g01, inside ? (o.mouth ?? 0) * (1 - y / H * 0.8) : 0], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4)); return g;
}
const vaseG = pot([[0.2, 0], [0.23, 0.05], [0.42, 0.5], [0.46, 0.95], [0.3, 1.4], [0.14, 1.62], [0.15, 1.78], [0.23, 1.9]], 0.04, { clay: '#a4512e', glaze: '#e8dfd0', line: 0.28, mouth: 1 });
const jarG = pot([[0.2, 0], [0.24, 0.04], [0.36, 0.3], [0.34, 0.55], [0.22, 0.7], [0.25, 0.78]], 0.035, { clay: '#a4512e', glaze: '#2c5a58', line: 0.45 });
const rawG = pot([[0.22, 0], [0.25, 0.05], [0.4, 0.4], [0.42, 0.62], [0.27, 0.86], [0.3, 0.96]], 0.04, { clay: '#b0603a', glaze: '#b0603a', line: 3 });
const darkG = pot([[0.26, 0], [0.3, 0.05], [0.52, 0.4], [0.5, 0.75], [0.3, 0.98], [0.36, 1.08]], 0.05, { clay: '#7a4632', glaze: '#3a1d10', line: 0.35 });

const cer: CeramicMaterial[] = [];
const put = (g: THREE.BufferGeometry, x: number, z: number, s = 1, m = mats.ceramic({ seed: cer.length + 1 })) => { const o = new THREE.Mesh(g, m); o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = x * 7 + z; o.castShadow = o.receiveShadow = true; S.add(o); cer.push(m); return o; };
const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; S.add(o); return o; };
const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), floorMaterial({ wetness: num('wetness', 0.75) })); floor.receiveShadow = true; S.add(floor);
const wall = wallMaterial(); box(26, 5, 1, 0, 2.5, -9, wall); box(1, 5, 26, -9, 2.5, 0, wall);
for (const [x, z] of [[-4.5, -4.5], [3.5, -5], [-5, 3.5]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 6, 48, 12), wall); c.position.set(x, 3, z); c.castShadow = c.receiveShadow = true; S.add(c); box(1.7, 0.4, 1.7, x, 0.2, z, wall); }

const heroM = put(vaseG, 0, 0), h2 = put(vaseG, 1.7, -0.9), h3 = put(vaseG, -1.7, 0.7);
put(jarG, 2.6, 1); put(jarG, 3.1, 0.2, 1.2); put(rawG, -1.5, -2.6); put(rawG, -2.5, -2, 1.25); put(darkG, 1, 2.6); put(darkG, -3.2, 1.8, 1.1);
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 64, 48), mats.gold); ball.position.set(2, 0.42, -2.8); ball.castShadow = true; S.add(ball);
const cb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 64, 48), mats.ceramic()); cb.position.set(0.4, 0.42, -2.4); cb.castShadow = cb.receiveShadow = true; S.add(cb); cer.push(cb.material as CeramicMaterial);
{ // rubble, instanced
  const g = new THREE.IcosahedronGeometry(0.16, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 1 + 0.25 * Math.sin(v.x * 23 + v.y * 11) * Math.cos(v.z * 19); p.setXYZ(i, v.x * k, v.y * k * 0.7, v.z * k); } g.computeVertexNormals();
  const im = new THREE.InstancedMesh(g, rubbleMaterial(), 60), m = new THREE.Matrix4(); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = 5 + (i % 7) * 0.5; m.makeRotationY(a).setPosition(Math.sin(a) * r, 0.05, Math.cos(a) * r); im.setMatrixAt(i, m); } im.castShadow = im.receiveShadow = true; S.add(im);
}
if (num('load')) {
  const lo = [pot([[0.2, 0], [0.24, 0.04], [0.36, 0.3], [0.34, 0.55], [0.22, 0.7], [0.25, 0.78]], 0.035, { clay: '#a4512e', glaze: '#2c5a58', line: 0.45, lod: 1 }), pot([[0.22, 0], [0.25, 0.05], [0.4, 0.4], [0.42, 0.62], [0.27, 0.86], [0.3, 0.96]], 0.04, { clay: '#b0603a', glaze: '#b0603a', line: 3, lod: 1 })];
  for (let i = 0; i < 60; i++) { const a = i * 2.399, r = 3.4 + Math.sqrt(i) * 0.75; put(lo[i % 2], Math.sin(a) * r, Math.cos(a) * r, 0.7 + (i % 5) * 0.1, i % 4 ? cer[4] : undefined); }
  for (let i = 0; i < 12; i++) { const o = put(vaseG, Math.sin(i) * 3 + 1, Math.cos(i * 1.7) * 3, 0.8); (o.material as CeramicMaterial).u.crack.value = 0.5; }
}
for (const [x, z] of [[-4, -6.8], [5.5, -2]]) e.addLight({ x, y: 1.3, z, color: '#ff7a24', intensity: 26, radius: 7, flicker: 0.35 });
if (num('load')) for (let i = 0; i < 8; i++) e.addLight({ x: Math.sin(i * 2) * 5, y: 0.8, z: Math.cos(i * 2) * 5, color: i % 2 ? '#2f6bff' : '#ff6a2a', intensity: 14, radius: 5, flicker: 0.2 });

const v: Record<string, number> = {}; for (const k of ['crack', 'seams', 'flash', 'glaze', 'dissolve', 'wet']) v[k] = num(k);
const apply = () => { for (const [i, m] of cer.entries()) { m.u.crack.value = v.crack; m.u.seams.value = v.seams; m.u.flash.value = v.flash; m.u.glazeAmt.value = v.glaze; m.u.dissolve.value = v.dissolve; m.u.wet.value = v.wet; if (P.has('color')) m.u.glaze.value.set(P.get('color')!); if (!P.has('uniform')) m.u.fire.value.setRGB(1, 0.36, 0.07).multiplyScalar(i ? 1.4 : 2.2); } };
apply();
if (num('show')) { // one vase per effect
  const a = heroM.material as CeramicMaterial, b = h2.material as CeramicMaterial, c = h3.material as CeramicMaterial;
  a.u.seams.value = 0.35; a.u.crack.value = 0.45; b.u.glazeAmt.value = 0.55; b.u.glaze.value.set('#2f6bff'); c.u.seams.value = 0.7;
}
Object.assign(e.fx, { hurt: num('hurt'), lowHp: num('lowHp'), death: num('death'), slow: num('slow') });
e.post.debug = num('debug'); e.post.dust = num('dust', 1);
const fire = new THREE.Color('#ff8a2a'), zoom = num('zoom', 1); if (num('nomoon')) e.moonLight.intensity = 0; if (num('nohero')) fire.setRGB(0, 0, 0);
e.camera.zoom = 1 / zoom; e.camera.updateProjectionMatrix(); e.setMoon(num('mx', -2.6), num('mz', -3.2), num('mr', 2.4));
window.addEventListener('keydown', ev => {
  const i = '123456'.indexOf(ev.key), ks = Object.keys(v); if (i >= 0) { v[ks[i]] = v[ks[i]] ? 0 : 0.6; apply(); }
  if (ev.key === 'q') { const Q: Quality[] = ['low', 'medium', 'high', 'ultra']; e.setQuality(Q[(Q.indexOf(e.quality) + 1) % 4]); }
  if (ev.key === ' ') { e.kick(-0.7, -0.7, 0.5); e.shake(0.5); e.fx.hurt = 1; } if (ev.key === 'k') e.kick(1, 0, 0.6); if (ev.key === 'p') e.punch(1);
  if (ev.key === 'l') e.light(Math.random() * 4, 1, Math.random() * 4, '#ffb060', 60, 7, 0.5); if (ev.key === 'd') e.post.debug = (e.post.debug + 1) % 5;
});
let last = performance.now(), T = num('t', 0); e.profile = !!num('profile');
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!P.has('t')) T += dt;
  const a = num('still') ? num('a', 0.9) : T * 0.7, r = num('lr', 1.5); e.heroLight(Math.sin(a) * r, 1.25, Math.cos(a) * r, fire, num('level', 1));
  e.follow(num('fx'), num('fz'), dt); e.render(dt, T);
  const s = e.stats; info.textContent = num('ui', 1) ? `${e.quality} ${canvas.width}x${canvas.height}  cpu ${s.cpuMs.toFixed(1)}  gpu ${s.gpuMs.toFixed(1)}  fps ${s.fps.toFixed(0)}  calls ${s.calls}  tris ${(s.tris / 1e3) | 0}k\n${e.profile ? Object.entries(e.stages).map(([k, x]) => k + ' ' + x.toFixed(2)).join('  ') : ''}` : '';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
Object.assign(window, { e, THREE });
