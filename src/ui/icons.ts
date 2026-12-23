// Drawn icons on a 64 grid. Each part is [path, stroke width]; width 0 means filled. Used as SVG and, through Path2D, as carving in glaze.
import type { BoonOffer, GlazeId } from '../sim/types.ts';
export type Part = readonly [string, number];
type Slot = BoonOffer['slot'];

export const SLOT: Record<Slot, Part[]> = {
  attack: [['M12 41C10 21 29 4 61 2C54 8 50 12 47 18L41 17L39 25L33 25L32 33L27 35L26 44Z', 0], ['M8 38C14 41 21 46 27 52', 3.8], ['M16 46L7 58', 5.2]],
  special: [['M5 7C34 2 63 26 58 57C51 33 33 17 5 7Z', 0], ['M7 23C24 25 38 36 42 53', 3.8], ['M8 39C17 40 24 46 27 55', 3.2]],
  ember: [['M31 3C34 15 48 22 48 38C48 51 39 59 28 59C16 59 8 50 8 39C8 29 15 25 18 15C22 19 23 23 23 27C28 21 32 13 31 3ZM28 31C27 39 19 40 19 47C19 52 23 55 28 55C33 55 37 52 37 46C37 40 31 38 28 31Z', 0]],
  dash: [['M59 12C46 10 37 14 31 22C38 20 42 22 44 27C50 26 57 21 59 12Z', 0], ['M36 28C26 31 14 31 4 27', 3.2], ['M39 34C29 40 17 42 7 40', 2.8], ['M27 47C22 50 17 51 12 51', 2.4]],
  passive: [['M17 4H41L38 13C38 18 50 23 50 37C50 48 43 56 38 60H20C15 56 8 48 8 37C8 23 20 18 20 13ZM24 28C19 31 16 37 18 44C22 40 25 34 24 28Z', 0]],
};
/** The glaze's verb, drawn small in the lower right of the slot icon. */
export const VERB: Record<GlazeId, Part[]> = {
  oxblood: [['M50 35C52 41 59 44 59 52C59 58 55 62 49 62C43 62 39 58 39 53C39 48 43 46 44 41C46 43 47 45 47 47C49 44 51 40 50 35Z', 0]],
  cobalt: [['M54 34L41 49H49L43 63L61 45H52L57 34Z', 0]],
  tenmoku: [['M46 36H54V41H58L63 61H37L42 41H46Z', 0]],
  celadon: [['M50 36V62M39 42L61 57M61 41L40 58', 2.8], ['M50 43L57 49L50 56L43 49Z', 0]],
  ash: [['M38 46C44 40 49 50 55 44C58 41 61 41 63 43', 2.8], ['M38 56C44 50 49 60 55 54C58 51 61 51 63 53', 2.8]],
  lustre: [['M50 35L53 45L63 49L53 53L50 63L47 53L37 49L47 45Z', 0]],
  raku: [['M50 34L53 42L61 39L58 47L64 52L56 54L56 62L50 57L43 62L43 54L36 51L42 46L39 39L47 42Z', 0]],
};
export const UI_ICON = {
  grog: [['M8 48L20 28L34 34L38 50L22 58ZM36 26L46 14L58 24L52 36L40 34ZM44 42L56 41L60 52L48 56ZM18 14L27 9L31 19L22 22Z', 0]],
  flame: SLOT.ember,
} satisfies Record<string, Part[]>;

/** The slot icon with a bite taken out for the verb, so both read at 30 px. */
export function boonParts(slot: Slot, glaze: GlazeId): { base: Part[]; verb: Part[] } { return { base: SLOT[slot], verb: VERB[glaze] }; }

const NS = 'http://www.w3.org/2000/svg';
export function svg(parts: readonly Part[], cls = '', box = '0 0 64 64'): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', box); if (cls) s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  for (const [d, w] of parts) {
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d);
    if (w) { p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '' + w); p.setAttribute('stroke-linecap', 'round'); } else { p.setAttribute('fill', 'currentColor'); p.setAttribute('fill-rule', 'evenodd'); }
    s.append(p);
  }
  return s;
}
/** Paint icon parts into a 2D context in the current fill/stroke style, scaled so the 64 grid spans `size`. */
export function paint(c: CanvasRenderingContext2D, parts: readonly Part[], x: number, y: number, size: number, grow = 0): void {
  c.save(); c.translate(x, y); c.scale(size / 64, size / 64); c.lineCap = c.lineJoin = 'round';
  for (const [d, w] of parts) {
    const p = new Path2D(d);
    if (w) { c.lineWidth = w + grow * 2; c.stroke(p); } else { c.fill(p, 'evenodd'); if (grow) { c.lineWidth = grow * 2; c.stroke(p); } }
  }
  c.restore();
}

// ---------- Button prompts. One place to change if the game's bindings change. ----------
export type Action = 'attack' | 'special' | 'ember' | 'dash' | 'interact' | 'move' | 'pause';
/** Keyboard: 'mouse:l' / 'mouse:r' or key caps. Pad: face buttons by position (d,r,l,u), bumpers and triggers by name, 'ls' for the stick. */
export const BINDINGS: Record<Action, { kb: string; pad: string }> = {
  move: { kb: 'WASD', pad: 'ls' }, attack: { kb: 'mouse:l', pad: 'l' }, special: { kb: 'mouse:r', pad: 'u' }, ember: { kb: 'Q', pad: 'r' },
  dash: { kb: 'Space', pad: 'd' }, interact: { kb: 'E', pad: 'RB' }, pause: { kb: 'Esc', pad: 'Menu' },
};
function pic(code: string): Element {
  if (code.startsWith('mouse:')) {
    const l = code.endsWith('l');
    const s = svg([['M14 24C14 10 22 4 32 4C42 4 50 10 50 24V40C50 53 42 60 32 60C22 60 14 53 14 40Z', 3.4], [l ? 'M14 27C14 12 21 5 30 4.5V27Z' : 'M50 27C50 12 43 5 34 4.5V27Z', 0]], 'kh-mouse', '10 0 44 64');
    return s;
  }
  if (code === 'ls') return svg([['M32 6A26 26 0 1 0 32 58A26 26 0 1 0 32 6', 3.4], ['M32 20A12 12 0 1 0 32 44A12 12 0 1 0 32 20', 0]], 'kh-mouse');
  const at = { u: [32, 13], r: [51, 32], d: [32, 51], l: [13, 32] } as Record<string, number[]>;
  if (at[code]) {   // the diamond of face buttons, ours filled
    return svg(Object.entries(at).map(([k, [x, y]]) => [`M${x - 9} ${y}a9 9 0 1 0 18 0a9 9 0 1 0 -18 0`, k === code ? 0 : 2.6] as Part), 'kh-mouse');
  }
  const b = document.createElement('kbd'); b.textContent = code; return b;
}
/** Both device versions are built; CSS on the root shows one. */
export function glyph(kb: string, pad: string): HTMLElement {
  const e = document.createElement('span'); e.className = 'kh-glyph';
  const a = document.createElement('i'), b = document.createElement('i'); a.className = 'kb'; b.className = 'pad';
  a.append(pic(kb)); b.append(pic(pad)); e.append(a, b); return e;
}
export const actionGlyph = (a: Action): HTMLElement => glyph(BINDINGS[a].kb, BINDINGS[a].pad);
