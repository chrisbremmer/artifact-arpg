// Lustre is luck: critical hits, gold and mending.
import type { Body, World } from '../world.ts';
import type { Projectile } from '../types.ts';
import { family, nearest, pct, ready, show, sting, type BoonDef } from './kit.ts';

/** Extra critical chance from one boon, replacing what it gave before. Kept on the hero, so it lives as long as the run. */
function luck(w: World, key: string, v: number) { const m = w.hero.ai, was = m['luck.' + key] ?? 0; if (v !== was) { w.mods.crit += v - was; m['luck.' + key] = v; } }
const direct = (s: { slot: string }) => s.slot !== 'passive';
const PRICE = (l: number) => [150, 120, 90][l - 1]!;

export const lustre: BoonDef[] = family('lustre', [
  { id: 'giltedge', name: 'Gilt Edge', glaze: 'lustre', slot: 'attack', text: l => `Each blow that is not critical makes the next one ${pct(0.03 + 0.02 * l)} likelier to be, until one lands. Critical hits deal ${pct(0.15 * l)} more.`,
    hooks: { swingGlaze: 'lustre', onGain(w) { w.mods.critMul += 0.15; }, onHit(w, _a, s, _d, l) { if (s.slot === 'attack') luck(w, 'gilt', Math.min(0.75, (w.hero.ai['luck.gilt'] ?? 0) + 0.03 + 0.02 * l)); }, onCrit(w) { luck(w, 'gilt', 0); } } },
  { id: 'calledin', name: 'Called In', glaze: 'lustre', slot: 'special', text: l => `Your special calls every loose piece of grog and gold back to you. Each cuts the enemies it flies through for ${12 + 7 * l}.`,
    hooks: { specialGlaze: 'lustre', onSpecial(w) { if (w.pickups.some(p => p.def !== 'ember') && ready(w, 'called', 0.8)) { w.mem['called.until'] = w.time + 1.1; for (const p of w.pickups) if (p.def !== 'ember') { p.t = Math.max(p.t, 0.36); show(w, 'lustre.call', p.x, p.z, 0.4, { y: p.y }); } } },
      onStep(w, l) { if ((w.mem['called.until'] ?? -1) < w.time) return; const h = w.hero; for (const p of w.pickups) { if (p.def === 'ember' || p.dead) continue; const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1; p.vx = (dx / d) * 17; p.vz = (dz / d) * 17; p.y += (0.9 - p.y) * 0.08; p.vy = 0; w.around(p.x, p.z, 0.35, a => { if (ready(w, 'called', 0.22, a)) sting(w, a, 'lustre', 12 + 7 * l, dx / d, dz / d, 2, 5); }); } } } },
  { id: 'goldenember', name: 'Golden Ember', glaze: 'lustre', slot: 'ember', text: l => `Striking an enemy that holds your Ember knocks grog out of it. If it breaks with the Ember inside, it leaves mending gold worth ${3 + 2 * l}.`,
    hooks: { onHit(w, a, s) { if (a.embered && s.slot !== 'ember' && ready(w, 'spill', 0.4, a)) { w.drop('grog', a.x, a.z, 1); show(w, 'lustre.spill', a.x, a.z, 0.6, { id: a.id, y: a.height * 0.6 }); } },
      onEmberHit(w, a) { a.ai.golden = w.time; }, onKill(w, a, _s, l) { if (a.ai.golden !== undefined && a.ai.emberT! > 0) w.drop('mend', a.x, a.z, 3 + 2 * l); } } },
  { id: 'sureofit', name: 'Sure of It', glaze: 'lustre', slot: 'dash', text: l => `The first blow within a second of a dash is always critical${l > 1 ? `, and deals ${pct(0.25 * (l - 1))} more` : ''}.`,
    hooks: { dashGlaze: 'lustre', onDashEnd(w) { w.mem.sure = w.time + 1; luck(w, 'sure', 1); }, onDash(w) { w.mem.sure = w.time + 1.17; luck(w, 'sure', 1); }, scale(w, _a, s, l) { return l > 1 && direct(s) && w.hero.ai['luck.sure'] ? 1 + 0.25 * (l - 1) : 1; },
      onHit(w) { luck(w, 'sure', 0); }, onStep(w) { if ((w.mem.sure ?? 0) < w.time) luck(w, 'sure', 0); } } },
  { id: 'fillthecracks', name: 'Fill the Cracks', glaze: 'lustre', slot: 'passive', text: l => `Every ${FILL(l)} pieces of grog you pick up mend 1 integrity.`,
    hooks: { onGain(w) { w.hero.ai.grogSeen = w.hero.grog; }, onStep(w, l) { const h = w.hero, m = h.ai, was = m.grogSeen ?? h.grog; if (h.grog > was) { m.grogDue = (m.grogDue ?? 0) + h.grog - was; const n = Math.floor(m.grogDue / FILL(l)); if (n > 0) { m.grogDue -= n * FILL(l); if (h.hp < h.maxHp) { w.heal(n); show(w, 'lustre.fill', h.x, h.z, 0.6, { id: 1, y: 1 }); } } } m.grogSeen = h.grog; } } },
  { id: 'skippingstones', name: 'Skipping Stones', glaze: 'lustre', slot: 'passive', text: l => `Critical hits throw a gold disc that skips between ${1 + l} other enemies for ${pct(0.5)} of the damage.`,
    hooks: { onCrit(w, a, _s, d, l) { if (ready(w, 'skip', 0.12)) skip(w, a, Math.min(60, d * 0.5), 1 + l, [a.id]); } },
    projectiles: { 'lustre.disc': { bat: false, step(w, p) {
      const d = discs.get(p); if (!d || d.to.dead || p.t > p.life) { p.dead = true; return; } const dx = d.to.x - p.x, dz = d.to.z - p.z, far = Math.hypot(dx, dz) || 1; p.vx = (dx / far) * 21; p.vz = (dz / far) * 21; p.y += (d.to.height * 0.6 - p.y) * 0.1;
      if (far < d.to.radius + 0.2) { p.dead = true; sting(w, d.to, 'lustre', d.dmg, dx / far, dz / far, 2, 8); skip(w, d.to, d.dmg, d.left - 1, d.met); }
    } } } },
  { id: 'openseam', name: 'Open Seam', glaze: 'lustre', slot: 'passive', text: l => `A critical hit opens a seam in an enemy for 6 seconds. The next one tears it open for ${25 + 15 * l} damage and spills grog.`,
    hooks: { onCrit(w, a, _s, _d, l) { if ((a.ai.seam ?? -9) > w.time) { if (a.ai.seamAt! > w.time - 0.25) return; a.ai.seam = -9; show(w, 'lustre.tear', a.x, a.z, 1.2, { id: a.id, y: a.height * 0.55 }); w.drop('grog', a.x, a.z, 1); sting(w, a, 'lustre', 25 + 15 * l, 0, 0, 0, 20); } else { a.ai.seam = w.time + 6; a.ai.seamAt = w.time; show(w, 'lustre.seam', a.x, a.z, 0.8, { id: a.id, y: a.height * 0.55 }); } },
      onStep(w) { for (const a of w.actors) if ((a.ai.seam ?? -9) > w.time && ready(w, 'glint', 0.45, a)) show(w, 'lustre.glint', a.x, a.z, 0.4, { id: a.id, y: a.height * w.rng.range(0.4, 0.8) }); } } },
  { id: 'paidinfull', name: 'Paid in Full', glaze: 'lustre', slot: 'passive', text: l => `A blow that would break you costs ${PRICE(l)} grog instead, if you have it, and leaves you a third of your integrity.`,
    hooks: { onFatal(w, _s, l) { const h = w.hero; if (h.grog < PRICE(l)) return false; h.grog -= PRICE(l); h.ai.grogSeen = h.grog; h.hp = h.maxHp / 3; h.invuln = 1.5; show(w, 'lustre.paid', h.x, h.z, 4, { id: 1, y: 1 }); w.blastOff(h.x, h.z, 4); return true; } } },
  { id: 'notascratch', name: 'Not a Scratch', glaze: 'lustre', slot: 'passive', text: l => `Every 3 seconds of fighting without being hurt adds 4% critical chance, up to ${pct(0.12 + 0.08 * l)}. One blow takes it all.`,
    hooks: { onStep(w, l) { const m = w.hero.ai, top = 0.12 + 0.08 * l; if (w.phase !== 'fight' || !w.actors.length) return; m.clean = (m.clean ?? 0) + 1 / 120; if (m.clean >= 3) { m.clean = 0; const was = m['luck.clean'] ?? 0; if (was < top) { luck(w, 'clean', Math.min(top, was + 0.04)); if (was + 0.04 >= top) show(w, 'lustre.clean', w.hero.x, w.hero.z, 1, { id: 1, y: 1 }); } } },
      onHurt(w, s) { if (s.kind === 'burn') return; if (w.hero.ai['luck.clean']) show(w, 'lustre.lost', w.hero.x, w.hero.z, 1, { id: 1, y: 1 }); luck(w, 'clean', 0); w.hero.ai.clean = 0; } } },
]);
function FILL(l: number) { return [8, 6, 4][l - 1]!; }
interface Disc { dmg: number; left: number; met: number[]; to: Body }
const discs = new WeakMap<Projectile, Disc>();
/** Send a disc to the nearest enemy it has not met. */
function skip(w: World, from: Body, dmg: number, left: number, met: number[]) {
  if (left <= 0) return; const to = nearest(w, from.x, from.z, 5.5, 8, from.id).find(a => !met.includes(a.id)); if (!to) return; met.push(to.id);
  discs.set(w.shoot({ def: 'lustre.disc', x: from.x, y: from.height * 0.6, z: from.z, vx: to.x - from.x, vz: to.z - from.z, radius: 0.2, life: 0.7, glaze: 'lustre' }), { dmg, left, met, to });
}
