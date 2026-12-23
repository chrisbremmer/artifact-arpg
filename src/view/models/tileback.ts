// The tileback: something low and patient that crept under a fallen roof and wore it home. Barrel tiles in three rows over a body of
// raw clay; the clay under them is soft and lit from within, so a stripped one looks as tender as it is.
import type { Paint, Seg } from './mesher.ts';
import { rgb, set, tint, type Look, type RGB } from './paint.ts';
import { at, blend, box, cone, cyl, ellipsoid, fbm, inter, noise, plane, smooth, sphere, union, wrap, type P2, type P3, type Sdf } from './sdf.ts';
import { pot, shard, shardPaint, type Shard } from './fused.ts';

export const TILEBACK_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { TILEBACK_SEGS.push(...s); };
const CLAY: Look = { body: rgb('#8a5743'), recess: rgb('#43241a'), edge: rgb('#e6b286'), inside: rgb('#5a2614'), glaze: rgb('#3f5570'), thin: rgb('#b39a70'), pool: rgb('#182436'), fire: 0, mottle: 0.3, rough: 0.8 };

/** Raw clay hide: dark, damp in the folds, with hot seams where it has dried and split. */
const hide: Paint = b => { const n = fbm(b.x * 6, b.y * 6, b.z * 6, 3), split = smooth(0.06, 0.015, Math.abs(noise(b.x * 7 + 3, b.y * 7, b.z * 7))) * smooth(-0.02, 0.12, b.y); set(b, rgb('#5d4a41')); tint(b, 1 + 0.6 * n); set(b, rgb('#2c211e'), smooth(0.8, 0.3, b.ao) * 0.7); set(b, rgb('#8d7464'), smooth(0.15, 0.6, b.curv) * 0.6); set(b, rgb('#ff9a50'), split * 0.8); b.rough = 0.42; b.glaze = 0.45; b.fire = split * 0.9; };
const rump: Sdf = (x, y, z) => 0.016 * noise(x * 6, y * 6, z * 6) + 0.012 * Math.sin(z * 22) * smooth(0.0, 0.2, y);
const trunk = blend(0.12, at(ellipsoid(0.47, 0.3, 0.6), [0, 0.02, -0.06]), at(ellipsoid(0.36, 0.26, 0.3), [0, 0.02, 0.4]), at(ellipsoid(0.3, 0.22, 0.26), [0, 0, -0.58])), hips = union(...[[0.36, 0.36], [0.36, -0.4], [-0.36, 0.36], [-0.36, -0.4]].map(([x, z]) => at(sphere(0.13), [x!, -0.07, z!])));
add({ name: 'body', bone: 'body', group: 'body', solid: (x, y, z) => { const d = Math.max(blend(0.06, trunk, hips)(x, y, z), -y - 0.2); return Math.abs(d) > 0.08 ? d : d + rump(x, y, z); }, box: [[-0.56, -0.24, -0.88], [0.56, 0.38, 0.74]], h: 0.018, tris: 1300, cap: 3e-6, sherds: 4, paint: hide });

// ---------- Head: two halves of a ridge tile, one for each jaw ----------
{
  const snout: Sdf = blend(0.05, at(ellipsoid(0.23, 0.17, 0.2), [0, 0.02, 0.02]), at(ellipsoid(0.17, 0.12, 0.26), [0, 0.0, 0.2])), brow = (s: number) => at(ellipsoid(0.085, 0.05, 0.1), [0.13 * s, 0.13, 0.13], [0.2, 0.3 * s, -0.4 * s]), eye = (s: number) => at(ellipsoid(0.04, 0.034, 0.05), [0.165 * s, 0.085, 0.2]), mouth = at(plane([0, 1, 0.12], 0), [0, -0.02, 0]);
  const horn = cone([0, 0.1, 0.38], [0, 0.29, 0.5], 0.075, 0.03);
  add(pot({ name: 'head', bone: 'head', solid: blend(0.03, snout, brow(1), brow(-1), horn), cuts: [mouth, eye(1), eye(-1), at(ellipsoid(0.13, 0.05, 0.24), [0, -0.03, 0.22])], box: [[-0.27, -0.08, -0.22], [0.27, 0.35, 0.56]], h: 0.0105, tris: 900, cap: 1.2e-6, sherds: 2, look: { ...CLAY, seed: 1, body: rgb('#b98a68'), glaze: rgb('#a9946c'), thin: rgb('#b07a50'), pool: rgb('#6b5638'), dip: b => b.y - 0.06 + 0.02 * Math.sin(b.x * 14) } }));
  add({ name: 'eyes', bone: 'head', group: 'body', solid: union(...[1, -1].map(s => at(sphere(0.031), [0.15 * s, 0.085, 0.185]))), box: [[-0.2, 0.04, 0.14], [0.2, 0.13, 0.23]], h: 0.0055, tris: 90, cap: 6e-7, paint: b => { set(b, rgb('#ffb060')); b.rough = 0.2; b.glaze = 1; b.ao = 1; b.fire = 1; } });
  const teeth: Shard[] = [[-0.12, 0.3, 0.08], [-0.05, 0.41, 0.1], [0.05, 0.41, 0.075], [0.12, 0.31, 0.1]].map(([x, z, l], i) => ({ pos: [x!, 0.05, z!] as P3, rot: [0, x! * 4, 0] as P3, pts: [[-0.032, -0.03], [0.032, -0.03], [0.012, l!], [-0.006, l! * 1.05]] as P2[], R: 0.4, t: 0.014, face: rgb('#e2d3b8'), back: rgb('#b99a7c'), seed: 70 + i }));
  const chin: Sdf = blend(0.04, at(ellipsoid(0.19, 0.1, 0.17), [0, 0, 0.04]), at(ellipsoid(0.155, 0.075, 0.25), [0, 0.01, 0.2]));
  add(pot({ name: 'jaw', bone: 'jaw', solid: chin, cuts: [at(plane([0, -1, -0.1], -0.015), [0, 0, 0]), at(ellipsoid(0.11, 0.05, 0.2), [0, 0.04, 0.2])], box: [[-0.22, -0.12, -0.16], [0.22, 0.06, 0.48]], h: 0.0095, tris: 330, cap: 1.2e-6, look: { ...CLAY, seed: 2, body: rgb('#9a6a50') } }));
  add({ name: 'teeth', bone: 'jaw', group: 'body', solid: union(...teeth.map(shard)), box: [[-0.18, 0.0, 0.24], [0.18, 0.19, 0.47]], h: 0.006, tris: 130, cap: 6e-7, paint: shardPaint(teeth) });
}

// ---------- Ten tiles ----------
{
  const SLATE: RGB[] = [rgb('#3f5570'), rgb('#b39a70'), rgb('#182436')], MOSS: RGB[] = [rgb('#5d6b3c'), rgb('#b8a05c'), rgb('#28331c')], BONE: RGB[] = [rgb('#b8a684'), rgb('#a8784c'), rgb('#7a6a50')], RAW: RGB[] = [rgb('#6a3626'), rgb('#b47c5a'), rgb('#32160f')], tone = [SLATE, SLATE, RAW, RAW, MOSS, SLATE, SLATE, RAW, BONE, MOSS];
  for (let i = 0; i < 10; i++) {
    const mid = i < 3, R = mid ? 0.21 : 0.185, L = mid ? 0.24 : 0.23, T = 0.026, c = tone[i]!; // a barrel tile: half a pipe, wider at the lower (rear) end, with a raised lip
    const pipe: Sdf = (x, y, z) => { const r = Math.hypot(x, (y + R * 0.62) * 1.05), w = R * (1 - 0.14 * z / L) + 0.016 * smooth(-L + 0.075, -L + 0.045, z); return Math.max(Math.abs(r - w) - T, Math.abs(z) - L, -y - R * 0.62); };
    add(pot({ name: 't' + i, bone: 't' + i, solid: (x, y, z) => { const d = pipe(x, y, z); return d > 0.05 ? d : d + 0.006 * noise(x * 8 + i, y * 8, z * 8); }, cuts: i % 3 === 0 ? [at(sphere(0.085), [R * 0.9, 0, -L])] : i % 3 === 1 ? [at(box(0.09, 0.2, 0.05), [-R * 0.7, 0, L], [0, 0.6, 0])] : [], box: [[-R - 0.05, -R * 0.7, -L - 0.02], [R + 0.05, R * 0.45 + 0.06, L + 0.02]], h: 0.0105, tris: 260, cap: 1.2e-6, look: { ...CLAY, seed: 20 + i, glaze: c[0]!, thin: c[1]!, pool: c[2]!, dip: b => 0.075 - b.z + 0.022 * Math.sin(b.x * 15 + i) } }));
  }
}
// ---------- Tail: a row of finials ----------
add(pot({ name: 'tail', bone: 'tail', solid: blend(0.02, cone([0, 0, 0.06], [0, 0.0, -0.18], 0.13, 0.09), at(sphere(0.095), [0, 0.02, -0.24]), at(sphere(0.07), [0, 0.06, -0.36]), cone([0, 0.09, -0.4], [0, 0.18, -0.48], 0.05, 0.02)), box: [[-0.16, -0.15, -0.53], [0.16, 0.23, 0.21]], h: 0.0105, tris: 280, cap: 1.2e-6, look: { ...CLAY, seed: 40, dip: b => -b.z - 0.17 + 0.02 * Math.sin(b.x * 40) } }));
// ---------- Legs: chimney pots ----------
for (const [i, n] of ['A', 'B', 'C', 'D'].entries()) {
  add({ name: 'leg' + n, bone: 'leg' + n, group: 'body', solid: blend(0.03, sphere(0.13), cone([0, -0.02, 0], [0, -0.2, 0.01], 0.12, 0.1)), box: [[-0.16, -0.33, -0.16], [0.16, 0.16, 0.16]], h: 0.0115, tris: 120, cap: 2e-6, paint: hide });
  add(pot({ name: 'foot' + n, bone: 'foot' + n, solid: union(blend(0.012, at(cyl(0.105, 0.105, 0.02), [0, -0.09, 0.01]), at(cyl(0.13, 0.026, 0.018), [0, -0.175, 0.015])), at(cyl(0.12, 0.02, 0.014), [0, -0.005, 0.01])), cuts: [wrap([[i, -0.12], [i + 0.4, -0.08], [i + 0.8, -0.14], [i + 0.6, -0.25], [i, -0.25]], 0.13, 0.08, 0.4, 3 + i, 0.008, 0.04)], box: [[-0.16, -0.21, -0.15], [0.16, 0.03, 0.18]], h: 0.009, tris: 170, cap: 1.2e-6, look: { ...CLAY, seed: 30 + i, body: rgb(['#a2593c', '#7a6354', '#94604a', '#b07a58'][i]!) } }));
}
void inter;
