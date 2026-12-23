// Health as the rim of a fired plate sitting in the corner of the screen. Twelve sherds: each blow loosens one until it drops away,
// and the fire shows through the breaks. Drawn on one small canvas that repaints only while something changes.
import type { Fired, Kiln } from './kiln.ts';

const N = 12, SIZE = 226, CX = -16, CY = SIZE + 16, R0 = 171, R1 = 197, A0 = 0.085, DA = (Math.PI / 2 - A0 * 2 + 0.02) / N;
const clamp = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v;
interface Sherd { img: HTMLCanvasElement; x: number; y: number; cx: number; cy: number; nx: number; ny: number; on: boolean; loose: number; fall: number; back: number; spin: number }

export interface Plate {
  el: HTMLCanvasElement;
  /** Rebuild at a new scale. */
  size(u: number, dpr: number): void;
  set(hp: number, charge: number, dashes: number, maxDashes: number): void;
  denyDash(): void;
  frame(dt: number): void;
  reset(): void;
}
export function createPlate(kiln: Kiln, still: boolean): Plate {
  const el = document.createElement('canvas'), c = el.getContext('2d')!; el.className = 'kh-plate';
  let k = 1, sherds: Sherd[] = [], hp = 1, charge = 0, dashes = 2, maxD = 2, dirty = true, deny = 0, t = 0, heat = 0, chargeV = 0, fresh = true;
  const pips = [1, 1, 1, 1, 1, 1];

  function size(u: number, dpr: number): void {
    k = u * dpr; el.width = el.height = Math.round(SIZE * k); el.style.width = el.style.height = SIZE * u + 'px';
    const was = sherds; sherds = [];
    for (let i = 0; i < N; i++) {
      const a = A0 + i * DA, b = a + DA, m = (a + b) / 2, pad = 10;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const an of [a - 0.09, m, b + 0.09]) for (const r of [R0, R1]) { const x = CX + Math.cos(an) * r, y = CY - Math.sin(an) * r; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      x0 = Math.floor((x0 - pad) * k); y0 = Math.floor((y0 - pad) * k);
      const w = Math.ceil((x1 + pad) * k) - x0, h = Math.ceil((y1 + pad) * k) - y0, img = document.createElement('canvas'); img.width = w; img.height = h;
      const f: Fired = kiln.fire({ kind: 'sherd', w, h, scale: k, off: [x0, y0], arc: [CX, CY, R0, R1], cut: [a, b, i], seed: 5 });
      // one lamp for the whole rim, up and to the left, brighter towards the top
      f.draw(img.getContext('2d')!, { x: -0.8 + m * 0.3, y: 0.9, z: 0.8, gain: 0.72 + 0.4 * m / 1.57 }); f.free();
      const mx = CX + Math.cos(m) * (R0 + R1) / 2, my = CY - Math.sin(m) * (R0 + R1) / 2, o = was[i];
      sherds.push({ img, x: x0 / k, y: y0 / k, cx: mx, cy: my, nx: Math.cos(m), ny: -Math.sin(m), on: o?.on ?? true, loose: o?.loose ?? 0, fall: o?.fall ?? 1, back: 1, spin: (i % 2 ? 1 : -1) * (1.5 + (i * 7 % 5) * 0.5) });
    }
    dirty = true;
  }
  const arc = (r: number, a: number, b: number, w: number, style: string | CanvasGradient) => { c.strokeStyle = style; c.lineWidth = w; c.beginPath(); c.arc(CX, CY, r, -b, -a); c.stroke(); };

  function paint(): void {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, el.width, el.height); c.setTransform(k, 0, 0, k, 0, 0);
    const end = A0 + DA * N, mid = (R0 + R1) / 2, lit = 0.35 + heat * 0.65;
    arc(mid, A0, end, R1 - R0 - 3, 'rgba(7,8,13,.66)');                              // the empty bed
    const g = c.createRadialGradient(CX, CY, R0 - 14, CX, CY, R1 + 14);
    g.addColorStop(0, 'rgba(255,110,20,0)'); g.addColorStop(0.36, `rgba(255,120,30,${0.35 * lit})`); g.addColorStop(0.5, `rgba(255,190,90,${0.95 * lit})`); g.addColorStop(0.64, `rgba(255,120,30,${0.35 * lit})`); g.addColorStop(1, 'rgba(255,110,20,0)');
    const from = A0 + DA * N * (1 - hp);                                              // the fire itself is the exact reading
    if (hp > 0) { c.globalAlpha = 0.34; for (let i = 0; i < 4; i++) arc(mid, Math.min(end, Math.max(A0, from) + i * 0.03), end, R1 - R0 + 28, g); c.globalAlpha = 1; }   // stepped, so it fades out at the tip
    arc(R0 + 1, A0, end, 1, 'rgba(232,205,170,.26)'); arc(R1 - 1, A0, end, 1, 'rgba(232,205,170,.26)');
    for (const s of sherds) {
      if (s.on || s.fall < 1) {
        const f = s.on ? 0 : s.fall, l = s.loose, b = 1 - s.back, out = l * 4.5 + b * 16 + f * 16;
        c.save(); c.globalAlpha = s.on ? 1 - b : 1 - f * f;
        c.translate(s.cx + s.nx * out, s.cy + s.ny * out + f * f * 74); c.rotate(l * 0.07 * Math.sign(s.spin) + f * s.spin * 0.5); c.translate(-s.cx, -s.cy);
        c.drawImage(s.img, s.x, s.y, s.img.width / k, s.img.height / k);
        if (b > 0) { c.globalAlpha = b; c.globalCompositeOperation = 'lighter'; c.drawImage(s.img, s.x, s.y, s.img.width / k, s.img.height / k); }
        c.restore();
      }
    }
    if (chargeV > 0.01) {                                                             // held special: gold runs round the outside
      const full = chargeV > 0.985; c.lineCap = 'round';
      if (full) arc(R1 + 9, A0, end, 9, 'rgba(255,170,60,.22)');
      arc(R1 + 9, end - (end - A0) * chargeV, end, full ? 3.6 : 2.6, full ? '#fff0c4' : '#ffc04a'); c.lineCap = 'butt';
    }
    const w = 0.2, gap = 0.05, a = Math.PI / 4 + (maxD * (w + gap) - gap) / 2, sh = deny > 0 ? Math.sin(deny * 60) * deny * 6 : 0;
    c.save(); c.translate(sh, sh);
    for (let i = 0; i < maxD; i++) {                                                  // dash charges: thin slips of gold inside the rim
      const s = a - i * (w + gap), v = pips[i];
      c.lineCap = 'round'; arc(R0 - 13, s - w, s, 6, 'rgba(7,8,13,.7)'); arc(R0 - 13, s - w, s, 2, deny > 0 ? 'rgba(255,170,130,.9)' : 'rgba(232,223,208,.28)');
      if (v > 0.01) { c.globalAlpha = v; arc(R0 - 13, s - w, s, 5, '#ffcf73'); arc(R0 - 14, s - w + 0.01, s - 0.01, 1.4, '#fff3cf'); c.globalAlpha = 1; }
      c.lineCap = 'butt';
    }
    c.restore();
  }
  return {
    el, size,
    set(h, ch, d, m) { h = clamp(h); if (h !== hp || ch !== charge || d !== dashes || m !== maxD) { if (h < hp - 0.001) heat = 1; hp = h; charge = ch; dashes = d; maxD = Math.min(6, m); dirty = true; } },
    denyDash() { deny = 0.28; dirty = true; },
    reset() { fresh = true; dirty = true; },
    frame(dt) {
      t += dt; let busy = false;
      for (let i = 0; i < sherds.length; i++) {
        const s = sherds[i], f = clamp(hp * N - (N - 1 - i)), want = f > 0;
        if (fresh) { s.on = want; s.fall = s.back = 1; s.loose = want ? 1 - f : 0; continue; }
        if (s.on !== want) { s.on = want; if (want) { s.back = 0; s.loose = 1 - f; } else s.fall = 0; }
        if (!s.on && s.fall < 1) { s.fall = still ? 1 : Math.min(1, s.fall + dt / 0.62); busy = true; }
        if (s.on && s.back < 1) { s.back = still ? 1 : Math.min(1, s.back + dt / 0.35); busy = true; }
        const g = (s.on ? 1 - f : s.loose) - s.loose; if (Math.abs(g) > 0.002) { s.loose += g * Math.min(1, dt * 16); busy = true; }
      }
      fresh = false;
      for (let i = 0; i < pips.length; i++) { const g = (i < dashes ? 1 : 0) - pips[i]; if (g) { pips[i] = Math.abs(g) < 0.02 ? pips[i] + g : pips[i] + g * Math.min(1, dt * 18); busy = true; } }
      if (charge !== chargeV) { const g = charge - chargeV; chargeV = Math.abs(g) < 0.004 ? charge : chargeV + g * Math.min(1, dt * 24); busy = true; }
      const rest = hp < 0.3 && !still ? 0.45 + 0.3 * Math.sin(t * 5) : 0.12 + (1 - hp) * 0.4;
      if (Math.abs(rest - heat) > 0.01) { heat += (rest - heat) * Math.min(1, dt * 4); busy = true; }
      if (deny > 0) { deny = Math.max(0, deny - dt); busy = true; }
      if (busy || dirty) { dirty = busy; paint(); }
    },
  };
}
