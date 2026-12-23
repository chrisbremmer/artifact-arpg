// Ragged cloth: a verlet grid in world space, pinned along its top row, pushed out of capsules, drawn as a smoothed surface.
import * as THREE from 'three';
import { fbm, hash, noise } from '../models/sdf.ts';

export interface Capsule { a: THREE.Vector3; b: THREE.Vector3; r: number }
const V = THREE.Vector3; let tex: THREE.DataTexture | null = null, nor: THREE.DataTexture | null = null, mat: THREE.MeshPhysicalMaterial | null = null;

/** Coarse hand-woven cloth. Alpha is a ragged, holed hem that gets worse towards the bottom. */
function weave() {
  if (tex) return; const n = 256, d = new Uint8Array(n * n * 4), h = new Float32Array(n * n), nd = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, warp = Math.sin(u * 6.2832 * 32), weft = Math.sin(v * 6.2832 * 42), over = (Math.floor(u * 64) + Math.floor(v * 84)) & 1, thread = 0.62 + 0.38 * (over ? Math.abs(warp) : Math.abs(weft)), fade = 0.5 + fbm(u * 5, v * 7, 3, 4), i = (y * n + x) * 4;
    const stain = 0.62 + 0.5 * fade - 0.3 * Math.max(0, v - 0.7); h[y * n + x] = thread;
    // Tears run up from the hem along the warp; single threads survive longer.
    const strip = noise(u * 9, 1.7, 0) * 0.13 + noise(u * 27, 4.1, 0) * 0.06 + 0.035 * hash(Math.floor(u * 64)), side = Math.min(u, 1 - u) + 0.022 * noise(v * 16, u > 0.5 ? 3 : 8, 1) - 0.012, hole = noise(u * 6.5, v * 6.5, 7.7) * 0.5 + 0.5 + 0.12 * noise(u * 40, v * 40, 2);
    const keep = Math.min(0.9 + strip - v, side * 2.2, (0.93 - 0.17 * v - hole) * 0.8);
    d[i] = 255 * Math.min(1, thread * stain); d[i + 1] = 255 * Math.min(1, thread * stain * 0.97); d[i + 2] = 255 * Math.min(1, thread * stain * 0.93); d[i + 3] = 255 * Math.min(1, Math.max(0, 0.5 + keep * 18));
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const H = (a: number, b: number) => h[((b + n) % n) * n + (a + n) % n]!, i = (y * n + x) * 4; nd[i] = 128 + (H(x - 1, y) - H(x + 1, y)) * 90; nd[i + 1] = 128 + (H(x, y - 1) - H(x, y + 1)) * 90; nd[i + 2] = 230; nd[i + 3] = 255; }
  const T = (a: Uint8Array) => { const t = new THREE.DataTexture(a as Uint8Array<ArrayBuffer>, n, n); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; };
  tex = T(d); tex.colorSpace = THREE.SRGBColorSpace; nor = T(nd);
}
export function clothMaterial(): THREE.MeshPhysicalMaterial {
  if (!mat) { weave(); mat = new THREE.MeshPhysicalMaterial({ map: tex, normalMap: nor, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.92, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true, vertexColors: true, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color('#c86a4a'), envMapIntensity: 0.6 }); }
  return mat;
}
const wind = new V(), t1 = new V(), t2 = new V(), t3 = new V();
export class Cloth {
  nx: number; ny: number; p: Float32Array; o: Float32Array; pin: THREE.Vector3[]; mesh: THREE.Mesh; private cons: Float32Array; private idx: Uint16Array; private ax: number; private ay: number; private gp: Float32Array; private gn: Float32Array; private first = true; seed: number; free = false; stiff: number;
  /** w, h in metres; the caller moves pin[] every frame. */
  constructor(nx: number, ny: number, w: number, h: number, color: string, hem: string, seed: number, taper = 0, stiff = 0.5) {
    this.nx = nx; this.ny = ny; this.seed = seed; this.stiff = stiff; this.p = new Float32Array(nx * ny * 3); this.o = new Float32Array(nx * ny * 3); this.pin = Array.from({ length: nx }, () => new V());
    const ids: number[] = [], len: number[] = [], W = (j: number) => w * (1 - taper * j / (ny - 1)), sx = (j: number) => W(j) / (nx - 1), sy = h / (ny - 1), id = (i: number, j: number) => j * nx + i;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const add = (a: number, b: number, l: number, k: number) => { if (a >= nx || b >= ny || a < 0) return; ids.push(id(i, j), id(a, b)); len.push(l, k); };
      add(i + 1, j, sx(j), 1); add(i, j + 1, sy, 1); add(i + 1, j + 1, Math.hypot(sx(j), sy), 0.35); add(i - 1, j + 1, Math.hypot(sx(j), sy), 0.35); add(i + 2, j, sx(j) * 2, 0.12); add(i, j + 2, sy * 2, 0.12);
    }
    this.idx = Uint16Array.from(ids); this.cons = Float32Array.from(len); const ax = this.ax = (nx - 1) * 2 + 1, ay = this.ay = (ny - 1) * 2 + 1, g = new THREE.BufferGeometry(), uv = new Float32Array(ax * ay * 2), col = new Float32Array(ax * ay * 3), a = new THREE.Color(color), b = new THREE.Color(hem), tri: number[] = [];
    for (let j = 0; j < ay; j++) for (let i = 0; i < ax; i++) { const k = j * ax + i, t = j / (ay - 1); uv[k * 2] = (i / (ax - 1) * Math.min(1, w / 0.4)) * 0.996 + 0.002 + (w < 0.3 ? seed * 0.23 % 0.5 : 0) * 0; uv[k * 2 + 1] = t; const f = Math.max(0, (t - 0.55) / 0.45) ** 1.5; col.set([a.r + (b.r - a.r) * f, a.g + (b.g - a.g) * f, a.b + (b.b - a.b) * f], k * 3); if (i < ax - 1 && j < ay - 1) tri.push(k, k + ax, k + 1, k + 1, k + ax, k + ax + 1); }
    if (w < 0.4) for (let i = 0; i < uv.length; i += 2) uv[i] = (uv[i]! - 0.002) / Math.min(1, w / 0.4) * 0.996 + 0.002;
    this.gp = new Float32Array(ax * ay * 3); this.gn = new Float32Array(ax * ay * 3); g.setAttribute('position', new THREE.BufferAttribute(this.gp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.gn, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(tri);
    this.mesh = new THREE.Mesh(g, clothMaterial()); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  /** Drop it straight down from the pins. */
  reset(dx = 0, dz = 0) { const { nx, ny, p, o, cons } = this; void cons; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3, a = this.pin[i]!; p[k] = o[k] = a.x + dx * j; p[k + 1] = o[k + 1] = a.y - 0.05 * j; p[k + 2] = o[k + 2] = a.z + dz * j; } this.first = false; }
  /** gx, gz: which way the wearer faces. The cloth is drawn gently the other way, so it settles behind. */
  update(dt: number, time: number, caps: Capsule[], ncap: number, gx: number, gz: number) {
    if (this.first) this.reset(-gx * 0.01, -gz * 0.01); const { nx, ny, p, o, idx, cons, pin } = this, N = nx * ny; if (Math.hypot(pin[0]!.x - p[0]!, pin[0]!.z - p[2]!) > 3) this.reset();
    const steps = dt > 0 ? Math.min(4, Math.max(1, Math.round(dt * 120))) : 0, h = steps ? Math.min(dt, 0.034) / steps : 0;
    for (let s = 0; s < steps; s++) {
      const T = time + s * h; wind.set(0.8 * Math.sin(T * 0.7) + 0.5 * Math.sin(T * 2.3 + 1), 0.25 * Math.sin(T * 1.9), 0.7 * Math.cos(T * 0.6) + 0.5 * Math.sin(T * 2.9));
      for (let i = this.free ? 0 : nx; i < N; i++) { // air drag against the local wind, so fast moves make it stream and settle
        const k = i * 3, j = Math.floor(i / nx), g = 1.1 * noise(p[k]! * 1.7 + T * 1.3, p[k + 1]! * 1.7, p[k + 2]! * 1.7 + this.seed), dr = 3.4 * h;
        for (let c = 0; c < 3; c++) { const vel = (p[k + c]! - o[k + c]!) / h, w = c === 0 ? wind.x + g * 1.6 : c === 1 ? wind.y + g * 0.7 : wind.z - g * 1.6, nv = vel + (w - vel) * dr + (c === 1 ? -9.8 : c === 0 ? -gx * 2.2 : -gz * 2.2) * h; o[k + c] = p[k + c]!; p[k + c]! += Math.max(-22, Math.min(22, nv)) * h; } void j;
      }
      if (!this.free) for (let i = 0; i < nx; i++) { const k = i * 3, t = (s + 1) / steps; for (let c = 0; c < 3; c++) { const to = pin[i]!.getComponent(c); o[k + c] = p[k + c]!; p[k + c] = p[k + c]! + (to - p[k + c]!) * (t >= 1 ? 1 : 1 / (steps - s)); } }
      for (let it = 0; it < 5; it++) for (let c = 0; c < cons.length; c += 2) {
        const a = idx[c]!, b = idx[c + 1]!, A = a * 3, B = b * 3, dx = p[B]! - p[A]!, dy = p[B + 1]! - p[A + 1]!, dz = p[B + 2]! - p[A + 2]!, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, bend = cons[c + 1]!; if (bend < 0.2 && d > cons[c]!) continue;
        const wa = !this.free && a < nx ? 0 : 1, wb = !this.free && b < nx ? 0 : 1, w = wa + wb; if (!w) continue; const f = (d - cons[c]!) / d / w * (bend === 1 ? 1 : bend * this.stiff * 1.5);
        p[A]! += dx * f * wa; p[A + 1]! += dy * f * wa; p[A + 2]! += dz * f * wa; p[B]! -= dx * f * wb; p[B + 1]! -= dy * f * wb; p[B + 2]! -= dz * f * wb;
      }
      for (let i = this.free ? 0 : nx; i < N; i++) {
        const k = i * 3; for (let c = 0; c < ncap; c++) {
          const C = caps[c]!; t1.subVectors(C.b, C.a); t2.set(p[k]! - C.a.x, p[k + 1]! - C.a.y, p[k + 2]! - C.a.z); const u = Math.max(0, Math.min(1, t2.dot(t1) / (t1.lengthSq() + 1e-9))); t2.addScaledVector(t1, -u); const d = t2.length(); if (d < C.r && d > 1e-5) { const f = (C.r - d) / d; for (let e = 0; e < 3; e++) { p[k + e]! += t2.getComponent(e) * f; o[k + e]! += (p[k + e]! - o[k + e]!) * 0.35; } }
        }
        if (p[k + 1]! < 0.02) { p[k + 1] = 0.02; o[k]! += (p[k]! - o[k]!) * 0.7; o[k + 2]! += (p[k + 2]! - o[k + 2]!) * 0.7; }
      }
    }
    this.skin();
  }
  /** Midpoint-smoothed copy of the grid (one step of cubic interpolation) with normals. */
  private skin() {
    const { nx, ny, p, ax, ay, gp, gn } = this, G = (i: number, j: number, c: number) => p[(Math.max(0, Math.min(ny - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))) * 3 + c]!;
    for (let c = 0; c < 3; c++) {
      for (let j = 0; j < ay; j += 2) for (let i = 0; i < ax; i++) { const a = i >> 1, b = j >> 1; gp[(j * ax + i) * 3 + c] = i & 1 ? (-G(a - 1, b, c) + 9 * G(a, b, c) + 9 * G(a + 1, b, c) - G(a + 2, b, c)) / 16 : G(a, b, c); }
      for (let j = 1; j < ay; j += 2) for (let i = 0; i < ax; i++) { const q = (r: number) => gp[(Math.max(0, Math.min(ay - 1, r)) * ax + i) * 3 + c]!; gp[(j * ax + i) * 3 + c] = (-q(j - 3) + 9 * q(j - 1) + 9 * q(j + 1) - q(j + 3)) / 16; }
    }
    for (let j = 0; j < ay; j++) for (let i = 0; i < ax; i++) {
      const k = (j * ax + i) * 3, l = (j * ax + Math.max(0, i - 1)) * 3, r = (j * ax + Math.min(ax - 1, i + 1)) * 3, u = (Math.max(0, j - 1) * ax + i) * 3, d = (Math.min(ay - 1, j + 1) * ax + i) * 3;
      t1.set(gp[r]! - gp[l]!, gp[r + 1]! - gp[l + 1]!, gp[r + 2]! - gp[l + 2]!); t2.set(gp[d]! - gp[u]!, gp[d + 1]! - gp[u + 1]!, gp[d + 2]! - gp[u + 2]!); t3.crossVectors(t2, t1).normalize(); gn[k] = t3.x; gn[k + 1] = t3.y; gn[k + 2] = t3.z;
    }
    const g = this.mesh.geometry.attributes; g.position!.needsUpdate = g.normal!.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}
