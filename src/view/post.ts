// The post chain: AO, wet reflections, volumetric light, bloom, then one final pass that tones, grades and writes the canvas.
import * as THREE from 'three';
import type { Mood } from './contracts.ts';
import { createFullscreen, type Textures } from './textures.ts';
import { GROUND_GLSL, kiln } from './shaders/globals.ts';
import { STONE_PARS } from './shaders/stone.ts';
import * as S from './shaders/post.ts';

export interface PostTier { ao: 0 | 1 | 2 | 3; fogSteps: number; ssrSteps: number; samples: number; fxaa?: boolean; noBloom?: boolean }
export interface PostFrame {
  time: number; camera: THREE.PerspectiveCamera; aspect: number;
  moon: THREE.DirectionalLight; hero: THREE.PointLight; lights: readonly THREE.PointLight[];
  fx: { hurt: number; lowHp: number; death: number; flash: number; slow: number };
}
/** Pool lights carry userData.air: how much of them shows in the mist. */
export type Stage = 'scene' | 'ao' | 'ssr' | 'fog' | 'bloom' | 'final';
export interface Post {
  hdr: THREE.WebGLRenderTarget;
  setSize(w: number, h: number, tier: PostTier): void;
  /** Draw at this share of the full width and height. Allocates nothing, so it can change every frame. */
  setScale(s: number): void;
  /** stage() is called before and after each pass so the engine can time them. */
  render(f: PostFrame, stage: (s: Stage, begin: boolean) => void): void;
  setMood(m: Mood): void;
  debug: number; bloomAmount: number; dust: number;
}
const MIPS = 6;
/** Half the memory of half-float RGBA, and nothing here needs alpha. The grain in the final pass hides its coarser steps. */
const R11 = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' } as const;

export function createPost(renderer: THREE.WebGLRenderer, tex: Textures, shared: { kTime: { value: number }; kMap: { value: THREE.Texture } }): Post {
  const fs = createFullscreen();
  const HF = THREE.HalfFloatType, lin = THREE.LinearFilter;
  const rt = (type: THREE.TextureDataType = HF) => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false, minFilter: lin, magFilter: lin });
  let hdr = new THREE.WebGLRenderTarget(1, 1);
  const small = () => new THREE.WebGLRenderTarget(1, 1, { ...R11, depthBuffer: false, minFilter: lin, magFilter: lin });
  const ao = rt(THREE.UnsignedByteType), ao2 = rt(THREE.UnsignedByteType), fog = rt(), fog2 = rt(), ssr = rt(), ssr2 = rt(), ldr = rt(THREE.UnsignedByteType);
  const half = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const down = Array.from({ length: MIPS }, small), up = Array.from({ length: MIPS - 1 }, small); // up[0] stays unused: the final pass adds the last step itself
  const u = <T>(value: T) => ({ value });
  // one set of camera/depth uniforms, shared by reference
  const cam = { tDepth: u<THREE.Texture | null>(null), uCam: u(new THREE.Vector3()), uRight: u(new THREE.Vector3()), uUp: u(new THREE.Vector3()), uFwd: u(new THREE.Vector3()), uNF: u(new THREE.Vector2()) };
  const uTo = u(new THREE.Vector2(1, 1)), uS = u(new THREE.Vector2(1, 1)), uLim = u(new THREE.Vector2(1, 1));
  const tHalf = u(half.texture), noise = u(tex.noise), px = u(new THREE.Vector2());
  const mk = (frag: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, string | number> = {}) =>
    new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.FS_VERT, fragmentShader: frag, uniforms: { ...uniforms, uTo, uS, uLim }, defines, depthTest: false, depthWrite: false, toneMapped: false });
  const mHalf = mk(S.HALF_FRAG, { ...cam });
  const mAO = mk(S.AO_FRAG, { ...cam, tHalf, uPx: px, uProj: u(1) }, { AO_SLICES: 2 });
  const mAOb = mk(S.AO_BLUR, { tMap: u<THREE.Texture | null>(null), uDir: u(new THREE.Vector2()) });
  const LP = Array.from({ length: 4 }, () => new THREE.Vector4()), LC = Array.from({ length: 4 }, () => new THREE.Vector3());
  const mFog = mk(S.FOG_FRAG, { ...cam, tHalf, uKiln: u(kiln), kMap: shared.kMap, kNoise: noise, kTime: shared.kTime, tMoon: u<THREE.Texture | null>(null), tHero: u<THREE.Texture | null>(null), uMoonMat: u(new THREE.Matrix4()), uMoonCol: u(new THREE.Vector3()),
    uHeroPos: u(new THREE.Vector3()), uHeroCol: u(new THREE.Vector3()), uHeroNF: u(new THREE.Vector2()), uAmb: u(new THREE.Vector3(0.03, 0.05, 0.09)), uDust: u(1), uLP: u(LP), uLC: u(LC) }, { FOG_STEPS: 20 });
  const mFogB = mk(S.FOG_BLUR, { ...cam, tHalf, tMap: u<THREE.Texture | null>(null), uDir: u(new THREE.Vector2()) });
  const puddle = GROUND_GLSL + STONE_PARS.slice(STONE_PARS.indexOf('float kPuddle('));
  const mSSR = mk(S.SSR_FRAG.replace('PUDDLE', () => puddle), { ...cam, tHalf, tMap: u<THREE.Texture | null>(null), kNoise: noise, uVP: u(new THREE.Matrix4()), kTime: shared.kTime, uWetness: u(0.75), kMap: shared.kMap }, { SSR_STEPS: 18 });
  const mSSRb = mk(S.SSR_BLUR, { tMap: u(ssr.texture), uPx: u(new THREE.Vector2()) });
  const mPre = mk(S.BLOOM_PRE, { tMap: u<THREE.Texture | null>(null), uPx: px });
  const mDown = mk(S.BLOOM_DOWN, { tMap: u<THREE.Texture | null>(null), uPx: u(new THREE.Vector2()) });
  const mUp = mk(S.BLOOM_UP, { tMap: u<THREE.Texture | null>(null), tFine: u<THREE.Texture | null>(null), uPx: u(new THREE.Vector2()), uMix: u(new THREE.Vector2()) });
  const mFinal = mk(S.FINAL_FRAG, { ...cam, tMap: u<THREE.Texture | null>(null), tAO: u(ao.texture), tFog: u(fog.texture), tBloom: u(down[0].texture), tBloom2: u(up[1].texture), uBloom: u(new THREE.Vector2()), uOn: u(new THREE.Vector3()), uGrain: u(1), tSSR: u(ssr2.texture), uPx: px, uFogPx: u(new THREE.Vector2()), uAoPx: u(new THREE.Vector2()),
    kTime: shared.kTime, uAspect: u(1), uDebug: u(0), uFx: u(new THREE.Vector4()), uFx2: u(new THREE.Vector2()), uShade: u(new THREE.Vector3(0.86, 1, 1.14)), uLift: u(new THREE.Vector3(0.0008, 0.0022, 0.005)) });
  const mFxaa = mk(S.FXAA_FRAG, { tMap: u(ldr.texture), uPx: px, kTime: shared.kTime });
  let tier: PostTier = { ao: 0, fogSteps: 0, ssrSteps: 0, samples: 0 };
  /** src: what the pass reads, if it is not the full-size picture. */
  const pass = (m: THREE.Material, target: THREE.WebGLRenderTarget | null, src = hdr) => {
    if (target) uTo.value.set(target.viewport.z / target.width, target.viewport.w / target.height); else uTo.value.copy(uS.value);
    uLim.value.set((src.viewport.z - 0.5) / src.width, (src.viewport.w - 0.5) / src.height); fs.mesh.material = m; renderer.setRenderTarget(target); renderer.render(fs.scene, fs.cam); };
  /** Only for step counts. Whether a pass runs is a uniform (uOn), so switching one off compiles nothing. */
  const define = (m: THREE.RawShaderMaterial, k: string, v: number) => { if (!v || m.defines[k] === v) return; m.defines[k] = v; m.needsUpdate = true; };
  const vp = mSSR.uniforms.uVP.value as THREE.Matrix4;

  let full = { w: 1, h: 1 }, dry = false;
  const passes = () => (mFinal.uniforms.uOn.value as THREE.Vector3).set(tier.ao ? 1 : 0, tier.ssrSteps && !dry ? 1 : 0, tier.fogSteps ? 1 : 0);
  /** Smaller targets draw one texel past the picture, so filtering at its edge finds something sensible there. */
  const view = (r: THREE.WebGLRenderTarget, d: number, w: number, h: number) => r.viewport.set(0, 0, d === 1 ? w : Math.min(r.width, Math.ceil(w / d) + 1), d === 1 ? h : Math.min(r.height, Math.ceil(h / d) + 1));
  const parts: [THREE.WebGLRenderTarget, number][] = [[half, 2], [ao, 2], [ao2, 2], [ssr, 2], [ssr2, 2], [fog, 4], [fog2, 4], ...down.map((r, i): [THREE.WebGLRenderTarget, number] => [r, 2 << i]), ...up.slice(1).map((r, i): [THREE.WebGLRenderTarget, number] => [r, 4 << i])];

  const post: Post = {
    setScale(s) {
      const w = Math.max(2, Math.round(full.w * s)), h = Math.max(2, Math.round(full.h * s)); if (hdr.viewport.z === w && hdr.viewport.w === h) return;
      view(hdr, 1, w, h); view(ldr, 1, w, h); for (const [r, d] of parts) view(r, d, w, h); uS.value.set(w / hdr.width, h / hdr.height);
    },
    setMood(m) { dry = m.dry; passes(); (mFog.uniforms.uAmb.value as THREE.Vector3).fromArray(m.mist); (mFinal.uniforms.uShade.value as THREE.Vector3).fromArray(m.shade); (mFinal.uniforms.uLift.value as THREE.Vector3).fromArray(m.lift); },
    get hdr() { return hdr; }, debug: 0, bloomAmount: 1, dust: 1,
    setSize(w, h, t) {
      tier = t; full = { w, h }; w = Math.ceil(w / 64) * 64; h = Math.ceil(h / 64) * 64; // so every smaller target is an exact fraction
      if (hdr.width !== w || hdr.height !== h || hdr.samples !== t.samples) {
        hdr.depthTexture?.dispose(); hdr.dispose();
        const depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
        hdr = new THREE.WebGLRenderTarget(w, h, { ...R11, samples: t.samples, minFilter: lin, magFilter: lin, depthTexture: depth });
        hdr.texture.name = 'hdr';
      }
      const sz = (r: THREE.WebGLRenderTarget, d: number) => r.setSize(Math.max(1, Math.ceil(w / d)), Math.max(1, Math.ceil(h / d)));
      // Nothing a tier leaves out holds memory: phones close pages that take too much.
      const need = (on: boolean, d: number, ...r: THREE.WebGLRenderTarget[]) => { for (const x of r) if (on) sz(x, d); else x.setSize(1, 1); };
      need(!!(t.ao || t.ssrSteps || t.fogSteps), 2, half); need(!!t.fxaa, 1, ldr); need(!!t.ao, 2, ao, ao2); need(!!t.ssrSteps, 2, ssr, ssr2); need(!!t.fogSteps, 4, fog, fog2);
      for (let i = 0; i < MIPS; i++) sz(down[i], 2 << i);
      for (let i = 1; i < MIPS - 1; i++) sz(up[i], 2 << i);
      hdr.viewport.z = 0; post.setScale(1);
      define(mAO, 'AO_SLICES', t.ao); define(mFog, 'FOG_STEPS', t.fogSteps); define(mSSR, 'SSR_STEPS', t.ssrSteps);
      passes(); (mFinal.uniforms.uGrain.value as number) = t.fxaa ? 0 : 1;
    },
    render(f, stage) {
      const c = f.camera, e = c.matrixWorld.elements, th = Math.tan(c.fov * Math.PI / 360) / c.zoom;
      cam.tDepth.value = hdr.depthTexture; cam.uCam.value.setFromMatrixPosition(c.matrixWorld); cam.uNF.value.set(c.near, c.far);
      cam.uRight.value.set(e[0], e[1], e[2]).multiplyScalar(th * c.aspect); cam.uUp.value.set(e[4], e[5], e[6]).multiplyScalar(th); cam.uFwd.value.set(-e[8], -e[9], -e[10]);
      px.value.set(1 / hdr.width, 1 / hdr.height);
      if (tier.ao || tier.ssrSteps || tier.fogSteps) pass(mHalf, half);
      if (tier.ao) {
        stage('ao', true);
        mAO.uniforms.uProj.value = 0.5 / th * uS.value.y; pass(mAO, ao);
        mAOb.uniforms.tMap.value = ao.texture; mAOb.uniforms.uDir.value.set(1 / ao.width, 0); pass(mAOb, ao2, ao);
        mAOb.uniforms.tMap.value = ao2.texture; mAOb.uniforms.uDir.value.set(0, 1 / ao.height); pass(mAOb, ao, ao2);
        stage('ao', false);
      }
      if (tier.ssrSteps && !dry) {
        stage('ssr', true); vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); mSSR.uniforms.tMap.value = hdr.texture; pass(mSSR, ssr); mSSRb.uniforms.uPx.value.set(1 / ssr.width, 1 / ssr.height); pass(mSSRb, ssr2, ssr); stage('ssr', false);
      }
      const ms = f.moon.shadow.map, hs = f.hero.shadow.map;
      if (tier.fogSteps && ms && hs) {
        stage('fog', true);
        const q = mFog.uniforms; q.tMoon.value = ms.depthTexture; q.tHero.value = hs.depthTexture; (q.uMoonMat.value as THREE.Matrix4).copy(f.moon.shadow.matrix);
        (q.uMoonCol.value as THREE.Vector3).set(f.moon.color.r, f.moon.color.g, f.moon.color.b).multiplyScalar(f.moon.intensity);
        (q.uHeroPos.value as THREE.Vector3).copy(f.hero.position); (q.uHeroCol.value as THREE.Vector3).set(f.hero.color.r, f.hero.color.g, f.hero.color.b).multiplyScalar(f.hero.intensity);
        (q.uHeroNF.value as THREE.Vector2).set(f.hero.shadow.camera.near, f.hero.shadow.camera.far); q.uDust.value = post.dust;
        for (let i = 0; i < 4; i++) { const l = f.lights[i]; const on = l !== undefined && l.intensity > 0.01; if (on) { LP[i].set(l.position.x, l.position.y, l.position.z, l.distance); LC[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * ((l.userData.air as number | undefined) ?? 1)); } else LP[i].w = 0; }
        pass(mFog, fog);
        mFogB.uniforms.tMap.value = fog.texture; mFogB.uniforms.uDir.value.set(1 / fog.width, 0); pass(mFogB, fog2, fog);
        mFogB.uniforms.tMap.value = fog2.texture; mFogB.uniforms.uDir.value.set(0, 1 / fog.height); pass(mFogB, fog, fog2);
        stage('fog', false);
      }
      stage('bloom', true);
      const k = tier.noBloom ? 0 : 0.055 * post.bloomAmount; if (!tier.noBloom) {
      mPre.uniforms.tMap.value = hdr.texture; pass(mPre, down[0]);
      for (let i = 1; i < MIPS; i++) { mDown.uniforms.tMap.value = down[i - 1].texture; mDown.uniforms.uPx.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); pass(mDown, down[i], down[i - 1]); }
      for (let i = MIPS - 2; i >= 1; i--) {
        const src = i === MIPS - 2 ? down[MIPS - 1] : up[i + 1];
        mUp.uniforms.tMap.value = src.texture; mUp.uniforms.tFine.value = down[i].texture; mUp.uniforms.uPx.value.set(1 / src.width, 1 / src.height);
        mUp.uniforms.uMix.value.set(0.8, 0.92); pass(mUp, up[i], src); // wide levels weigh more: a soft veil, not a hard ring
      }
      }
      stage('bloom', false);
      stage('final', true);
      const q = mFinal.uniforms; q.tMap.value = hdr.texture; q.uBloom.value.set(k * 0.8, k * 0.92); q.uFogPx.value.set(1 / fog.width, 1 / fog.height); q.uAoPx.value.set(1 / ao.width, 1 / ao.height);
      q.uAspect.value = f.aspect; q.uDebug.value = post.debug; q.uFx.value.set(f.fx.hurt, f.fx.lowHp, f.fx.death, f.fx.flash); q.uFx2.value.set(f.fx.slow, 0);
      if (tier.fxaa) { pass(mFinal, ldr); pass(mFxaa, null); } else pass(mFinal, null);
      stage('final', false);
    },
  };
  return post;
}
