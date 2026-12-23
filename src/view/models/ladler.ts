// The ladler: a foundry ladle that walked off on its own tripod, still full. The spout is its beak, two rivets beside it are its eyes,
// and from above you look straight into the melt. Bone-local coordinates, faces +z, its left is +x.
import type { Seg } from './mesher.ts';
import { drips, rgb, set, tint, type Look } from './paint.ts';
import { at, blend, clamp, curve3, cyl, ellipsoid, fbm, lathe, noise, smooth, sphere, torus, tube, union, type P2, type P3, type Sdf } from './sdf.ts';
import { pot } from './fused.ts';

export const LADLER_SEGS: Seg[] = [];
const add = (...s: Seg[]) => { LADLER_SEGS.push(...s); };
const TILE: Look = { body: rgb('#8d87a3'), recess: rgb('#3d3450'), edge: rgb('#d9cfe0'), inside: rgb('#5a2430'), glaze: rgb('#8a2f7a'), thin: rgb('#c07a8a'), pool: rgb('#3c1240'), fire: 1, mottle: 0.22, rough: 0.8 };
const look = (l: Partial<Look>): Look => ({ ...TILE, ...l }), COPPER: Partial<Look> = { body: rgb('#b06a3c'), recess: rgb('#4a2418'), edge: rgb('#f0b27a'), glaze: rgb('#b06a3c'), rough: 0.42 }, OCHRE = rgb('#b8862a'), SOOT = rgb('#241a26');

// ---------- The ladle. Origin on the pivot, just above its middle ----------
{
  const prof: P2[] = [[0.1, -0.4], [0.24, -0.37], [0.35, -0.24], [0.405, -0.05], [0.4, 0.12], [0.415, 0.2], [0.45, 0.235], [0.44, 0.27]], cup = lathe([[0.02, -0.41, 1], ...prof, [0.02, 0.275, 1]] as P2[]);
  // The spout: the rim drawn forward and down into a beak.
  const beak = tube(curve3([[0, 0.12, 0.26], [0, 0.15, 0.42], [0, 0.2, 0.56], [0, 0.19, 0.66]], 5), t => 0.17 - 0.09 * t), groove = tube(curve3([[0, 0.24, 0.2], [0, 0.27, 0.42], [0, 0.3, 0.58], [0, 0.3, 0.74]], 5), t => 0.13 - 0.055 * t);
  const f0 = blend(0.09, cup, beak), body: Sdf = (x, y, z) => { const d = f0(x, y, z); return Math.abs(d) > 0.06 ? d : d + 0.008 * noise(x * 4, y * 4 + 2, z * 4); }, dg = drips(5, 11, 0.24, 0.14);
  const trunnions = [1, -1].map(s => at(cyl(0.085, 0.05, 0.02), [s * 0.43, 0, 0], [0, 0, Math.PI / 2])), brow = [1, -1].map(s => at(ellipsoid(0.09, 0.028, 0.04), [s * 0.2, 0.075, 0.355], [0.2, s * 0.5, s * 0.3]));
  const sock = [1, -1].map(s => at(sphere(s > 0 ? 0.068 : 0.056), [s * 0.185, -0.03, 0.385]));
  add(pot({ name: 'bowl', bone: 'bowl', solid: body, wall: 0.05, cuts: [at(cyl(0.375, 0.09), [0, 0.3, 0]), groove, ...sock], extra: union(...trunnions, ...brow), box: [[-0.52, -0.44, -0.49], [0.52, 0.32, 0.78]], h: 0.0125, tris: 2300, sherds: 6, look: look({ seed: 1, dip: (b, a) => b.y - (0.02 - dg(a)) }),
    after: b => { if (b.skin !== 'outer') return; set(b, SOOT, 0.8 * smooth(-0.2, -0.36, b.y + 0.06 * noise(b.x * 7, 1, b.z * 7))); set(b, OCHRE, 0.9 * smooth(0.21, 0.235, b.y)); } }));
  add({ name: 'eyes', bone: 'bowl', group: 'body', solid: union(at(sphere(0.055), [0.185, -0.03, 0.372]), at(sphere(0.044), [-0.185, -0.03, 0.375])), box: [[-0.25, -0.1, 0.3], [0.26, 0.04, 0.44]], h: 0.0062, tris: 90, cap: 4e-7, paint: b => { set(b, rgb('#ffd9a0')); b.rough = 0.2; b.glaze = 1; b.ao = 1; b.fire = 1; } });
}
// ---------- What it carries: a skin of darker glaze torn open over the heat ----------
{
  const pool: Sdf = blend(0.03, at(cyl(0.355, 0.035, 0.02), [0, 0, 0]), at(ellipsoid(0.09, 0.03, 0.16), [0, 0, 0.36]));
  add({ name: 'melt', bone: 'melt', group: 'body', solid: (x, y, z) => pool(x, y, z) + 0.009 * noise(x * 9, 3, z * 9), box: [[-0.4, -0.06, -0.4], [0.4, 0.06, 0.55]], h: 0.0125, tris: 420, cap: 4e-7, paint: b => { const n = fbm(b.x * 6, 2, b.z * 6, 3), r = Math.hypot(b.x, b.z), skin = Math.max(smooth(-0.1, 0.1, n), smooth(0.24, 0.35, r) * 0.6); set(b, rgb('#8a2c08')); set(b, rgb('#2e0c18'), skin); b.rough = 0.6; b.glaze = 0.3; b.ao = 1; b.fire = clamp(0.85 - skin * 0.7); } });
}
// ---------- The handle it balances with, and the little jar that hangs off the end ----------
{
  const bar = tube(curve3([[0, 0.05, 0.03], [0, 0.04, -0.12], [0, 0.12, -0.32], [0, 0.27, -0.5], [0, 0.38, -0.6], [0, 0.4, -0.68], [0, 0.33, -0.69]], 5), t => 0.046 - 0.016 * t), socket = at(torus(0.05, 0.022), [0, 0.045, -0.06], [Math.PI / 2, 0, 0]);
  add(pot({ name: 'tail', bone: 'tail', solid: blend(0.015, bar, socket), box: [[-0.09, -0.04, -0.76], [0.09, 0.47, 0.09]], h: 0.0085, tris: 260, sherds: 2, look: look({ seed: 3, ...COPPER }), after: b => { set(b, SOOT, 0.8 * smooth(0.02, 0.0, Math.abs(((b.z * 9) % 1 + 1) % 1 - 0.5) - 0.12) * smooth(-0.2, -0.28, b.z) * smooth(-0.5, -0.45, b.z)); } }));
  add(pot({ name: 'bob', bone: 'bob', solid: blend(0.02, lathe([[0.05, -0.36, 1], [0.1, -0.35], [0.135, -0.25], [0.11, -0.13], [0.06, -0.08], [0.075, -0.045], [0.02, -0.04, 1]]), at(torus(0.035, 0.012), [0, -0.025, 0], [Math.PI / 2, 0, 0])), box: [[-0.16, -0.39, -0.16], [0.16, 0.05, 0.16]], h: 0.0085, tris: 230, sherds: 2, look: look({ seed: 4, glaze: rgb('#1f8f5a'), thin: rgb('#b8a24a'), pool: rgb('#0c3a28'), dip: b => b.y + 0.26 + 0.02 * Math.sin(b.x * 40) }) }));
}
// ---------- The fork it swings in, on a turning collar ----------
add(pot({ name: 'yoke', bone: 'yoke', solid: blend(0.035, at(lathe([[0.13, -0.06, 1], [0.15, -0.03], [0.13, 0.03], [0.07, 0.07, 1]]), [0, 0, 0]), ...[1, -1].map(s => blend(0.02, tube(curve3([[0, 0.03, 0], [s * 0.25, 0.04, 0], [s * 0.46, 0.17, 0], [s * 0.525, 0.36, 0], [s * 0.525, 0.5, 0]], 5), t => 0.056 - 0.012 * t), at(cyl(0.088, 0.035, 0.015), [s * 0.525, 0.5, 0], [0, 0, Math.PI / 2])))), box: [[-0.63, -0.08, -0.18], [0.63, 0.62, 0.18]], h: 0.0115, tris: 620, sherds: 3, look: look({ seed: 5, ...COPPER }) }));
// ---------- The tripod: a gland for a hub, long thin shanks, hoofs of slag ----------
add(pot({ name: 'hub', bone: 'hub', solid: blend(0.025, lathe([[0.05, -0.17, 1], [0.12, -0.13], [0.175, -0.02], [0.15, 0.05], [0.1, 0.09, 1]]), ...[[0.15, 0.1], [-0.15, 0.1], [0, -0.17]].map(([x, z]) => at(sphere(0.07), [x!, 0, z!]))), box: [[-0.24, -0.2, -0.26], [0.24, 0.12, 0.2]], h: 0.0105, tris: 330, sherds: 2, look: look({ seed: 6, dip: b => b.y + 0.02 }) }));
for (let i = 0; i < 3; i++) {
  const tone = ['#8d87a3', '#7a7090', '#9c8f9a'][i]!, thigh = blend(0.015, tube(curve3([[0, 0, 0], [0, -0.14, 0.022], [0, -0.3, 0.014], [0, -0.44, 0]], 4), t => 0.058 - 0.014 * t), sphere(0.066)), shin = blend(0.015, tube(curve3([[0, 0, 0], [0, -0.16, -0.014], [0, -0.46, 0]], 5), t => 0.044 - 0.016 * t), at(torus(0.04, 0.018), [0, -0.02, 0]), sphere(0.052));
  add(pot({ name: 'leg' + i, bone: 'leg' + i, solid: thigh, box: [[-0.09, -0.51, -0.09], [0.09, 0.08, 0.1]], h: 0.0078, tris: 110, look: look({ seed: 10 + i, body: rgb(tone), dip: b => b.y + 0.2 }) }));
  add(pot({ name: 'shin' + i, bone: 'shin' + i, solid: shin, box: [[-0.08, -0.51, -0.09], [0.08, 0.07, 0.08]], h: 0.0072, tris: 120, look: look({ seed: 13 + i, ...COPPER }) }));
  add(pot({ name: 'toe' + i, bone: 'toe' + i, solid: blend(0.02, lathe([[0.085, -0.035, 1], [0.08, 0.0], [0.045, 0.04], [0.03, 0.09, 1]]), at(ellipsoid(0.04, 0.025, 0.06), [0, -0.012, 0.06] as P3)), box: [[-0.11, -0.05, -0.11], [0.11, 0.11, 0.14]], h: 0.0072, tris: 110, look: look({ seed: 16 + i, body: rgb('#4a3a4e') }), after: b => tint(b, 0.9) }));
}
