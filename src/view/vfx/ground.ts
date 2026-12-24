// Everything that lies on the floor: decals, telegraphs and zones. All are flat quads at y = 0 with a small depth pull.
import * as THREE from 'three';
import type { Telegraph, Zone } from '../../sim/types.ts';
import { COMMON, FLOOR_POS, OUT, fxMaterial, instanced, octagon, quad } from './shared.ts';
import type { RGB, Shared } from './shared.ts';

const HEAD = /* glsl */`uniform float uTime; varying vec2 vP; varying vec3 vW; ${FLOOR_POS}`;

// ---------- Decals ----------
export const DM = { crack: 0, clay: 1, soot: 2, shock: 3, shadow: 4, pool: 5, ring: 6 } as const;
const DV = /* glsl */`attribute vec4 d0, d1, d2, d3; varying vec2 vUv; flat varying vec4 vA; flat varying vec4 vC; ${HEAD}
void main(){ float age = uTime-d1.y, t = age/d1.z; if(age<0.||t>=1.){ gl_Position = vec4(0.,0.,2.,1.); return; }
  float r = d0.w, f = 1.; if(d1.x>2.5&&d1.x<3.5){ f = min(1.,(1.-pow(1.-t,2.6))/1.12+.01); r *= 1.12; } // a shock ring's square grows with the ring
  vP = position.xy*f; float c = cos(d0.z), s = sin(d0.z); vec2 q = mat2(c,s,-s,c)*vP*r; vW = vec3(d0.x+q.x,.012+d3.x,d0.y+q.y);
  gl_Position = floorPos(vW,.1); vUv = (vec2(mod(d1.w,4.),floor(d1.w/4.))+(position.xy*.5+.5)*.99+.005)*vec2(.25,.5); vA = vec4(d1.x,age,t,d0.w); vC = d2; }`;
const DF = /* glsl */`${COMMON} uniform sampler2D tDecal, tTile; varying vec2 vP, vUv; varying vec3 vW; flat varying vec4 vA, vC;
void main(){ float m = vA.x, age = vA.y, t = vA.z, r = length(vP); vec3 col = vec3(0.); float a = 0.;
  if(m<.5){ // the floor splits outward, glows, then cools to a dark seam
    vec4 d = texture2D(tDecal,vUv); float front = min(1.,age*9.), open = smoothstep(front+.02,front-.12,r); float line = smoothstep(.25,.6,d.r)*open;
    float cool = exp(-age*(1.5+r*2.2)), n = texture2D(tTile,vW.xz*.35).a; float heat = cool*(1.15-r*.55)*(.7+.6*n);
    a = line*.92*(1.-smoothstep(.65,1.,t)); vec3 hot = mix(vC.rgb*.35,vC.rgb,smoothstep(.15,.6,heat))+vec3(1.,.62,.28)*vC.w*smoothstep(.6,1.1,heat);
    col = line*hot*smoothstep(.02,.4,heat)*1.6+vC.rgb*d.g*d.g*open*heat*heat*.45; a = max(a,d.g*.25*open*(1.-smoothstep(.65,1.,t)));
  } else if(m<1.5){ // wet clay thrown on the floor: shines, then dries pale
    vec4 d = texture2D(tDecal,vUv); float dry = smoothstep(.25,.7,t+(d.b-.5)*.25); float th = .5*smoothstep(.75,1.,t)+.25; a = smoothstep(th,th+.3,d.r)*.96;
    vec3 gx = dFdx(vW), gy = dFdy(vW); float hx = dFdx(d.g), hy = dFdy(d.g); vec3 u = cross(vec3(0,1,0),gy), v = cross(gx,vec3(0,1,0)); float dt = dot(gx,u); vec3 n = normalize(vec3(0,1,0)-(u*hx+v*hy)/(abs(dt)+1e-6)*sign(dt)*.045*vA.w); if(a<.0005) discard; // nothing here: skip the lighting
    vec3 base = mix(vC.rgb*.75,vC.rgb*1.7,dry)*(.8+.4*d.b); col = base*sceneLight(vW,n,.2)+wetSpec(vW,n,mix(60.,8.,dry))*(1.-dry)*.8; col *= a;
  } else if(m<2.5){ // soot with embers crawling at the rim
    vec4 d = texture2D(tDecal,vUv); vec4 n = texture2D(tTile,vW.xz*.37); a = smoothstep(.02,.6,d.r)*.8*(1.-smoothstep(.6,1.,t)); col = vec3(.012,.009,.008)*a;
    float q = d.r-age*.1+(n.a-.5)*.3, band = smoothstep(.05,.2,q)*(1.-smoothstep(.3,.75,q)); col += vC.rgb*band*(exp(-n.r*24.)*1.2+exp(-n.g*20.)*.35)*smoothstep(.3,.7,n.b*.5+n.a*.6)*exp(-age*1.3);
  } else if(m<3.5){ // shock ring: one dry brush stroke, racing out
    float k = 1.-pow(1.-t,2.6), rr = r*1.12, w = mix(.2,.1,t), x = (k-rr)/w; if(x<0.||x>1.) discard; float an = atan(vP.y,vP.x); float b = texture2D(tTile,vec2(an*.9549,rr*.5-k*.35)).a, g = 1.-texture2D(tTile,vec2(an*1.2732+.4,rr*1.1-k*1.2)).a;
    float body = smoothstep(0.,.05,x)*(1.-smoothstep(.15,1.,x)); float er = b*.75+(1.-g)*.35; body *= smoothstep(er-.12,er+.14,1.1-t*1.05-x*.6);
    float lip = smoothstep(.0,.05,x)*(1.-smoothstep(.05,.22,x))*smoothstep(er-.35,er+.1,1.1-t*1.25)*(1.-t); col = vC.rgb*(body*.8+lip*1.5)*(1.-t)+vec3(1.,.9,.75)*lip*vC.w*(1.-t)*(1.-t); a = body*.3*(1.-t);
  } else if(m<4.5){ a = smoothstep(1.,.25,r)*vC.w; col = vC.rgb*a; }
  else if(m>5.5){ float q = r-.86, l = exp(-q*q*900.)+.3*exp(-abs(q)*(q>0. ? 26. : 9.))*smoothstep(1.,.93,r); col = vC.rgb*l*vC.w*1.15; a = l*.35*vC.w; }
  else { float f = max(1.-r,0.); col = vC.rgb*f*f*(.85+.3*texture2D(tTile,vW.xz*.4).a); }
  if(a+dot(col,vec3(1.))<.002) discard; gl_FragColor = vec4(col,a); ${OUT} }`;

export interface DecalOpts { mode: number; cell: number; x: number; z: number; r: number; rot: number; life: number; c: RGB; k: number; y?: number }
function layer(scene: THREE.Object3D, mat: THREE.Material, max: number, order: number) {
  const i = instanced(octagon(), max, [['d0', 4], ['d1', 4], ['d2', 4], ['d3', 1]]), m = new THREE.Mesh(i.geo, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return { i, m };
}
export function createDecals(scene: THREE.Object3D, shared: Shared) {
  const mat = fxMaterial(shared, DV, DF), MAX = 160, A = layer(scene, mat, MAX, 1), B = layer(scene, mat, 96, 13);
  let head = 0, high = 0, lo = 1e9, hi = 0, dyn = 0; const until = new Float64Array(MAX);
  const write = (d: Float32Array, o: number, mode: number, cell: number, x: number, z: number, r: number, rot: number, birth: number, life: number, c: RGB, k: number, y: number) => {
    d[o] = x; d[o + 1] = z; d[o + 2] = rot; d[o + 3] = r; d[o + 4] = mode; d[o + 5] = birth; d[o + 6] = life; d[o + 7] = cell; d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = k; d[o + 12] = y;
  };
  return {
    /** Pooled mark that fades by itself. When the pool is full the oldest goes. */
    add(mode: number, cell: number, x: number, z: number, r: number, life: number, c: RGB, k = 1, rot = Math.random() * 6.28, delay = 0) {
      if (!Number.isFinite(x + z + r)) return; let n = -1; const now = shared.uTime.value, d = A.i.data;
      // A lasting mark that covers an older one of its kind takes its place. Otherwise a long fight on one spot stacks dozens.
      if (mode <= DM.soot && !delay) for (let i = 0; i < high; i++) { const o = i * 13; if (until[i]! > now && d[o + 4] === mode && d[o + 3]! <= r * 1.15 && until[i]! <= now + life + 0.5 && now - d[o + 5]! > 0.25 && (d[o]! - x) ** 2 + (d[o + 1]! - z) ** 2 < r * r * 0.2) { if (n < 0) n = i; else { until[i] = 0; d[o + 6] = 0; lo = Math.min(lo, i); hi = Math.max(hi, i + 1); } } }
      if (n < 0) { n = head; head = (head + 1) % MAX; } until[n] = shared.uTime.value + life; high = Math.max(high, n + 1); lo = Math.min(lo, n); hi = Math.max(hi, n + 1);
      write(A.i.data, n * 13, mode, cell, x, z, r, rot, shared.uTime.value + delay, life, c, k, mode === DM.shock ? 0.03 : 0.0005 * (n % 12));
    },
    /** Drawn for this frame only: shadows and pools of light under moving things. */
    frame(mode: number, x: number, z: number, r: number, c: RGB, k = 1) { if (dyn < 96) write(B.i.data, 13 * dyn++, mode, 0, x, z, r, 0, shared.uTime.value - 0.01, 1, c, k, 0.008); },
    flush() { A.i.flush(lo, hi); lo = 1e9; hi = 0; let alive = false; for (let n = 0; n < high; n++) if (until[n]! > shared.uTime.value) { alive = true; break; } if (!alive) head = high = 0; A.i.geo.instanceCount = high; A.m.visible = high > 0; B.i.flush(0, dyn); B.i.geo.instanceCount = dyn; B.m.visible = dyn > 0; dyn = 0; },
    clear() { A.i.data.fill(0); A.i.flush(0, MAX); until.fill(0); head = high = dyn = 0; },
  };
}
export type Decals = ReturnType<typeof createDecals>;

// ---------- Telegraphs ----------
const TV = /* glsl */`attribute vec4 g0, g1, g2; flat varying vec4 vS, vD, vF; ${HEAD}
void main(){ vec2 e, o = vec2(0.); float m = .35; int k = int(g0.w); if(k==2){ e = vec2(g1.w*.5+m,g1.z*.5+m); o = vec2(0.,g1.z*.5); } else e = vec2(g1.x+m);
  vP = position.xy*e+o; float c = cos(g0.z), s = sin(g0.z); vec2 w = vec2(vP.x*c+vP.y*s,-vP.x*s+vP.y*c)+g0.xy; vW = vec3(w.x,.03,w.y); gl_Position = floorPos(vW,.14); vS = vec4(g0.w,g0.xyz); vD = g1; vF = g2; }`;
const TF = /* glsl */`uniform sampler2D tTile, uFloor; uniform vec4 uRoom; uniform float uTime; varying vec2 vP; varying vec3 vW; flat varying vec4 vS, vD, vF;
void main(){ if(texture2D(uFloor,(vW.xz-uRoom.xy)/64.).r<.001) discard; // over the edge of the floor
  // vD: r, r2 or angle, len, width. vF: fill, hostile, fade (1 live .. 0 gone), flash (-1: full and still dangerous)
  float r = length(vP), f = vF.x, d, g; int k = int(vS.x);   // d: distance inside the edge, g: 0 centre .. 1 edge, the way the fill runs
  if(k==0){ d = vD.x-r; g = r/vD.x; }
  else if(k==1){ float an = abs(atan(vP.x,vP.y)), h = vD.y*.5; d = min(vD.x-r,sin(clamp(h-an,-1.57,1.57))*r); g = r/vD.x; }
  else if(k==2){ d = min(vD.w*.5-abs(vP.x),min(vP.y,vD.z-vP.y)); g = vP.y/vD.z; }
  else { d = min(vD.x-r,r-vD.y); g = (r-vD.y)/max(vD.x-vD.y,.01); }
  float px = fwidth(d)*.9+.001, in_ = smoothstep(-px,px,d); vec3 T = texture2D(tTile,vW.xz*.2).rga, T2 = texture2D(tTile,vW.xz*.31+.37).rga;
  float held = step(vF.w,-.5), flash = max(vF.w,0.), soon = smoothstep(.72,1.,f)*(1.-.8*held), beat = .5+.5*sin(uTime*(16.+26.*soon)); vec3 red = mix(vec3(1.,.05,.026),vec3(1.,.42,.08),step(vF.y,.5)), white = vec3(1.,.8,.55);
  float ragged = (T.b-.5)*.1, front = f*1.0; float got = smoothstep(.012,-.012,g-front-ragged*(1.-f)*step(g,.999)); got *= in_;
  float lip = (1.-held)*exp(-abs(g-front-ragged*(1.-f))*mix(26.,16.,f))*in_*step(.02,f);
  // Hairline cracks: they reach ahead of the fill and widen behind it.
  float reach = smoothstep(front+.3,front-.1,g); float w1 = mix(.015,.085,reach*(.5+.5*f)), w2 = mix(.0,.1,smoothstep(front+.06,front-.4,g)); float ax = fwidth(T.r)+.004, ax2 = fwidth(T.g)+.004;
  float c1 = (1.-smoothstep(w1-ax,w1+ax,T.r))*reach, c2 = (1.-smoothstep(w2-ax2,w2+ax2,T.g))*.55*got; float cr = max(c1,c2)*in_, glow = exp(-T.r*9.)*got;
  float rim = smoothstep(.034+px,.034-px,abs(d-.036)), halo = exp(-abs(d-.05)*(d<0. ? 9. : 5.));
  vec3 col = red*in_*(.035+.13*got+.1*got*soon*beat); col += red*glow*(.25+.6*f); col += mix(red*1.6,white*1.9,clamp(soon*.6+lip,0.,1.))*cr*(.35+1.1*got); col += mix(red*1.5,white*1.8,.25+.5*f)*lip*(.4+.6*f);
  float big = k==2 ? vD.z*vD.w*.25 : vD.x*(k==1 ? vD.y*.4 : 1.); col *= mix(1.,.42,smoothstep(2.,5.,big)); // a wide marking must not drown who stands in it
  col += mix(red*1.8,white*2.4,soon*(.35+.5*beat))*rim+red*halo*(.22+.3*f); float a = in_*(.34+.2*got)+rim*.5;
  a = max(a, .62*(1.-.6*f)*vF.y*smoothstep(.2,.07,abs(d-.036))); // a dark edge, so a fresh outline shows on a bright or orange floor
  col = mix(col,(white*1.5*(.25+.75*cr)+red*1.3)*in_+white*2.2*rim,flash*.6); col *= vF.z; a *= vF.z; if(a+dot(col,vec3(1.))<.003) discard;
  gl_FragColor = vec4(col,min(a,.85)); ${OUT} }`;
const SHAPE = { circle: 0, cone: 1, line: 2, ring: 3 } as const;
interface TSlot { id: number; on: boolean; seen: number; fade: number; flash: number; f: number }
export function createTelegraphs(scene: THREE.Object3D, shared: Shared) {
  const MAX = 48, i = instanced(quad(), MAX, [['g0', 4], ['g1', 4], ['g2', 4]]), m = new THREE.Mesh(i.geo, fxMaterial(shared, TV, TF)); m.frustumCulled = false; m.renderOrder = 12; scene.add(m);
  const slots: TSlot[] = []; for (let k = 0; k < MAX; k++) slots.push({ id: -1, on: false, seen: 0, fade: 0, flash: 0, f: 0 });
  let stamp = 0; const d = i.data;
  return {
    update(list: Telegraph[], dt: number) {
      stamp++;
      for (const t of list) {
        let k = -1, free = -1; for (let j = 0; j < MAX; j++) { const s = slots[j]!; if (s.on && s.id === t.id) { k = j; break; } if (!s.on && free < 0) free = j; }
        if (k < 0) { if (free < 0) continue; k = free; const s = slots[k]!; s.on = true; s.id = t.id; s.fade = 0; s.flash = 0; }
        const s = slots[k]!, o = k * 12; s.seen = stamp; s.f = t.dur > 0 ? Math.min(1, t.t / t.dur) : 1; s.fade = Math.min(1, s.fade + dt * 14);
        d[o] = t.x; d[o + 1] = t.z; d[o + 2] = t.facing; d[o + 3] = SHAPE[t.shape]; d[o + 4] = Math.max(t.r, t.shape === 'ring' ? t.r2 : 0, 0.05);
        d[o + 5] = t.shape === 'cone' ? t.angle || 1.2 : Math.min(t.r, t.r2); d[o + 6] = Math.max(t.len, 0.05); d[o + 7] = Math.max(t.width, 0.05); d[o + 8] = s.f; d[o + 9] = t.hostile ? 1 : 0; d[o + 10] = s.fade; d[o + 11] = t.t > t.dur ? -1 : 0;
      }
      let top = 0;
      for (let j = 0; j < MAX; j++) {
        const s = slots[j]!, o = j * 12; if (!s.on) { d[o + 10] = 0; d[o + 4] = d[o + 6] = d[o + 7] = 0; continue; }
        if (s.seen !== stamp) { // gone from the sim: it landed (flash) or was cancelled (slip away)
          const landed = s.f > 0.93; if (landed && !s.flash) { s.flash = 1; s.fade = 1; d[o + 8] = 1; }
          s.fade -= dt * (landed ? 13 : 12); if (landed) d[o + 11] = Math.max(0, s.fade); if (s.fade <= 0) { s.on = false; s.fade = 0; } d[o + 10] = Math.max(0, s.fade);
        }
        top = j + 1;
      }
      i.flush(0, top); i.geo.instanceCount = top; m.visible = top > 0;
    },
    clear() { for (const s of slots) s.on = false; i.geo.instanceCount = 0; m.visible = false; },
  };
}

// ---------- Zones ----------
const ZV = /* glsl */`attribute vec4 z0, z1; flat varying vec4 vZ, vY; ${HEAD} void main(){ float R = z0.z*1.3; vP = position.xy*R; vW = vec3(z0.x+vP.x,.016,z0.y+vP.y); gl_Position = floorPos(vW,.09); vZ = z0; vY = z1; }`;
const ZF = /* glsl */`${COMMON} uniform sampler2D tTile; varying vec2 vP; varying vec3 vW; flat varying vec4 vZ, vY; // vZ: x z r seed. vY: kind, grow 0..1, fade 0..1, age
float edge(vec2 p){ float a = atan(p.y,p.x), s = vZ.w, r = length(p); // signed distance inside a lobed, slowly breathing outline
  float w = sin(a*3.+s)*.075+sin(a*5.-s*2.+uTime*.5)*.045+sin(a*2.+s*3.-uTime*.35)*.06+(texture2D(tTile,(vZ.xy+p)*.16+s*.13).a-.5)*.3; return vZ.z*vY.y*(1.02+w)-r; }
float bub(vec2 p, out float ring){ // each cell swells one bubble, bursts it and leaves a ripple
  float h = 0.; ring = 0.; vec2 q = p*1.7+vZ.w; vec2 c = floor(q);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g = c+vec2(i,j); vec3 k = fract(sin(vec3(dot(g,vec2(127.1,311.7)),dot(g,vec2(269.5,183.3)),dot(g,vec2(419.2,371.9))))*43758.5453); if(k.z<.62) continue;
    float t = fract(uTime*(.22+.2*k.x)+k.y), R = (.1+.2*k.z)*smoothstep(0.,.7,t)*step(t,.78); float l = length(q-g-.2-k.xy*.6); if(l<R) h = max(h,sqrt(R*R-l*l)*.6);
    float u = (t-.78)/.22; if(u>0.) ring += exp(-pow((l-u*.42)*17.,2.))*(1.-u); }
  return h; }
float height(vec2 p){ float d = edge(p), ring; float h = .042*(1.-exp(-max(d,0.)*11.)); h += bub(p,ring)*.34*smoothstep(.05,.3,d); return h+ring*.012+(texture2D(tTile,(vZ.xy+p)*.085+vec2(uTime*.006,0.),3.5).a-.5)*.045; }
void main(){ float d = edge(vP), k = vY.x, px = fwidth(d)+.002; vec3 col = vec3(0.); float a = 0.;
  if(k<.5){ // slip: thick wet clay, meniscus at the rim
    a = smoothstep(0.,px*1.5,d); if(d<-.07) discard; const float e = .02; float h = height(vP); vec3 n = normalize(vec3(h-height(vP+vec2(e,0.)),e,h-height(vP+vec2(0.,e))));
    float m = texture2D(tTile,(vW.xz)*.33+n.xz*.03).a; vec3 base = mix(vec3(.05,.027,.015),vec3(.13,.078,.046),m*.6+smoothstep(.0,.35,h*3.)*.3); base *= .75+.45*smoothstep(0.,.2,d);
    vec3 v = normalize(cameraPosition-vW); float fr = .04+.96*pow(1.-max(dot(n,v),0.),5.); vec3 L = sceneLight(vW,n,.25); L = mix(L,vec3(dot(L,vec3(.3,.5,.2)))*vec3(1.15,1.,.85),.45); col = base*L*1.1+wetSpec(vW,n,170.)*.6+wetSpec(vW,n,22.)*.02;
    vec3 rf = reflect(-v,n); col += fr*mix(vec3(.02,.03,.05),vec3(.1,.15,.26),smoothstep(.45,1.,rf.y)); col *= a; a = max(a*.97,.2*smoothstep(-.07,0.,d)); // contact shade
  } else if(k<1.5){ // baked: plates of dry clay with lifted edges, still warm at first
    vec4 T = texture2D(tTile,vW.xz*.42+vZ.w*.1); float g = min(T.r,T.g*1.3+.06); float gap = smoothstep(.05,.13,g); a = smoothstep(0.,px*1.5,d-(1.-T.b)*.16*(1.-gap*.6))*.97;
    float cup = smoothstep(.1,.5,T.r); vec2 dx = vec2(dFdx(T.r),dFdy(T.r)); vec3 u = dFdx(vW), w = dFdy(vW); float dt = u.x*w.z-u.z*w.x; vec3 n = normalize(vec3(-(dx.x*w.z-dx.y*u.z)/dt,9.,-(dx.y*u.x-dx.x*w.x)/dt)*vec3(-.9,1.,-.9)*(1.-cup*.3)+vec3(0.,1.,0.)); if(a<.0005) discard;
    vec3 base = mix(vec3(.24,.125,.072),vec3(.42,.27,.18),T.b*.7+T.a*.3)*mix(.72,1.,cup); col = base*sceneLight(vW,n,.2)*gap; col += vec3(1.,.24,.04)*(1.-gap)*2.6*exp(-vY.w*1.1)*(.4+T.a); col *= a;
  } else if(k<2.5){ // fire: charred ground, veins of ember that breathe
    vec4 T = texture2D(tTile,vW.xz*.36+vZ.w*.1); float n = texture2D(tTile,vW.xz*.12-vec2(uTime*.05,uTime*.03)).a; float e = smoothstep(-.1,.45,d+(T.a-.5)*.5); a = e*.86; float hot = smoothstep(.1,.8,d/vZ.z+n*.8-.15);
    float vein = exp(-T.r*17.)*.9+.3*exp(-T.g*15.); col = vec3(.02,.012,.01)*a+mix(vec3(.9,.09,.012),vec3(1.,.33,.05),hot*n*1.3)*vein*e*(.3+1.4*hot*n)*.85+vec3(1.,.16,.02)*e*hot*.07;
  } else if(k<3.5){ // slick: a thin sheet of spilled glaze, deep colour under a hard gloss
    a = smoothstep(0.,px*1.5,d); if(a<.0005) discard; const float e = .03; float h = .5*height(vP); vec3 n = normalize(vec3(h-.5*height(vP+vec2(e,0.)),e*1.6,h-.5*height(vP+vec2(0.,e))));
    float m = mod(floor(vZ.w/.37+.5),3.); vec3 c = m<.5 ? vec3(.12,.045,.3) : m<1.5 ? vec3(.014,.27,.115) : vec3(.48,.24,.024); vec4 T = texture2D(tTile,vW.xz*.22+n.xz*.05);
    c *= mix(.35,1.25,T.a)*mix(1.5,.75,smoothstep(0.,.3,d)); vec3 v = normalize(cameraPosition-vW); float fr = .05+.95*pow(1.-max(dot(n,v),0.),5.);
    col = c*sceneLight(vW,n,.3)+wetSpec(vW,n,260.)*1.1+wetSpec(vW,n,40.)*.05*c+c*.05+fr*vec3(.12,.12,.2); col *= a; a *= .93;
  } else { // molten: a skin that cools and tears over bright glaze
    a = smoothstep(0.,px*1.5,d); if(a<.0005) discard; vec4 T = texture2D(tTile,vW.xz*.4+vZ.w*.1+vec2(uTime*.012,uTime*.008)); float n = texture2D(tTile,vW.xz*.15-uTime*.02).a;
    float tear = exp(-T.r*13.)+.35*exp(-T.g*12.), rim = exp(-max(d,0.)*9.), heat = clamp(tear*(.6+n)+.35*n-rim*.5,0.,1.6); col = mix(vec3(.05,.018,.012),vec3(1.5,.42,.045),smoothstep(.12,.75,heat))+vec3(1.4,.95,.3)*smoothstep(.75,1.4,heat); col *= a; }
  col *= vY.z; a *= vY.z; if(a<.003) discard; gl_FragColor = vec4(col,a); ${OUT} }`;
const KIND: Record<string, number> = { slip: 0, baked: 1, fire: 2, slick: 3, molten: 4 };
export function createZones(scene: THREE.Object3D, shared: Shared) {
  const MAX = 48, i = instanced(quad(), MAX, [['z0', 4], ['z1', 4]]), m = new THREE.Mesh(i.geo, fxMaterial(shared, ZV, ZF)); m.frustumCulled = false; m.renderOrder = 0; scene.add(m); const d = i.data;
  return {
    update(list: Zone[]) {
      let n = 0;
      for (const z of list) { if (n >= MAX) break; const kind = KIND[z.def]; if (kind === undefined || z.life === Infinity) continue; /* scenery and content files draw the rest */ const o = n++ * 8, left = z.life - z.t, g = Math.min(1, z.t / 0.3); d[o] = z.x; d[o + 1] = z.z; d[o + 2] = z.r; d[o + 3] = (z.seed % 96) * 0.37;
        d[o + 4] = kind; d[o + 5] = z.def === 'baked' ? 1 : (1 - (1 - g) ** 3) * Math.min(1, 0.35 + left * 0.65); d[o + 6] = Math.min(1, z.t * 12, Math.max(0, left * 1.5)); d[o + 7] = z.t; }
      i.flush(0, n); i.geo.instanceCount = n; m.visible = n > 0;
    },
    clear() { i.geo.instanceCount = 0; m.visible = false; },
  };
}
