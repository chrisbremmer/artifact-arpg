// Fired pairs: one strong boon for two glazes that meet in the same kiln. Offered only to a hero who holds both.
// Fulgurite's strike and Pallbearers' drag live with the shatter and the afterimage they change (celadon.ts, ash.ts).
import { has, type World } from '../world.ts';
import type { Projectile } from '../types.ts';
import { image } from './ash.ts';
import { craze, crazes } from './celadon.ts';
import { arc, family, nearest, owns, ready, show, soon, sting, type BoonDef } from './kit.ts';
import { burns } from './oxblood.ts';
import { boom, explodes } from './raku.ts';

const HOT = 10;
export const pairs: BoonDef[] = family('pairs', [
  { id: 'overfired', name: 'Overfired', glaze: 'oxblood', pair: ['oxblood', 'raku'], slot: 'passive', max: 1, text: () => `Explosions set 3 Scorch. An enemy that reaches ${HOT} Scorch blows up itself, again and again, until it stops burning.`, needs: w => burns(w) || explodes(w),
    hooks: { scale(w, a, s) { if (s.kind === 'glaze' && s.glaze === 'raku') soon(w, 0.02, () => w.status(a, 'scorch', 3, 4)); return 1; },
      onStep(w) { for (const a of w.actors) { const q = has(a, 'scorch'); if (!q || a.dead || q.stacks < HOT || !ready(w, 'overfired', 1.4, a)) continue; q.stacks -= 5; boom(w, a.x, a.z, 2.2, 38); } } } },
  { id: 'balllightning', name: 'Ball Lightning', glaze: 'raku', pair: ['raku', 'cobalt'], slot: 'passive', max: 1, text: () => 'Explosions let go a ball of lightning. It drifts from enemy to enemy for 4 seconds and strikes everyone it passes.', needs: explodes,
    hooks: { scale(w, a, s) { if (s.kind === 'glaze' && s.glaze === 'raku' && w.projectiles.filter(p => p.def === 'raku.ball' && !p.dead).length < 2 && ready(w, 'ball', 1.2)) { const x = a.x, z = a.z; soon(w, 0.05, () => w.shoot({ def: 'raku.ball', x, z, y: 1.1, radius: 0.4, life: 4, glaze: 'cobalt' })); } return 1; } },
    projectiles: { 'raku.ball': { bat: false, step: ball } } },
  { id: 'fulgurite', name: 'Fulgurite', glaze: 'cobalt', pair: ['cobalt', 'celadon'], slot: 'passive', max: 1, text: () => 'Lightning leaves 1 Crazed on whatever it jumps to. Every shatter calls lightning down on the 3 nearest enemies.', needs: w => crazes(w) || owns(w, 'livewire', 'lightningrod', 'staticcling', 'stormfront', 'woolsocks'),
    hooks: { scale(w, a, s) { if (s.kind === 'arc' && ready(w, 'fulgur', 0.3, a)) soon(w, 0.02, () => craze(w, a, 1)); return 1; } } },
  { id: 'faultline', name: 'Fault Line', glaze: 'celadon', pair: ['celadon', 'tenmoku'], slot: 'passive', max: 1, text: () => 'Your finisher splits the floor. The crack runs 8 metres on, shakes everyone it meets and leaves 2 Crazed.',
    hooks: { onSlam(w, x, z) { if (!ready(w, 'fault', 0.5)) return; const h = w.hero, dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz), ux = d > 0.3 ? dx / d : Math.sin(h.facing), uz = d > 0.3 ? dz / d : Math.cos(h.facing), met = new Set<number>();
      for (let i = 1; i <= 6; i++) soon(w, i * 0.055, () => { const px = x + ux * i * 1.35, pz = z + uz * i * 1.35; if (!w.open(px, pz, 0.1)) return; show(w, 'celadon.fault', px, pz, 1.1, { nx: ux, nz: uz }); w.around(px, pz, 1.1, a => { if (met.has(a.id)) return; met.add(a.id); sting(w, a, 'tenmoku', 26, ux, uz, 5, 42); craze(w, a, 2); }); }); } } },
  { id: 'pallbearers', name: 'Pallbearers', glaze: 'tenmoku', pair: ['tenmoku', 'ash'], slot: 'passive', max: 1, text: () => 'Your afterimages are heavy. They drag in everyone within 5 metres before they strike, and strike twice as hard.', needs: w => owns(w, 'afterthought', 'leftbehind', 'goldendouble'), hooks: {} },
  { id: 'goldendouble', name: 'Golden Double', glaze: 'ash', pair: ['ash', 'lustre'], slot: 'passive', max: 1, text: () => 'Every critical hit leaves an afterimage where it lands, which strikes for 28 damage and knocks grog loose.',
    hooks: { onCrit(w, a) { if (ready(w, 'double', 0.45)) { image(w, a.x, a.z, 1.7, 28, 0.38, [a.id]); if (ready(w, 'double.grog', 1.5)) w.drop('grog', a.x, a.z, 1); } } } },
  { id: 'moltengold', name: 'Molten Gold', glaze: 'lustre', pair: ['lustre', 'oxblood'], slot: 'passive', max: 1, text: () => 'Enemies that break while burning melt into a pool of gold. It burns whoever steps in, and mends you while you stand there.', needs: burns,
    hooks: { onKill(w, a) { if (!has(a, 'scorch')) return; const old = w.zones.filter(z => z.def === 'lustre.pool'); if (old.length >= 3) old[0]!.life = Math.min(old[0]!.life, old[0]!.t + 0.2); w.zone('lustre.pool', a.x, a.z, 1.4, 5); } },
    zones: { 'lustre.pool': { step(w, z, tick) { if (!tick) return; w.around(z.x, z.z, z.r, a => w.status(a, 'scorch', 1, 3)); const h = w.hero; if (h.hp < h.maxHp && !h.dead && Math.hypot(h.x - z.x, h.z - z.z) < z.r && ready(w, 'pool.mend', 0.75)) { w.heal(1); show(w, 'lustre.fill', h.x, h.z, 0.6, { id: 1, y: 1 }); } } } } },
]);
/** Drifts towards the nearest enemy it did not just strike. */
function ball(w: World, p: Projectile, wall: boolean) {
  if (p.t > p.life) { p.dead = true; return; } if (wall) { p.x = p.px; p.z = p.pz; p.vx *= -0.6; p.vz *= -0.6; }
  const to = nearest(w, p.x, p.z, 9, 4).find(a => (a.ai.balled ?? -9) < w.time - 0.9); const k = 1 / 120 * 3;
  if (to) { const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz) || 1; p.vx += ((dx / d) * 4.6 - p.vx) * k; p.vz += ((dz / d) * 4.6 - p.vz) * k; if (d < to.radius + 1) { to.ai.balled = w.time; sting(w, to, 'cobalt', 16, dx / d, dz / d, 2, 10); if (!to.dead) arc(w, to, 2, 12, 4); } }
}
