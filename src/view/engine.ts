// Renderer, camera rig, light pool and frame order. Everything scene-wide that is not a material lives here.
import * as THREE from 'three';
import { BREAKAGE, type Engine, type LightHandle, type Mood, type Quality } from './contracts.ts';
import { createPost, type Post, type PostTier, type Stage } from './post.ts';
import { HOLES, kiln, patchShaderChunks } from './shaders/globals.ts';
import { dissolving } from './materials.ts';
import { narrow } from './env/reach.ts';
import { createGroundMap, createTextures, redraws, type Textures } from './textures.ts';

/** What createEngine returns: the contract plus extras for the environment, the materials and tools. */
export interface KilnEngine extends Engine {
  /** Where moonlight breaks through the roof (Room.moon). Call once per room; scattered smaller breaks are placed around it. */
  setMoon(x: number, z: number, r: number): void;
  setMood(m: Mood): void;
  /** Camera distance as a share of the usual 19 m, eased over about half a second. A snapping follow() also finishes the ease. */
  zoom(level: number): void;
  /** Draw everything once, hidden things included, so no shader is built in the middle of a fight. The first render() does it by itself. */
  warm(): void;
  textures: Textures; post: Post;
  shared: { kTime: { value: number }; kMoonSpot: { value: THREE.Vector4 }; kMap: { value: THREE.Texture } };
  heroFire: THREE.PointLight; moonLight: THREE.DirectionalLight; hemi: THREE.HemisphereLight;
  /** Tools: per-pass GPU times, filled while profile is true. */
  profile: boolean; stages: Record<Stage, number>;
  /** Let the resolution drop a little while frames run late, and come back after. On by default; the benchmark turns it off to compare like with like. */
  adapt: boolean; /** Current share of full width and height, 0.7 to 1. */ scale: number;
  /** On a phone or tablet: 'low' then means a much lighter tier. Set it before setQuality(). */
  handheld: boolean;
  /** Parts of the picture the benchmark can switch off one at a time. Nothing here compiles a shader. */
  ablations: string[]; ablate(name: string | null): void;
}
/** Draws on this layer are optional: the loose sherds. */
export const EXTRA_LAYER = 1;
interface Tier extends PostTier { mp: number; /** Share of the canvas's width and height that is drawn; the last pass scales it up. */ share?: number; moon: number; cube: number; lights: number }
const TIERS: Record<Quality, Tier> = {
  low: { mp: 1.25e6, moon: 1024, cube: 256, lights: 3, ao: 0, fogSteps: 10, ssrSteps: 0, samples: 0, fxaa: true },
  medium: { mp: 2.1e6, moon: 1536, cube: 384, lights: 5, ao: 1, fogSteps: 14, ssrSteps: 0, samples: 0, fxaa: true },
  high: { mp: 3.7e6, moon: 2048, cube: 512, lights: 8, ao: 2, fogSteps: 20, ssrSteps: 18, samples: 0, fxaa: true, upscale: true, share: 0.8 },
  ultra: { mp: 8.3e6, moon: 3072, cube: 1024, lights: 8, ao: 3, fogSteps: 32, ssrSteps: 30, samples: 4 },
};
/** What 'low' means on a handheld: no mist, a third of the pixels of medium, and the two shadow maps take turns. */
const HANDHELD: Tier = { mp: 0.65e6, moon: 768, cube: 256, lights: 2, ao: 0, fogSteps: 0, ssrSteps: 0, samples: 0, fxaa: true };
/** Benchmark switches that change the tier; the rest are handled in ablate(). fxaa is no edge smoothing at all; msaa4 is the dearer kind instead of it. */
const OFF: Record<string, Partial<Tier>> = { fxaa: { fxaa: false }, msaa4: { samples: 4, fxaa: false }, upscale: { upscale: false, share: 1 }, ssr: { ssrSteps: 0 }, ao: { ao: 0 }, fog: { fogSteps: 0 }, bloom: { noBloom: true } };
const POOL = 8, HERO_CANDELA = 50, SPAN = 15; // SPAN: half width of the moon shadow, metres
/** Candela that passing flashes may add between them. */
const FLASH = 70;
const YAW = Math.PI / 4, PITCH = 50 * Math.PI / 180, DIST = 19;

// ---------- camera ----------
/** Critically damped spring, solved exactly, so any frame rate gives the same path. */
class Spring {
  x = 0; v = 0; w: number;
  constructor(w: number) { this.w = w; }
  /** Chase a target that moved to `to` at velocity `tv` during dt. */
  step(to: number, dt: number, tv = 0): number {
    const d = this.x - (to - tv * dt), rv = this.v - tv, e = Math.exp(-this.w * dt), k = rv + this.w * d;
    this.x = to + (d + k * dt) * e; this.v = tv + (rv - this.w * k * dt) * e; return this.x;
  }
}
const vnoise = (t: number, s: number) => { // smooth 1D noise, -1..1
  const i = Math.floor(t), f = t - i, h = (n: number) => { const q = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return (q - Math.floor(q)) * 2 - 1; }, u = f * f * f * (f * (f * 6 - 15) + 10);
  return h(i) * (1 - u) + h(i + 1) * u;
};
export function createCameraRig(camera: THREE.PerspectiveCamera) {
  const sx = new Spring(9.5), sz = new Spring(9.5), kx = new Spring(30), kz = new Spring(30), zoom = new Spring(13), range = new Spring(6); let level = range.x = 1;
  const lead = { x: 0, z: 0 }, last = { x: 0, z: 0 }; let trauma = 0, clock = 0;
  const back = new THREE.Vector3(Math.cos(PITCH) * Math.sin(YAW), Math.sin(PITCH), Math.cos(PITCH) * Math.cos(YAW));
  const right = new THREE.Vector3(Math.cos(YAW), 0, -Math.sin(YAW)), up = new THREE.Vector3().crossVectors(back, right);
  const base = new THREE.Vector3(), m = new THREE.Matrix4().makeBasis(right, up, back), q = new THREE.Quaternion().setFromRotationMatrix(m), roll = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  return {
    /** Unshaken position and axes: aim against these so shake never moves the cursor's target. */
    base, right, up, back, focus: { get x() { return sx.x; }, get z() { return sz.x; } },
    follow(x: number, z: number, dt: number, snap = false) {
      if (snap) { sx.x = x; sz.x = z; sx.v = sz.v = lead.x = lead.z = 0; range.x = level; range.v = 0; }
      else if (dt > 0) {
        const vx = (x - last.x) / dt, vz = (z - last.z) / dt, sp = Math.hypot(vx, vz), c = sp > 9 ? 9 / sp : 1, k = 1 - Math.exp(-3.2 * dt);
        const lx = lead.x, lz = lead.z; lead.x += (vx * c * 0.2 - lead.x) * k; lead.z += (vz * c * 0.2 - lead.z) * k;
        // exact spring needs the target's own velocity, lead included
        sx.step(x + lead.x, dt, vx + (lead.x - lx) / dt); sz.step(z + lead.z, dt, vz + (lead.z - lz) / dt);
      }
      last.x = x; last.z = z;
    },
    kick(nx: number, nz: number, a: number) { kx.v += nx * a * 0.4 * kx.w * Math.E; kz.v += nz * a * 0.4 * kz.w * Math.E; },
    shake(a: number) { trauma = Math.min(1, trauma + a); },
    punch(a: number) { zoom.v += a * 0.09 * zoom.w * Math.E; },
    zoom(l: number) { level = l; },
    update(dt: number) {
      clock += dt; trauma = Math.max(0, trauma - dt * 1.7);
      kx.step(0, dt); kz.step(0, dt); zoom.step(0, dt); range.step(level, dt);
      const s = trauma * trauma, t = clock * 17, d = DIST * range.x * (1 - Math.min(zoom.x, 0.25));
      base.set(sx.x, 0.6, sz.x).addScaledVector(back, d);
      camera.position.copy(base).addScaledVector(right, s * 0.42 * vnoise(t, 1)).addScaledVector(up, s * 0.42 * vnoise(t, 2)); camera.position.x += kx.x; camera.position.z += kz.x;
      camera.quaternion.copy(q).multiply(roll.setFromAxisAngle(Z, s * 0.022 * vnoise(t * 0.8, 3)));
      camera.updateMatrixWorld();
    },
  };
}

// ---------- pacing ----------
/** Picks the render scale from the time between frames, in ms. Pure, so it can be tested without a GPU. */
export function createPacer(floor = 0.7) {
  let goal = 1, now = 1, sum = 0, n = 0, calm = 0, hold = 3000, before = 0, skip = 0;
  const reset = () => { goal = now = 1; sum = n = calm = before = skip = 0; hold = 3000; };
  return {
    reset,
    step(ms: number): number {
      if (ms > 120) { sum = n = 0; return now; } // a pause, a load or a hidden tab says nothing
      now += Math.max(-0.012, Math.min(0.004, goal - now)); // glide: a jump would show
      sum += ms; if (++n < 20) return now;
      const mean = sum / n, span = sum; sum = n = 0; if (skip > 0) { skip -= span; return now; }
      if (mean > 18.4) {
        // At the floor and no better for it: the wait is not in the pixels (a 50 Hz screen, a busy machine). Give the sharpness back for a while.
        if (goal <= floor && now <= floor + 0.01) { if (before && mean > before * 0.94) { goal = 1; skip = 45000; before = 0; } return now; }
        if (goal === 1) before = mean;
        if (calm < 1500 && calm > 0) hold = Math.min(30000, hold * 2);
        goal = Math.max(floor, goal * Math.max(0.88, Math.min(0.97, Math.sqrt(16 / mean)))); calm = 0;
      } else if (mean < 17.2 && goal < 1) { calm += span; if (calm > hold) { goal = Math.min(1, goal + 0.04); calm = 1; } }
      return now;
    },
  };
}

// ---------- lights ----------
interface Lamp extends LightHandle { on: boolean; color: THREE.Color; radius: number; life: number; t: number; flicker: number; seed: number; score: number }

/** Dark room, one warm and one cool softbox: just enough for glaze and gold to have something to mirror. */
function makeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene(), box = new THREE.BoxGeometry(), mats: THREE.Material[] = [];
  const add = (c: string, k: number, p: [number, number, number], sc: [number, number, number]) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }), o = new THREE.Mesh(box, m); mats.push(m);
    o.position.set(...p); o.scale.set(...sc); o.lookAt(0, 0, 0); s.add(o);
  };
  s.background = new THREE.Color('#0b1020').multiplyScalar(0.55);
  add('#8fb4ff', 9, [-6, 7, -4], [5, 1.4, 0.1]); add('#8fb4ff', 3, [-7, 2, 3], [0.5, 5, 0.1]); // moon side
  add('#ff9a48', 7, [6, 2.4, 5], [2.4, 1.2, 0.1]); add('#ffb070', 3, [4, 1, -7], [0.6, 2.6, 0.1]);
  add('#1a1410', 1, [0, -6, 0], [16, 16, 0.1]); add('#26345c', 1, [0, 9, 0], [7, 7, 0.1]);
  const g = new THREE.PMREMGenerator(renderer), rt = g.fromScene(s, 0.03, 0.1, 60); g.dispose(); box.dispose(); mats.forEach(m => m.dispose());
  return rt.texture;
}

export function createEngine(canvas: HTMLCanvasElement): KilnEngine {
  patchShaderChunks();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false; renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const gl = renderer.getContext() as WebGL2RenderingContext; let ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  const textures = createTextures(renderer);
  const kMoonSpot = { value: new THREE.Vector4(0, 0, 3, 0) }, ground = createGroundMap(renderer, textures.noise, kMoonSpot), shared = { kTime: { value: 0 }, kMoonSpot, kMap: { value: ground.texture } }; let stale = true, warmed = false;
  const post = createPost(renderer, textures, shared);

  const scene = new THREE.Scene(); scene.background = new THREE.Color('#04060c');
  scene.environment = makeEnvironment(renderer); scene.environmentIntensity = 0.42;
  const camera = new THREE.PerspectiveCamera(30, 1, 3, 60), rig = createCameraRig(camera); camera.layers.enable(EXTRA_LAYER);
  const hemi = new THREE.HemisphereLight(BREAKAGE.sky, BREAKAGE.ground, BREAKAGE.fill); scene.add(hemi);

  // The moon sits behind the scene, so it rims everything and drops shadows toward the camera.
  const moon = new THREE.DirectionalLight(BREAKAGE.moon, BREAKAGE.moonK), moonDir = new THREE.Vector3(-0.62, 1.25, -0.3).normalize();
  moon.castShadow = true; moon.shadow.radius = 2.6; moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03;
  Object.assign(moon.shadow.camera, { left: -SPAN, right: SPAN, top: SPAN, bottom: -SPAN, near: 4, far: 52 }); moon.shadow.camera.updateProjectionMatrix();
  scene.add(moon, moon.target);
  const mr = new THREE.Vector3(), mu = new THREE.Vector3(); // light-space axes for texel snapping
  { const m = new THREE.Matrix4().lookAt(moonDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); mr.setFromMatrixColumn(m, 0); mu.setFromMatrixColumn(m, 1); }

  const hero = new THREE.PointLight('#ff8a2a', 0, 15, 1.6), heroIn = { x: 0, y: 1.2, z: 0, level: 0 };
  hero.castShadow = true; hero.shadow.camera.near = 0.62; hero.shadow.bias = -0.0015; hero.shadow.normalBias = 0.03; hero.shadow.radius = 5;
  scene.add(hero); const reach = narrow(moon, moonDir, hero, camera);
  const pool = Array.from({ length: POOL }, () => { const p = new THREE.PointLight(0xffffff, 0, 8, 1.9); scene.add(p); return p; });
  const lamps: Lamp[] = [];
  const claim = (): Lamp => {
    for (const l of lamps) if (!l.on) return l;
    const l: Lamp = { x: 0, y: 0, z: 0, intensity: 0, on: false, color: new THREE.Color(), radius: 1, life: 0, t: 0, flicker: 0, seed: lamps.length * 3.7, score: 0, remove() { l.on = false; } };
    lamps.push(l); return l;
  };
  const setLamp = (x: number, y: number, z: number, c: THREE.ColorRepresentation, i: number, r: number, life: number, flicker: number) => {
    const l = claim(); l.on = true; l.x = x; l.y = y; l.z = z; l.color.set(c); l.intensity = i; l.radius = r; l.life = life; l.flicker = flicker; l.t = 0; return l;
  };
  const warmWhite = new THREE.Color('#ffe6a8');
  let off: string | null = null; let odd = false; const small = () => engine.handheld && engine.quality === 'low', base = (): Tier => (small() ? HANDHELD : TIERS[engine.quality]), tier = (): Tier => (off && OFF[off] ? { ...base(), ...OFF[off] } : base());
  const best: (Lamp | null)[] = new Array(POOL + 1).fill(null);

  function updateLights(dt: number, time: number) {
    // hero fire: slow breathing plus quick licks, in brightness and position
    const f = 1 + 0.055 * vnoise(time * 9, 11) + 0.05 * vnoise(time * 3.1, 12) + 0.02 * vnoise(time * 23, 13);
    hero.intensity = HERO_CANDELA * heroIn.level * f;
    hero.position.set(heroIn.x + 0.045 * vnoise(time * 7, 14), heroIn.y + 0.06 * vnoise(time * 5.5, 15), heroIn.z + 0.045 * vnoise(time * 7, 16));
    // moon: follow the focus in whole shadow texels, or edges shimmer as the camera glides
    const texel = 2 * SPAN / moon.shadow.mapSize.x, fx = rig.focus.x, fz = rig.focus.z;
    const a = fx * mr.x + fz * mr.z, b = fx * mu.x + fz * mu.z, da = Math.round(a / texel) * texel - a, db = Math.round(b / texel) * texel - b;
    moon.target.position.set(fx + mr.x * da + mu.x * db, mr.y * da + mu.y * db, fz + mr.z * da + mu.z * db);
    moon.position.copy(moon.target.position).addScaledVector(moonDir, 28);

    // pool: the brightest near the focus win. Each fades to nothing as it nears the cut, so swaps never pop.
    const n = base().lights; best.fill(null);
    for (const l of lamps) {
      if (!l.on) continue;
      l.t += dt; if (l.t >= l.life) { l.on = false; continue; }
      const d2 = (l.x - fx) ** 2 + (l.z - fz) ** 2, fade = l.life === Infinity ? 1 : (1 - l.t / l.life) ** 2;
      l.score = l.intensity * fade * l.radius / (12 + d2);
      if (d2 > (13 + l.radius) ** 2 || l.score <= 0) continue;
      for (let i = 0; i <= n; i++) { const o = best[i]; if (!o || l.score > o.score) { for (let k = n; k > i; k--) best[k] = best[k - 1]; best[i] = l; break; } }
    }
    const cut = best[n]?.score ?? 0; let flash = FLASH;
    for (let i = 0; i < POOL; i++) {
      const p = pool[i], l = i < n && off !== 'pointLights' ? best[i] : null; if (!l) { p.intensity = 0; p.position.y = -999; continue; } // out of reach: shaders skip it
      const fade = l.life === Infinity ? 1 : (1 - l.t / l.life) ** 2, edge = cut > 0 ? Math.min(1, (l.score / cut - 1) * 2.5) : 1;
      p.intensity = l.intensity * fade * edge * (1 + l.flicker * (0.6 * vnoise(time * 8 + l.seed, l.seed) + 0.4 * vnoise(time * 19, l.seed + 1)));
      if (l.life !== Infinity) { const i = Math.min(p.intensity, flash); flash -= i * 0.7; p.intensity = i; } // brightest first: a pile of flashes must not bleach the floor
      p.userData.air = l.life === Infinity ? 1 : 0.35; // flashes light the room, not the air
      p.color.copy(l.color); p.distance = l.radius; p.position.set(l.x, l.y + l.flicker * 0.15 * vnoise(time * 6, l.seed + 2), l.z);
    }
  }

  // ---------- GPU timing ----------
  type Q = { q: WebGLQuery; key: Stage | 'frame'; busy: boolean };
  let qs: Q[] = ext ? Array.from({ length: 6 }, () => ({ q: gl.createQuery()!, key: 'frame', busy: false })) : [];
  const ORDER: Stage[] = ['scene', 'ao', 'ssr', 'fog', 'bloom', 'final']; let turn = 0, open: Q | null = null;
  const begin = (key: Q['key']) => { if (!ext || open) return; const s = qs.find(q => !q.busy); if (!s) return; s.key = key; s.busy = true; gl.beginQuery(ext.TIME_ELAPSED_EXT, s.q); open = s; };
  const end = (key: Q['key']) => { if (ext && open && open.key === key) { gl.endQuery(ext.TIME_ELAPSED_EXT); open = null; } };
  const stage = (s: Stage, b: boolean) => { if (engine.profile && ORDER[turn] === s) { if (b) begin(s); else end(s); } };
  const poll = () => {
    if (!ext) return; const bad = gl.getParameter(ext.GPU_DISJOINT_EXT);
    for (const s of qs) if (s.busy && s !== open && gl.getQueryParameter(s.q, gl.QUERY_RESULT_AVAILABLE)) {
      s.busy = false; if (bad) continue; const ms = gl.getQueryParameter(s.q, gl.QUERY_RESULT) / 1e6;
      if (s.key === 'frame') engine.stats.gpuMs += (ms - engine.stats.gpuMs) * (engine.stats.gpuMs ? 0.08 : 1); else engine.stages[s.key] += (ms - engine.stages[s.key]) * (engine.stages[s.key] ? 0.1 : 1);
    }
  };

  // ---------- resolution that follows the frame rate ----------
  // Judge 20 frames at a time. Late: step down at once. On time for a while: try a little more, and wait longer after each try that fails.
  const held = new WeakSet<object>(), pace = createPacer(), muted: [THREE.Object3D, number][] = []; let lastT = 0;

  // three.js brings back what it uploaded after a lost context, but not what was drawn on the GPU at start-up.
  canvas.addEventListener('webglcontextrestored', () => {
    if (ext) { ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as typeof ext; open = null; qs = ext ? qs.map(() => ({ q: gl.createQuery()!, key: 'frame', busy: false })) : []; }
    const was = renderer.getRenderTarget(); scene.environment = makeEnvironment(renderer); for (const draw of redraws) draw(); renderer.setRenderTarget(was);
    hero.shadow.needsUpdate = moon.shadow.needsUpdate = stale = true; pace.reset();
  });

  const fxNow = { hurt: 0, lowHp: 0, death: 0, flash: 0, slow: 0 }, v = new THREE.Vector3(), rect = { l: 0, t: 0, w: 1, h: 1 };
  const engine: KilnEngine = {
    renderer, scene, camera, textures, post, shared, heroFire: hero, moonLight: moon, hemi, quality: 'high', profile: false, stages: { scene: 0, ao: 0, ssr: 0, fog: 0, bloom: 0, final: 0 },
    stats: { cpuMs: 0, gpuMs: 0, fps: 60, calls: 0, tris: 0 }, fx: { hurt: 0, lowHp: 0, death: 0, flash: 0, slow: 0 },
    follow: rig.follow, kick: rig.kick, shake: rig.shake, punch: rig.punch, zoom: rig.zoom, adapt: true, scale: 1, handheld: false,
    heroLight(x, y, z, color, level) { heroIn.x = x; heroIn.y = y; heroIn.z = z; heroIn.level = level; hero.color.copy(color).lerp(warmWhite, 0.24); }, // pure flame orange has no blue in it, and cobalt would light up grey,
    light(x, y, z, c, i, r, life) { setLamp(x, y, z, c, i, r, life, 0); },
    addLight: l => setLamp(l.x, l.y, l.z, l.color, l.intensity, l.radius, Infinity, l.flicker ?? 0),
    setMoon(x, z, r) {
      shared.kMoonSpot.value.set(x, z, r, 0); stale = true;
      kiln.set([x, z, r, 1]);
      for (let i = 1; i < HOLES; i++) { const a = i * 2.4 + x * 0.7 + z, d = r * 1.5 + 2.4 + i * 1.7; kiln.set([x + Math.sin(a) * d, z + Math.cos(a) * d, r * (0.16 + 0.07 * ((i * 7) % 4)), 0.62], i * 4); }
    },
    setMood(m) {
      moon.color.set(m.moon); moon.intensity = m.moonK; hemi.color.set(m.sky); hemi.groundColor.set(m.ground); hemi.intensity = m.fill;
      post.setMood(m); ground.dry.value = m.dry ? 1 : 0; stale = true;
    },
    pick(cx, cy, out) {
      const nx = (cx - rect.l) / rect.w * 2 - 1, ny = 1 - (cy - rect.t) / rect.h * 2, t = Math.tan(camera.fov * Math.PI / 360);
      v.copy(rig.back).negate().addScaledVector(rig.right, nx * t * camera.aspect).addScaledVector(rig.up, ny * t);
      const k = rig.base.y / Math.max(-v.y, 1e-3); out.x = rig.base.x + v.x * k; out.z = rig.base.z + v.z * k;
    },
    project(x, y, z, out) { v.set(x, y, z).project(camera); out.x = rect.l + (v.x + 1) / 2 * rect.w; out.y = rect.t + (1 - v.y) / 2 * rect.h; },
    setQuality(q) {
      engine.quality = q; const t = base(); hero.shadow.autoUpdate = moon.shadow.autoUpdate = !small(); hero.shadow.needsUpdate = moon.shadow.needsUpdate = true;
      for (const [l, s] of [[moon, t.moon], [hero, t.cube]] as const) if (l.shadow.mapSize.x !== s) { l.shadow.mapSize.set(s, s); l.shadow.map?.depthTexture?.dispose(); l.shadow.map?.dispose(); l.shadow.map = null; }
      engine.resize();
    },
    resize() {
      const r = canvas.getBoundingClientRect(); rect.l = r.left; rect.t = r.top; rect.w = r.width || innerWidth; rect.h = r.height || innerHeight;
      const t = tier(), k = Math.min(devicePixelRatio || 1, Math.sqrt(t.mp / (rect.w * rect.h)));
      const w = Math.max(2, Math.round(rect.w * k)), h = Math.max(2, Math.round(rect.h * k));
      renderer.setSize(w, h, false); post.setSize(w, h, t); pace.reset(); engine.scale = 1; camera.aspect = rect.w / rect.h; camera.updateProjectionMatrix();
    },
    ablations: [...Object.keys(OFF), 'moonShadow', 'heroShadow', 'pointLights', 'ceramic', 'stone', 'lighting', 'stoneNoise', 'effects', 'sherds'],
    ablate(name) {
      off = name; kiln[32] = name === 'heroShadow' ? 1 : 0; kiln[33] = name === 'moonShadow' ? 1 : 0; kiln[34] = name === 'ceramic' ? 1 : 0; kiln[35] = name === 'stone' ? 1 : 0; kiln[36] = name === 'lighting' ? 1 : 0; kiln[37] = name === 'stoneNoise' ? 1 : 0;
      for (const [o, l] of muted) o.layers.mask = l; muted.length = 0;
      if (name === 'effects') scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m) && (m as THREE.ShaderMaterial).isShaderMaterial && m.transparent) { muted.push([o, o.layers.mask]); o.layers.mask = 0; } });
      hero.shadow.autoUpdate = name !== 'heroShadow' && !small(); moon.shadow.autoUpdate = name !== 'moonShadow' && !small(); if (name === 'sherds') camera.layers.disable(EXTRA_LAYER); else camera.layers.enable(EXTRA_LAYER);
      engine.resize();
    },
    warm() {
      warmed = true; const undo: (() => void)[] = [];
      scene.traverse(o => {
        const m = o as THREE.Mesh, i = o as THREE.InstancedMesh, g = m.geometry as THREE.InstancedBufferGeometry | undefined, v = o.visible, c = o.frustumCulled;
        if ((o as THREE.Light).isLight) return; // the number of lights is part of every program
        o.visible = true; o.frustumCulled = false; undo.push(() => { o.visible = v; o.frustumCulled = c; });
        if (i.isInstancedMesh && !i.count) { i.count = 1; undo.push(() => { i.count = 0; }); }
        if (g?.isInstancedBufferGeometry && !g.instanceCount) { g.instanceCount = 1; undo.push(() => { g.instanceCount = 0; }); }
      });
      post.setScale(0.02); // the pixels do not matter
      for (const on of [true, false]) { dissolving(on); renderer.setRenderTarget(post.hdr); renderer.render(scene, camera); }
      for (const f of undo.reverse()) f();
      // three.js deletes a program when the last material that wears it goes, and the next room's door would build it again in mid-fight. Hold on to them.
      for (const p of renderer.info.programs!) if (!held.has(p)) { held.add(p); (p as unknown as { usedTimes: number }).usedTimes++; }
    },
    render(dt, time) {
      const t0 = performance.now(), fx = engine.fx, st = engine.stats; poll(); renderer.info.reset();
      const gap = t0 - lastT; lastT = t0; engine.scale = engine.adapt && !off ? pace.step(gap) : 1; post.setScale(engine.scale * (tier().share ?? 1));
      if (small()) { odd = !odd; if (odd) hero.shadow.needsUpdate = off !== 'heroShadow'; else moon.shadow.needsUpdate = off !== 'moonShadow'; }
      if (dt > 0) st.fps += (1 / dt - st.fps) * 0.05;
      // hurt and flash are impulses: set them on the event and they fall away by themselves. The rest are levels.
      for (const k of ['hurt', 'lowHp', 'death', 'flash', 'slow'] as const) { const to = fx[k]; fxNow[k] += (to - fxNow[k]) * (1 - Math.exp(-dt * (to > fxNow[k] ? (k === 'death' ? 2.5 : 40) : 7))); }
      fx.hurt *= Math.exp(-dt * 5); fx.flash *= Math.exp(-dt * 14);
      shared.kTime.value = kiln[28] = time % 3600; rig.update(dt); updateLights(dt, time); reach.aim();
      if (!warmed) engine.warm();
      if (stale) { stale = false; ground.bake(); }
      if (engine.profile) turn = (turn + 1) % ORDER.length; else begin('frame');
      stage('scene', true); renderer.setRenderTarget(post.hdr); renderer.clear(); renderer.render(scene, camera); stage('scene', false);
      post.render({ time, camera, aspect: camera.aspect, moon, hero, lights: pool, fx: fxNow }, stage);
      end('frame'); st.calls = renderer.info.render.calls; st.tris = renderer.info.render.triangles; st.cpuMs += (performance.now() - t0 - st.cpuMs) * 0.1;
    },
  };
  kiln.set([moonDir.x, moonDir.y, moonDir.z, 0.1], 24);
  engine.setMoon(-2, -3, 2.6); engine.follow(0, 0, 0, true); engine.setQuality('high'); rig.update(0);
  return engine;
}
