import type { Input } from '../sim/types.ts';
export type Device = 'keyboard' | 'gamepad' | 'touch';
/** A phone or tablet: its main pointer is a finger. True before the first tap, and false for a laptop that happens to have a touch screen. */
export const handheld = () => { try { return navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches; } catch { return false; } };
const S = Math.SQRT1_2;
/** Keyboard + mouse and gamepad, merged into one intent in world space (camera yaw is 45 degrees). */
export class Controls {
  keys = new Set<string>(); mouseX = innerWidth / 2; mouseY = innerHeight / 2; device: Device = handheld() ? 'touch' : 'keyboard';
  input: Input = { mx: 0, mz: 0, ax: 0, az: 0, attack: false, attackHeld: false, special: false, specialHeld: false, ember: false, dash: false, interact: false };
  /** Menu presses since the last frame. */
  navs: ('left' | 'right' | 'up' | 'down' | 'confirm' | 'back' | 'pause')[] = [];
  digit = 0; onDevice?: (d: Device) => void; onAny?: () => void;
  private pad: boolean[] = []; private stick = 0; private keyAim = false;
  constructor(el: HTMLElement) {
    const press = (k: string) => {
      const i = this.input; this.setDevice('keyboard');
      if (k === 'KeyJ' || k === 'M0') { i.attack = true; this.keyAim = k === 'KeyJ'; } if (k === 'KeyK' || k === 'M2') { i.special = true; this.keyAim = k === 'KeyK'; }
      if (k === 'KeyQ' || k === 'KeyF' || k === 'KeyL' || k === 'M1') { i.ember = true; this.keyAim = k === 'KeyL'; } if (k === 'Space' || k === 'ShiftLeft') i.dash = true; if (k === 'KeyE') i.interact = true;
      const n = ({ ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Enter: 'confirm', Escape: 'pause', KeyP: 'pause' } as const)[k]; if (n) this.navs.push(n);
      if (/^Digit[1-9]$/.test(k)) this.digit = +k[5]!; this.onAny?.();
    };
    window.addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.keys.add(e.code); press(e.code); } });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.setDevice('touch'); }, true);
    window.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; this.mouseX = e.clientX; this.mouseY = e.clientY; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) { this.keyAim = false; this.setDevice('keyboard'); } });
    el.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; this.mouseX = e.clientX; this.mouseY = e.clientY; this.keys.add('M' + e.button); press('M' + e.button); });
    window.addEventListener('pointerup', e => this.keys.delete('M' + e.button)); window.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('blur', () => this.keys.clear());
  }
  setDevice(d: Device) { if (d !== this.device) { this.device = d; this.onDevice?.(d); } }
  /** Call once per frame, before stepping. pick maps the mouse to the ground. */
  poll(hx: number, hz: number, facing: number, pick: (x: number, y: number, o: { x: number; z: number }) => void) {
    const i = this.input, k = this.keys, has = (...c: string[]) => c.some(x => k.has(x)); let sx = 0, sy = 0;
    if (has('KeyA', 'ArrowLeft')) sx--; if (has('KeyD', 'ArrowRight')) sx++; if (has('KeyW', 'ArrowUp')) sy--; if (has('KeyS', 'ArrowDown')) sy++;
    let rx = 0, ry = 0; i.attackHeld = has('M0', 'KeyJ'); i.specialHeld = has('M2', 'KeyK');
    let gp: Gamepad | null = null; try { gp = [...navigator.getGamepads()].find(g => g?.connected && g.mapping === 'standard') ?? null; } catch { /* not allowed here */ }
    if (gp) {
      const dz = (x: number, y: number): [number, number] => { const l = Math.hypot(x, y); if (l < 0.18) return [0, 0]; const s = Math.min(1, (l - 0.18) / 0.74) / l; return [x * s, y * s]; };
      const [lx, ly] = dz(gp.axes[0]!, gp.axes[1]!); [rx, ry] = dz(gp.axes[2]!, gp.axes[3]!); if (lx || ly) { sx = lx; sy = ly; }
      const b = gp.buttons.map(q => q.pressed || q.value > 0.4), edge = (n: number) => !!b[n] && !this.pad[n];
      if (lx || ly || rx || ry || b.some(Boolean)) this.setDevice('gamepad'); if (b.some((v, n) => v && !this.pad[n])) this.onAny?.();
      if (edge(2) || edge(7)) i.attack = true; if (edge(3) || edge(6)) i.special = true; if (edge(1) || edge(5)) i.ember = true; if (edge(0) || edge(4)) i.dash = true;
      i.attackHeld ||= !!(b[2] || b[7]); i.specialHeld ||= !!(b[3] || b[6]);
      if (edge(0)) this.navs.push('confirm'); if (edge(1)) this.navs.push('back'); if (edge(9)) this.navs.push('pause'); if (edge(12)) this.navs.push('up'); if (edge(13)) this.navs.push('down'); if (edge(14)) this.navs.push('left'); if (edge(15)) this.navs.push('right');
      const s = lx < -0.6 ? 1 : lx > 0.6 ? 2 : ly < -0.6 ? 3 : ly > 0.6 ? 4 : 0; if (s && s !== this.stick) this.navs.push((['left', 'right', 'up', 'down'] as const)[s - 1]!); this.stick = s; this.pad = b;
    }
    const l = Math.hypot(sx, sy); if (l > 1) { sx /= l; sy /= l; } i.mx = (sx + sy) * S; i.mz = (sy - sx) * S;
    if (this.device === 'gamepad' || this.keyAim) { let ax = Math.sin(facing), az = Math.cos(facing); if (rx || ry) { ax = (rx + ry) * S; az = (ry - rx) * S; } else if (l > 0.1) { ax = i.mx; az = i.mz; } i.ax = hx + ax * 5; i.az = hz + az * 5; }
    else { const o = { x: 0, z: 0 }; pick(this.mouseX, this.mouseY, o); i.ax = o.x; i.az = o.z; }
    return i;
  }
  /** Edges last for one simulation step. */
  clearEdges() { const i = this.input; i.attack = i.special = i.ember = i.dash = i.interact = false; }
  rumble(strong: number, weak: number, ms: number) { if (this.device === 'touch' && strong >= 0.6) try { navigator.vibrate?.(Math.min(60, ms * 0.4)); } catch { /* optional */ } if (this.device !== 'gamepad') return; try { for (const g of navigator.getGamepads()) void g?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); } catch { /* optional */ } }
}
