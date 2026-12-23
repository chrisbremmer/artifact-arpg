// Raku is volatile: explosions, and power at low integrity.
import type { Strike, World } from '../world.ts';
import { burst, family, owns, pct, ready, show, soon, type BoonDef } from './kit.ts';

/** Every explosion of this glaze. The boons below look for its strikes. */
export function boom(w: World, x: number, z: number, r: number, dmg: number, skip = 0) { show(w, 'raku.boom', x, z, r, { y: 0.6 }); burst(w, 'raku', x, z, r, dmg, 7, 18, skip); }
const blew = (s: Strike) => s.kind === 'glaze' && s.glaze === 'raku';
export const explodes = (w: World) => owns(w, 'shortfuse', 'lidoff', 'warmwelcome', 'headfirst', 'grudge');

export const raku: BoonDef[] = family('raku', [
  { id: 'shortfuse', name: 'Short Fuse', glaze: 'raku', slot: 'attack', text: l => `Your attacks light a fuse in an enemy. A second later it blows up, for ${3 + 3 * l} more with every blow you land in time.`,
    hooks: { swingGlaze: 'raku', onHit(w, a, s, _d, l) { if (s.slot !== 'attack') return; if (a.ai.fuse) { a.ai.fuseN = Math.min(8, a.ai.fuseN! + 1); return; } a.ai.fuse = w.time + 0.95; a.ai.fuseN = 1; a.ai.fuseL = l; show(w, 'raku.fuse', a.x, a.z, 0.5, { id: a.id, y: a.height * 0.7 }); },
      onStep(w) { for (const a of w.actors) if (a.ai.fuse && !a.dead) { if (a.ai.fuse <= w.time) { a.ai.fuse = 0; boom(w, a.x, a.z, 1.7, FUSE(a.ai.fuseL!, a.ai.fuseN!)); } else if (ready(w, 'sizzle', 0.13, a)) show(w, 'raku.sizzle', a.x, a.z, 0.3, { id: a.id, y: a.height * 0.75 }); } },
      onKill(w, a) { if (!a.ai.fuse) return; const n = FUSE(a.ai.fuseL!, a.ai.fuseN!), x = a.x, z = a.z; a.ai.fuse = 0; soon(w, 0.1, () => boom(w, x, z, 1.7, n)); } } },
  { id: 'lidoff', name: 'Lid Off', glaze: 'raku', slot: 'special', text: l => `Your special also blows up around you for ${18 + 10 * l} damage. Each time costs you 2 integrity, but never your last.`,
    hooks: { specialGlaze: 'raku', onSpecial(w, l) { if (!ready(w, 'lid', 1.2)) return; const h = w.hero; if (h.hp > 3) h.hp -= 2; boom(w, h.x, h.z, 2.6, 18 + 10 * l); } } },
  { id: 'warmwelcome', name: 'Warm Welcome', glaze: 'raku', slot: 'ember', text: l => `When your Ember comes home from an enemy, it goes off around you for ${22 + 14 * l} damage. Be standing in the right place.`,
    hooks: { onEmber(w) { w.mem.guest = 0; }, onEmberHit(w) { w.mem.guest = 1; }, onEmberHome(w, l) { if (!w.mem.guest) return; w.mem.guest = 0; boom(w, w.hero.x, w.hero.z, 3, 22 + 14 * l); } } },
  { id: 'headfirst', name: 'Head First', glaze: 'raku', slot: 'dash', text: l => `The first enemy you dash into goes off for ${14 + 8 * l} damage, and everyone near is thrown.`,
    hooks: { dashGlaze: 'raku', onDashStep(w, l) { const h = w.hero; if (w.mem.head === h.move.n) return; const a = w.actors.find(q => !q.dead && q.spawnT <= 0 && Math.hypot(q.x - h.x, q.z - h.z) < q.radius + 0.6); if (!a) return; w.mem.head = h.move.n; const x = a.x, z = a.z; show(w, 'raku.boom', x, z, 2, { y: 0.6 }); burst(w, 'raku', x, z, 2, 14 + 8 * l, 12, 24); } } },
  { id: 'thinwalls', name: 'Thin Walls', glaze: 'raku', slot: 'passive', text: l => `The less integrity you have, the harder everything of yours hits: up to ${pct(0.3 + 0.2 * l)} more when you are almost broken.`,
    hooks: { scale(w, _a, _s, l) { return 1 + (0.3 + 0.2 * l) * (1 - w.hero.hp / w.hero.maxHp); } } },
  { id: 'grudge', name: 'Bear a Grudge', glaze: 'raku', slot: 'passive', text: l => `You keep every blow that hurts you. Your next finisher gives it all back, ${2 + l} times over, as an explosion.`,
    hooks: { onHurt(w, s, d, l) { if (s.kind !== 'burn') w.mem.grudge = Math.min(60 + 40 * l, (w.mem.grudge ?? 0) + d * (2 + l)); }, onSlam(w, x, z) { const g = w.mem.grudge ?? 0; if (!g) return; w.mem.grudge = 0; soon(w, 0.05, () => boom(w, x, z, 2.8, g)); },
      onStep(w) { if (w.mem.grudge && ready(w, 'fume', 0.25)) show(w, 'raku.grudge', w.hero.x, w.hero.z, 0.4, { id: 1, y: 1.4 }); } } },
  { id: 'chainreaction', name: 'Chain Reaction', glaze: 'raku', slot: 'passive', text: l => `Enemies broken by an explosion explode too, for ${14 + 10 * l} damage.`, needs: explodes,
    hooks: { onKill(w, a, s, l) { if (!blew(s)) return; const x = a.x, z = a.z; soon(w, 0.13, () => boom(w, x, z, 2.1, 14 + 10 * l)); } } },
  { id: 'emergencyvent', name: 'Emergency Vent', glaze: 'raku', slot: 'passive', text: l => `Once a room, falling below a third of your integrity blows everything away from you for ${50 + 30 * l} damage. For ${VENTED(l)} seconds nothing hurts you.`,
    hooks: { onHurt(w, _s, _d, l) { const h = w.hero; if (h.hp > h.maxHp / 3 || w.mem.vented) return; w.mem.vented = 1; h.invuln = Math.max(h.invuln, VENTED(l)); show(w, 'raku.boom', h.x, h.z, 4.5, { y: 0.8 }); burst(w, 'raku', h.x, h.z, 4.5, 50 + 30 * l, 14, 60); } } },
  { id: 'fedbyfire', name: 'Fed by Fire', glaze: 'raku', slot: 'passive', text: l => `While you are below half integrity, every enemy your explosions break mends you by ${2 + l}.`, needs: explodes,
    hooks: { onKill(w, _a, s, l) { const h = w.hero; if (!blew(s) || h.hp >= h.maxHp / 2) return; w.heal(2 + l); show(w, 'raku.fed', h.x, h.z, 0.6, { id: 1, y: 1 }); } } },
]);
function FUSE(l: number, n: number) { return 8 + (3 + 3 * l) * n; }
function VENTED(l: number) { return 1 + 0.5 * l; }
