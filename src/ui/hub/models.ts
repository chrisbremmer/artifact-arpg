// The four who live in the Mending Room, sculpted with the same kit as the hero and the enemies. Bake-time only.
import type { Paint, Seg } from '../../view/models/mesher.ts';
import { pot } from '../../view/models/fused.ts';
import { ceramic, drips, goldPaint, iron, rgb, set, tint, wood, type Look } from '../../view/models/paint.ts';
import { goldSeams, line, type Line } from '../../view/models/seam.ts';
import { at, blend, box, clamp, cone, curve3, cut, cyl, ellipsoid, fbm, lathe, mirror, noise, rough, smax, smooth, sphere, tube, union, wrap, type P2, type P3, type Sdf } from '../../view/models/sdf.ts';

const gold = (name: string, bone: string, piece: Seg, lines: Line[]): Seg => ({ name, bone, group: 'gold', order: 0, solid: piece.solid, box: piece.box, h: 0.004, tris: 1, paint: goldPaint, mesh: () => goldSeams(piece, lines) });
/** Sackcloth: coarse weave, dark in the folds. */
const cloth = (col: string, dark = '#0c0908'): Paint => { const c = rgb(col), d = rgb(dark); return b => { const w = noise(b.x * 120, b.y * 120, b.z * 120), big = fbm(b.x * 5, b.y * 5, b.z * 5, 3); set(b, c); tint(b, 1 + 0.3 * big + 0.16 * w); set(b, d, clamp(smooth(0.85, 0.3, b.ao) * 0.85 + smooth(0, -0.4, b.curv) * 0.5)); b.rough = 0.97; b.glaze = 0; b.fire = 0; }; };

// ---------- The Mender: a dark that has hands ----------
export const MENDER_SEGS: Seg[] = [];
{
  const night = cloth('#15121a', '#040406'), fold = (x: number, y: number, z: number) => 0.022 * Math.sin(Math.atan2(x, z) * 9 + 3 * noise(x * 2, y * 1.5, z * 2)) * smooth(1.5, 0.5, y) + 0.012 * noise(x * 7, y * 4, z * 7);
  const robe = blend(0.12, lathe([[0.62, 0, 1], [0.58, 0.3], [0.5, 0.8], [0.44, 1.2], [0.28, 1.46], [0.12, 1.56, 1]], 1.12, 0.84), at(ellipsoid(0.2, 0.16, 0.18), [0.32, 1.34, 0.06]), at(ellipsoid(0.2, 0.16, 0.18), [-0.32, 1.34, 0.06]));
  MENDER_SEGS.push({ name: 'robe', bone: 'body', group: 'body', solid: rough(robe, 0.035, (x, y, z) => fold(x, y, z)), box: [[-0.8, -0.03, -0.62], [0.8, 1.62, 0.62]], h: 0.017, tris: 900, paint: night });
  const cowl = blend(0.06, at(ellipsoid(0.235, 0.27, 0.26), [0, 0.03, -0.03]), at(ellipsoid(0.13, 0.12, 0.2), [0, 0.18, -0.16]), at(ellipsoid(0.3, 0.1, 0.24), [0, -0.19, -0.02]));
  MENDER_SEGS.push({ name: 'cowl', bone: 'hood', group: 'body', solid: rough(cut(cowl, at(ellipsoid(0.165, 0.215, 0.24), [0, -0.01, 0.16], [0.1, 0, 0]), 0.02), 0.02, (x, y, z) => 0.01 * noise(x * 9, y * 5, z * 9)), box: [[-0.36, -0.34, -0.42], [0.36, 0.38, 0.32]], h: 0.012, tris: 620, paint: night });
  const HAND: Look = { body: rgb('#d9b592'), recess: rgb('#7a4a30'), edge: rgb('#e6c8a0'), inside: rgb('#5a2c18'), glaze: rgb('#d9b592'), thin: rgb('#d9b592'), pool: rgb('#7a4a30'), seed: 12, rough: 0.62, mottle: 0.18, speck: 0.15 };
  const skin = ceramic(HAND), hand: Paint = b => {
    skin(b); set(b, rgb('#efe4d0'), 0.55 * smooth(0.05, 0.35, fbm(b.x * 13 + 4, b.y * 13, b.z * 13, 3)));                                                    // dried slip
    const g = smooth(-0.2, -0.255, b.y) * smooth(-0.1, 0.25, noise(b.x * 26, b.y * 26, b.z * 26 + 9)); set(b, rgb('#f0ae45'), g); b.rough = b.rough + (0.3 - b.rough) * g; // gold that never washes off
  };
  for (const s of [1, -1] as const) {
    const n = s > 0 ? 'L' : 'R', m = (f: Sdf) => (s > 0 ? f : mirror(f));
    const sleeve = lathe([[0.03, -0.5, 1], [0.095, -0.49], [0.1, -0.3], [0.12, 0], [0.1, 0.09, 1]]), cuff = lathe([[0.05, -0.33, 1], [0.15, -0.33], [0.155, -0.29], [0.115, -0.1], [0.1, 0.05], [0.06, 0.1, 1]]);
    MENDER_SEGS.push({ name: 'sleeve' + n, bone: 'arm' + n, group: 'body', solid: rough(sleeve, 0.02, (x, y, z) => 0.014 * noise(x * 9, y * 16, z * 9 + s)), box: [[-0.16, -0.54, -0.16], [0.16, 0.13, 0.16]], h: 0.01, tris: 200, paint: night });
    MENDER_SEGS.push({ name: 'cuff' + n, bone: 'fore' + n, group: 'body', solid: rough(cuff, 0.03, (x, y, z) => 0.014 * noise(x * 8, y * 14, z * 8 + s) + 0.012 * Math.sin(Math.atan2(x, z) * 7)), cuts: [at(cyl(0.112, 0.07), [0, -0.34, 0])], box: [[-0.21, -0.38, -0.21], [0.21, 0.14, 0.21]], h: 0.009, tris: 420, paint: night });
    MENDER_SEGS.push({ name: 'wrist' + n, bone: 'fore' + n, group: 'body', solid: at(cone([0, -0.2, 0], [0, -0.45, 0], 0.056, 0.043), [0, 0, 0]), box: [[-0.09, -0.52, -0.09], [0.09, -0.12, 0.09]], h: 0.007, tris: 120, paint: hand });
    // Fingers run along -y and curl towards -z, the palm side. Each is [side, root height, length, thickness, curl at each joint].
    const relaxed = [[0.047, -0.148, 0.128, 0.0162, 0.22, 0.34, 0.26], [0.016, -0.156, 0.142, 0.0168, 0.26, 0.38, 0.3], [-0.016, -0.15, 0.13, 0.016, 0.34, 0.46, 0.34], [-0.045, -0.136, 0.104, 0.0142, 0.42, 0.52, 0.36]] as const;
    const pen = [[0.047, -0.148, 0.128, 0.0162, 0.5, 0.75, 0.25], [0.016, -0.156, 0.142, 0.0168, 0.8, 1.05, 0.5], [-0.016, -0.15, 0.13, 0.016, 1.2, 1.35, 0.7], [-0.045, -0.136, 0.104, 0.0142, 1.3, 1.4, 0.7]] as const;
    const fingers: Sdf[] = [];
    for (const [x, y, l, r, a, b, c] of s > 0 ? relaxed : pen) {
      const p: P3[] = [[x, y, 0.002]]; let t = 0, Y = y, Z = 0.002; for (const [k, turn] of [[0.45, a], [0.31, b], [0.24, c]] as const) { t += turn; Y -= Math.cos(t) * l * k; Z -= Math.sin(t) * l * k; p.push([x * (1 + 0.12 * (p.length / 3)), Y, Z]); }
      fingers.push(blend(0.007, cone(p[0]!, p[1]!, r * 1.1, r), cone(p[1]!, p[2]!, r * 1.05, r * 0.9), cone(p[2]!, p[3]!, r * 0.95, r * 0.72)));
    }
    const palm = blend(0.03, at(box(0.056, 0.05, 0.017, 0.016), [0.001, -0.1, 0]), cone([0, -0.01, 0], [0, -0.06, 0], 0.036, 0.04), at(ellipsoid(0.026, 0.045, 0.026), [0.042, -0.075, -0.018]));
    const thumb = s > 0 ? blend(0.012, cone([0.05, -0.07, -0.014], [0.088, -0.118, -0.03], 0.024, 0.0185), cone([0.088, -0.118, -0.03], [0.094, -0.168, -0.044], 0.0185, 0.0135)) : blend(0.012, cone([0.05, -0.07, -0.014], [0.078, -0.12, -0.052], 0.024, 0.0185), cone([0.078, -0.12, -0.052], [0.056, -0.166, -0.082], 0.0185, 0.0135));
    const tendons: Sdf = (x, y, z) => { let d = 0; if (z > 0) for (const fx of [0.047, 0.016, -0.016, -0.045]) d += 0.0026 * smooth(0.009, 0.002, Math.abs(x - fx * (0.35 + 0.65 * smooth(-0.04, -0.14, y)))) * smooth(-0.03, -0.09, y); return -d; };
    MENDER_SEGS.push({ name: 'hand' + n, bone: 'hand' + n, group: 'body', solid: m(rough(blend(0.011, palm, thumb, union(...fingers)), 0.004, tendons)), box: [[-0.12, -0.32, -0.19], [0.12, 0.045, 0.06]], h: 0.0036, tris: 1500, paint: hand });
  }
  // The brush: a long lacquered stick, a ferrule, and a tip that holds more gold than it should.
  MENDER_SEGS.push({ name: 'stick', bone: 'brush', group: 'body', solid: lathe([[0.004, -0.06, 1], [0.0105, -0.05], [0.0115, 0.08], [0.008, 0.26], [0.0035, 0.34, 1]]), box: [[-0.03, -0.08, -0.03], [0.03, 0.37, 0.03]], h: 0.0032, tris: 130, paint: wood });
  MENDER_SEGS.push({ name: 'ferrule', bone: 'brush', group: 'gold', order: 0, solid: lathe([[0.006, -0.098, 1], [0.0145, -0.094], [0.0125, -0.05], [0.007, -0.044, 1]]), box: [[-0.03, -0.12, -0.03], [0.03, -0.02, 0.03]], h: 0.0032, tris: 90, paint: goldPaint });
  MENDER_SEGS.push({ name: 'tip', bone: 'brush', group: 'body', solid: lathe([[0.001, -0.185, 1], [0.006, -0.165], [0.0165, -0.125], [0.0125, -0.095], [0.004, -0.088, 1]]), box: [[-0.03, -0.2, -0.03], [0.03, -0.07, 0.03]], h: 0.0032, tris: 110, paint: b => { set(b, rgb('#ffb040')); b.rough = 0.25; b.glaze = 1; b.ao = 1; b.fire = 0.95 * smooth(-0.09, -0.14, b.y); } });
}

// ---------- Pip: a teapot with opinions ----------
export const PIP_SEGS: Seg[] = [];
{
  const WARE: Look = { body: rgb('#c08a62'), recess: rgb('#5c3826'), edge: rgb('#ecd3ae'), inside: rgb('#4a2415'), glaze: rgb('#e9dfc9'), thin: rgb('#c99a68'), pool: rgb('#a8987c'), fire: 0.9, seed: 21, mottle: 0.1, breaks: 0.4, rough: 0.7 };
  const belly = lathe([[0.06, -0.205, 1], [0.13, -0.2], [0.145, -0.185], [0.2, -0.14], [0.258, -0.03], [0.24, 0.09], [0.17, 0.165], [0.128, 0.18], [0.13, 0.2], [0.118, 0.206, 1]] as P2[]);
  const spout = blend(0.02, tube(curve3([[0, -0.07, 0.19], [0, -0.05, 0.3], [0, 0.03, 0.365], [0, 0.13, 0.4], [0, 0.17, 0.44]], 6), t => 0.066 - 0.038 * t + 0.012 * smooth(0.85, 1, t)), at(ellipsoid(0.09, 0.09, 0.06), [0, -0.07, 0.2]));
  const loop = tube(curve3([[0, 0.12, -0.18], [0, 0.17, -0.3], [0, 0.08, -0.405], [0, -0.05, -0.37], [0, -0.11, -0.2]], 6), t => 0.031 - 0.008 * Math.sin(t * Math.PI));
  const eye = (s: number) => at(ellipsoid(0.034, 0.042, 0.12), [0.098 * s, 0.062, 0.2], [0.2, 0.45 * s, 0]), dj = drips(8, 7, 0.07, 0.2), BLUE = rgb('#2a4f94'), DEEP = rgb('#16295c');
  const body = pot({
    name: 'pot', bone: 'body', solid: belly, wall: 0.02, extra: blend(0.02, cut(spout, at(sphere(0.026), [0, 0.185, 0.452]), 0.004), loop),
    // Open at the top, two holes to look out of, and the chip Pip does not discuss.
    cuts: [at(cyl(0.108, 0.06), [0, 0.2, 0]), eye(1), eye(-1), wrap([[0.95, 0.23], [1.15, 0.13], [1.45, 0.1], [1.7, 0.16], [1.85, 0.23]], 0.15, 0.05, 0.3, 5, 0.006, 0.025)],
    box: [[-0.29, -0.23, -0.46], [0.29, 0.24, 0.5]], h: 0.0062, tris: 2300, look: { ...WARE, dip: (b, a) => b.y + 0.105 + dj(a) },
    after: b => { // brushed blue, by someone in a hurry: a band, and a branch that wanders round the belly
      if (b.skin !== 'outer' || b.y < -0.1) return; const a = Math.atan2(b.x, b.z), r = Math.hypot(b.x, b.z), on = r < 0.275 ? 1 : 0, w = 0.004 * noise(a * 6, 1, 2);
      const band = smooth(0.0085, 0.005, Math.abs(b.y - 0.133 + w)) + 0.7 * smooth(0.005, 0.002, Math.abs(b.y - 0.112 + w)); let leaf = 0; const mid = -0.005 + 0.032 * Math.sin(a * 4 + 1);
      leaf = smooth(0.0055, 0.003, Math.abs(b.y - mid)); for (let i = 0; i < 14; i++) { const q = i / 14 * 6.2832, u = (a - q - Math.round((a - q) / 6.2832) * 6.2832) * 0.25, v = b.y - (-0.005 + 0.032 * Math.sin(q * 4 + 1)) - (i % 2 ? 0.03 : -0.03), c = Math.cos(i), k = Math.sin(i), U = u * c + v * k, V = v * c - u * k; leaf = Math.max(leaf, smooth(1.15, 0.85, Math.hypot(U / 0.027, V / 0.012))); }
      const front = smooth(0.5, 0.85, Math.abs(a)); const k = clamp(band + leaf * front) * on; set(b, BLUE, k); set(b, DEEP, k * smooth(0.1, 0.5, noise(b.x * 40, b.y * 40, b.z * 40))); if (r > 0.3 && b.z > 0.3 && b.y > 0.13) set(b, BLUE, 0.9);
    },
  });
  PIP_SEGS.push(body, gold('goldPip', 'body', body, [line(belly, [[-0.05, -0.13, 0.17], [-0.1, -0.06, 0.22], [-0.15, 0.0, 0.2], [-0.2, 0.03, 0.12], [-0.23, 0.08, 0.04]], 0.006, 0.006, 3), line(belly, [[-0.15, 0.0, 0.2], [-0.16, 0.06, 0.16], [-0.12, 0.12, 0.13]], 0.005, 0.005, 4)]));
  const top = lathe([[0.1, -0.02, 1], [0.118, -0.012], [0.137, 0.004], [0.13, 0.02], [0.085, 0.05], [0.036, 0.062], [0.024, 0.075], [0.043, 0.1], [0.038, 0.122], [0.012, 0.13, 1]] as P2[]);
  PIP_SEGS.push(pot({ name: 'lid', bone: 'lid', pos: [0, 0.018, 0.125], solid: top, wall: 0.014, cuts: [at(cyl(0.1, 0.03), [0, -0.03, 0])], box: [[-0.15, -0.03, -0.15], [0.15, 0.14, 0.15]], h: 0.005, tris: 520, look: { ...WARE, seed: 24, dip: b => 0.2 - Math.hypot(b.x, b.z) }, after: b => { const r = Math.hypot(b.x, b.z); if (b.skin === 'outer') set(b, BLUE, clamp(smooth(0.007, 0.004, Math.abs(r - 0.112)) + smooth(0.098, 0.104, b.y))); } }));
  for (const n of ['L', 'R']) {
    const k = n === 'L' ? 1 : 0.94, raw: Look = { ...WARE, seed: n === 'L' ? 31 : 34, body: rgb(n === 'L' ? '#b67d58' : '#94614a'), dip: undefined, fire: 0 };
    PIP_SEGS.push(pot({ name: 'leg' + n, bone: 'leg' + n, solid: blend(0.012, sphere(0.043), cone([0, 0, 0], [0, -0.15, 0], 0.036 * k, 0.027 * k)), box: [[-0.06, -0.19, -0.06], [0.06, 0.06, 0.06]], h: 0.005, tris: 110, look: raw }));
    PIP_SEGS.push(pot({ name: 'shin' + n, bone: 'shin' + n, solid: blend(0.01, sphere(0.034), lathe([[0.018, -0.15, 1], [0.03, -0.14], [0.033, -0.12], [0.022, -0.1], [0.028, -0.04], [0.024, 0, 1]])), box: [[-0.05, -0.17, -0.05], [0.05, 0.05, 0.05]], h: 0.0045, tris: 110, look: raw }));
    PIP_SEGS.push(pot({ name: 'foot' + n, bone: 'foot' + n, solid: blend(0.02, at(ellipsoid(0.05, 0.034, 0.075), [0, -0.012, 0.028]), sphere(0.03)), cuts: [at(box(0.2, 0.03, 0.2), [0, -0.07, 0])], box: [[-0.07, -0.06, -0.07], [0.07, 0.05, 0.13]], h: 0.005, tris: 110, look: raw }));
  }
}

// ---------- Old Grog: a pickling crock in a sack, who will buy what is left of you ----------
export const GROG_SEGS: Seg[] = [];
{
  const SALT: Look = { body: rgb('#8a6248'), recess: rgb('#3a241a'), edge: rgb('#d8aa7e'), inside: rgb('#3c2016'), glaze: rgb('#6a3d22'), thin: rgb('#b87a44'), pool: rgb('#2a140c'), fire: 1, seed: 41, mottle: 0.3, breaks: 0.7, rough: 0.72 };
  const crock0 = lathe([[0.3, 0, 1], [0.4, 0.01], [0.43, 0.05], [0.52, 0.28], [0.56, 0.55], [0.52, 0.82], [0.42, 0.95], [0.4, 0.985], [0.435, 1.01], [0.44, 1.045], [0.4, 1.06, 1]] as P2[]);
  const crock: Sdf = (x, y, z) => { const d = crock0(x, y, z); return Math.abs(d) > 0.06 ? d : d + 0.013 * noise(x * 3, y * 3, z * 3 + 5) + 0.009 * smooth(0.014, 0.004, Math.abs(y - 0.79)) - 0.008 * smooth(0.02, 0.006, Math.abs(y - 0.86)); };
  // Eyes like two coin slots under a heavy brow, and a mouth that has haggled itself crooked.
  const slot = (s: number) => at(ellipsoid(0.07, 0.027, 0.2), [0.165 * s, 0.76, 0.46], [0, 0.35 * s, -0.2 * s]), dg = drips(14, 9, 0.2, 0.16);
  GROG_SEGS.push(pot({
    name: 'crock', bone: 'body', solid: crock, wall: 0.045, extra: blend(0.03, at(ellipsoid(0.13, 0.034, 0.06), [0.165, 0.825, 0.47], [0.1, 0.3, -0.26]), at(ellipsoid(0.13, 0.034, 0.06), [-0.165, 0.825, 0.47], [0.1, -0.3, 0.16])),
    cuts: [at(cyl(0.365, 0.2), [0, 1.08, 0]), slot(1), slot(-1), wrap([[-0.32, 0.63], [-0.18, 0.6], [0.02, 0.615], [0.2, 0.585], [0.36, 0.63], [0.2, 0.555], [0.0, 0.575], [-0.2, 0.565]], 0.55, 0.3, 0.9, 7, 0.004, 0.04)],
    box: [[-0.6, -0.02, -0.6], [0.6, 1.08, 0.62]], h: 0.011, tris: 2600, look: { ...SALT, dip: (b, a) => b.y - (0.42 - dg(a)) },
  }));
  const flat = lathe([[0.4, -0.01, 1], [0.47, 0.0], [0.485, 0.03], [0.46, 0.055], [0.3, 0.085], [0.12, 0.1], [0.085, 0.115], [0.1, 0.16], [0.07, 0.185], [0.02, 0.19, 1]] as P2[]);
  GROG_SEGS.push(pot({ name: 'cap', bone: 'lid', pos: [0, 0, 0.3], solid: flat, wall: 0.035, cuts: [at(cyl(0.39, 0.03), [0, -0.025, 0]), wrap([[0.5, -0.05], [0.62, 0.07], [0.95, 0.08], [1.05, -0.05]], 0.47, 0.34, 0.8, 9, 0.01, 0.05)], box: [[-0.51, -0.03, -0.51], [0.51, 0.21, 0.51]], h: 0.0095, tris: 700, look: { ...SALT, seed: 44, dip: b => 0.33 - Math.hypot(b.x, b.z) + 0.03 * Math.sin(Math.atan2(b.x, b.z) * 6) } }));
  // The sack: gathered round the shoulders, tied with cord, slipping off the front so the face shows.
  const wrapR = (a: number) => 0.6 + 0.022 * Math.sin(a * 11) + 0.018 * Math.sin(a * 7 + 1), sack0: Sdf = (x, y, z) => {
    const a = Math.atan2(x, z), r = Math.hypot(x, z), top = 0.16 - 0.27 * smooth(1.25, 0.35, Math.abs(a)), bottom = -0.5 + 0.03 * Math.sin(a * 5), R = wrapR(a) + 0.06 * smooth(-0.1, -0.5, y) - 0.03 * smooth(0.0, 0.14, y); return smax(Math.abs(r - R) - 0.026, smax(y - top, bottom - y, 0.02), 0.03) * 0.8;
  };
  GROG_SEGS.push({ name: 'sack', bone: 'sack', group: 'body', solid: rough(sack0, 0.015, (x, y, z) => 0.012 * noise(x * 11, y * 8, z * 11)), box: [[-0.74, -0.58, -0.74], [0.74, 0.22, 0.74]], h: 0.0125, tris: 1500, cap: 2e-6, paint: cloth('#7c6444', '#241810') });
  GROG_SEGS.push({ name: 'cord', bone: 'sack', group: 'body', solid: tube(Array.from({ length: 41 }, (_, i): P3 => { const a = i / 40 * 6.2832; return [Math.sin(a) * (wrapR(a) + 0.028), -0.14 + 0.015 * Math.sin(a * 3) - 0.07 * smooth(1.1, 0, Math.min(a, 6.2832 - a)), Math.cos(a) * (wrapR(a) + 0.028)]; }), 0.018), box: [[-0.7, -0.27, -0.7], [0.7, -0.07, 0.7]], h: 0.009, tris: 420, cap: 2e-6, paint: cloth('#b89a68', '#3a2a18') });
  for (const n of ['L', 'R']) {
    const s = n === 'L' ? 1 : -1, l: Look = { ...SALT, seed: 50 + s, fire: 0, body: rgb(s > 0 ? '#9c6a4a' : '#6e5648') };
    GROG_SEGS.push(pot({ name: 'arm' + n, bone: 'arm' + n, solid: blend(0.02, sphere(0.085), lathe([[0.05, -0.31, 1], [0.062, -0.29], [0.075, -0.18], [0.088, -0.08], [0.06, 0, 1]])), box: [[-0.12, -0.34, -0.12], [0.12, 0.11, 0.12]], h: 0.008, tris: 170, look: { ...l, dip: s > 0 ? b => b.y + 0.14 : undefined } }));
    GROG_SEGS.push(pot({ name: 'fore' + n, bone: 'fore' + n, solid: blend(0.02, sphere(0.07), lathe([[0.05, -0.32, 1], [0.068, -0.3], [0.07, -0.27], [0.05, -0.23], [0.075, -0.1], [0.06, -0.02, 1]])), box: [[-0.1, -0.35, -0.1], [0.1, 0.09, 0.1]], h: 0.0075, tris: 170, look: { ...l, dip: s > 0 ? undefined : b => -b.y - 0.06 } }));
    const fist = blend(0.018, at(ellipsoid(0.082, 0.075, 0.085), [0, -0.05, 0]), ...[0.052, 0.018, -0.018, -0.052].map(z => cone([0.055 * s, -0.045, z], [-0.02 * s, -0.115, z], 0.028, 0.025)), cone([0.02 * s, -0.02, 0.07], [-0.05 * s, -0.07, 0.085], 0.028, 0.022));
    GROG_SEGS.push(pot({ name: 'fist' + n, bone: 'fist' + n, solid: fist, box: [[-0.12, -0.16, -0.12], [0.12, 0.05, 0.13]], h: 0.0065, tris: 420, look: l }));
  }
  GROG_SEGS.push({ name: 'pestle', bone: 'pestle', group: 'body', solid: lathe([[0.02, -0.34, 1], [0.06, -0.33], [0.066, -0.27], [0.03, -0.2], [0.024, 0.02], [0.03, 0.14], [0.012, 0.16, 1]]), box: [[-0.09, -0.36, -0.09], [0.09, 0.19, 0.09]], h: 0.0065, tris: 200, paint: iron });
}

// ---------- The Urn of Voices: every hole is someone who had one more thing to say ----------
export const URN_SEGS: Seg[] = [];
{
  const SLATE: Look = { body: rgb('#7e6a5e'), recess: rgb('#2c2220'), edge: rgb('#d9c2a0'), inside: rgb('#46382e'), glaze: rgb('#35324a'), thin: rgb('#94805e'), pool: rgb('#14121f'), fire: 1, seed: 61, mottle: 0.2, breaks: 0.6, rough: 0.7 };
  const urn0 = lathe([[0.2, 0, 1], [0.27, 0.01], [0.28, 0.05], [0.2, 0.12], [0.18, 0.18], [0.27, 0.36], [0.42, 0.72], [0.49, 1.02], [0.42, 1.28], [0.24, 1.42], [0.2, 1.5], [0.24, 1.58], [0.29, 1.61], [0.27, 1.63, 1]] as P2[]);
  const urn: Sdf = (x, y, z) => { const d = urn0(x, y, z); return Math.abs(d) > 0.06 ? d : d - 0.008 * smooth(0.016, 0.005, Math.abs(y - 1.31)) - 0.008 * smooth(0.016, 0.005, Math.abs(y - 0.55)) + 0.008 * noise(x * 4, y * 4, z * 4); };
  // Mouths: round, slit, laughing, shouting. Bigger ones face the room.
  const mouths: Sdf[] = [[0, 1.02, 0.085, 0.05, 0.1], [0.62, 0.9, 0.05, 0.062, -0.2], [-0.58, 1.1, 0.07, 0.03, 0.25], [-0.42, 0.8, 0.045, 0.045, 0], [0.3, 0.72, 0.062, 0.024, 0.3], [0.45, 1.17, 0.045, 0.034, 0.1], [-0.1, 1.24, 0.05, 0.018, -0.15], [1.2, 1.05, 0.07, 0.045, 0.1], [-1.15, 0.92, 0.055, 0.06, 0], [-1.0, 1.2, 0.05, 0.025, 0.3], [1.15, 0.78, 0.05, 0.028, -0.3], [-0.85, 0.66, 0.05, 0.026, 0.2], [0.02, 0.56, 0.036, 0.036, 0], [1.8, 0.95, 0.07, 0.05, 0], [-1.75, 1.05, 0.07, 0.04, 0.2], [2.5, 0.9, 0.07, 0.05, 0], [-2.4, 0.85, 0.06, 0.05, 0]].map(([a, y, w, h, t]) => at(at(ellipsoid(w!, h!, 0.2), [0, 0, 0.46], [0, 0, t!]), [0, y!, 0], [0, a!, 0]));
  const ear = (s: number) => tube(curve3([[0.36 * s, 1.3, 0], [0.5 * s, 1.42, 0], [0.46 * s, 1.6, 0], [0.3 * s, 1.56, 0], [0.23 * s, 1.5, 0]], 6), t => 0.036 - 0.01 * Math.sin(t * Math.PI)), du = drips(33, 8, 0.24, 0.14);
  const body = pot({ name: 'urn', bone: 'body', solid: urn, wall: 0.036, extra: union(ear(1), ear(-1)), cuts: [at(cyl(0.165, 0.2), [0, 1.62, 0]), ...mouths], box: [[-0.58, -0.02, -0.53], [0.58, 1.68, 0.53]], h: 0.0105, tris: 4200, look: { ...SLATE, dip: (b, a) => b.y - (0.62 - du(a)) } });
  URN_SEGS.push(body, gold('goldUrn', 'body', body, [line(urn, [[0.18, 0.4, 0.2], [0.14, 0.52, 0.3], [0.2, 0.62, 0.33], [0.14, 0.8, 0.42], [0.2, 0.96, 0.43], [0.16, 1.12, 0.42]], 0.008, 0.008, 7), line(urn, [[0.2, 0.62, 0.33], [0.3, 0.68, 0.27], [0.36, 0.8, 0.22]], 0.0065, 0.007, 8), line(urn, [[-0.2, 1.36, 0.2], [-0.26, 1.24, 0.32], [-0.2, 1.17, 0.4], [-0.3, 1.0, 0.36]], 0.0075, 0.008, 9)]));
  URN_SEGS.push(pot({ name: 'stopper', bone: 'lid', solid: lathe([[0.13, -0.05, 1], [0.16, -0.03], [0.17, 0.01], [0.25, 0.02], [0.26, 0.045], [0.18, 0.09], [0.07, 0.14], [0.045, 0.18], [0.075, 0.23], [0.06, 0.28], [0.015, 0.3, 1]] as P2[]), box: [[-0.29, -0.07, -0.29], [0.29, 0.32, 0.29]], h: 0.008, tris: 460, look: { ...SLATE, seed: 66, dip: b => b.y + 0.2 } }));
}
