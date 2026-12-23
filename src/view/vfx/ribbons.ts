// Ribbons: blade trails and dash after-images (a strip swept by two points), and lightning (a strip that faces the camera).
import * as THREE from 'three';
import { OUT, fxMaterial } from './shared.ts';
import type { RGB, Shared } from './shared.ts';

const N = 28 /* samples */, SUB = 5, STRIPS = 9, ROWS = (N - 1) * SUB + 1;
interface Strip { id: number; style: number; n: number; head: number; last: number; base: Float32Array; tip: Float32Array; t: Float32Array; k: Float32Array; len: Float32Array; hot: RGB; body: RGB; life: number; seed: number; on: boolean }

const V = /* glsl */`attribute vec4 b0; attribute vec4 b1; attribute vec3 b2; varying vec4 vA; varying vec4 vB; varying vec3 vC; void main(){ vA = b0; vB = b1; vC = b2; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`;
// vA: age 0..1, across 0 base..1 tip, arc length, strength. vB: hot rgb, style.
const F = /* glsl */`uniform sampler2D tTile; uniform float uTime; varying vec4 vA, vB; varying vec3 vC;
void main(){ float t = clamp(vA.x,0.,1.), v = vA.y, s = vA.z; vec3 col; float a;
  if(vB.w<.5){ // steel-bright edge, dry brush behind it
    float br = texture2D(tTile,vec2(s*.07,v*1.35)).g*.55+texture2D(tTile,vec2(s*.045+.3,v*.6)).a*.65, fine = texture2D(tTile,vec2(s*.12,v*3.1)).a;
    float w = pow(1.-t,.7); float inner = 1.-w*mix(.72,.95,vA.w); float x = (v-inner)/max(1.-inner,.02);   // the stroke narrows onto the tip as it ages
    float body = smoothstep(0.,.55,x)*smoothstep(1.02,.95,v); float er = br*1.15+fine*.35-.2; body *= smoothstep(er-.1,er+.12,(1.12-t*1.25)*(.45+.75*x));
    float edge = smoothstep(mix(.87,.965,t),.975,v)*smoothstep(1.,.985,v)*pow(1.-t,1.4)*smoothstep(br*.7,br*.7+.25,1.15-t*1.1); float lead = exp(-t*13.);
    col = mix(vC*vec3(.5,.28,.3),vC,smoothstep(.1,.75,x))*body*(1.-t)*(.45+.6*x)+vB.rgb*body*pow(x,3.)*(1.-t)*.45+(vB.rgb*1.25+.35)*edge+vB.rgb*lead*body*.35; a = body*.5*(1.-t)+edge*.4;
  } else if(vB.w<1.){ // comet: a tongue of fire that thins and tears
    float x = abs(v*2.-1.), n = texture2D(tTile,vec2(s*.13,v*.22+uTime*.3)).a, g = 1.-texture2D(tTile,vec2(s*.2-uTime*.9,v*.35)).r; float h = 1.05-t*.95-x*(.8+t*2.4)-n*.7*(.25+t)-g*.35*t; a = smoothstep(0.,.1,h);
    col = (mix(vC*vec3(.6,.4,.4),vC,smoothstep(0.,.3,h))+vB.rgb*smoothstep(.35,.85,h)*1.1)*a; a *= .3;
  } else { // after-image: horizontal strokes of ash and fire left hanging in the air
    float br = texture2D(tTile,vec2(s*.05,v*1.7+vB.w)).a, g = texture2D(tTile,vec2(s*.09,v*4.3)).g; float th = t*1.25+.12, h = br*.85+(1.-g)*.3-th; float wide = pow(1.-t,.55)*smoothstep(0.,.7,vA.w)*smoothstep(0.,.1,t), body = smoothstep(0.,.3,h)*smoothstep(wide,wide*.35-.02,abs(v*2.-1.));   // a lens, not a slab: thin where it starts, where it leaves the body, and as it ages
    float rim = body*(1.-smoothstep(.0,.2,h)); col = vC*body*(1.-t)*.55+vB.rgb*rim*(1.-t)*.8; a = body*.16*(1.-t); }
  col *= vA.w; a *= vA.w; if(a+dot(col,vec3(1.))<.004) discard; gl_FragColor = vec4(col,a); ${OUT} }`;

function strips(count: number, rows: number, mat: THREE.Material, order: number, scene: THREE.Object3D) {
  const verts = count * rows * 2, pos = new Float32Array(verts * 3), b0 = new Float32Array(verts * 4), b1 = new Float32Array(verts * 4), b2 = new Float32Array(verts * 3), idx = new Uint32Array(count * (rows - 1) * 6);
  const g = new THREE.BufferGeometry(), at = (n: string, a: Float32Array, s: number) => { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
  const A = [at('position', pos, 3), at('b0', b0, 4), at('b1', b1, 4), at('b2', b2, 3)]; g.setIndex(new THREE.BufferAttribute(idx, 1).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m);
  let v = 0, i = 0; const rg = A.map(() => ({ start: 0, count: 0 })), ri = { start: 0, count: 0 };
  return {
    pos, b0, b1, b2, begin() { v = 0; i = 0; }, room: (r: number) => v + r * 2 <= verts,
    row(join: boolean) { if (join) { idx[i++] = v - 2; idx[i++] = v - 1; idx[i++] = v; idx[i++] = v - 1; idx[i++] = v + 1; idx[i++] = v; } const o = v; v += 2; return o; },
    end() {
      g.setDrawRange(0, i); m.visible = i > 0; if (!i) return;
      A.forEach((a, k) => { a.clearUpdateRanges(); rg[k]!.count = v * a.itemSize; a.updateRanges.push(rg[k]!); a.needsUpdate = true; });
      const ix = g.index!; ix.clearUpdateRanges(); ri.count = i; ix.updateRanges.push(ri); ix.needsUpdate = true;
    },
  };
}

export function createTrails(scene: THREE.Object3D, shared: Shared, cam: THREE.Camera) {
  const S = strips(STRIPS, ROWS, fxMaterial(shared, V, F), 15, scene), pool: Strip[] = [];
  for (let i = 0; i < STRIPS; i++) pool.push({ id: -1, style: 0, n: 0, head: 0, last: 0, base: new Float32Array(N * 3), tip: new Float32Array(N * 3), t: new Float32Array(N), k: new Float32Array(N), len: new Float32Array(N), hot: [1, 1, 1], body: [1, 1, 1], life: 0.2, seed: 0, on: false });
  const T = new THREE.Vector3(), W = new THREE.Vector3(); // blade thickness, so a swing seen edge-on still shows
  const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  let frame = 0;
  return {
    push(id: number, bx: number, by: number, bz: number, tx: number, ty: number, tz: number, hot: RGB, body: RGB, strength: number, life: number, style = 0) {
      if (!Number.isFinite(bx + by + bz + tx + ty + tz)) return; const now = shared.uTime.value;
      let s = pool.find(p => p.on && p.id === id && p.style === style && frame - p.last <= 2);
      if (!s) { s = pool.find(p => !p.on) ?? pool.reduce((a, b) => (a.last < b.last ? a : b)); s.on = true; s.id = id; s.style = style; s.n = 0; s.head = 0; s.seed = Math.random() * 40; }
      s.last = frame; s.hot = hot; s.body = body; s.life = life;
      const prev = (s.head + N - 1) % N, h = s.head; let len = s.seed; if (s.n) { len = s.len[prev]! + Math.hypot(tx - s.tip[prev * 3]!, ty - s.tip[prev * 3 + 1]!, tz - s.tip[prev * 3 + 2]!); if (s.t[prev] === now) return; }
      s.base[h * 3] = bx; s.base[h * 3 + 1] = by; s.base[h * 3 + 2] = bz; s.tip[h * 3] = tx; s.tip[h * 3 + 1] = ty; s.tip[h * 3 + 2] = tz; s.t[h] = now; s.k[h] = strength; s.len[h] = len; s.head = (h + 1) % N; if (s.n < N) s.n++;
    },
    update() {
      frame++; const now = shared.uTime.value; S.begin();
      for (const s of pool) {
        if (!s.on) continue; if (now - s.t[(s.head + N - 1) % N]! > s.life) { s.on = false; continue; } if (s.n < 2) continue;
        const at = (j: number) => (s.head - s.n + Math.max(0, Math.min(s.n - 1, j)) + N * 2) % N; let join = false;
        for (let j = 0; j < s.n - 1; j++) {
          const a = at(j - 1), b = at(j), c = at(j + 1), d = at(j + 2); if (now - s.t[c]! > s.life) continue;
          for (let q = 0; q < (j === s.n - 2 ? SUB + 1 : SUB); q++) {
            const f = q / SUB, o = S.row(join); join = true; const age = (now - (s.t[b]! + (s.t[c]! - s.t[b]!) * f)) / s.life, len = s.len[b]! + (s.len[c]! - s.len[b]!) * f, k = (s.k[b]! + (s.k[c]! - s.k[b]!) * f) * Math.min(1, (j + f) * (s.style === 1 ? 0.22 : 0.7));
            T.set(s.tip[c * 3]! - s.tip[b * 3]!, s.tip[c * 3 + 1]! - s.tip[b * 3 + 1]!, s.tip[c * 3 + 2]! - s.tip[b * 3 + 2]!); W.set(s.tip[b * 3]!, s.tip[b * 3 + 1]!, s.tip[b * 3 + 2]!).sub(cam.position); T.cross(W); if (T.lengthSq() > 1e-8) T.normalize().multiplyScalar(s.style ? 0 : 0.11);
            W.set(s.tip[b * 3]! - s.base[b * 3]!, s.tip[b * 3 + 1]! - s.base[b * 3 + 1]!, s.tip[b * 3 + 2]! - s.base[b * 3 + 2]!); if (T.dot(W) < 0) T.negate();
            for (let e = 0; e < 2; e++) { const src = e ? s.tip : s.base, p = (o + e) * 3, w = (o + e) * 4; for (let x = 0; x < 3; x++) S.pos[p + x] = cr(src[a * 3 + x]!, src[b * 3 + x]!, src[c * 3 + x]!, src[d * 3 + x]!, f) + T.getComponent(x) * (e ? 1 : -1);
              S.b0[w] = age; S.b0[w + 1] = e; S.b0[w + 2] = len; S.b0[w + 3] = k; S.b1[w] = s.hot[0]; S.b1[w + 1] = s.hot[1]; S.b1[w + 2] = s.hot[2]; S.b1[w + 3] = s.style === 1 ? 1 + s.seed : s.style === 2 ? 0.7 : 0; S.b2[p] = s.body[0]; S.b2[p + 1] = s.body[1]; S.b2[p + 2] = s.body[2]; }
          }
        }
      }
      S.end();
    },
    clear() { for (const s of pool) s.on = false; S.begin(); S.end(); },
  };
}

// ---------- Lightning ----------
const BF = /* glsl */`varying vec4 vA, vB; varying vec3 vC; void main(){ // vA: life, across -1..1, along, width class. Hard-edged like cut paper: white heart, coloured rind.
  float x = abs(vA.y), px = fwidth(vA.y)+.02, t = vA.x; float core = smoothstep(.34+px,.34-px,x+t*.3), rind = smoothstep(.8+px,.8-px,x); float g = 1.-smoothstep(0.,1.,x);
  vec3 col = vC*rind*2.2+vB.rgb*core*4.5+vC*g*.25; float on = 1.-smoothstep(.55,1.,t); gl_FragColor = vec4(col*on,rind*.5*on); ${OUT} }`;
const PTS = 26, BOLTS = 40;
interface Bolt { on: boolean; t0: number; life: number; a: THREE.Vector3; b: THREE.Vector3; w: number; hot: RGB; body: RGB; strike: number; pts: Float32Array; n: number; kids: number; amp: number }
export function createBolts(scene: THREE.Object3D, shared: Shared, cam: THREE.Camera) {
  const S = strips(BOLTS, PTS, fxMaterial(shared, V, BF), 16, scene), pool: Bolt[] = [], R = Math.random;
  for (let i = 0; i < BOLTS; i++) pool.push({ on: false, t0: 0, life: 0.2, a: new THREE.Vector3(), b: new THREE.Vector3(), w: 0.1, hot: [1, 1, 1], body: [1, 1, 1], strike: -1, pts: new Float32Array(PTS * 3), n: PTS, kids: 0, amp: 1 });
  const dir = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), side = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
  const du = new Float32Array(PTS), dv = new Float32Array(PTS);
  function shape(b: Bolt) { // uneven steps and hard corners
    dir.subVectors(b.b, b.a); const len = dir.length() || 0.01; u.set(-dir.z, 0, dir.x); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); v.crossVectors(dir, u).normalize();
    const lv = len > 2.2 ? 4 : len > 0.9 ? 3 : 2; b.n = (1 << lv) + 1; const amp = Math.min(0.75, 0.1 + len * 0.17) * b.amp;
    du[0] = dv[0] = du[b.n - 1] = dv[b.n - 1] = 0; for (let st = b.n - 1, g = amp; st > 1; st >>= 1, g *= 0.56) for (let i = st >> 1; i < b.n; i += st) { du[i] = (du[i - (st >> 1)]! + du[i + (st >> 1)]!) / 2 + (R() < 0.5 ? -1 : 1) * g * (0.35 + R() * 0.65); dv[i] = (dv[i - (st >> 1)]! + dv[i + (st >> 1)]!) / 2 + (R() - 0.3) * g; }
    for (let i = 0; i < b.n; i++) { const k = i / (b.n - 1), j = i && i < b.n - 1 ? (R() - 0.5) * (0.9 / b.n) : 0; p.copy(b.a).addScaledVector(dir, k + j).addScaledVector(u, du[i]!).addScaledVector(v, dv[i]!); p.y = Math.max(0.04, p.y); p.toArray(b.pts, i * 3); }
  }
  function add(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, life: number, hot: RGB, body: RGB, kids = 3, amp = 1): void {
    if (!Number.isFinite(ax + ay + az + bx + by + bz)) return; const b = pool.find(k => !k.on); if (!b) return;
    b.on = true; b.t0 = shared.uTime.value; b.life = life; b.a.set(ax, ay, az); b.b.set(bx, by, bz); b.w = w; b.hot = hot; b.body = body; b.strike = 0; b.kids = kids; b.amp = amp; shape(b);
    for (let i = 0; i < kids; i++) { const k = 1 + Math.floor(R() * (b.n - 2)), x = b.pts[k * 3]!, y = b.pts[k * 3 + 1]!, z = b.pts[k * 3 + 2]!, l = (0.25 + R() * 0.5) * Math.min(2.2, Math.hypot(bx - ax, bz - az)), an = Math.atan2(bx - ax, bz - az) + (R() < 0.5 ? 1 : -1) * (0.4 + R() * 0.8);
      add(x, y, z, x + Math.sin(an) * l, Math.max(0.03, y + (R() - 0.65) * l), z + Math.cos(an) * l, w * (0.35 + R() * 0.25), life * (0.6 + R() * 0.4), hot, body, 0, amp); }
  }
  return {
    add,
    update() {
      const now = shared.uTime.value; S.begin();
      for (const b of pool) {
        if (!b.on) continue; const t = (now - b.t0) / b.life; if (t >= 1) { b.on = false; continue; }
        const st = Math.floor(t * 3.2); if (st !== b.strike) { b.strike = st; if (st > 0) shape(b); } // the same strike re-draws itself: flicker without blinking
        const grow = t < 0.12 ? 1.5 : 1.12 - t * 0.75;
        for (let i = 0; i < b.n; i++) {
          p.fromArray(b.pts, i * 3); q.fromArray(b.pts, Math.min(b.n - 1, i + 1) * 3); side.fromArray(b.pts, Math.max(0, i - 1) * 3); dir.subVectors(q, side); q.subVectors(cam.position, p); side.crossVectors(dir, q).normalize();
          const k = i / (b.n - 1), w = b.w * grow * (b.kids ? 0.55 + 0.45 * Math.sin(3.14 * Math.min(1, k * 1.2 + 0.2)) : 1 - k * 0.92) * (0.75 + 0.5 * ((i * 7919) % 5) / 5), o = S.row(i > 0);
          for (let e = 0; e < 2; e++) { const m = e ? 1 : -1, z = (o + e) * 3, y = (o + e) * 4; S.pos[z] = p.x + side.x * w * m; S.pos[z + 1] = p.y + side.y * w * m; S.pos[z + 2] = p.z + side.z * w * m; S.b0[y] = t; S.b0[y + 1] = m; S.b0[y + 2] = k; S.b0[y + 3] = 1; for (let c = 0; c < 3; c++) { S.b1[y + c] = b.hot[c]!; S.b2[z + c] = b.body[c]!; } }
        }
      }
      S.end();
    },
    clear() { for (const b of pool) b.on = false; S.begin(); S.end(); },
  };
}
export type Trails = ReturnType<typeof createTrails>; export type Bolts = ReturnType<typeof createBolts>;
