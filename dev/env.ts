// Environment workbench. ?view=pots | room  &seed= &index= &x= &z= (hero) &cam=x,y,z,tx,ty,tz (free camera)
import * as THREE from 'three';
import { Rng } from '../src/core/rng.ts';
import { createEngine } from '../src/view/engine.ts';
import { createMaterials } from '../src/view/materials.ts';
import { createVfx } from '../src/view/vfx.ts';
import { Geo } from '../src/view/env/geo.ts';
import { CATALOGUE, Shell, fracture, pot } from '../src/view/env/pots.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? +q.get(k)! : d);
const canvas = document.getElementById('c') as HTMLCanvasElement;
const engine = createEngine(canvas), mats = createMaterials(engine), vfx = createVfx(engine);
const W = window as unknown as Record<string, unknown>; Object.assign(W, { engine, THREE });
addEventListener('resize', () => engine.resize());
if (q.has('dust')) (engine as unknown as { post?: { dust: number } }).post!.dust = num('dust', 1);
if (q.get('fog') === '0') { const p = (engine as unknown as { post: { setSize(w: number, h: number, t: object): void } }).post, f = p.setSize.bind(p); p.setSize = (w, h, t) => f(w, h, { ...t, fogSteps: 0 }); engine.resize(); }
const fire = new THREE.Color('#ff8a2a');

if (q.get('view') === 'pots') {
  const mat = mats.ceramic(); mat.side = THREE.FrontSide;
  const g = new Geo(), f = new Geo(), r = new Rng(5); let row = 0, tris = 0, n = 0;
  for (const list of Object.values(CATALOGUE)) { list.forEach((sp, i) => {
    const sh = new Shell(sp), x = (i - 1.5) * 1.9 - 3, z = (row - 1.5) * 1.9;
    g.at(x, 0, z); pot(g, sh); g.pop();
    for (const p of fracture(sh, r, 12)) { tris += p.geo.tris; n++; const k = 1.45; f.at(x + 7 + p.c.x * k, p.c.y * k, z + p.c.z * k); f.add(p.geo); f.pop(); }
  }); row++; }
  console.log('pots tris', g.tris, 'pieces', n, 'tris', tris);
  engine.scene.add(new THREE.Mesh(g.build(), mat), new THREE.Mesh(f.build(), mat));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), mats.stone); engine.scene.add(fl);
  engine.follow(num('x', 0), num('z', 0), 0, true); engine.heroLight(num('lx', 0), 1.6, num('lz', 1), fire, 1);
} else void import('./env-room.ts').then(m => m.run({ engine, mats, vfx, q, num, fire }));

const cam = q.get('cam')?.split(',').map(Number);
if (cam) { const c = engine.camera, up = c.updateMatrixWorld.bind(c); c.updateMatrixWorld = f => { c.position.set(cam[0]!, cam[1]!, cam[2]!); c.up.set(0, 1, 0); c.lookAt(cam[3]!, cam[4]!, cam[5]!); up(f); }; }
let last = performance.now();
const loop = (t: number) => { const dt = Math.min(0.05, (t - last) / 1000); last = t; (W.tick as ((dt: number, t: number) => void) | undefined)?.(dt, t / 1000); engine.render(dt, t / 1000); requestAnimationFrame(loop); };
requestAnimationFrame(loop);
