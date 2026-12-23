// KILNHEART, drawn: flared, high-contrast capitals like chisel cuts. The gold seam replaces the crossbar of the A.
import { crack, type Pt, type Seg, seam } from './seam.ts';

/** A stroke from a to b, half width wa..wb, waisted in the middle and flaring at both ends. */
function limb(all: Path2D[], ax: number, ay: number, bx: number, by: number, wa: number, wb = wa, flare = 1.32, waist = 0.9): void {
  const c = new Path2D(); all.push(c);
  const l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l, ny = (bx - ax) / l, mx = (ax + bx) / 2, my = (ay + by) / 2, wm = (wa + wb) / 2 * waist * 2 - (wa + wb) * flare / 2 / 1;
  const a = wa * flare, b = wb * flare;
  c.moveTo(ax + nx * a, ay + ny * a); c.quadraticCurveTo(mx + nx * wm, my + ny * wm, bx + nx * b, by + ny * b);
  c.lineTo(bx - nx * b, by - ny * b); c.quadraticCurveTo(mx - nx * wm, my - ny * wm, ax - nx * a, ay - ny * a); c.closePath();
}
const S = 15, T = 5.2;   // stem and hairline half widths on a 200-unit cap height
/** Horizontal arm with a beak at its free end. */
function arm(all: Path2D[], x0: number, x1: number, y: number, up: number, down: number, w = T): void {
  const c = new Path2D(); all.push(c); c.moveTo(x0, y - w); c.lineTo(x1 - 16, y - w * 0.9); c.quadraticCurveTo(x1 - 5, y - w, x1 + 1, y - w - up); c.lineTo(x1 + 4, y); c.lineTo(x1 + 1, y + w + down); c.quadraticCurveTo(x1 - 5, y + w, x1 - 16, y + w * 0.9); c.lineTo(x0, y + w); c.closePath();
}
const LETTERS: Record<string, [number, (c: Path2D[]) => void]> = {
  K: [150, c => { limb(c, 22, 0, 22, 200, S); limb(c, 136, 0, 34, 112, T * 1.1, T, 1.6); limb(c, 62, 82, 146, 200, S * 0.95, S * 1.02, 1.12); }],
  I: [44, c => limb(c, 22, 0, 22, 200, S)],
  L: [112, c => { limb(c, 22, 0, 22, 200, S); arm(c, 20, 106, 194, 24, 0); }],
  N: [168, c => { limb(c, 20, 0, 20, 200, T * 1.15, T, 1.7); limb(c, 148, 0, 148, 200, T, T * 1.15, 1.7); limb(c, 21, 6, 147, 194, S * 0.98, S * 0.98, 1.06); }],
  H: [164, c => { limb(c, 22, 0, 22, 200, S); limb(c, 142, 0, 142, 200, S); limb(c, 24, 100, 140, 100, T, T, 1.1); }],
  E: [118, c => { limb(c, 22, 0, 22, 200, S); arm(c, 20, 100, 6, 0, 20); arm(c, 20, 84, 97, 13, 13); arm(c, 20, 108, 194, 24, 0); }],
  A: [172, c => { limb(c, 84, 4, 14, 200, T, T, 1.6); limb(c, 82, -6, 156, 200, S * 0.92, S * 1.02, 1.1); }],
  R: [150, c => {
    limb(c, 22, 0, 22, 200, S);
    const b = new Path2D(); c.push(b); b.moveTo(20, 1); b.lineTo(62, 1); b.bezierCurveTo(108, 1, 128, 24, 128, 54); b.bezierCurveTo(128, 86, 104, 109, 62, 109); b.lineTo(20, 109); b.lineTo(20, 99); b.lineTo(58, 99); b.bezierCurveTo(86, 99, 97, 80, 97, 54); b.bezierCurveTo(97, 29, 86, 11, 58, 11); b.lineTo(20, 11); b.closePath();
    limb(c, 72, 102, 144, 200, S * 0.92, S, 1.12);
  }],
  T: [146, c => { limb(c, 73, 2, 73, 200, S); arm(c, 73, 142, 6, 0, 22); const b = new Path2D(); c.push(b); b.moveTo(73, 0.8); b.lineTo(20, 1.3); b.quadraticCurveTo(9, 1, 3, 0.8); b.lineTo(0, 6); b.lineTo(3, 33.2); b.quadraticCurveTo(9, 11, 20, 10.7); b.lineTo(73, 11.2); b.closePath(); }],
};
const KERN: Record<string, number> = { KI: 14, IL: 24, LN: -4, NH: 22, HE: 24, EA: -2, AR: 10, RT: -4 };
const WORD = 'KILNHEART', PAD = 46;
const spots: number[] = []; let W = PAD;
for (let i = 0; i < WORD.length; i++) { spots.push(W); W += LETTERS[WORD[i]][0] + (KERN[WORD.slice(i, i + 2)] ?? 0); }
/** Size of the drawing in its own units. */
export const WORDMARK = { w: W + PAD, h: 330, top: 64 };

/** Where the word broke, left to right, rising. It passes the A at crossbar height. */
export function breakLine(): Pt[] {
  const y = WORDMARK.top, at = (i: number, f: number) => spots[i] + LETTERS[WORD[i]][0] * f;
  return crack([[4, y + 232], [at(1, 0.5), y + 178], [at(3, 0.5), y + 156], [at(4, 0.6), y + 128], [at(6, 0.1), y + 137], [at(6, 0.92), y + 124], [at(7, 0.7), y + 84], [at(8, 0.6), y + 58], [WORDMARK.w - 6, y - 34]], 23, 0.09, 3);
}
/** Paint the letters, the part below the break slipped a little, as if it was set back by hand. */
export function paintWord(c: CanvasRenderingContext2D, k: number, line: Pt[]): void {
  const all = WORD.split('').map((l, i) => { const q: Path2D[] = []; LETTERS[l][1](q); return { q, x: spots[i] }; });
  for (const low of [0, 1]) {
    c.save(); c.scale(k, k); const m = new Path2D(); const far = low ? WORDMARK.h + 80 : -80;
    line.forEach(([x, y], i) => (i ? m.lineTo(x, y) : m.moveTo(x, y))); m.lineTo(WORDMARK.w, far); m.lineTo(0, far); m.closePath(); c.clip(m);
    if (low) { c.translate(3.4, 2.6); }
    c.translate(0, WORDMARK.top);
    for (const l of all) { c.translate(l.x, 0); for (const q of l.q) c.fill(q); c.translate(-l.x, 0); }
    c.restore();
  }
  c.save(); c.scale(k, k); c.lineWidth = 7; const m = new Path2D(); line.forEach(([x, y], i) => (i ? m.lineTo(x, y) : m.moveTo(x, y)));   // bridge the gap; gold covers it
  for (const l of all) for (const q of l.q) { c.save(); c.translate(l.x, WORDMARK.top); c.clip(q); c.translate(-l.x, -WORDMARK.top); c.stroke(m); c.restore(); }
  c.restore();
}
export function wordSeam(k: number, line: Pt[]): Seg[] {
  return seam(line.map(([x, y]) => [x * k, y * k] as Pt), 5, { width: 5.4 * k, rough: 0, depth: 0, branches: 6, reach: 0.07, taper: 0.55 });
}
