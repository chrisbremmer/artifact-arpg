// Solid things the effects own: flying clay, the thrown ember, the fire crescent and pickups. Instanced, one draw per kind.
import * as THREE from 'three';
import { castLow } from '../env/geo.ts';
import { OUT, fxMaterial, instanced } from './shared.ts';
import type { RGB, Shared } from './shared.ts';

const NOISE3 = /* glsl */`float w3(vec3 p){ return sin(p.x+1.7*sin(p.y*.9+p.z))*.5+sin(p.y*1.3+1.3*sin(p.z*1.1+p.x))*.3+sin(p.z*1.9+p.x*.7)*.2; }`;

function inst(scene: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, max: number, color = false) {
  const m = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (color) m.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(m); return m;
}

export function createThings(scene: THREE.Object3D, shared: Shared) {
  // --- Wet clay glob: a real lit material, with a body that sags and wobbles.
  const clay = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.12 });
  clay.onBeforeCompile = s => {
    s.uniforms.uTime = shared.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; ${NOISE3} float dent(vec3 p){ float o = float(gl_InstanceID)*3.7; return w3(p*2.6+o+vec3(uTime*9.,-uTime*6.,uTime*4.))*.17+w3(p*6.1-o-uTime*7.)*.045; }`)
      .replace('#include <beginnormal_vertex>', `vec3 nn = normalize(position), t1 = normalize(cross(nn,vec3(.31,.9,.2))), t2 = cross(nn,t1); float d0 = 1.+dent(nn);
        vec3 pa = normalize(nn+t1*.06), pb = normalize(nn+t2*.06); pa *= 1.+dent(pa); pb *= 1.+dent(pb); vec3 pc = nn*d0; vec3 objectNormal = normalize(cross(pa-pc,pb-pc)); if(dot(objectNormal,nn)<0.) objectNormal = -objectNormal;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = pc;');
  };
  const glob = inst(scene, lowShadow(new THREE.IcosahedronGeometry(1, 7), new THREE.IcosahedronGeometry(1, 2)), clay, 48); castLow(glob); const WET = new THREE.Color('#6b5546'); glob.setColorAt(0, WET);

  // --- Ember: a lump of living coal, white at the nose, tearing into flame behind.
  const ev = instanced(new THREE.IcosahedronGeometry(1, 9), 16, [['e0', 4], ['e1', 4]]);
  const emberMat = fxMaterial(shared, /* glsl */`attribute vec4 e0, e1; uniform float uTime; varying vec3 vN, vQ, vV; varying float vB; ${NOISE3}
    void main(){ vec3 p = position, n = normalize(position); float back = smoothstep(.25,-1.,p.z); float w = w3(p*2.4+vec3(0.,0.,uTime*16.)+e1.w); p *= 1.+.1*w; p.z -= back*back*(1.5+.8*w)*e1.z; p.xy *= 1.-back*.62; p.xy += back*vec2(w3(vec3(uTime*13.,p.z,1.)),w3(vec3(p.z,uTime*11.,4.)))*.25;
      vec3 f = vec3(e1.x,0.,e1.y), r = vec3(f.z,0.,-f.x); mat3 M = mat3(r,vec3(0.,1.,0.),f); vec3 wp = e0.xyz+M*p*e0.w; vN = M*n; vV = cameraPosition-wp; vQ = position; vB = back; gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.); }`,
  /* glsl */`uniform sampler2D tTile; uniform float uTime; varying vec3 vN, vQ, vV; varying float vB; void main(){ float f = max(dot(normalize(vN),normalize(vV)),0.); vec2 q = vec2(atan(vQ.x,vQ.y)*.32,vQ.z*.35+uTime*2.2);
      float n = texture2D(tTile,q).a, c = texture2D(tTile,q*1.3).g; float h = f*1.15+.25-vB*1.25-(n-.4)*.75; float a = smoothstep(.0,.16,h); if(a<.02) discard;
      vec3 col = mix(vec3(1.3,.13,.015),vec3(2.6,.72,.1),smoothstep(.1,.45,h)); col = mix(col,vec3(4.6,2.9,1.3),smoothstep(.42,.95,h)); col *= mix(1.,.34,(1.-smoothstep(.03,.12,c))*smoothstep(.3,-.5,vB-.4)*.8); gl_FragColor = vec4(col*a,a); ${OUT} }`);
  const ember = new THREE.Mesh(ev.geo, emberMat); ember.frustumCulled = false; ember.renderOrder = 13; ember.visible = false; scene.add(ember);

  // --- Crescent: one grid bent into a breaking wave of fire. u runs along the arc, v from the tail on the floor up to the curling lip.
  const U = 56, W = 18, cg = new THREE.PlaneGeometry(2, 1, U, W); cg.translate(0, 0.5, 0);
  const cv = instanced(cg, 12, [['e0', 4], ['e1', 4], ['e2', 3]]);
  const crescentMat = fxMaterial(shared, /* glsl */`attribute vec4 e0, e1; attribute vec3 e2; uniform float uTime; varying vec2 vQ; varying float vL; varying vec3 vC; ${NOISE3}
    void main(){ float u = position.x, v = position.y, R = e0.w, ph = u*1.22; vec2 k; // k: forward, height along the profile
      if(v<.45){ float s = v/.45; k = vec2(mix(-1.5,0.,s),.03+.1*s*s); } else { float s = (v-.45)/.55; k = vec2(.16*sin(s*3.3)-s*s*.52,.13+s*1.12); }
      float taper = pow(max(1.-u*u,0.),.6); float w = w3(vec3(u*5.,v*3.,uTime*9.+e1.w)); k.y *= taper*(1.+w*.22); k.x = k.x*(.35+.65*taper)*R*.75+w*.05*v;
      vec3 p = vec3(sin(ph)*R*1.06,k.y*(.55+.4*R),(cos(ph)-1.)*R*.85+k.x); vec3 f = vec3(e1.x,0.,e1.y), r = vec3(f.z,0.,-f.x); vec3 wp = vec3(e0.x,.02,e0.z)+r*p.x+vec3(0.,p.y,0.)+f*p.z;
      vQ = vec2(u,v); vL = e1.z; vC = e2; gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.); }`,
  /* glsl */`uniform sampler2D tTile; uniform float uTime; varying vec2 vQ; varying float vL; varying vec3 vC; void main(){ float u = vQ.x, v = vQ.y, d = v-.47; float away = abs(d)*(d>0. ? 1.7 : 1.95);
      float n = texture2D(tTile,vec2(u*.62,d*.55-sign(d)*uTime*.95)).a, g = texture2D(tTile,vec2(u*.9+.2,d*.42-sign(d)*uTime*1.3)).g; float h = 1.12-away-(n*.72+g*.3)*(.35+away*.75)-pow(abs(u),6.)*1.; h *= vL; float a = smoothstep(.03,.14,h);
      vec3 cool = vC*vec3(.95,.5,.35), hot = vC*1.7+vec3(.25,.1,.02); vec3 col = mix(cool,hot,smoothstep(.12,.42,h)); col = mix(col,vC*1.9+vec3(1.9,1.5,.95),smoothstep(.46,.8,h)); float line = exp(-abs(d)*34.)*(1.-u*u); col += (vC+vec3(1.6,1.2,.7))*line*1.6;
      col *= a; if(a<.02) discard; gl_FragColor = vec4(col,a*.5); ${OUT} }`);
  const crescent = new THREE.Mesh(cv.geo, crescentMat); crescent.frustumCulled = false; crescent.renderOrder = 13; crescent.visible = false; scene.add(crescent);

  // --- Sherds: curved pieces of a real pot wall, glazed outside, raw at the break.
  const sg = lowShadow(sherd(18, [0, 0.55, 0.9, 1]), sherd(8, [0, 1])), sm = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.2 }); sm.emissive.set('#ff9a50'); sm.emissiveIntensity = 0.05;
  const grog = inst(scene, sg, sm, 192, true); castLow(grog);
  // --- Mending gold: a fat drop that never quite holds its shape.
  const prof = [[0, -0.5], [0.2, -0.47], [0.38, -0.36], [0.46, -0.17], [0.43, 0.03], [0.31, 0.24], [0.17, 0.44], [0.07, 0.64], [0, 0.78]].map(([x, y]) => new THREE.Vector2(x, y));
  const gm = new THREE.MeshPhysicalMaterial({ color: '#ffb83a', metalness: 1, roughness: 0.22, emissive: '#ff9d1e', emissiveIntensity: 0.35 });
  gm.onBeforeCompile = s => { s.uniforms.uTime = shared.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', 'vec3 transformed = position; float ww = uTime*5.+float(gl_InstanceID)*2.; transformed.xz *= 1.+.09*sin(ww+position.y*5.); transformed.y *= 1.+.07*sin(ww*1.1); transformed.x += .05*sin(ww*.7+position.y*3.);'); };
  const gold = inst(scene, new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(28), 28), gm, 24);

  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color(), D = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  let nGlob = 0, nEmber = 0, nCres = 0, nGrog = 0, nGold = 0;
  return {
    begin() { nGlob = nEmber = nCres = nGrog = nGold = 0; },
    glob(x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, hex?: string) {
      if (nGlob >= 48) return; const v = Math.hypot(vx, vy, vz) || 1, st = Math.min(0.5, v * 0.035); Q.setFromUnitVectors(Z, D.set(vx / v, vy / v, vz / v)); M.compose(P.set(x, y, z), Q, S.set(r * (1 - st * 0.35), r * (1 - st * 0.35), r * (1 + st))); glob.setMatrixAt(nGlob, M); glob.setColorAt(nGlob++, hex ? C.set(hex) : WET);
    },
    ember(x: number, y: number, z: number, fx: number, fz: number, r: number, tail: number, seed: number) { if (nEmber >= 16) return; const o = 8 * nEmber++, d = ev.data; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = r; d[o + 4] = fx; d[o + 5] = fz; d[o + 6] = tail; d[o + 7] = seed; },
    crescent(x: number, z: number, fx: number, fz: number, r: number, level: number, seed: number, c: RGB) { if (nCres >= 12) return; const o = 11 * nCres++, d = cv.data; d[o] = x; d[o + 1] = 0; d[o + 2] = z; d[o + 3] = r; d[o + 4] = fx; d[o + 5] = fz; d[o + 6] = level; d[o + 7] = seed; d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; },
    sherd(x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number, hex: string) { if (nGrog >= 192) return; M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.setScalar(s)); grog.setMatrixAt(nGrog, M); grog.setColorAt(nGrog++, C.set(hex)); },
    gold(x: number, y: number, z: number, ry: number, s: number) { if (nGold >= 24) return; M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.setScalar(s)); gold.setMatrixAt(nGold++, M); },
    end() {
      const im = (m: THREE.InstancedMesh, n: number) => { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } };
      im(glob, nGlob); im(grog, nGrog); im(gold, nGold); ev.flush(0, nEmber); ev.geo.instanceCount = nEmber; ember.visible = nEmber > 0; cv.flush(0, nCres); cv.geo.instanceCount = nCres; crescent.visible = nCres > 0;
    },
    clear() { for (const m of [glob, grog, gold, ember, crescent]) m.visible = false; },
  };
}
export type Things = ReturnType<typeof createThings>;

/** Give a geometry a simpler twin that only the shadow maps draw (see castLow): up to a hundred of these fly at once, and the fire looks at each from six sides. */
function lowShadow(g: THREE.BufferGeometry, twin: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.getAttribute('position').count, main = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i), low = twin.index ? Array.from(twin.index.array) : Array.from({ length: twin.getAttribute('position').count }, (_, i) => i);
  for (const [k, a] of Object.entries(g.attributes)) { const b = twin.getAttribute(k), all = new Float32Array(a.array.length + b.array.length); all.set(a.array); all.set(b.array, a.array.length); g.setAttribute(k, new THREE.BufferAttribute(all, a.itemSize)); }
  g.setIndex(main.concat(low.map(i => i + n))); g.setDrawRange(0, main.length); g.userData.shadow = [main.length, low.length]; return g;
}

/** A bent plate with an irregular outline, rounded lips and wall thickness. Vertex colour: glaze outside, pale clay at the break. */
function sherd(A: number, RINGS: number[]): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const out = (a: number) => 0.5 * (1 + 0.2 * Math.sin(a * 2 + 0.6) + 0.13 * Math.sin(a * 3 + 2) + 0.1 * Math.cos(a * 5)), T = 0.085;
  const put = (a: number, k: number, side: number) => {
    const r = out(a) * k, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.85, lip = k > 0.9 ? Math.sqrt(Math.max(0, 1 - ((k - 0.9) / 0.1) ** 2)) * 0.8 + 0.2 : 1;
    pos.push(x, -1.1 * x * x + 0.12 + side * T * lip + 0.012 * Math.sin(z * 40) * (side < 0 ? 1 : 0), z); const c = k > 0.9 ? [1.25, 1.1, 0.95] : side > 0 ? [1, 1, 1] : [0.72, 0.6, 0.52]; col.push(...c);
  };
  for (const side of [1, -1]) for (const k of RINGS) for (let i = 0; i < A; i++) put((i / A) * Math.PI * 2, k, side);
  const n = RINGS.length, v = (s: number, r: number, i: number) => (s * n + r) * A + (i % A);
  for (let s = 0; s < 2; s++) for (let r = 0; r < n - 1; r++) for (let i = 0; i < A; i++) { const q = [v(s, r, i), v(s, r, i + 1), v(s, r + 1, i), v(s, r + 1, i + 1)] as const; if (s) idx.push(q[0], q[2], q[1], q[1], q[2], q[3]); else idx.push(q[0], q[1], q[2], q[1], q[3], q[2]); }
  for (let i = 0; i < A; i++) idx.push(v(0, n - 1, i), v(0, n - 1, i + 1), v(1, n - 1, i), v(0, n - 1, i + 1), v(1, n - 1, i + 1), v(1, n - 1, i));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
