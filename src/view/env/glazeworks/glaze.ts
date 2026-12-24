// Glaze itself, in the three states the works are full of: liquid in pools, vats and gutters, and frozen in runs down everything.
import * as THREE from 'three';
import type { Rng } from '../../../core/rng.ts';
import { rubbleMaterial } from '../../materials.ts';
import { clamp01, mix, mul, noise, smooth, type Geo, type RGB } from '../geo.ts';
import { ghost, stoneMat, wrap } from '../mats.ts';
import type { Hue } from './palette.ts';

const swapIn = (src: string, a: string, b: string) => { if (!src.includes(a)) throw new Error('glazeworks shader hook missing: ' + a); return src.replace(a, () => b); };
/** The shared stone, fired smooth: a tile has a gentle wave in its glaze where stone has grain, and what stands on it is thin colourless slip, not blue water. */
export function tileMat(floor: boolean): THREE.MeshStandardMaterial {
  return wrap(stoneMat(floor), 'gw-tile', s => {
    s.fragmentShader = swapIn(s.fragmentShader, `( n2.xyz - .5 ) * ${floor ? '.16' : '.26'} - ( d.xyz - .5 ) * vec3( .16, 0., .16 )`, `( n1.xyz - .5 ) * .1 - ( n2.xyz - .5 ) * .045`);
    s.fragmentShader = swapIn(s.fragmentShader, 'mix( 1., lum, .75 )', 'mix( 1., lum, .42 )');
    if (floor) s.fragmentShader = swapIn(swapIn(s.fragmentShader, 'S.a * vec3( .5, .62, .66 )', 'S.a * vec3( .66, .58, .72 )'), '#include <opaque_fragment>', `// Firelight stays a little cooler on the floor than on the brown clay that walks over it.
float gWarm = max( 0., outgoingLight.r - outgoingLight.b * 1.2 ); outgoingLight += gWarm * vec3( -.2, .02, .07 );
#include <opaque_fragment>`);
  });
}
/** The pillar ghost, but thinning at once above the plinth and all the way: the plinth shows where it stands, and no dots are left over pools and props. */
export function ghostAbove<M extends THREE.Material>(m: M) {
  const g = ghost(m); wrap(g.mat, 'gw-ghost', s => { s.fragmentShader = swapIn(s.fragmentShader, 'smoothstep( .25, .9, vSeeY )', 'smoothstep( .36, .46, vSeeY )').replace('.88 * uFade', '1.02 * uFade'); }); return g;
}

// ---------- Liquid ----------
/** Slow marbled liquid. Vertex colour is the body colour; aSurf: x depth of the glaze 0 rim .. 1 middle, y how fast it turns, z pale veins, w glow of the rim. */
export function liquidMat(): THREE.MeshStandardMaterial {
  const m = rubbleMaterial({ wetness: 0 }); m.vertexColors = true; m.envMapIntensity = 0.5; m.defines = { ...m.defines, KILN_FIXED: '' };
  return wrap(m, 'gw-liquid', s => {
    s.vertexShader = swapIn(swapIn(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 aSurf; varying vec4 vSurf;'), '#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf;');
    s.fragmentShader = swapIn(swapIn(swapIn(s.fragmentShader, '#include <common>', '#include <common>\nvarying vec4 vSurf;'), 'diffuseColor.rgb = S.a * uTint;', /* glsl */`
float gRim;
{
	// The two noise reads the rubble made are not used: they are laid out for stone. Two more, bent through each other, are the marbling.
	vec2 p = kW.xz * .16; float t = kTime * .012 * vSurf.y;
	vec4 a = textureLod( kNoise, vec3( p + vec2( t, - t * .6 ), t * .7 ), 0. ), b = texture( kNoise, vec3( p * vec2( 1.3, .8 ) + ( a.xy - .5 ) * .34, .3 + t ) );
	float band = .5 + .5 * sin( ( b.a + a.a * .6 ) * 13. ), vein = smoothstep( .62, 1., band ) * vSurf.z, thick = smoothstep( 0., .5, vSurf.x );
	vec3 deep = vColor.rgb * vColor.rgb * .9 + vColor.rgb * .08;
	S.a = mix( vColor.rgb, deep, thick * ( .62 + .4 * b.a ) ); S.a = mix( S.a, vColor.rgb * 1.5 + .05, vein * .24 );
	kNw = normalize( mix( kWN, vec3( 0., 1., 0. ), smoothstep( 0., .17, vSurf.x ) ) + vec3( a.x + b.y - 1., 0., a.y + b.x - 1. ) * .022 * thick ); S.r = .13 + .06 * vein; S.ao = 1.;
	gRim = ( 1. - smoothstep( 0., .42, vSurf.x ) ) * vSurf.w;
}
diffuseColor.rgb = S.a * uTint;`), '#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * gRim * .22;');
    s.fragmentShader = swapIn(s.fragmentShader, '#include <opaque_fragment>', `// Molten glaze colours what it reflects: all but the hottest glints take the hue of the body, which also glows a little from within.
float gL = dot( outgoingLight, vec3( .3, .5, .2 ) ); vec3 gHue = vColor.rgb / max( max( vColor.r, vColor.g ), max( vColor.b, .001 ) );
outgoingLight = mix( outgoingLight, gL * ( gHue * 1.22 + .08 ), .82 * ( 1. - smoothstep( .7, 1.6, gL ) ) ) + vColor.rgb * .05;
// Plum turns the red of a warning in firelight, so what red it has too much of goes to blue. Green and ochre are left alone.
float gOver = max( 0., outgoingLight.r - outgoingLight.b * .62 ) * smoothstep( 0., .02, vColor.b - vColor.r ); outgoingLight += gOver * vec3( -.66, .02, .2 );
#include <opaque_fragment>`);
  });
}
export interface PoolOpts { step?: number; y?: number; lip?: number; glow?: number; flow?: number; vein?: number }
/** Liquid lying on a floor. inside(x, z) > 0 within, growing by about 1 per metre. Its rim is a soft bead, as thick liquid has. */
export function pool(g: Geo, box: [number, number, number, number], inside: (x: number, z: number) => number, col: RGB, o: PoolOpts = {}) {
  const st = o.step ?? 0.15, nx = Math.ceil((box[2] - box[0]) / st) + 2, nz = Math.ceil((box[3] - box[1]) / st) + 2, X = box[0] - st, Z = box[1] - st, F = new Float32Array((nx + 1) * (nz + 1)), id = new Int32Array(F.length).fill(-1), y0 = o.y ?? 0.013, lip = o.lip ?? 0.022, e = 0.03;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) F[j * (nx + 1) + i] = inside(X + i * st, Z + j * st);
  const f = (i: number, j: number) => (i < 0 || j < 0 || i > nx || j > nz ? -1 : F[j * (nx + 1) + i]!);
  const h = (d: number) => y0 + lip * smooth(-0.1, 0.3, d);
  const vert = (x: number, z: number, d: number) => {
    const gx = (inside(x + e, z) - inside(x - e, z)) / (2 * e), gz = (inside(x, z + e) - inside(x, z - e)) / (2 * e), q = Math.hypot(gx, gz) || 1, sl = d < 0.4 ? 0.9 : 0; // the shader rounds the rim off by depth, so it never shows the grid
    return g.v(x, h(d), z, -gx / q * sl, 1, -gz / q * sl, col, clamp01(d), o.flow ?? 1, o.vein ?? 1, o.glow ?? 1);
  };
  // Cells are cut where the shore crosses their sides, and neighbours share each cut, so the rim is one unbroken line.
  const cuts = new Map<number, number>(), node = (i: number, j: number) => { const k = j * (nx + 1) + i; return id[k]! >= 0 ? id[k]! : (id[k] = vert(X + i * st, Z + j * st, F[k]!)); };
  const cut = (i: number, j: number, k: number, l: number): number => {
    const A = j * (nx + 1) + i, B = l * (nx + 1) + k, key = Math.min(A, B) * 2 + (i === k ? 1 : 0), was = cuts.get(key); if (was !== undefined) return was;
    let lo = F[A]! > 0 ? 0 : 1, hi = 1 - lo; for (let n = 0; n < 9; n++) { const m = (lo + hi) / 2; if (inside(X + (i + (k - i) * m) * st, Z + (j + (l - j) * m) * st) > 0) lo = m; else hi = m; }
    const v = vert(X + (i + (k - i) * lo) * st, Z + (j + (l - j) * lo) * st, 0); cuts.set(key, v); return v;
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const c = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]] as const, p: number[] = [];
    for (let n = 0; n < 4; n++) { const [a, b] = c[n]!, [k, l] = c[(n + 1) % 4]!, u = f(a, b) > 0; if (u) p.push(node(a, b)); if (u !== f(k, l) > 0) p.push(cut(a, b, k, l)); }
    for (let n = 2; n < p.length; n++) g.tri(p[0]!, p[n - 1]!, p[n]!);
  }
}
/** A round surface, for vats and basins. */
export function disc(g: Geo, x: number, y: number, z: number, R: number, col: RGB, o: PoolOpts = {}) {
  const N = R > 1 ? 36 : 22, rows: number[][] = [], RS = [1, 0.95, 0.82, 0.5], c = g.v(x, y, z, 0, 1, 0, col, 1, o.flow ?? 1, o.vein ?? 1, o.glow ?? 1);
  RS.forEach((k, i) => { const r: number[] = []; for (let n = 0; n < N; n++) { const a = n / N * Math.PI * 2, u = Math.cos(a), v = Math.sin(a), s = i ? 0 : -0.8; r.push(g.v(x + u * R * k, y + (i ? 0 : 0.03), z + v * R * k, u * s, 1, v * s, col, [0, 0.16, 0.4, 0.9][i]!, o.flow ?? 1, o.vein ?? 1, o.glow ?? 1)); } rows.push(r); });
  for (let n = 0; n < N; n++) { const m = (n + 1) % N; for (let i = 0; i < 3; i++) g.quad(rows[i]![n]!, rows[i + 1]![n]!, rows[i + 1]![m]!, rows[i]![m]!); g.tri(c, rows[3]![m]!, rows[3]![n]!); }
}

// ---------- Frozen ----------
interface Finger { c: number; w: number; end: number; bulb: number }
/** Runs of glaze that set as they fell: a sheet at the top breaking into thick fingers, each with a heavy drop at its end. Width -W/2..W/2, falling H at most. */
export class Runs {
  f: Finger[] = []; private W: number; private seed: number; private sheet: number; H: number;
  constructor(r: Rng, W: number, H: number, o: { every?: number; sheet?: number; wrap?: boolean } = {}) {
    this.W = W; this.H = H; this.seed = r.range(0, 90); this.sheet = o.sheet ?? 0.16; const n = Math.max(1, Math.round(W / (o.every ?? 0.26)));
    for (let k = 0; k < n; k++) { const c = ((k + 0.5 + r.range(-0.3, 0.3)) / n - 0.5) * W, long = r.chance(0.3) ? r.range(0.7, 1) : r.range(0.2, 0.62), side = o.wrap ? 1 : 1 - 0.65 * Math.pow(Math.abs(c) / (W / 2), 2); this.f.push({ c, w: r.range(0.055, 0.12) * (0.75 + 0.5 * long), end: H * long * side, bulb: r.range(0.2, 0.55) }); }
    if (o.wrap) for (const q of [...this.f]) if (Math.abs(q.c) > W / 2 - 0.3) this.f.push({ ...q, c: q.c - Math.sign(q.c) * W });
  }
  /** Thickness at s across, d below the top. */
  at(s: number, d: number): number {
    let t = 0; const lip = this.sheet * this.H * (0.75 + 0.5 * noise(s * 2.2, this.seed)) * (Math.abs(s) < this.W / 2 ? 1 : 0), sh = lip > 0 ? 0.055 * Math.sqrt(clamp01((lip - d) / 0.12)) : 0;
    for (const f of this.f) {
      if (d > f.end) continue; const x = Math.abs(s - f.c - 0.03 * noise(d * 1.7, f.c * 9, this.seed)), up = f.end - d, drop = f.bulb * Math.exp(-Math.pow((up - f.w * 1.3) / (f.w * 1.6), 2)), w = f.w * (0.72 + 0.5 * smooth(f.end, 0, d) + drop) * Math.sqrt(clamp01(up / (f.w * 1.3)));
      if (x < w) { const k = Math.sqrt(1 - x * x / (w * w)) * w * 0.72; t = t > 0 ? Math.sqrt(t * t + k * k * 0.5) : k; if (k > t) t = k; }
    }
    return Math.max(t, sh) + (t > 0 && sh > 0 ? Math.min(t, sh) * 0.4 : 0);
  }
}
/** Mesh of runs on any surface: place(s, d, out) gives [x, y, z, nx, ny, nz] of the bare surface. */
export function runs(g: Geo, R: Runs, W: number, hue: Pick<Hue, 'base' | 'deep'> & { edge: RGB }, place: (s: number, d: number, out: number[]) => void, o: { ds?: number; dd?: number; wrap?: boolean; ao?: (d: number) => number } = {}) {
  const ds = o.ds ?? 0.05, dd = o.dd ?? 0.13, nx = Math.round(W / ds), ny = Math.ceil(R.H / dd) + 1, id = new Int32Array((nx + 1) * (ny + 1)).fill(-1), T = new Float32Array(id.length), q: number[] = [], base = g.count, ib = g.idx.length, keep = g.noRings; g.noRings = true;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) T[j * (nx + 1) + i] = R.at((i / nx - 0.5) * W, j * dd);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    let any = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u <= nx && v <= ny) any = Math.max(any, T[v * (nx + 1) + u]!); } if (!any) continue;
    const t = T[j * (nx + 1) + i]!, s = (i / nx - 0.5) * W; place(s, j * dd, q); const k = t > 0 ? t : -0.012, thin = 1 - smooth(0.005, 0.045, t), c = mix(mix(hue.base, hue.deep, smooth(0.03, 0.11, t) * 0.75), hue.edge, thin * 0.6);
    id[j * (nx + 1) + i] = g.v(q[0]! + q[3]! * k, q[1]! + q[4]! * k, q[2]! + q[5]! * k, q[3]!, q[4]!, q[5]!, mul(c, 0.92 + 0.16 * noise(s * 3, j * dd * 2)), (o.ao?.(j * dd) ?? 1) * (0.72 + 0.28 * smooth(0, 0.05, t)), 0.16, 1);
  }
  g.noShadow(() => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i, a = id[k]!, b = id[k + 1]!, c = id[k + nx + 2]!, d = id[k + nx + 1]!; if (a < 0 || b < 0 || c < 0 || d < 0 || !(T[k]! + T[k + 1]! + T[k + nx + 1]! + T[k + nx + 2]!)) continue; g.quad(a, d, c, b); } });
  g.relax(base, ib); g.noRings = keep;
}
/** place() for a wall: top edge at height y on the plane n, centred on s0, in a wall's own frame. */
export const onWall = (s0: number, y: number, n: number) => (s: number, d: number, q: number[]) => { q[0] = s0 + s; q[1] = y - d; q[2] = n; q[3] = 0; q[4] = 0; q[5] = 1; };
/** place() for something round about the local y axis; rad gives its radius at a height. The width is measured at radius R. */
export const onRound = (y: number, R: number, rad: (y: number) => number) => (s: number, d: number, q: number[]) => { const a = -s / R + Math.PI / 4, c = Math.cos(a), k = Math.sin(a), r = rad(y - d); q[0] = c * r; q[1] = y - d; q[2] = k * r; q[3] = c; q[4] = 0; q[5] = k; };
