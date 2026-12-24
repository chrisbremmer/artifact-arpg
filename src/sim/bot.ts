import { Rng } from '../core/rng.ts';
import { WEAPONS } from './weapons/index.ts';
import type { Input } from './types.ts';
import type { World } from './world.ts';
/** A middling player: attacks what is close, dodges most warnings late, uses everything. Same seed, same play. */
export class Bot {
  g: Rng; skill: number; react = 0; hold = 0; /** Decided once per warning: 1 got it, -1 missed it. */ flee = 0; slow = 1; strafe = 1; inp: Input = { mx: 0, mz: 0, ax: 0, az: 0, attack: false, attackHeld: false, special: false, specialHeld: false, ember: false, dash: false, interact: false };
  constructor(seed: number, skill = 0.75) { this.g = new Rng(seed); this.skill = skill; }
  step(w: World): Input {
    const h = w.hero, i = this.inp, g = this.g; i.attack = i.special = i.ember = i.dash = false; i.mx = i.mz = 0; this.react -= 1 / 120;
    if (w.phase === 'offer') { w.pickBoon(g.int(0, w.offers.length - 1)); return i; }
    const go = (x: number, z: number) => { const dir = { x: 0, z: 0 }, d = Math.hypot(x - h.x, z - h.z) || 1; dir.x = (x - h.x) / d; dir.z = (z - h.z) / d; i.mx = dir.x; i.mz = dir.z; };
    if (w.phase === 'exit') { i.specialHeld = i.attackHeld = false; this.hold = 0; const d = w.room.doors[0]!, x = d.x + Math.sin(d.facing) * 0.4, z = d.z + Math.cos(d.facing) * 0.4; i.ax = x; i.az = z; this.path(w, x, z); if (g.chance(0.004)) i.attack = true; return i; }
    const foe = w.actors.filter(a => a.spawnT <= 0).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
    const danger = w.telegraphs.find(t => t.hostile && t.dur - t.t < 0.32 && w.inShape(t));
    if (w.room.boss) {
      // Bosses warn in shapes bigger than a dash, so look for the way out instead of straight away from the middle.
      const soon = w.telegraphs.filter(t => t.hostile && t.dur - t.t < 0.75 && t.t > 0.2 * this.slow && w.inShape(t));
      if (soon.length && this.react <= 0 && !this.flee) this.flee = g.chance(this.skill) ? 1 : -1;
      if (!soon.length) this.flee = 0;
      if (this.flee > 0) {
        let best = -1e9, bx = 0, bz = 0; const left = Math.min(...soon.map(t => t.dur - t.t)), far = 6.4 * left;
        for (let k = 0; k < 12; k++) for (const r of [2, 4.2]) {
          const q = (k / 12) * 6.283, x = h.x + Math.sin(q) * r, z = h.z + Math.cos(q) * r; if (!w.open(x, z, h.radius)) continue;
          let s = -r * 0.1 - (r > far + 0.4 ? 0.6 : 0); for (const t of w.telegraphs) if (t.hostile && w.inShape(t, { ...h, x, z })) s -= 3 / (1 + Math.max(0, t.dur - t.t)); for (const a of w.actors) if (Math.hypot(a.x - x, a.z - z) < a.radius + 0.5) s -= 1.5;
          if (s > best) { best = s; bx = Math.sin(q); bz = Math.cos(q); }
        }
        i.mx = bx; i.mz = bz; i.specialHeld = false; this.hold = 0; if (left < 0.2) { i.dash = true; this.react = 0.25; } return i;
      }
    } else
    if (danger && this.react <= 0) { this.react = 0.3; if (g.chance(this.skill)) { const dx = h.x - danger.x, dz = h.z - danger.z, d = Math.hypot(dx, dz) || 1, side = danger.shape === 'line'; i.mx = side ? Math.cos(danger.facing) : dx / d; i.mz = side ? -Math.sin(danger.facing) : dz / d; i.dash = true; i.specialHeld = false; this.hold = 0; return i; } }
    // Burning floor: out by the shortest way that stays on the floor. The less skilled notice late.
    let hot = null; for (const q of w.zones) if (q.def === 'molten' && q.t > 1.1 - this.skill && Math.hypot(q.x - h.x, q.z - h.z) < q.r + 0.25) { hot = q; break; }
    if (hot) { let best = 1e9; for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283, x = Math.sin(a), z = Math.cos(a); let r = 0.4; while (r < 5 && w.zones.some(q => q.def === 'molten' && Math.hypot(q.x - h.x - x * r, q.z - h.z - z * r) < q.r + 0.3)) r += 0.4; if (r < best && w.open(h.x + x * r, h.z + z * r, h.radius)) { best = r; i.mx = x; i.mz = z; } } if (foe) { i.ax = foe.x; i.az = foe.z; } i.specialHeld = false; this.hold = 0; return i; }
    if (!foe) return i; const d = Math.hypot(foe.x - h.x, foe.z - h.z) - (w.room.boss ? Math.max(0, foe.radius - 0.7) : 0); i.ax = foe.x; i.az = foe.z;
    if (this.hold > 0) { this.hold -= 1 / 120; if (this.hold <= 0) i.specialHeld = false; return i; }
    const ripe = WEAPONS[h.weapon]!.ripe?.(w), odds = (p: number) => ripe === undefined ? p : ripe ? 0.05 : 0; /* a weapon may know when its special pays */ const near = Math.max(1.6, (WEAPONS[h.weapon]!.range?.attack ?? 2.6) * 0.95);
    if (d > near) { this.path(w, foe.x, foe.z); if (d > 5 && g.chance(0.01)) i.dash = true; if (!h.emberOut && d < 11 && g.chance(0.02)) i.ember = true; if (d < 7 && g.chance(odds(0.012))) { i.special = i.specialHeld = true; this.hold = g.range(0.2, 0.75); } }
    else { if (g.chance(0.12)) i.attack = true; if (g.chance(0.01)) this.strafe *= -1; if (h.move.name === 'idle' || h.move.name === 'run') { i.mx = ((foe.z - h.z) / d) * this.strafe * 0.6; i.mz = (-(foe.x - h.x) / d) * this.strafe * 0.6; } if (g.chance(odds(0.006))) { i.special = i.specialHeld = true; this.hold = 0.2; } }
    void go; return i;
  }
  /** Breadth-first path to a point, re-planned a few times a second. */
  dirs = { x: 0, z: 0, t: 0 };
  path(w: World, x: number, z: number) {
    const h = w.hero, i = this.inp; if (w.sight(h.x, h.z, x, z, 0.45)) { const d = Math.hypot(x - h.x, z - h.z) || 1; i.mx = (x - h.x) / d; i.mz = (z - h.z) / d; return; }
    if ((this.dirs.t -= 1 / 120) <= 0) {
      this.dirs.t = 0.1; const r = w.room, from = new Int32Array(r.w * r.d).fill(-2), s = Math.floor(z - r.oz) * r.w + Math.floor(x - r.ox), me = Math.floor(h.z - r.oz) * r.w + Math.floor(h.x - r.ox), q = [s]; from[s] = -1;
      for (let c = 0; c < q.length && from[me] === -2; c++) { const k = q[c]!, a = k % r.w, b = (k / r.w) | 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const n = (b + v) * r.w + a + u; if (from[n] !== -2 || !r.grid[n]) continue; const wx = r.ox + a + u + 0.5, wz = r.oz + b + v + 0.5; if (n !== me && (r.pillars.some(p => Math.hypot(p.x - wx, p.z - wz) < p.r + 0.4) || r.props.some(p => !p.broken && p.def === 'brazier' && Math.hypot(p.x - wx, p.z - wz) < p.r + 0.4))) continue; from[n] = k; q.push(n); } }
      const n = from[me]!; if (n >= 0) { const tx = r.ox + (n % r.w) + 0.5 - h.x, tz = r.oz + ((n / r.w) | 0) + 0.5 - h.z, l = Math.hypot(tx, tz) || 1; this.dirs.x = tx / l; this.dirs.z = tz / l; } else { const d = Math.hypot(x - h.x, z - h.z) || 1; this.dirs.x = (x - h.x) / d; this.dirs.z = (z - h.z) / d; }
    }
    i.mx = this.dirs.x; i.mz = this.dirs.z; if (h.speed < 1 && this.g.chance(0.05)) i.attack = true; if (h.speed < 1) { i.ax = h.x + i.mx * 2; i.az = h.z + i.mz * 2; }   // props in the way get smashed
  }
}
