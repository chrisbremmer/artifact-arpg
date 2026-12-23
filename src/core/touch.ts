import type { Input, WorldView } from '../sim/types.ts';
// Thumbs to intent. No DOM: src/ui/touch.ts turns pointers into down/move/up, and tests call them directly.
export type TouchAction = 'attack' | 'special' | 'ember' | 'dash';
type Role = 'stick' | TouchAction;
interface Finger { id: number; role: Role | null; x0: number; y0: number; x: number; y: number }

const S = Math.SQRT1_2;
/** Pixels the thumb travels from rest to a full run, and the dead part in the middle. */
export const THROW = 46, DEAD = 7;
/** Sliding this far off a held button aims by hand; closer than that the game aims. */
const AIM = 24;
/** How far each action looks for a target, in metres: about how far it can reach. */
const REACH: Record<'attack' | 'special' | 'ember', number> = { attack: 4.6, special: 9, ember: 13 };

/** The enemy the player most likely means: near, and roughly where the thumb is pushing. -1 when there is none. */
export function pickTarget(w: WorldView, dirX: number, dirZ: number, reach: number, last: number): number {
  const h = w.hero, steer = Math.hypot(dirX, dirZ) > 0.2, face = Math.atan2(dirX, dirZ); let best = 1e9, id = -1;
  for (const a of w.actors) {
    if (a.dead || a.spawnT > 0 || a.move.name === 'dormant') continue;   // aiming at a sleeping jar would give it away
    const dx = a.x - h.x, dz = a.z - h.z, d = Math.hypot(dx, dz) - a.radius; if (d > reach) continue;
    let off = 0; if (steer) { off = Math.abs(Math.atan2(dx, dz) - face); if (off > Math.PI) off = Math.PI * 2 - off; }
    if (off > 1.9 && d > 2.4) continue;                                    // running away from it on purpose
    const s = d + off * 1.7 - (a.id === last ? 0.7 : 0); if (s < best) { best = s; id = a.id; }
  }
  return id;
}

export class Touch {
  /** The stick, for drawing: where it was put down and where the thumb is, in pixels. */
  stick = { on: false, x: 0, y: 0, dx: 0, dy: 0 };
  held: Record<TouchAction, boolean> = { attack: false, special: false, ember: false, dash: false };
  target = -1;
  private fingers: Finger[] = []; private edge: Record<TouchAction, boolean> = { attack: false, special: false, ember: false, dash: false }; private reach = REACH.attack; private aimX = 0; private aimY = 0;

  down(id: number, role: Role | null, x: number, y: number) {
    this.up(id); if (role && this.fingers.some(f => f.role === role)) role = null;   // one finger per control
    this.fingers.push({ id, role, x0: x, y0: y, x, y }); if (!role) return;
    if (role === 'stick') { Object.assign(this.stick, { on: true, x, y, dx: 0, dy: 0 }); return; }
    this.held[role] = this.edge[role] = true; if (role !== 'dash') { this.reach = REACH[role]; this.aimX = this.aimY = 0; }
  }
  move(id: number, x: number, y: number) {
    for (const f of this.fingers) {
      if (f.id !== id) continue; f.x = x; f.y = y;
      if (f.role === 'stick') {
        // The base follows a thumb that runs past the edge, so turning back answers at once.
        const s = this.stick; let dx = x - s.x, dy = y - s.y; const l = Math.hypot(dx, dy), max = THROW * 1.25; if (l > max) { const k = 1 - max / l; s.x += dx * k; s.y += dy * k; dx = x - s.x; dy = y - s.y; } s.dx = dx; s.dy = dy;
      } else if (f.role === 'attack' || f.role === 'special') { const dx = x - f.x0, dy = y - f.y0; if (Math.hypot(dx, dy) > AIM) { this.aimX = dx; this.aimY = dy; } else this.aimX = this.aimY = 0; }
      return;
    }
  }
  up(id: number) {
    const i = this.fingers.findIndex(f => f.id === id); if (i < 0) return; const r = this.fingers.splice(i, 1)[0]!.role;
    if (r === 'stick') { this.stick.on = false; this.stick.dx = this.stick.dy = 0; } else if (r) this.held[r] = false;
  }
  reset() { this.fingers.length = 0; this.stick.on = false; this.stick.dx = this.stick.dy = 0; for (const k in this.held) { this.held[k as TouchAction] = this.edge[k as TouchAction] = false; } this.aimX = this.aimY = 0; this.target = -1; }

  /** Write this frame's intent. Screen up is away from the camera, which looks along the diagonal. */
  fill(i: Input, w: WorldView) {
    const h = w.hero, s = this.stick, l = Math.hypot(s.dx, s.dy), k = l > DEAD ? Math.min(1, (l - DEAD) / (THROW * 0.72 - DEAD)) / l : 0, sx = s.dx * k, sy = s.dy * k;
    i.mx = (sx + sy) * S; i.mz = (sy - sx) * S;
    const e = this.edge; if (e.attack) i.attack = true; if (e.special) i.special = true; if (e.ember) i.ember = true; if (e.dash) i.dash = true; e.attack = e.special = e.ember = e.dash = false;
    i.attackHeld = this.held.attack; i.specialHeld = this.held.special;
    // Holding the button keeps the combo going, slam included, so nobody has to drum on glass.
    if (this.held.attack && !this.held.special && (h.move.name === 'idle' || h.move.name === 'run')) i.attack = true;
    let ax: number, az: number; const al = Math.hypot(this.aimX, this.aimY);
    if (al > 0) { const x = this.aimX / al, y = this.aimY / al; ax = (x + y) * S; az = (y - x) * S; this.target = -1; }
    else {
      this.target = pickTarget(w, i.mx, i.mz, this.reach, this.target); const a = this.target < 0 ? undefined : w.actors.find(q => q.id === this.target);
      if (a) { i.ax = a.x; i.az = a.z; return; }
      if (l > DEAD) { ax = i.mx; az = i.mz; const n = Math.hypot(ax, az) || 1; ax /= n; az /= n; } else { ax = Math.sin(h.facing); az = Math.cos(h.facing); }
    }
    i.ax = h.x + ax * 5; i.az = h.z + az * 5;
  }
}
