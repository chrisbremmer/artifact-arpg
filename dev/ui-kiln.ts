// Workbench for fired surfaces alone. ?only=tiles|word|rim
import { createKiln, type Spec } from '../src/ui/kiln.ts';
import { boonParts, paint } from '../src/ui/icons.ts';
import { breakLine, paintWord, WORDMARK, wordSeam } from '../src/ui/wordmark.ts';
import { seam } from '../src/ui/seam.ts';
const q = new URLSearchParams(location.search), only = q.get('only') ?? 'tiles', k = +(q.get('k') ?? 1), lx = +(q.get('lx') ?? -0.5), ly = +(q.get('ly') ?? 0.6);
const kiln = createKiln();
const put = (s: Spec) => { const f = kiln.fire(s), c = document.createElement('canvas'); c.width = f.w; c.height = f.h; f.draw(c.getContext('2d')!, { x: lx, y: ly, z: 0.9, reveal: +(q.get('rv') ?? 1), hot: 1 }); document.body.append(c); };
const t0 = performance.now();
const G = (q.get('g')?.split(',') ?? ['oxblood', 'cobalt', 'tenmoku', 'celadon', 'ash', 'lustre', 'raku']) as any[], SL = ['attack', 'special', 'ember', 'dash', 'passive'] as const, R = ['raw', 'glazed', 'gilded'] as const;
if (only === 'tiles') G.forEach((g, i) => put({ kind: 'tile', w: 260 * k, h: 460 * k, scale: k, glaze: g, rarity: R[i % 3], seed: i + 3, foot: 0.52, mask: c => { const b = boonParts(SL[i % 5], g); c.fillStyle = c.strokeStyle = '#fff'; const s = 112 * k; const x = 130 * k - s / 2, y = 78 * k; paint(c, b.base, x, y, s); c.globalCompositeOperation = 'destination-out'; paint(c, b.verb, x, y, s, 3.2); c.globalCompositeOperation = 'source-over'; paint(c, b.verb, x, y, s); },
  segs: i % 3 === 2 ? seam([[-5, 300 * k], [120 * k, 250 * k], [265 * k, 150 * k]], i, { width: 2.6 * k, branches: 3 }) : [] }));
if (only === 'chips') G.forEach((g, i) => put({ kind: 'chip', w: 40 * k, h: 40 * k, scale: k, glaze: g, rarity: R[i % 3], seed: i, mask: c => { c.fillStyle = c.strokeStyle = '#fff'; paint(c, boonParts(SL[i % 5], g).base, 10 * k, 10 * k, 20 * k); } }));
if (only === 'word') { const l = breakLine(); put({ kind: 'letters', w: WORDMARK.w * k, h: WORDMARK.h * k, scale: k, foot: 9, mask: c => { c.fillStyle = c.strokeStyle = '#fff'; paintWord(c, k, l); }, segs: wordSeam(k, l) }); }
if (only === 'rim') { const c = document.createElement('canvas'); c.width = c.height = 240 * k; const x = c.getContext('2d')!; for (let i = 0; i < 12; i++) kiln.fire({ kind: 'sherd', w: c.width, h: c.height, scale: k, arc: [-14, 254, 176, 208], cut: [0.03 + i * 0.126, 0.03 + (i + 1) * 0.126, i] }).draw(x, { x: lx, y: ly, z: 0.9 }); document.body.append(c); }
if (only === 'seam') put({ kind: 'seam', w: 420 * k, h: 700 * k, scale: k, segs: seam([[250 * k, -5], [180 * k, 260 * k], [230 * k, 430 * k], [160 * k, 705 * k]], 4, { width: 5 * k, branches: 7, reach: 0.22 }) });
if (only === 'wall') { const W = innerWidth, H = innerHeight, old = seam([[W * .2, -5], [W * .34, H * .5], [W * .16, H + 5]], 3, { width: 2 * k, depth: 4, branches: 4 }).map(s => ({ ...s, s0: 0, s1: 0 }));
  put({ kind: 'wall', w: W, h: H, scale: k, segs: [...old, ...seam([[W * .62, -5], [W * .5, H * .4], [W * .56, H * .62], [W * .44, H + 5]], 4, { width: 4 * k, depth: 4, branches: 7, reach: 0.3 })] }); }
console.log('fired in', performance.now() - t0);
