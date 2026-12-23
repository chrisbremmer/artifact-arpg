// Character workbench. ?def=hero|waster|slipjar  &mode=rest|sheet|live|shatter|soak
// sheet: the hero does &move=slash1 in the real simulation; &n= frames spread over the move, or over &span= seconds from &from=. live: every move in turn, real time.
// soak: a bot fights &secs= seconds with the view attached and nothing drawn; reports bad numbers, blade through the floor and snapping joints.
//   &cam=game|close &yaw= (degrees from the hero's front) &pitch= &dist= &fov= &y=   &seams= &hp= &boons=a,b &ember (fire is out) &q=low
import * as THREE from 'three';
import { createEngine } from '../src/view/engine.ts';
import { createMaterials } from '../src/view/materials.ts';
import { createVfx } from '../src/view/vfx.ts';
import { createCharacter, prepare } from '../src/view/characters/index.ts';
import { ENEMIES } from '../src/sim/enemies/index.ts';
import type { CeramicMaterial, Materials, Physics, Quality, ViewCtx } from '../src/view/contracts.ts';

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
await prepare(['hero', ...Object.keys(ENEMIES)]);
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
if (q.has('q')) engine.setQuality(S('q', 'high') as Quality);
const mode = S('mode', 'rest');
if (mode === 'rest') { // sculpt only, no animation
  const { Body } = await import('../src/view/characters/body.ts'), { loadModel } = await import('../src/view/models/load.ts'), { RIGS } = await import('../src/view/models/rigs.ts');
  const def = S('def', 'hero'), pack = (await import(`../src/gen/${def}.ts`)).default, model = loadModel(def, pack, RIGS[def]!), body = new Body(model, ctx, 1); scene.add(body.root); body.mat.u.fire.value.set(1, 0.3, 0.045).multiplyScalar(N('fire', 1)); body.seams(N('seams', 9));
  if (q.has('only')) for (const b of body.bones) if (!S('only', '').split(',').includes(b.name)) b.scale.setScalar(1e-4); // look at one bone's piece (children vanish too)
  engine.heroLight(N('lx', 0), N('ly', 2.1), N('lz', 0.5), new THREE.Color('#ff9a4a'), N('light', 0.35));
  const yaws = S('yaws', '20,110,200,290').split(',').map(Number); sheet(yaws.length, 1, i => { look(yaws[i]!, N('pitch', 12), N('dist', 9), N('x', 0), N('y', 0.98), N('z', 0), N('fov', 14)); });
}
if (mode === 'sheet' || mode === 'live' || mode === 'shatter') {
  const { World, DT } = await import('../src/sim/world.ts'); type Input = import('../src/sim/types.ts').Input; type WeaponId = import('../src/sim/types.ts').WeaponId; const { plainSetup } = await import('../src/sim/rules.ts');
  const w = new World(N('seed', 3), { seams: N('seams', 2), setup: plainSetup(N('seed', 3), S('weapon', 'sherdblade') as WeaponId) }), h = w.hero, view = createCharacter('hero', 1, ctx), P = new THREE.Vector3(), fire = new THREE.Color('#ff9440'); scene.add(view.root);
  w.room.props = []; w.waveT = 1e9; h.hp = N('hp', 100); for (const b of S('boons', '').split(',')) if (b) w.addBoon(b); const f0 = h.facing, F = new THREE.Vector3(Math.sin(f0), 0, Math.cos(f0)); let time = 0;
  /** What to press, step by step, so that the simulation itself produces each move. */
  const press = (want: string, t: number): Partial<Input> => {
    const tap = (at: number) => Math.abs(t - at) < DT * 0.6, go = { mx: F.x, mz: F.z };
    switch (want) {
      case 'run': return go; case 'turn': { const a = f0 + Math.min(2.6, t * 5); return { mx: Math.sin(a), mz: Math.cos(a) }; } case 'stop': return t < 0.6 ? go : {}; case 'dash': return { ...(t < 0.4 || t > 0.5 ? go : {}), dash: tap(0.3) };
      case 'slash1': return { attack: tap(0.1) }; case 'slash2': return { attack: tap(0.1) || tap(0.3) }; case 'slam': return { attack: tap(0.1) || tap(0.3) || tap(0.52) }; case 'runslash': return { ...(t < 0.5 || t > 0.75 ? go : {}), attack: tap(0.5) };
      case 'dashslash': return { dash: tap(0.1), attack: tap(0.24) }; case 'charge': return { special: tap(0.1), specialHeld: true, ...(q.has('walk') ? go : {}) }; case 'crescent': return { special: tap(0.1), specialHeld: t < 0.9 }; case 'ember': return { ember: tap(0.1) };
      case 'jab1': case 'puff1': case 'hurl': return { attack: tap(0.1) }; case 'jab2': case 'puff2': return { attack: tap(0.1) || tap(0.24) }; case 'jab3': case 'puff3': case 'jab4': case 'snap': return { attack: tap(0.1), attackHeld: t > 0.1 };
      case 'kick': return { attack: tap(0.1) || tap(0.4) }; case 'catch': return { attack: tap(0.1), special: tap(0.42) }; case 'grab': case 'plant': return { special: tap(0.1) }; case 'pop': return { attack: tap(0.1) || tap(0.24), special: tap(0.7) }; case 'hold': return { special: tap(0.1) }; case 'throw': return { special: tap(0.1), attack: tap(0.6) };
      case 'lunge': case 'ram': case 'pipesweep': return { dash: tap(0.1), attack: tap(0.24) }; case 'flykick': return { attack: tap(0.1), dash: tap(0.4), ...(tap(0.54) ? { attack: true } : {}) }; default: return {};
    }
  };
  // &foe=slipjar&at=1.6: somebody to hit, that far ahead. They think for themselves.
  const foes: { a: ReturnType<typeof w.spawn>; v: ReturnType<typeof createCharacter> }[] = []; if (q.has('foe')) for (const at of S('at', '1.6').split(',').map(Number)) { const a = w.spawn(S('foe', 'waster'), false, h.x + F.x * at, h.z + F.z * at); a.spawnT = 0; a.px = a.x; a.pz = a.z; a.ai.cd = a.ai.sleep = a.ai.rush = 99; const v = createCharacter(a.def, 1, ctx); scene.add(v.root); foes.push({ a, v }); }
  const step = (want: string, t: number) => {
    const inp: Input = { mx: 0, mz: 0, ax: h.x + F.x * 5, az: h.z + F.z * 5, attack: false, attackHeld: false, special: false, specialHeld: false, ember: false, dash: false, interact: false, ...press(want, t) };
    if (want === 'hurt' && Math.abs(t - 0.1) < DT * 0.6) w.damage(h, { base: 12, kind: 'light', nx: -F.x, nz: -F.z, knock: 7, poise: 10 } as Parameters<typeof w.damage>[1]);
    if (q.has('ember')) h.emberOut = 1; w.step(inp); w.events.length = 0; time += DT; view.update(h, w, 1, DT, time); for (const f of foes) f.a.dead ? (f.v.root.visible = false) : f.v.update(f.a, w, 1, DT, time);
  };
  const light = () => { view.point('chest', P); engine.heroLight(P.x + N('lx', 0.7), Math.max(1.1, P.y + 0.35) + N('ly', 0.7), P.z + N('lz', 0.7), fire, (h.emberOut ? 0.6 : 1) * 0.95); };
  const aimAt = () => { if (S('cam', 'close') === 'game') { aim = null; engine.follow(h.x, h.z, 1 / 60, true); } else look(f0 * 180 / Math.PI + N('yaw', 35), N('pitch', 22), N('dist', 10), h.x + F.x * N('ahead', 0.3), N('y', 0.95), h.z + F.z * N('ahead', 0.3), N('fov', 17)); };
  if (mode === 'sheet') {
    const want = S('move', 'slash1'), target = ({ turn: 'run', stop: 'run', runslash: 'slash1' } as Record<string, string>)[want] ?? want; let t = 0, guard = 0;
    if (want !== 'wake') { h.move = { ...h.move, name: 'idle', t: 0, dur: 1 }; view.update(h, w, 1, DT, 0); for (let i = 0; i < 60; i++) step('', -1); while (h.move.name !== target && guard++ < 400) { step(want, t); t += DT; } }
    const n = N('n', 8), span = N('span', target === 'idle' ? 2 : target === 'run' ? 0.43 : h.move.dur), from = N('from', 0); let at = 0; for (; at < from - 1e-6; at += DT) { step(want, t); t += DT; }
    sheet(N('cols', Math.min(n, 4)), Math.ceil(n / N('cols', Math.min(n, 4))), i => { const to = from + span * i / Math.max(1, n - 1); while (at < to - 1e-6) { step(want, t); t += DT; at += DT; } aimAt(); light(); return `${h.move.name} ${h.move.t.toFixed(3)}/${h.move.dur.toFixed(2)}${h.move.hitAt.length ? ' hit ' + (h.move.hitAt[0]! * h.move.dur).toFixed(3) : ''}`; });
  } else {
    if (mode === 'shatter') { const { createPhysics } = await import('../src/view/physics.ts'); ctx.physics = await createPhysics(); ctx.physics.setRoom(w.room); }
    const list = S('move', 'idle,run,turn,stop,runslash,slam,dash,dashslash,crescent,ember,hurt').split(','); let i = 0, t = 0, acc = 0, last = performance.now(), dead = 0;
    const frame = (now: number) => {
      requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; acc += dt * N('slow', 1);
      while (acc >= DT) { acc -= DT; if (dead) { time += DT; continue; } step(list[i]!, t); t += DT; if (t > 1.7) { t = 0; i = (i + 1) % list.length; if (mode === 'shatter') { dead = 1; view.shatter(F.x, F.z, 9); } } }
      aimAt(); light(); if (mode === 'shatter') ctx.physics.step(dt); vfx.update(w, 1, dt, time); engine.render(dt, time);
    }; requestAnimationFrame(frame);
  }
}
if (mode === 'soak') {
  const { World, DT } = await import('../src/sim/world.ts'), { Bot } = await import('../src/sim/bot.ts'), names = ['weaponTip', 'weaponBase', 'head', 'hand', 'chest'], now = new THREE.Vector3();
  const bad = { nan: 0, frames: 0, runs: 0, cpuMs: 0 }, low: Record<string, number> = {}, jump: Record<string, string> = {}, far: Record<string, number> = {}, seen: Record<string, number> = {};
  // Clipping, sliding and snapping, worst case per move with the moment it happens. Metres and radians per frame.
  type Fig = { body: { byName: Record<string, THREE.Bone> } }; const worst: Record<string, Record<string, string>> = {}, note = (kind: string, k: string, val: number, at: number) => { const W = worst[kind] ??= {}; if (val > parseFloat(W[k] ?? '0')) W[k] = `${val.toFixed(3)} @${at.toFixed(2)}`; };
  const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Vector3(), D = new THREE.Vector3(), rot = new THREE.Quaternion(), prev: Record<string, { p: THREE.Vector3; r: THREE.Quaternion; run: number }> = {}, slid: Record<string, [number, number]> = {};
  const fat = N('fat', 0), caps: [string, number, string, number, number][] = [['hips', -0.1, 'chest', 0.2, 0.12], ['head', 0.06, 'head', 0.3, 0.09], ['thighL', 0, 'shinL', 0, 0.06], ['thighR', 0, 'shinR', 0, 0.06], ['shinL', 0, 'footL', 0, 0.045], ['shinR', 0, 'footR', 0, 0.045]];
  const check = (v: Fig, h: { x: number; z: number }, k: string, m: string, at: number) => {
    const b = v.body.byName, on = (n: string, y: number, o: THREE.Vector3, z = 0) => o.set(0, y, z).applyMatrix4(b[n]!.matrixWorld);
    for (const [n0, y0, n1, y1, r] of caps) { on(n0, y0, A); on(n1, y1, B).sub(A); for (let y = 0.35; y < 1.5; y += 0.1) for (const z of [-0.06, 0.1]) { on('weapon', y, Q, z); const t = Math.max(0, Math.min(1, D.subVectors(Q, A).dot(B) / B.lengthSq())), d = r + fat - D.addScaledVector(B, -t).length(); if (d > 0) note('bladeIn', `${n0} ${m}`, d, at); } }
    for (const n of ['hips', 'chest', 'head', 'footL', 'footR', 'handL']) {
      const w = b[n]!; w.getWorldQuaternion(rot); w.getWorldPosition(Q); const foot = n.startsWith('foot'); if (foot) on(n, -0.081, Q, 0.12); // the ball of the foot
      const o = prev[n]; if (o) {
        if (foot) { if (Q.y < -0.02) note('footLow', m, -Q.y, at); if (Q.y < 0.015 && o.p.y < 0.015) { const d = Math.hypot(Q.x - o.p.x, Q.z - o.p.z), S = slid[m] ??= [0, 0]; S[0] += d; S[1]++; if (d > 0.04) note('footSlide', k, d, at); } }
        else { const ang = o.r.angleTo(rot), mv = Math.hypot(Q.x - h.x - o.p.x + (o as unknown as { hx: number }).hx, Q.y - o.p.y, Q.z - h.z - o.p.z + (o as unknown as { hz: number }).hz); if (n !== 'handL' && ang > 0.45) note('turn', `${n} ${k}`, ang, at); if (n === 'hips' && mv > 0.06) note('hipsMove', k, mv, at); }
      }
      prev[n] = Object.assign(o ?? { p: new THREE.Vector3(), r: new THREE.Quaternion(), run: 0 }, { hx: h.x, hz: h.z }); prev[n]!.p.copy(Q); prev[n]!.r.copy(rot);
    }
  };
  for (let seed = 1, left = N('secs', 120); left > 0; seed++) {
    const w = new World(seed), bot = new Bot(seed, 0.6), v = createCharacter('hero', 1, ctx), h = w.hero, old = names.map(() => new THREE.Vector3(NaN)); scene.add(v.root); bad.runs++; for (const n in prev) delete prev[n]; let time = 0, was = '';
    while (left > 0 && !h.dead && time < 40) {
      for (let i = 0; i < 2; i++) { if (w.phase === 'offer') w.pickBoon(0); w.step(bot.step(w)); } w.events.length = 0; time += DT * 2; left -= DT * 2; if (h.dead) break; const t0 = performance.now(); v.update(h, w, 1, DT * 2, time); bad.cpuMs += performance.now() - t0; bad.frames++;
      const m = h.move.name; seen[m] = (seen[m] ?? 0) + 1; v.root.traverse(o => { if ((o as THREE.Bone).isBone && !Number.isFinite(o.position.x + o.position.y + o.quaternion.w)) bad.nan++; });
      check(v as unknown as Fig, h, was === m ? m : was + '>' + m, m, h.move.t / h.move.dur); names.forEach((n, i) => { v.point(n, now); now.x -= h.x; now.z -= h.z; const d = now.distanceTo(old[i]!), k = `${n} ${was}>${m}`; if (d > (n.startsWith('weapon') ? 1.5 : 0.35) && d > +(jump[k] ?? 0)) jump[k] = d.toFixed(2); old[i]!.copy(now); if (i === 0) { low[m] = Math.min(low[m] ?? 9, +now.y.toFixed(2)); far[m] = Math.max(far[m] ?? 0, +Math.hypot(now.x, now.z).toFixed(2)); } }); was = m;
    } v.root.removeFromParent(); v.dispose();
  }
  bad.cpuMs = +(bad.cpuMs / bad.frames).toFixed(3); console.log('worst ' + JSON.stringify(worst, null, 1), 'average ground slide, m/frame ' + JSON.stringify(Object.fromEntries(Object.entries(slid).map(([m, [d, n]]) => [m, +(d / n).toFixed(4)])))); console.log('soak ' + JSON.stringify({ ...bad, seen, lowestTip: low, reach: far, jump }));
}
(window as unknown as { __done: boolean }).__done = true; // tools wait for this
