// Kintsugi as a ribbon: a rounded bead laid along a line on a piece, two strips wide. Crisper than sculpting it, for a tenth of the triangles. Bake-time only.
import { goldPaint } from './paint.ts';
import { form, type Baked, type Brush, type Seg } from './mesher.ts';
import { gradient, noise, type P3, type Sdf } from './sdf.ts';

export interface Line { on: Sdf; pts: P3[]; r: number; wob: number; seed: number }
export const line = (on: Sdf, pts: P3[], r: number, wob = 0.004, seed = 1): Line => ({ on, pts, r, wob, seed });
const drop = (on: Sdf, p: P3): P3 => { for (let i = 0; i < 8; i++) { const d = on(...p), g = gradient(on, ...p, 0.002); p = p.map((v, c) => v - g[c]! * d) as P3; } return p; };
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mad = (a: P3, b: P3, k: number): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Gold along `lines`, left out wherever `piece` has a hole. */
export function goldSeams(piece: Seg, lines: Line[]): Baked {
  const whole = form(piece), pos: number[] = [], nor: number[] = [], col: number[] = [], surf: number[] = [], idx: number[] = [], b = { x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, rough: 0, glaze: 0, fire: 0 } as Brush;
  const put = (p: P3, n: P3) => { [b.x, b.y, b.z] = p; goldPaint(b); pos.push(...p); nor.push(...n); col.push(Math.min(1, b.r), Math.min(1, b.g), Math.min(1, b.b)); surf.push(1, b.rough, 0, 0); };
  for (const l of lines) {
    const S = l.seed * 31.7, P: P3[] = [], sub = 4;
    for (let i = 0; i < l.pts.length - 1; i++) for (let k = 0; k < sub + (i === l.pts.length - 2 ? 1 : 0); k++) { const t = k / sub, u = l.pts[i]!, v = l.pts[i + 1]!, h = (i + t) * 2.3; P.push(drop(l.on, u.map((q, c) => q + (v[c]! - q) * t + 2.2 * l.wob * noise(h + S, c * 5.3, S)) as P3)); }
    let before = -1; const n = P.length;
    for (let i = 0; i < n; i++) {
      if (Math.abs(whole(...P[i]!)) > 0.004) { before = -1; continue; }
      const N = gradient(l.on, ...P[i]!, 0.002), T = unit(mad(P[Math.min(n - 1, i + 1)]!, P[Math.max(0, i - 1)]!, -1)), B = unit(cross(N, T)), end = i === 0 || i === n - 1 ? 0.35 : 1, w = 1.3 * l.r * (1 + 0.35 * noise(i * 0.9 + S, 1.5, 0)) * end, at = pos.length / 3;
      for (const s of [-1, 0, 1]) { const q = s ? mad(drop(l.on, mad(P[i]!, B, s * w)), N, -0.0008) : mad(P[i]!, N, l.r * 0.5 * end); put(q, unit(mad(N, B, s * 1.1))); }
      if (before >= 0) for (const s of [0, 1]) idx.push(before + s, at + s, before + s + 1, before + s + 1, at + s, at + s + 1); before = at;
    }
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), col: Float32Array.from(col), surf: Float32Array.from(surf), idx: Uint32Array.from(idx) };
}
