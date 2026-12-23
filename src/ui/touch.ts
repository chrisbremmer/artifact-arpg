// The on-screen controls. One transparent sheet catches every finger, so a thumb that lands beside a button still counts; the drawings below never take input.
import type { Touch, TouchAction } from '../core/touch.ts';
import type { WorldView } from '../sim/types.ts';
import { SLOT, svg } from './icons.ts';

export interface TouchUi { show(on: boolean): void; update(w: WorldView): void }
const NAMES: Record<TouchAction, string> = { attack: 'Attack', special: 'Special', ember: 'Ember', dash: 'Dash' };

export function createTouchUi(root: HTMLElement, touch: Touch, onPause: () => void): TouchUi {
  const el = (cls: string, to: HTMLElement) => { const e = document.createElement('div'); e.className = cls; to.append(e); return e; };
  const sheet = el('kt', root), base = el('kt-base', sheet), knob = el('kt-knob', sheet), pause = document.createElement('button');
  const btns = (Object.keys(NAMES) as TouchAction[]).map(a => { const e = el('kt-btn kt-' + a, sheet), fill = el('kt-fill', e); e.append(svg(SLOT[a])); el('kt-name', e).textContent = NAMES[a]; return { a, e, fill, x: 0, y: 0, r: 0 }; });
  const pips = el('kt-pips', btns.find(b => b.a === 'dash')!.e);
  pause.type = 'button'; pause.className = 'kt-pause'; pause.setAttribute('aria-label', 'Pause'); pause.append(svg([['M23 14V50M41 14V50', 7]])); sheet.append(pause);

  let on = false, w = 0, h = 0; const seen = { x: NaN, y: NaN, kx: NaN, ky: NaN, stick: false, dash: -1, max: -1, out: false, charge: -1, held: '' };
  function measure() {
    const r = sheet.getBoundingClientRect(); w = r.width; h = r.height; if (!w) return;
    for (const b of btns) { b.x = r.left + b.e.offsetLeft + b.e.offsetWidth / 2; b.y = r.top + b.e.offsetTop + b.e.offsetHeight / 2; b.r = b.e.offsetWidth / 2; }
    base.style.left = knob.style.left = r.left * -1 + 'px'; base.style.top = knob.style.top = r.top * -1 + 'px'; seen.x = NaN;
  }
  new ResizeObserver(measure).observe(sheet);
  /** The closest control within a thumb's error, else the stick on the left. */
  function role(x: number, y: number) {
    let best = 1e9, a: TouchAction | null = null; for (const b of btns) { const d = Math.hypot(x - b.x, y - b.y) / b.r; if (d < 1.45 && d < best) { best = d; a = b.a; } }
    return a ?? (x < w * 0.55 ? 'stick' as const : null);
  }
  sheet.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || (e.target as Element).closest('.kt-pause')) return; e.preventDefault();
    try { sheet.setPointerCapture(e.pointerId); } catch { /* the finger already left */ } touch.down(e.pointerId, role(e.clientX, e.clientY), e.clientX, e.clientY);
  });
  sheet.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') touch.move(e.pointerId, e.clientX, e.clientY); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) sheet.addEventListener(n, e => touch.up(e.pointerId));
  // Safari's magnifier and double-tap zoom ignore touch-action in places; refusing the touch itself stops them. The pause button keeps its click.
  for (const n of ['touchstart', 'touchmove'] as const) sheet.addEventListener(n, e => { if (!(e.target as Element).closest('.kt-pause')) e.preventDefault(); }, { passive: false });
  pause.addEventListener('click', onPause);

  return {
    show(v) { if (v === on) return; on = v; sheet.classList.toggle('on', v); touch.reset(); if (v) measure(); },
    update(world) {
      if (!on) return; const H = world.hero, s = touch.stick;
      if (s.on !== seen.stick) { seen.stick = s.on; sheet.classList.toggle('steer', s.on); seen.x = NaN; }
      if (s.on) {
        if (s.x !== seen.x || s.y !== seen.y) { seen.x = s.x; seen.y = s.y; base.style.transform = `translate3d(${s.x}px,${s.y}px,0)`; }
        const kx = s.x + s.dx, ky = s.y + s.dy; if (kx !== seen.kx || ky !== seen.ky) { seen.kx = kx; seen.ky = ky; knob.style.transform = `translate3d(${kx}px,${ky}px,0)`; }
      } else if (seen.x !== -1) { seen.x = -1; seen.kx = NaN; base.style.transform = knob.style.transform = `translate3d(${sheet.offsetLeft + Math.min(96, w * 0.24)}px,${h - Math.min(104, h * 0.3)}px,0)`; }
      let held = ''; for (const b of btns) held += touch.held[b.a] ? '1' : '0'; if (held !== seen.held) { seen.held = held; btns.forEach((b, i) => b.e.classList.toggle('down', held[i] === '1')); }
      if (H.dashes !== seen.dash || H.maxDashes !== seen.max) { if (H.maxDashes !== seen.max) { pips.textContent = ''; for (let i = 0; i < H.maxDashes; i++) el('', pips); } seen.dash = H.dashes; seen.max = H.maxDashes; [...pips.children].forEach((p, i) => p.classList.toggle('full', i < H.dashes)); btns[3]!.e.classList.toggle('spent', H.dashes === 0); }
      const out = H.emberOut > 0.5; if (out !== seen.out) { seen.out = out; btns[2]!.e.classList.toggle('spent', out); }
      const c = Math.round(H.charge * 40) / 40; if (c !== seen.charge) { seen.charge = c; btns[1]!.fill.style.transform = `scale(${c})`; btns[1]!.e.classList.toggle('ready', c >= 1); }
    },
  };
}
