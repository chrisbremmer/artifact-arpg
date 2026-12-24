// Things pinned to the world: damage numbers and slivers of enemy health. Fixed pools, moved by transform only.
import { GLAZE } from '../view/contracts.ts';
import type { SimEvent, StatusId, WorldView } from '../sim/types.ts';
import type { UiHost } from './contracts.ts';

type Hit = Extract<SimEvent, { e: 'hit' }>;
interface Num { el: HTMLElement; on: boolean; id: number; key: string; sum: number; x: number; y: number; z: number; t: number; pop: number; /** Seconds since it first showed: after a while a new number starts, so a long burn never becomes a running total. */ age: number; dir: number; life: number; big: number; side: number; /** Where it was last drawn. */ sx: number; sy: number }
interface Sliver { el: HTMLElement; fill: HTMLElement; lag: HTMLElement; pips: HTMLElement[]; id: number; f: number; l: number; a: number; seen: boolean; elite: boolean; mask: number }
const STATUS: Record<StatusId, string> = { scorch: '#ff7a3c', charged: '#7fb4ff', crazed: '#a8f0d0', slowed: '#b09a86', staggered: '#ffd98a', hurried: '#ff9a4a' }, KEYS = Object.keys(STATUS) as StatusId[];

export function createFloaters(root: HTMLElement, host: UiHost, still: boolean) {
  const layer = document.createElement('div'); layer.className = 'kh-float'; root.append(layer);
  const nums: Num[] = [], bars: Sliver[] = [], at = { x: 0, y: 0 }, me = { x: 0, y: 0 }; let u = 1, flip = 1;
  const add = (cls: string, to: HTMLElement) => { const e = document.createElement('div'); e.className = cls; to.append(e); return e; };
  for (let i = 0; i < 28; i++) { const el = add('kh-sliver', layer); bars.push({ el, lag: add('lag', el), fill: add('fill', el), pips: KEYS.map(k => { const p = add('pip', el); p.style.background = STATUS[k]; return p; }), id: -1, f: 1, l: 1, a: 0, seen: false, elite: false, mask: -1 }); }
  for (let i = 0; i < 44; i++) nums.push({ el: add('kh-num', layer), on: false, id: 0, key: '', sum: 0, x: 0, y: 0, z: 0, t: 0, pop: 0, age: 0, dir: 1, life: 1, big: 1, side: 0, sx: -999, sy: -999 });

  return {
    layer,
    scale(v: number) { u = v; },
    hit(ev: Hit): void {
      if (ev.hero || ev.dmg < 0.5 || !host.settings.damageNumbers) return;
      const tick = ev.kind === 'burn' || ev.kind === 'arc' || ev.kind === 'collide' || ev.kind === 'glaze', key = tick ? 'tick' : 'hit'; // one number for the blade and one for everything that ticks, so a crowd stays readable
      let n: Num | undefined, old = nums[0];
      for (const q of nums) { if (q.on && q.id === ev.id && q.key === key && q.t < (tick ? 0.7 : 0.4) && q.age < 1.2) { n = q; break; } if (!q.on) { if (old.on) old = q; } else if (old.on && q.t > old.t) old = q; }
      if (!n && tick) { let k = 0; for (const q of nums) if (q.on) k++; if (k > 9) return; } // in a crowd the small ones only add noise
      if (n) { n.sum += ev.dmg; if (!tick) n.pop = 0; if (ev.crit) n.el.classList.add('crit'); n.t = Math.min(n.t, 0.12); }
      else {
        n = old; n.on = true; n.id = ev.id; n.key = key; n.sum = ev.dmg; n.t = n.pop = n.age = 0; flip = -flip; n.dir = ev.nx - ev.nz === 0 ? flip : Math.sign(ev.nx - ev.nz) * (0.7 + 0.5 * Math.abs(Math.sin(ev.id * 9 + ev.dmg)));
        n.el.className = 'kh-num' + (tick ? ' tick' : ev.crit ? ' crit' : ev.kind === 'heavy' || ev.kind === 'slam' ? ' heavy' : '');
        n.el.style.color = tick ? (ev.glaze ? GLAZE[ev.glaze].hot : '#e9d9c0') : ''; n.life = ev.crit ? 0.95 : 0.72; n.side = tick ? -34 * Math.sign(n.dir) : 0; n.big = 1;
      }
      n.x = ev.x; n.y = ev.y + (tick ? 0 : 0.6); n.z = ev.z; n.el.textContent = String(Math.round(n.sum));
    },
    update(w: WorldView, dt: number): void {
      for (const b of bars) b.seen = false;
      for (const a of w.actors) {
        if (a.dead || a.spawnT > 0 || a.hp >= a.maxHp || a.def === w.room.boss) continue; // a boss has its own strip
        let b: Sliver | undefined; for (const q of bars) if (q.id === a.id) { b = q; break; }
        if (!b) { for (const q of bars) if (q.id < 0) { b = q; break; } if (!b) continue; b.id = a.id; b.l = b.f = 1; b.mask = -1; if (b.elite !== a.elite) { b.elite = a.elite; b.el.classList.toggle('elite', a.elite); } }
        b.seen = true; const f = Math.max(0, a.hp / a.maxHp);
        if (f !== b.f) { b.f = f; b.fill.style.transform = `scaleX(${f.toFixed(3)})`; }
        if (b.l > f) { b.l = Math.max(f, b.l - dt * (0.25 + (b.l - f) * 3)); b.lag.style.transform = `scaleX(${b.l.toFixed(3)})`; } else if (b.l < f) b.l = f;
        let m = 0; for (const s of a.statuses) m |= 1 << KEYS.indexOf(s.id);
        if (m !== b.mask) { b.mask = m; let n = 0; for (let i = 0; i < KEYS.length; i++) { const v = m >> i & 1; b.pips[i].style.opacity = v ? '1' : '0'; if (v) b.pips[i].style.transform = `translateX(${n++ * 8 * u}px) rotate(45deg)`; } }
        host.project(a.x, a.y + a.height + 0.35, a.z, at); b.el.style.transform = `translate3d(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px,0)`;
      }
      for (const b of bars) { if (b.id < 0) continue; const o = b.a; b.a = b.seen ? Math.min(1, o + dt * 10) : o - dt * 6; if (b.a <= 0) { b.a = 0; b.id = -1; } if (b.a !== o) b.el.style.opacity = b.a.toFixed(2); }
      host.project(w.hero.x, w.hero.y + 0.9, w.hero.z, me);
      for (const n of nums) {
        if (!n.on) continue;
        n.t += dt; n.pop += dt; n.age += dt; const k = n.t / n.life;
        if (k >= 1) { n.on = false; n.el.style.opacity = '0'; continue; }
        host.project(n.x, n.y, n.z, at);
        const s = still ? 0.72 : n.pop < 0.06 ? 0.5 + n.pop / 0.06 * 0.5 : 0.72 + 0.28 * Math.exp(-(n.pop - 0.06) * 13);    // snaps up to full size, settles smaller
        let x = still ? 0 : (n.dir * 46 * n.t + n.side) * u; const y = still ? 0 : (-92 * n.t + 78 * n.t * n.t) * u;
        // Never on top of the hero: slide out to the nearer side.
        const ox = at.x + x - me.x, oy = Math.abs(at.y + y - me.y), room = 58 * u * Math.min(1, Math.max(0, (80 * u - oy) / (30 * u))); if (Math.abs(ox) < room) x += (ox < 0 ? -room : room) - ox;
        // Two numbers side by side must never read as one: the later one moves up.
        let px = at.x + x, py = at.y + y; for (const m of nums) { if (m === n) break; if (m.on && Math.abs(m.sx - px) < 44 * u && Math.abs(m.sy - py) < 20 * u) py = m.sy - 21 * u; } n.sx = px; n.sy = py;
        n.el.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) translate(-50%,-50%) scale(${s.toFixed(3)})`;
        n.el.style.opacity = k > 0.68 ? ((1 - k) / 0.32).toFixed(2) : '1';
      }
    },
    clear() { for (const n of nums) if (n.on) { n.on = false; n.el.style.opacity = '0'; } for (const b of bars) if (b.id >= 0) { b.id = -1; b.a = 0; b.el.style.opacity = '0'; } },
  };
}
