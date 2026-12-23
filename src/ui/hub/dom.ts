// Small parts the hub's screens are made of.
import { crack, toPath } from '../seam.ts';
import { svg, type Part } from '../icons.ts';

export const LEAF: Part[] = [['M10 20L30 8L56 14L52 30L58 48L38 56L22 50L6 54L12 38Z', 0]], DROP: Part[] = [['M32 4C38 20 50 28 50 42C50 53 42 60 32 60C22 60 14 53 14 42C14 28 26 20 32 4Z', 0]], CONE: Part[] = [['M12 60L26 2H30L44 60Z', 0]];
export const THUMB: Part[] = [['M32 44C32 52 31 58 28 64', 3], ['M25 42C25 36 39 36 39 43C39 54 37 62 33 71', 3], ['M18 45C17 28 46 27 46 43C46 57 44 66 40 76', 3], ['M23 53C23 59 21 64 18 69', 3], ['M11 47C8 19 54 17 53 43C53 54 52 62 50 70', 3], ['M16 53C16 57 15 60 12 64', 3], ['M6 38C9 5 56 5 59 36', 3], ['M59 44C59 50 59 54 58 59', 3]];
export const thumb = (cls = '') => { const s = svg(THUMB, cls, '0 0 64 84'); for (const p of s.querySelectorAll('path')) p.setAttribute('pathLength', '100'); return s; };

export function el(tag: string, cls = '', text = '', ...kids: (Node | string)[]): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; e.append(...kids); return e; }
export function button(cls: string, ...kids: (Node | string)[]): HTMLButtonElement { const b = el('button', cls, '', ...kids) as HTMLButtonElement; b.type = 'button'; b.tabIndex = -1; return b; }
/** The gold line under a heading. */
export function rule(seed: number): SVGSVGElement { const s = svg([], '', '0 0 520 14'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', toPath(crack([[2, 8], [160, 5], [350, 9], [518, 6]], seed, 0.05, 3))); p.setAttribute('class', 'kh-line'); p.setAttribute('stroke-width', '1.8'); s.setAttribute('preserveAspectRatio', 'none'); s.append(p); return s; }
export const pips = (n: number, of: number) => { const s = el('span', 'pips'); for (let i = 0; i < of; i++) s.append(el('i', i < n ? 'on' : '')); return s; };
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const count = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
