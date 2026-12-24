// GPU particles. The CPU writes a spawn record into a ring once; the vertex shader solves the whole flight in closed form.
// Three draws: `soft` (smoke, dust, clay: covers), `hot` (fire, sparks: adds light), `chips` (lit 3D shards using a real three material).
import * as THREE from 'three';
import { COMMON, OUT, fxMaterial, instanced, octagon, quad } from './shared.ts';
import type { RGB, Shared } from './shared.ts';

/** How a sprite is shaded. */
export const MODE = { glow: 0, smoke: 1, wet: 2, gold: 3, flame: 4, halo: 5 } as const;

/** One spawn. Set the fields that matter and call emit(); `reset()` restores the defaults. */
export class Spawn {
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; life = 1; delay = 0; s0 = 0.1; s1 = 0.1; rot = 0; spin = 0; drag = 0.5; grav = 0; bounce = 0; turb = 0; stretch = 0; opacity = 1; add = 1; sprite = 0; mode = 0; floor = true; flicker = 0;
  c0: RGB = [1, 1, 1]; c1: RGB = [1, 1, 1];
  // chips only
  sx = 0.05; sy = 0.02; sz = 0.05; heat = 0;
  reset() { this.vx = this.vy = this.vz = this.delay = this.rot = this.spin = this.grav = this.bounce = this.turb = this.stretch = this.flicker = this.heat = 0; this.life = 1; this.s0 = this.s1 = 0.1; this.drag = 0.5; this.opacity = 1; this.add = 1; this.sprite = 0; this.mode = 0; this.floor = true; return this; }
}

/** Time at which a dragged ballistic path meets height h. */
function fallTime(y0: number, vy: number, g: number, k: number, h: number, life: number): number {
  if (g <= 0 && vy >= 0) return 1e3;
  const y = (t: number) => { const e = Math.exp(-k * t); return y0 + ((vy + g / k) * (1 - e)) / k - (g * t) / k - h; };
  if (y(life) > 0) return 1e3;
  let a = vy > 0 ? Math.min(life, vy / Math.max(g, 0.01)) : 0, b = life; if (y(a) <= 0) return Math.max(a, 0);
  for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (y(m) > 0) a = m; else b = m; }
  return b;
}

const FLIGHT = /* glsl */`
// Closed-form flight: drag and gravity until tHit, then two dying bounces and a slide.
vec3 flight(vec3 p, vec3 v, float t, float tHit, float k, float g, float e, out vec3 vel, out float rest){
  float a = min(t,tHit), x = exp(-k*a); vec3 q = p; q.xz += v.xz*(1.-x)/k; q.y += (v.y+g/k)*(1.-x)/k-g*a/k; vel = vec3(v.x*x,(v.y+g/k)*x-g/k,v.z*x); rest = 0.;
  if(t>tHit){ float s = t-tHit, k2 = k+mix(9.,2.2,e); q.xz += vel.xz*.75*(1.-exp(-k2*s))/k2; float u = -vel.y*e; vel.xz *= .75*exp(-k2*s); vel.y = 0.; rest = 1.;
    for(int i=0;i<2;i++){ float T = 2.*u/max(g,.01); if(s<T&&u>.15){ q.y += u*s-.5*g*s*s; vel.y = u-g*s; rest = 0.; break; } s -= T; u *= e; } }
  return q; }`;

/** The part of its square each sprite of the atlas fills (atlas.ts, SPR order), with a margin for the smaller mip levels. */
const FILL = [[1, 1], [0.86, 1], [1, 1], [1, 1], [0.92, 1], [0.94, 1], [1, 1], [0.97, 0.97], [0.44, 1], [0.88, 0.98], [1, 0.8], [1, 0.62], [1, 0.16], [0.92, 1], [0.95, 0.95], [0.92, 0.93]];
const VERT = /* glsl */`${COMMON}
const vec2 FILL[16] = vec2[16](${FILL.map(([x, y]) => `vec2(${x!.toFixed(2)},${y!.toFixed(2)})`).join(',')}); varying vec3 vL, vLx, vLy, vLz;
attribute vec4 a0, a1, a2, a3, a4, a5, a6; varying vec2 vUv; varying vec4 vC0, vC1; varying vec3 vW; varying vec4 vK; flat varying vec3 vM; flat varying vec2 vRot; varying float vFloor, vCalm;
${FLIGHT}
void main(){
  float age = uTime-a0.w, life = a1.w; if(age<0.||age>=life){ gl_Position = vec4(0.,0.,2.,1.); return; }
  float t = age/life, sp = mod(a3.w,32.), mode = floor(a3.w/32.), seed = a5.w; vec3 vel; float rest;
  vec3 p = flight(a0.xyz,a1.xyz,age,a5.z,a5.x,a5.y,a6.y,vel,rest);
  float w = a6.z*min(age*1.5,1.); p += w*vec3(sin(age*3.1+seed*40.)+.5*sin(age*7.3+seed*91.),.4*sin(age*4.7+seed*17.),cos(age*2.7+seed*63.)+.5*cos(age*6.1+seed*29.));
  float e = 1.-(1.-t)*(1.-t), size = mix(a2.x,a2.y,e)*smoothstep(0.,.06,t+.02);
  vec3 toCam = normalize(cameraPosition-p); vec4 mv = viewMatrix*vec4(p,1.); vec2 c = position.xy*FILL[int(sp)], off;
  if(mode==1.){ float th = .1+.8*t*(1.5-.5*t); c *= th<.56 ? min(1.,1.5-1.25*th) : 1.08-.5*th; } // the rim is burned away with age (see th below): do not shade what is gone
  vRot = vec2(1.,0.);
  if(a6.x>0.){ // stretched along the motion on screen
    vec2 d = (viewMatrix*vec4(vel,0.)).xy; float l = length(d); d = l>.02 ? d/l : vec2(0.,1.); float len = size+l*a6.x; off = vec2(-d.y,d.x)*-c.x*size+d*(c.y*len-len*.8);
  } else { float r = a2.z+a2.w*age*(1.-.6*rest); float cs = cos(r), sn = sin(r); vRot = vec2(cs,sn); off = mat2(cs,sn,-sn,cs)*c*size;
    if(mode==3.){ off = mat2(cs,sn,-sn,cs)*(c*vec2(1.,abs(cos(age*(5.+seed*9.)+seed*30.))*.9+.1)*size); } }
  mv.xy += off; vW = p+(vec4(off,0.,0.)*viewMatrix).xyz; vFloor = 1.;
  if(mode==1.) { vFloor = smoothstep(-.02,.1+size*.55,vW.y); lightBasis(vW,.75,vL,vLx,vLy,vLz); }
  vec4 clip = projectionMatrix*mv; vec4 near = projectionMatrix*(viewMatrix*vec4(p+toCam*(mode==0.||mode==5. ? (a6.x>0. ? .45 : 1.) : mode==4. ? .45 : .12),1.)+vec4(off,0.,0.)); clip.z = near.z/near.w*clip.w; gl_Position = clip;
  // Light that would land on the hero steps back, so a pile of flashes never bleaches out the one figure the player must see.
  if(uHero.w>0.&&(mode==0.||mode==5.)){ vec4 h = projectionMatrix*viewMatrix*vec4(uHero.xyz-vec3(0.,.15,0.),1.); vec2 g = (clip.xy/clip.w-h.xy/h.w)*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.)*h.w/projectionMatrix[1][1]; vCalm = mix(.3,1.,smoothstep(.5,1.5,length(g))); } else vCalm = 1.;
  vUv = (vec2(mod(sp,4.),floor(sp/4.))+(c*.5+.5)*.985+.0075)*.25; vC0 = vec4(a3.rgb,a6.w); vC1 = a4;
  float fl = 1.; float fk = a2.w<0. ? 0. : 0.; vK = vec4(t,seed,rest,fl+fk); vM = vec3(mode,seed,age);
  if(mode==0.&&a6.z>0.) vK.w = .55+.45*sin(age*(17.+seed*19.)+seed*50.)*sin(age*9.+seed*20.)+.25;
}`;

const FRAG = /* glsl */`${COMMON} uniform sampler2D tSprite, tTile; varying vec2 vUv; varying vec4 vC0, vC1; varying vec3 vW; varying vec4 vK; flat varying vec3 vM; flat varying vec2 vRot; varying float vFloor, vCalm; varying vec3 vL, vLx, vLy, vLz;
void main(){
  vec4 s = texture2D(tSprite,vUv); float t = vK.x, mode = vM.x; vec3 col; float a;
  if(mode==0.){ // light: edges take the cool end of the ramp, the heart the hot end
    float th = t*t*.55; float h = (s.r-th)/(1.-th); a = smoothstep(0.,.22,h); float k = smoothstep(.12,.75,h*(1.-t*.55)); col = mix(vC1.rgb,vC0.rgb,k)*a*vK.w*(1.-t*t*t); a *= (1.-vC1.a)*(1.-t);
    col *= vC0.a;
  } else if(mode==5.){ float f = 1.-t; col = vC0.rgb*s.r*vC0.a*f*f; a = 0.;
  } else if(mode==4.){ // flame: burned away from the rim by rising noise
    float n = texture2D(tTile,vW.xz*.23+vec2(vM.y,vM.y*3.)+(vW.y*.4-vM.z*.75)*vec2(.7,.7)).a*.6+(1.-texture2D(tTile,vec2((vW.x-vW.z)*.45,vW.y*.42-vM.z*1.1)+vM.y).r)*.4;
    float h = s.r*(1.45-t*.4)-n*(.5+t*1.)-t*.1; a = smoothstep(0.,.1,h); float k = smoothstep(.03,.4,h), q = smoothstep(.34,.85,h)*(1.-t*.7);
    col = mix(vC1.rgb,vC0.rgb,k)+vC0.rgb*vec3(1.,1.9,2.6)*q*.95; col *= a*vC0.a*(1.-t*.5); a *= 1.-vC1.a;
  } else { vec2 q = s.gb*2.-1.; q = mat2(vRot.x,vRot.y,-vRot.y,vRot.x)*q; float l = dot(q,q); vec3 n = normalize(vec3(q,sqrt(max(1.-l,.08)))); n = (vec4(n,0.)*viewMatrix).xyz;
    vec3 base = mix(vC0.rgb,vC1.rgb,t);
    if(mode==1.){ // ink-wash smoke: torn rim, pigment gathered at the edge
      float th = mix(.1,.9,t*(1.5-.5*t))+(s.a-.5)*.34; float h = s.r-th; a = smoothstep(0.,.3,h)*vFloor*vC0.a*smoothstep(0.,.08,t)*(1.-t*t*.5); if(a<.0005) discard; float edge = 1.-smoothstep(.02,.3,h);
      col = base*max(vec3(0.),vL+vLx*n.x+vLy*n.y+vLz*n.z)*mix(1.,.74,edge)*(.85+.3*s.a);
    } else if(mode==2.){ a = smoothstep(.1,.5,s.r)*vC0.a*(1.-smoothstep(.8,1.,t)); if(a<.0005) discard; col = base*sceneLight(vW,n,.3)+wetSpec(vW,n,38.)*.7; }
    else { a = smoothstep(.2,.6,s.r)*(1.-smoothstep(.75,1.,t)); if(a<.0005) discard; float g = pow(max(0.,sin(vM.z*(6.+vM.y*9.)+vM.y*60.)),14.); col = base*(sceneLight(vW,n,.4)*1.3+.12)+vC1.rgb*(wetSpec(vW,n,16.)+g*2.6); }
    col *= a;
  }
  col *= vCalm; if(a+dot(col,vec3(1.))<.004) discard;
  gl_FragColor = vec4(col,a); ${OUT}
}`;

class Ring {
  readonly mesh: THREE.Mesh; readonly max: number; private i; private until: Float64Array; private head = 0; private high = 0; private lo = 1e9; private hi = 0;
  constructor(mat: THREE.Material, base: THREE.BufferGeometry, max: number, layout: [string, number][], order: number) {
    this.i = instanced(base, max, layout); this.max = max; this.until = new Float64Array(max); this.mesh = new THREE.Mesh(this.i.geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.matrixAutoUpdate = false;
  }
  get data() { return this.i.data; }
  /** Offset of the next record. Slots whose particle has died are used again before the draw grows, so its length follows what is alive. */
  take(now: number, end: number): number {
    let n = this.head; if (n >= this.high && this.until[0]! < now) n = 0; else if (n < this.high && this.until[n]! >= now && this.high < this.max) n = this.high; if (n >= this.max) n = 0;
    this.until[n] = end; this.head = n + 1; if (n < this.lo) this.lo = n; if (n + 1 > this.hi) this.hi = n + 1; if (n + 1 > this.high) this.high = n + 1;
    return n * this.i.stride;
  }
  flush(now: number) {
    if (this.hi > this.lo) { this.i.flush(this.lo, this.hi); this.lo = 1e9; this.hi = 0; }
    while (this.high && this.until[this.high - 1]! < now) this.high--; if (this.head > this.high) this.head = this.high;
    this.i.geo.instanceCount = this.high; this.mesh.visible = this.high > 0;
  }
  wipe() { this.i.data.fill(0); this.until.fill(0); this.head = this.high = 0; this.lo = 0; this.hi = this.max; }
  get live() { return this.high; }
}

/** Broken plate: a bent wedge with thickness, a few random corners pulled about. */
function shard(): THREE.BufferGeometry {
  const ring = [[-0.5, -0.32], [0.08, -0.5], [0.52, -0.12], [0.3, 0.42], [-0.28, 0.36]], pos: number[] = [], bend = (x: number, z: number) => 0.22 * (x * x + z * z);
  const T = (a: number[], b: number[], c: number[]) => pos.push(...a, ...b, ...c);
  const top = ring.map(([x, z]) => [x! * 0.88, 0.5 + bend(x!, z!), z! * 0.88]), bot = ring.map(([x, z]) => [x!, -0.5 + bend(x!, z!), z!]), ct = [0.03, 0.62, 0], cb = [0, -0.42, 0];
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; T(ct, top[j]!, top[i]!); T(cb, bot[i]!, bot[j]!); T(top[i]!, top[j]!, bot[j]!); T(top[i]!, bot[j]!, bot[i]!); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

export function createParticles(scene: THREE.Object3D, shared: Shared) {
  const L: [string, number][] = [['a0', 4], ['a1', 4], ['a2', 4], ['a3', 4], ['a4', 4], ['a5', 4], ['a6', 4]];
  const mat = fxMaterial(shared, VERT, FRAG);
  const soft = new Ring(mat, octagon(), 6144, L, 10), hot = new Ring(mat, quad(), 24576, L, 14);
  const cm = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 });
  cm.onBeforeCompile = s => {
    s.uniforms.uTime = shared.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 a0,a1,a2,a3,a4,a5; uniform float uTime; varying vec4 vChip; ${FLIGHT}
      mat3 axisRot(vec3 a,float r){ float c = cos(r), s = sin(r), o = 1.-c; return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c); }`)
      .replace('#include <beginnormal_vertex>', `
      float age = uTime-a0.w, life = a1.w; bool off = age<0.||age>=life; vec3 vel; float rest; float seed = a5.w;
      vec3 cp = flight(a0.xyz,a1.xyz,age,a5.z,a5.x,a5.y,a3.w,vel,rest);
      float tl = min(age,a5.z), after = max(age-a5.z,0.); float ang = a2.w*(tl+.35*(1.-exp(-after*3.))); vec3 ax = normalize(vec3(sin(seed*50.),.35*cos(seed*31.),cos(seed*50.)));
      // Tumble in the air; once down, ease flat like a real sherd.
      float flat_ = smoothstep(0.,.35,after); vec3 up = axisRot(ax,ang)*vec3(0.,1.,0.); vec3 tgt = vec3(0.,up.y<0. ? -1. : 1.,0.); vec3 fx = cross(up,tgt); float fl = length(fx); mat3 R = axisRot(ax,ang);
      if(fl>.001&&flat_>0.) R = axisRot(fx/fl,asin(min(fl,1.))*flat_)*R;
      vec3 sc = a2.xyz*(1.-smoothstep(.82,1.,age/life)); vec3 objectNormal = R*normalize(normal/max(a2.xyz,vec3(.001)));
      vChip = vec4(a3.rgb,a4.w*exp(-age*a4.x));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = off ? vec3(0.) : cp+R*(position*sc); if(off) transformed = vec3(0.,-50.,0.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vChip;').replace('#include <color_fragment>', 'diffuseColor.rgb = vChip.rgb;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1.,.32,.06)*vChip.w*vChip.w*3.+vec3(1.,.7,.35)*pow(vChip.w,4.)*4.;');
  };
  const chips = new Ring(cm, shard(), 6144, [['a0', 4], ['a1', 4], ['a2', 4], ['a3', 4], ['a4', 4], ['a5', 4]], 0);
  scene.add(soft.mesh, hot.mesh, chips.mesh);
  const p = new Spawn(), t = shared.uTime; let n = 0;
  // Cheap deterministic-free noise: cosmetic only.
  const r = Math.random;
  const bad = () => !Number.isFinite(p.x + p.y + p.z + p.vx + p.vy + p.vz + p.life + p.s0 + p.s1);
  return {
    p, soft, hot, chips,
    emit() {
      if (bad()) return;
      const cover = p.mode === MODE.smoke || p.mode === MODE.wet || p.mode === MODE.gold, ring = cover ? soft : hot, birth = t.value + p.delay, o = ring.take(t.value, birth + p.life), d = ring.data, k = Math.max(p.drag, 0.05); n++;
      d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = birth;
      d[o + 4] = p.vx; d[o + 5] = p.vy; d[o + 6] = p.vz; d[o + 7] = p.life;
      d[o + 8] = p.s0; d[o + 9] = p.s1; d[o + 10] = p.rot; d[o + 11] = p.spin;
      d[o + 12] = p.c0[0]; d[o + 13] = p.c0[1]; d[o + 14] = p.c0[2]; d[o + 15] = p.sprite + 32 * p.mode;
      d[o + 16] = p.c1[0]; d[o + 17] = p.c1[1]; d[o + 18] = p.c1[2]; d[o + 19] = p.add;
      d[o + 20] = k; d[o + 21] = p.grav; d[o + 22] = p.floor ? fallTime(p.y, p.vy, p.grav, k, 0.02, p.life) : 1e3; d[o + 23] = r();
      d[o + 24] = p.stretch; d[o + 25] = p.bounce; d[o + 26] = p.turb; d[o + 27] = p.opacity;
    },
    chip() {
      if (bad()) return;
      const birth = t.value + p.delay, o = chips.take(t.value, birth + p.life), d = chips.data, k = Math.max(p.drag, 0.05); n++;
      d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = birth; d[o + 4] = p.vx; d[o + 5] = p.vy; d[o + 6] = p.vz; d[o + 7] = p.life;
      d[o + 8] = p.sx; d[o + 9] = p.sy; d[o + 10] = p.sz; d[o + 11] = p.spin; d[o + 12] = p.c0[0]; d[o + 13] = p.c0[1]; d[o + 14] = p.c0[2]; d[o + 15] = p.bounce;
      d[o + 16] = 2.2; d[o + 17] = 0; d[o + 18] = 0; d[o + 19] = p.heat; d[o + 20] = k; d[o + 21] = p.grav; d[o + 22] = fallTime(p.y, p.vy, p.grav, k, p.sy * 0.5 + 0.01, p.life); d[o + 23] = r();
    },
    flush() { soft.flush(t.value); hot.flush(t.value); chips.flush(t.value); },
    clear() { soft.wipe(); hot.wipe(); chips.wipe(); },
    /** Spawns since the last call, and slots in the draw. */
    stats() { const s = { spawned: n, soft: soft.live, hot: hot.live, chips: chips.live }; n = 0; return s; },
  };
}
export type Particles = ReturnType<typeof createParticles>;
