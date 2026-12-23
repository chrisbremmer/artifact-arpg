// VFX workbench. Buttons fire each effect. URL:
//   ?fx=slam            loop one effect            ?stand=1         plain stand-in engine instead of src/view/engine.ts
//   ?sheet=a,b&ts=.05,.2,.5[&zoom=2][&cols=4]      contact sheet: each effect at each time, for judging stills
//   ?stress=1           everything at once, reports CPU per frame
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { Actor, GlazeId, Hero, HitKind, Pickup, Projectile, Room, SimEvent, Status, Telegraph, WorldView, Zone } from '../src/sim/types.ts';
import type { Engine, LightHandle } from '../src/view/contracts.ts';
import { createEngine } from '../src/view/engine.ts';
import { createPhysics } from '../src/view/physics.ts';
import { createVfx } from '../src/view/vfx.ts';

const q = new URLSearchParams(location.search), canvas = document.getElementById('c') as HTMLCanvasElement, out = document.getElementById('out')!;
const zoom = +(q.get('zoom') ?? 1);

function standIn(): Engine {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 80);
  scene.background = new THREE.Color('#04060b'); renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.25;
  scene.add(new THREE.HemisphereLight('#3a4c80', '#141018', 0.9)); const moon = new THREE.DirectionalLight('#8fb4ff', 0.7); moon.position.set(-8, 16, -5); scene.add(moon);
  const hero = new THREE.PointLight('#ff8a2a', 30, 14, 2); hero.position.set(0, 1.6, 0); scene.add(hero);
  const pool: THREE.PointLight[] = [], ls: { x: number; y: number; z: number; c: THREE.Color; i: number; r: number; life: number; t: number }[] = [];
  for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffffff, 0, 8, 2); pool.push(l); scene.add(l); }
  const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); comp.addPass(new RenderPass(scene, camera)); const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 1.0); comp.addPass(bloom); comp.addPass(new OutputPass());
  const stats = { cpuMs: 0, gpuMs: 0, fps: 60, calls: 0, tris: 0 }; renderer.info.autoReset = false;
  const e = { renderer, scene, camera, stats, quality: 'high', fx: { hurt: 0, lowHp: 0, death: 0, flash: 0, slow: 0 },
    follow(x: number, z: number) { const k = 1 / zoom; camera.position.set(x + 8.636 * k, 14.555 * k, z + 8.636 * k); camera.lookAt(x, 0.4 * (1 - k), z); }, kick() {}, shake() {}, punch() {}, heroLight(x: number, y: number, z: number, _c: unknown, l: number) { hero.position.set(x, y, z); hero.intensity = 30 * l; },
    light(x: number, y: number, z: number, c: THREE.ColorRepresentation, i: number, r: number, life: number) { ls.push({ x, y, z, c: new THREE.Color(c), i, r, life, t: 0 }); if (ls.length > 6) ls.shift(); }, addLight(): LightHandle { return { x: 0, y: 0, z: 0, intensity: 0, remove() {} }; },
    pick() {}, project() {}, setQuality() {}, resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); comp.setPixelRatio(Math.min(devicePixelRatio, 2)); comp.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    render(dt: number) { for (let i = ls.length; i--;) { ls[i]!.t += dt; if (ls[i]!.t > ls[i]!.life) ls.splice(i, 1); } pool.forEach((p, i) => { const l = ls[i]; p.intensity = l ? l.i * (1 - l.t / l.life) : 0; if (l) { p.position.set(l.x, l.y, l.z); p.color.copy(l.c); p.distance = l.r; } }); renderer.info.reset(); comp.render(dt); stats.calls = renderer.info.render.calls; stats.tris = renderer.info.render.triangles; },
  } as unknown as Engine;
  e.resize(); return e;
}
const engine = q.has('stand') ? standIn() : createEngine(canvas), vfx = createVfx(engine) as ReturnType<typeof createVfx> & { stats(): object }, physics = await createPhysics();
addEventListener('resize', () => engine.resize());

// ---------- A dark floor and stand-in bodies ----------
{ const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d')!; g.fillStyle = '#4b505c'; g.fillRect(0, 0, S, S);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const v = 62 + Math.random() * 28; g.fillStyle = `rgb(${v},${v + 5},${v + 16})`; g.fillRect(i * 128 + (j % 2) * 40 + 3, j * 128 + 3, 122, 122); } for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '160,165,180'},${Math.random() * 0.12})`; g.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 6, 1 + Math.random() * 6); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.anisotropy = 8; const f = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; engine.scene.add(f); }
const dummy = (c: string, r: number, h: number) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, h - 2 * r, 8, 24), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 })); m.geometry.translate(0, h / 2, 0); engine.scene.add(m); return m; };
const heroMesh = dummy('#e8dfd0', 0.3, 1.9), foes = [dummy('#a4512e', 0.6, 1.9), dummy('#7d5a45', 0.5, 1.3)];

const actor = (id: number, def: string, x: number, z: number, radius: number, height: number): Actor => ({ id, kind: id === 1 ? 'hero' : 'enemy', def, x, y: 0, z, px: x, pz: z, py: 0, pfacing: 0, vx: 0, vy: 0, vz: 0, facing: 0, radius, height, mass: 80, hp: 1, maxHp: 1, poise: 1, maxPoise: 1, move: { name: 'idle', t: 0, dur: 1, hitAt: [], n: 0 }, speed: 0, statuses: [], flash: 0, hitstop: 0, dead: false, spawnT: 0, elite: false, seed: 1, embered: false });
const hero: Hero = { ...actor(1, 'hero', 0, 0, 0.35, 1.9), weapon: 'sherdblade', dashes: 2, maxDashes: 2, dashCd: 0, emberOut: 0, charge: 0, invuln: 0, seams: 2, boons: [], aimX: 0, aimZ: 0, grog: 0, combo: 0 };
const W0 = 26, room: Room = { biome: 'breakage', hazards: [], boss: null, seed: 1, index: 0, w: W0, d: W0, ox: -13, oz: -13, grid: new Uint8Array(W0 * W0).fill(1), pillars: [], props: [], doors: [], entry: { x: 0, z: 0, facing: 0 }, moon: { x: -4, z: -4, r: 4 }, waves: [], wave: 0, cleared: false };
const w: WorldView & { actors: Actor[]; projectiles: Projectile[]; telegraphs: Telegraph[]; zones: Zone[]; pickups: Pickup[] } = { time: 0, hero, actors: [], projectiles: [], telegraphs: [], zones: [], pickups: [], room, phase: 'fight', offers: [], kills: 0, runTime: 0, heat: 0 };
physics.setRoom(room);

let nid = 100; const timers: { t: number; f: () => void }[] = [], after = (t: number, f: () => void) => { timers.push({ t, f }); }; const ev = (e: SimEvent) => vfx.onEvent(e, w);
const tele = (t: Partial<Telegraph>) => w.telegraphs.push({ id: nid++, owner: 0, shape: 'circle', x: 0, z: 0, facing: 0.785, r: 2, r2: 0, angle: 1.2, len: 0, width: 0, t: 0, dur: 0.75, hold: 0, hostile: true, ...t });
const zone = (def: Zone['def'], x: number, z: number, r: number, life = 6, t = 0) => { w.zones.push({ id: nid++, def, x, z, r, t, life, seed: nid * 7 }); ev({ e: 'zone', def, x, z, r }); };
const shoot = (p: Partial<Projectile>) => { const v = { id: nid++, def: 'slip', owner: 1, hostile: false, x: 0, y: 1, z: 0, px: 0, py: 1, pz: 0, vx: 0, vy: 0, vz: 0, radius: 0.28, t: 0, life: 2, glaze: null, dead: false, src: '', ...p }; v.px = v.x; v.py = v.y; v.pz = v.z; w.projectiles.push(v); ev({ e: 'shoot', id: 1, def: v.def, x: v.x, y: v.y, z: v.z, vx: v.vx, vy: v.vy, vz: v.vz }); };
const F = Math.PI / 4, D = Math.SQRT1_2; // toward the camera
const hit = (kind: HitKind, o: Partial<Extract<SimEvent, { e: 'hit' }>> = {}) => { w.actors = [actor(2, 'waster', 1.6, -0.6, 0.6, 1.9)]; ev({ e: 'hit', id: 2, by: 1, x: 1.6, y: 1.15, z: -0.6, nx: 0.93, nz: -0.35, dmg: 10, kind, crit: false, kill: false, glaze: null, hero: false, ...o }); };
const base = new THREE.Vector3(), tip = new THREE.Vector3(); let swing: { t: number; dur: number; a0: number; a1: number; y0: number; y1: number; glaze: GlazeId | null; k: number; over: boolean } | null = null;
const slash = (glaze: GlazeId | null, over = false, dir = 1, k = 1) => { swing = { t: 0, dur: over ? 0.11 : 0.13, a0: F - 1.5 * dir, a1: F + 1.5 * dir, y0: 1.5, y1: 0.7, glaze, k, over }; };
const drive = (dt: number) => { if (!swing) return; swing.t += dt; const u = Math.min(1, swing.t / swing.dur), e = u * u * (3 - 2 * u), h = hero;
  if (swing.over) { const a = 2.3 - 2.5 * e, s = Math.sin(F), c = Math.cos(F), f = (l: number, v: THREE.Vector3) => v.set(h.x + s * Math.cos(a) * l, Math.max(0.05, 1.1 + Math.sin(a) * l), h.z + c * Math.cos(a) * l); f(0.6, base); f(2.3, tip); }
  else { const a = swing.a0 + (swing.a1 - swing.a0) * e, y = swing.y0 + (swing.y1 - swing.y0) * e; base.set(h.x + Math.sin(a) * 0.65, 1.1, h.z + Math.cos(a) * 0.65); tip.set(h.x + Math.sin(a) * 2.35, y, h.z + Math.cos(a) * 2.35); }
  vfx.trail(1, base, tip, swing.glaze, swing.k); if (u >= 1) swing = null; };

const FX: Record<string, () => void> = {
  slash: () => slash(null), slashOx: () => slash('oxblood', false, -1), slashCo: () => slash('cobalt'), slashTe: () => slash('tenmoku', false, -1),
  slam: () => { slash(null, true, 1, 1.3); after(0.1, () => ev({ e: 'slam', x: 1.2, z: 1.2, r: 1.55, hostile: false, glaze: null })); },
  slamOx: () => ev({ e: 'slam', x: 0.8, z: 0.8, r: 2.4, hostile: false, glaze: 'oxblood' }), slamTe: () => ev({ e: 'slam', x: 0.8, z: 0.8, r: 2.2, hostile: false, glaze: 'tenmoku' }), slamFoe: () => ev({ e: 'slam', x: 0.8, z: 0.8, r: 1.95, hostile: true, glaze: null }),
  light: () => hit('light'), heavy: () => hit('heavy'), crit: () => hit('light', { crit: true }), hitOx: () => hit('light', { glaze: 'oxblood' }), hitCo: () => hit('light', { glaze: 'cobalt' }), hitEmber: () => hit('ember'), hitHero: () => ev({ e: 'hit', id: 1, by: 2, x: 0, y: 1.1, z: 0, nx: 0.7, nz: 0.7, dmg: 10, kind: 'slam', crit: false, kill: false, glaze: null, hero: true }),
  death: () => { w.actors = []; ev({ e: 'death', id: 2, def: 'waster', x: 1.6, y: 1, z: -0.6, nx: 0.93, nz: -0.35, force: 10, kind: 'heavy', elite: false }); }, deathJar: () => ev({ e: 'death', id: 2, def: 'slipjar', x: 1.6, y: 0.7, z: -0.6, nx: 0.93, nz: -0.35, force: 10, kind: 'light', elite: false }), heroDeath: () => ev({ e: 'heroDeath', x: 0, z: 0, nx: 0.7, nz: 0.7, force: 9 }),
  arc: () => { w.actors = [actor(2, 'waster', -1.8, 0.8, 0.6, 1.9), actor(3, 'slipjar', 2.4, -1.4, 0.5, 1.3)]; ev({ e: 'arc', x0: -1.8, y0: 1.1, z0: 0.8, x1: 2.4, y1: 0.8, z1: -1.4, glaze: 'cobalt' }); ev({ e: 'hit', id: 3, by: 1, x: 2.4, y: 0.8, z: -1.4, nx: 0.8, nz: -0.5, dmg: 5, kind: 'arc', crit: false, kill: false, glaze: 'cobalt', hero: false }); },
  tele: () => { tele({ x: -2.6, z: 1, r: 1.95 }); tele({ shape: 'line', x: 0.5, z: -3, len: 7.2, width: 1.7, facing: 0.5 }); tele({ shape: 'cone', x: 3.4, z: -1.6, r: 3, angle: 1.4, facing: 0.785 }); tele({ shape: 'ring', x: -2.6, z: -3.6, r: 2.2, r2: 1.1 }); },
  zones: () => { zone('slip', -2.2, 1.6, 1.25); zone('baked', 1.4, 1.4, 1.25); zone('fire', 1.8, -2.2, 1.1); zone('slip', -1.6, -2.2, 1.1); },
  slip: () => { tele({ x: 2.2, z: 1.2, r: 1.25, dur: 0.8 }); shoot({ x: -2.8, y: 1.35, z: -0.8, vx: 6.25, vz: 2.5, vy: 3.95, life: 0.8 }); after(0.8, () => { w.projectiles.length = 0; ev({ e: 'impact', def: 'slip', x: 2.2, y: 0, z: 1.2, nx: 0, nz: 0, r: 1.25 }); zone('slip', 2.2, 1.2, 1.25, 4.5); }); },
  ember: () => shoot({ def: 'ember', x: -3, y: 1.25, z: 2, vx: 20, vz: -13, radius: 0.34, life: 0.6 }), crescent: () => shoot({ def: 'crescent', x: -2.4, y: 0.9, z: 1.6, vx: 13, vz: -8, radius: 1.7, life: 0.65 }), crescentTe: () => shoot({ def: 'crescent', x: -2.4, y: 0.9, z: 1.6, vx: 13, vz: -8, radius: 1.4, life: 0.65, glaze: 'tenmoku' }),
  pickups: () => { const k = (def: Pickup['def'], x: number, z: number) => w.pickups.push({ id: nid++, def, x, y: 0, z, vx: 0, vy: 0, vz: 0, t: 0, dead: false, value: 1 }); k('grog', 1.1, 1.1); k('grog', 1.8, 0.2); k('grog', 0.2, 1.9); k('mend', -1.4, 1.2); k('ember', 1.2, -1.4); },
  pickGet: () => { ev({ e: 'pickup', def: 'mend', x: 0, z: 0, value: 1 }); ev({ e: 'pickup', def: 'grog', x: 1.5, z: 0, value: 1 }); },
  dash: () => { let t = 0; const go = () => { t += 1 / 60; hero.px = hero.x; hero.pz = hero.z; if (t <= 0.17) { hero.x += 0.43 * D * 1; hero.z -= 0.43 * D; after(0, go); } }; hero.x = hero.px = -1.6; hero.z = hero.pz = 1.6; ev({ e: 'dash', id: 1, x: -1.6, z: 1.6, nx: D, nz: -D, dur: 0.17, glaze: null }); after(0, go); },
  dashOx: () => { FX.dash!(); ev({ e: 'dash', id: 1, x: -1.6, z: 1.6, nx: D, nz: -D, dur: 0.17, glaze: 'oxblood' }); },
  status: () => { const st = (id: Status['id']): Status[] => [{ id, t: 9, stacks: 4, tick: 0 }], a = [actor(2, 'waster', -2, 1.4, 0.6, 1.9), actor(3, 'waster', 1.8, 0.4, 0.6, 1.9), actor(4, 'slipjar', 0.4, -2.4, 0.5, 1.3), actor(5, 'waster', -2.6, -1.8, 0.6, 1.9)]; a[0]!.statuses = st('scorch'); a[1]!.statuses = st('charged'); a[2]!.embered = true; a[3]!.statuses = st('staggered'); w.actors = a; },
  charge: () => { hero.move = { name: 'charge', t: 0, dur: 0.62, hitAt: [], n: 1 }; ev({ e: 'charge', stage: 'start' }); const up = () => { hero.charge = Math.min(1, hero.charge + 0.027); if (hero.charge < 1) after(0, up); else ev({ e: 'charge', stage: 'full' }); }; hero.charge = 0; up(); },
  boon: () => ev({ e: 'boon', id: 'x', glaze: 'cobalt' }), cleared: () => ev({ e: 'cleared' }), spawn: () => ev({ e: 'spawn', id: 9, def: 'waster', x: 1.4, z: 0.4, dur: 0.6 }), ignite: () => ev({ e: 'ignite', id: 1, x: 1.4, z: 0.4 }),
  props: () => { ev({ e: 'propBreak', id: 1, def: 'jarL', x: 1.2, z: 1, nx: 0.8, nz: 0.6, force: 8 }); ev({ e: 'propBreak', id: 2, def: 'crate', x: -1.8, z: 0, nx: -0.8, nz: 0.6, force: 8 }); },
  bursts: () => { (['spark', 'chip', 'dust', 'ember', 'smoke', 'slip', 'gold', 'arc', 'shock'] as const).forEach((n, i) => vfx.burst(n, (i % 3) * 2.4 - 2.4, 0.8, Math.floor(i / 3) * 2.4 - 2.4)); },
  debris: () => { for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1 + Math.random() * 0.12), new THREE.MeshStandardMaterial({ color: '#a4512e' })); m.position.set(1 + Math.random(), 0.5 + Math.random(), Math.random()); engine.scene.add(m); physics.body(m, { shape: 'hull', size: [0.2, 0.2, 0.2], points: m.geometry.attributes.position!.array as Float32Array, mass: 1, vel: [Math.random() * 8 - 4, 5, Math.random() * 8 - 4], spin: [5, 9, 3], life: 4 }); } },
};
const calm = () => { w.actors = []; w.projectiles.length = w.telegraphs.length = w.zones.length = w.pickups.length = timers.length = 0; hero.x = hero.z = hero.px = hero.pz = hero.charge = 0; hero.move = { name: 'idle', t: 0, dur: 1, hitAt: [], n: 0 }; swing = null; };

let cpu = 0, phy = 0; const fireCol = new THREE.Color('#ff8a2a');
function step(dt: number) {
  w.time += dt; for (let i = timers.length; i--;) { const t = timers[i]!; if ((t.t -= dt) <= 0) { timers.splice(i, 1); t.f(); } }
  for (const p of w.projectiles) { p.px = p.x; p.py = p.y; p.pz = p.z; p.x += p.vx * dt; p.z += p.vz * dt; if (p.def === 'slip') { p.vy -= 14 * dt; p.y += p.vy * dt; } p.t += dt; if (p.t > p.life) p.dead = true; } w.projectiles = w.projectiles.filter(p => !p.dead);
  for (const t of w.telegraphs) t.t += dt; w.telegraphs = w.telegraphs.filter(t => t.t < t.dur); for (const z of w.zones) z.t += dt; w.zones = w.zones.filter(z => z.t < z.life); for (const p of w.pickups) p.t += dt;
  heroMesh.position.set(hero.x, 0, hero.z); foes.forEach(f => (f.visible = false)); w.actors.forEach((a, i) => { const m = foes[a.def === 'slipjar' ? 1 : 0]!; if (i < 9) { m.visible = true; m.position.set(a.x, 0, a.z); } });
  let s = performance.now(); physics.syncActors(w); physics.step(dt); phy = performance.now() - s; s = performance.now(); drive(dt); vfx.update(w, 1, dt, w.time); cpu = performance.now() - s;
  engine.heroLight(hero.x, 1.25, hero.z, fireCol, 1);
}
engine.follow(0, 0, 0, true); if (!q.has('stand')) { engine.camera.zoom = zoom; engine.camera.updateProjectionMatrix(); (engine as unknown as { setMoon?: (x: number, z: number, r: number) => void }).setMoon?.(-4, -4, 4); }

const names = Object.keys(FX), ui = document.getElementById('ui')!;
if (q.has('sheet')) {
  const list = q.get('sheet') === 'all' ? names : q.get('sheet')!.split(','), ts = (q.get('ts') ?? '.03,.1,.22,.5').split(',').map(Number), cols = +(q.get('cols') ?? ts.length), tw = +(q.get('tw') ?? 480), th = +(q.get('th') ?? 300), sheet = document.getElementById('sheet') as HTMLCanvasElement, g = sheet.getContext('2d')!;
  sheet.width = cols * tw; sheet.height = Math.ceil((list.length * ts.length) / cols) * th; sheet.style.display = 'block'; let n = 0;
  for (const f of list) { calm(); vfx.clear(); physics.clear(); for (let k = 0; k < 3; k++) step(1 / 60); FX[f]!(); let t = 0; for (const at of ts) { while (t < at - 1e-4) { step(1 / 60); engine.render(1 / 60, w.time); t += 1 / 60; } engine.render(0, w.time);
    const a = tw / th, ch = Math.min(canvas.height, canvas.width / a), cw = ch * a, x = (n % cols) * tw, y = Math.floor(n / cols) * th; g.drawImage(canvas, (canvas.width - cw) / 2, (canvas.height - ch) / 2, cw, ch, x, y, tw - 2, th - 2); g.fillStyle = '#9ab'; g.font = '11px monospace'; g.fillText(`${f} ${at}`, x + 6, y + 14); n++; } }
  (window as unknown as { done: boolean }).done = true;
} else {
  for (const n of names) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { FX[n]!(); }; ui.append(b); }
  const loop = q.get('fx'), stress = q.has('stress'); let acc = 9, last = performance.now(), n = 0, sc = 0, sp = 0, sf = 0, mx = 0;
  const R = Math.random, frame = () => { requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; acc += dt;
    if (loop && acc > 1.6) { acc = 0; calm(); FX[loop]!(); }
    if (stress && acc > 0.1) { acc = 0; const x = R() * 10 - 5, z = R() * 10 - 5; ev({ e: 'hit', id: 2, by: 1, x, y: 1, z, nx: 0.7, nz: 0.7, dmg: 1, kind: R() < 0.4 ? 'heavy' : 'light', crit: false, kill: false, glaze: (['oxblood', 'cobalt', 'tenmoku', null] as const)[Math.floor(R() * 4)]!, hero: false }); if (R() < 0.35) ev({ e: 'slam', x, z, r: 2, hostile: false, glaze: (['oxblood', 'tenmoku', null] as const)[Math.floor(R() * 3)]! }); if (R() < 0.3) ev({ e: 'death', id: 2, def: 'waster', x: z, y: 1, z: x, nx: 1, nz: 0, force: 9, kind: 'light', elite: false }); if (R() < 0.4) ev({ e: 'arc', x0: x, y0: 1, z0: z, x1: z, y1: 1, z1: x, glaze: 'cobalt' }); if (w.telegraphs.length < 10) tele({ x, z }); if (w.zones.length < 14) zone((['slip', 'fire', 'baked'] as const)[Math.floor(R() * 3)]!, x, z, 1.2); if (R() < 0.3) shoot({ def: R() < 0.5 ? 'ember' : 'crescent', x: 0, y: 1, z: 0, vx: x * 3, vz: z * 3, radius: 1, life: 0.6 }); if (!swing) slash('oxblood'); }
    step(dt); engine.render(dt, w.time); n++; sc += cpu; sp += phy; sf += dt; mx = Math.max(mx, cpu); if (n === 60) { const o = { fps: +(60 / sf).toFixed(1), vfxMs: +(sc / 60).toFixed(3), vfxMax: +mx.toFixed(2), physMs: +(sp / 60).toFixed(3), calls: engine.stats.calls, bodies: physics.count(), ...vfx.stats() }; (window as unknown as { report: unknown }).report = o; out.textContent = JSON.stringify(o); n = sc = sp = sf = mx = 0; } };
  frame();
}
