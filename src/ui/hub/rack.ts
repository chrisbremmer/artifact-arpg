// The four weapons as things to look at: hung on Pip's rack, and drawn small beside their names. Both come from the sculpt the hero carries.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import pipePack from '../../gen/blowpipe.ts';
import heroPack from '../../gen/hero.ts';
import tongsPack from '../../gen/tongs.ts';
import wheelPack from '../../gen/wheel.ts';
import type { Pack } from '../../view/models/format.ts';
import { loadModel } from '../../view/models/load.ts';
import { RIGS } from '../../view/models/rigs.ts';
import type { WeaponId } from '../../sim/types.ts';

/** How each weapon hangs from its peg: turned so its broad side shows, from the sculpt the hero carries. */
const HANG: Record<WeaponId, { pack: Pack; rig: string; only?: RegExp; at: [x: number, y: number, scale: number, up: boolean, bones?: string][] }> = {
  sherdblade: { pack: heroPack, rig: 'hero', only: /^(blade|tang|goldBlade|goldLash)$/, at: [[0.06, 1.36, 0.86, false]] },
  tongs: { pack: tongsPack, rig: 'tongs', at: [[-0.17, 1.28, 1.05, false, 'R'], [0.17, 1.28, 1.05, false, 'L']] },
  wheel: { pack: wheelPack, rig: 'wheel', at: [[0, 1.02, 0.86, true]] },
  blowpipe: { pack: pipePack, rig: 'blowpipe', at: [[0, 1.08, 0.98, false]] },
};
/** One still mesh out of a baked weapon, laid out like the rest of the furniture. */
export function hang(id: WeaponId, slot: THREE.Matrix4): THREE.BufferGeometry {
  const h = HANG[id], m = loadModel(h.rig, h.pack, RIGS[h.rig]!), out: THREE.BufferGeometry[] = [], T = new THREE.Matrix4(), P = new THREE.Vector3(), N = new THREE.Vector3(), R = new THREE.Matrix3();
  for (const [x, y, k, up, side] of h.at) {
    T.makeRotationFromEuler(new THREE.Euler(up ? 0 : Math.PI, Math.PI / 2, 0, 'XYZ')).scale(new THREE.Vector3(k, k, k)).setPosition(x, y, 0).premultiply(slot); R.getNormalMatrix(T);
    for (const q of m.parts) {
      if ((h.only && !h.only.test(q.name)) || (side && m.bones[q.bone]![0] !== side)) continue; const from = q.geo, n = from.attributes.position!.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), surf = new Float32Array(n * 4), c = from.attributes.color!, f = from.attributes.aSurf!;
      for (let i = 0; i < n; i++) { P.fromBufferAttribute(from.attributes.position!, i).applyMatrix4(T).toArray(pos, i * 3); N.fromBufferAttribute(from.attributes.normal!, i).applyMatrix3(R).normalize().toArray(nor, i * 3); col[i * 3] = c.getX(i); col[i * 3 + 1] = c.getY(i); col[i * 3 + 2] = c.getZ(i); surf.set([f.getX(i), f.getY(i), f.getZ(i), f.getW(i)], i * 4); }
      const g = new THREE.BufferGeometry(), A = (name: string, a: Float32Array, w: number) => g.setAttribute(name, new THREE.BufferAttribute(a, w)); A('position', pos, 3); A('normal', nor, 3); A('color', col, 3); A('aSurf', surf, 4); A('aRest', (from.attributes.aRest!.array as Float32Array).slice(), 3); g.setIndex(Array.from(from.index!.array as Uint16Array).slice(0, from.drawRange.count)); out.push(g);
    }
  }
  return mergeGeometries(out);
}

/** A small lit picture of a weapon, laid on its side. Drawn once, without the renderer, so a menu costs the game no frame. `open` false: only its shape. */
const drawn = new Map<string, HTMLCanvasElement>();
export function picture(id: WeaponId, open: boolean): HTMLCanvasElement {
  const key = id + open, hit = drawn.get(key); if (hit) return hit;
  const W = 600, H = 400, g = hang(id, new THREE.Matrix4()), turn = new THREE.Matrix4().makeRotationZ(id === 'wheel' ? 0.3 : 1.02).multiply(new THREE.Matrix4().makeRotationY(-0.42)); g.applyMatrix4(turn); g.computeBoundingBox();
  const b = g.boundingBox!, k = Math.min((W - 24) / (b.max.x - b.min.x), (H - 24) / (b.max.y - b.min.y)), cx = (b.max.x + b.min.x) / 2, cy = (b.max.y + b.min.y) / 2, pos = g.attributes.position!.array, nor = g.attributes.normal!.array, col = g.attributes.color!.array, surf = g.attributes.aSurf!.array, idx = g.index!.array;
  const cv = document.createElement('canvas'), c = cv.getContext('2d')!, img = new ImageData(W, H), px = img.data, deep = new Float32Array(W * H).fill(-1e9), enc = (v: number) => 255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2), X = (i: number) => W / 2 + (pos[i * 3]! - cx) * k, Y = (i: number) => H / 2 - (pos[i * 3 + 1]! - cy) * k;
  for (let t = 0; t < idx.length; t += 3) {
    const i = idx[t]!, j = idx[t + 1]!, l = idx[t + 2]!, x0 = X(i), y0 = Y(i), x1 = X(j), y1 = Y(j), x2 = X(l), y2 = Y(l), area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (area > -1e-6) continue; // facing away
    for (let y = Math.max(0, Math.ceil(Math.min(y0, y1, y2))); y <= Math.min(H - 1, Math.max(y0, y1, y2)); y++) for (let x = Math.max(0, Math.ceil(Math.min(x0, x1, x2))); x <= Math.min(W - 1, Math.max(x0, x1, x2)); x++) {
      const u = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / area, v = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / area, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue;
      const mix = (a: ArrayLike<number>, n: number, o: number) => a[i * n + o]! * u + a[j * n + o]! * v + a[l * n + o]! * w, z = mix(pos, 3, 2), at = y * W + x; if (z <= deep[at]!) continue; deep[at] = z;
      const nx = mix(nor, 3, 0), ny = mix(nor, 3, 1), nz = mix(nor, 3, 2), key = Math.max(0, nx * -0.45 + ny * 0.7 + nz * 0.55), rim = (1 - Math.max(0, nz)) ** 3, shine = Math.max(0, nx * -0.24 + ny * 0.42 + nz * 0.88) ** 40 * (1 - mix(surf, 4, 1)), ao = mix(surf, 4, 0), q = at * 4; px[q + 3] = 255;
      if (!open) { px[q] = 74 + 40 * key + 90 * rim; px[q + 1] = 65 + 36 * key + 76 * rim; px[q + 2] = 56 + 30 * key + 60 * rim; continue; }
      px[q] = enc((mix(col, 3, 0) * (0.3 + 1.9 * key) + 0.32 * rim) * ao + 0.7 * shine); px[q + 1] = enc((mix(col, 3, 1) * (0.3 + 1.75 * key) + 0.2 * rim) * ao + 0.62 * shine); px[q + 2] = enc((mix(col, 3, 2) * (0.36 + 1.5 * key) + 0.1 * rim) * ao + 0.5 * shine);
    }
  }
  const big = document.createElement('canvas'); big.width = W; big.height = H; big.getContext('2d')!.putImageData(img, 0, 0); cv.width = W / 2; cv.height = H / 2; c.imageSmoothingQuality = 'high'; c.drawImage(big, 0, 0, W / 2, H / 2); g.dispose(); cv.setAttribute('aria-hidden', 'true'); drawn.set(key, cv); return cv;
}
