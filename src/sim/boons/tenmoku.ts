// Tenmoku is weight: pulls, throws and staggers.
import { DT, type Body, type World } from '../world.ts';
import { family, nearest, pct, ready, show, sting, type BoonDef } from './kit.ts';

const light = (a: Body) => Math.min(1, 110 / a.mass);
/** Set in motion towards a point, to arrive about `share` of the way there. */
export function haul(w: World, a: Body, x: number, z: number, share: number) { if (a.def === w.room.boss) return; const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz) || 1, v = Math.max(0, d - a.radius - 0.4) * 9 * share * light(a); a.kx += (dx / d) * v; a.kz += (dz / d) * v; }
/** Extra width of finishers from one boon, replacing what it gave before. */
function widen(w: World, v: number) { const m = w.hero.ai, was = m.gather ?? 0; w.mods.slamR += v - was; m.gather = v; }

export const tenmoku: BoonDef[] = family('tenmoku', [
  { id: 'deadweight', name: 'Dead Weight', glaze: 'tenmoku', slot: 'attack', text: l => `Your finisher drags enemies in, then lands ${pct(0.35 + 0.15 * l)} wider.`,
    hooks: { slamGlaze: 'tenmoku', onGain(w, l) { w.mods.slamR += l === 1 ? 0.5 : 0.15; }, onSlam(w, x, z, r) { w.around(x, z, r + 2.2, (a, nx, nz, d) => { if (d > 0.8) { const m = Math.min(d - 0.6, 1.5) * Math.min(1, 130 / a.mass); a.x -= nx * m; a.z -= nz * m; } }); } } },
  { id: 'backwall', name: 'Mind the Wall', glaze: 'tenmoku', slot: 'special', text: l => `Your special throws enemies much further. Anything thrown into a wall, a pot or another enemy takes ${pct(0.6 + 0.4 * l)} more damage.`,
    hooks: { specialGlaze: 'tenmoku', onGain(w, l) { w.mods.collide = 1.6 + 0.4 * l; }, onHit(_w, a, s, _d, l) { if (s.slot === 'special') { a.kx += s.nx * (4 + 2 * l); a.kz += s.nz * (4 + 2 * l); a.thrown = 0.5; } } } },
  { id: 'castiron', name: 'Cast Iron', glaze: 'tenmoku', slot: 'passive', text: () => `Gain 25 integrity. When you stagger an enemy, a shockwave staggers the ones around it.`,
    hooks: { onGain(w) { w.hero.maxHp += 25; w.heal(25); }, onStagger(w, a, l) { if ((a.ai.iron ?? -9) > w.time - 1) return; w.emit({ e: 'slam', x: a.x, z: a.z, r: 2.3, hostile: false, glaze: 'tenmoku' }); w.around(a.x, a.z, 2.3, (b, nx, nz) => { b.ai.iron = w.time; w.damage(b, { base: 8 + 5 * l, kind: 'slam', nx, nz, knock: 6, poise: 22, slot: 'passive', glaze: 'tenmoku' }); }, a.id); } } },
  { id: 'leadcore', name: 'Lead Core', glaze: 'tenmoku', slot: 'ember', text: l => `Your Ember turns to lead inside an enemy. Everyone within ${3 + l} metres is dragged towards it.`,
    hooks: { onStep(w, l) { for (const a of w.actors) if (a.embered && !a.dead) { if (ready(w, 'lead', 0.35, a)) show(w, 'tenmoku.pull', a.x, a.z, 3 + l, { id: a.id }); w.around(a.x, a.z, 3 + l, (b, nx, nz, d) => { if (b.def === w.room.boss || b.armor > 0.5 || d < a.radius + b.radius + 0.15) return; const f = (26 + 8 * l) * light(b) * DT; b.kx -= nx * f; b.kz -= nz * f; }, a.id); } } } },
  { id: 'dragnet', name: 'Dragnet', glaze: 'tenmoku', slot: 'dash', text: l => `Your dash drags everyone near its path along behind you, for ${6 + 5 * l} damage, and shakes their balance.`,
    hooks: { dashGlaze: 'tenmoku', onDash(w) { w.mem.net = 1; w.mem.netX = w.hero.x; w.mem.netZ = w.hero.z; },
      // Not onDashEnd: a dash that turns into an attack drags them along as well.
      onStep(w, l) { const h = w.hero; if (!w.mem.net || h.move.name === 'dash') return; w.mem.net = 0; const x0 = w.mem.netX!, z0 = w.mem.netZ!, dx = h.x - x0, dz = h.z - z0, len = Math.hypot(dx, dz); if (len < 1) return; show(w, 'tenmoku.net', x0, z0, len, { nx: dx / len, nz: dz / len });
        for (const a of w.actors) { if (a.dead || a.spawnT > 0) continue; const f = Math.max(0, Math.min(1, ((a.x - x0) * dx + (a.z - z0) * dz) / (len * len))); if (Math.hypot(x0 + dx * f - a.x, z0 + dz * f - a.z) > a.radius + 1.7) continue; sting(w, a, 'tenmoku', 6 + 5 * l, 0, 0, 0, 14 + 4 * l); if (!a.dead) haul(w, a, h.x, h.z, 0.85); } } } },
  { id: 'digin', name: 'Dig In', glaze: 'tenmoku', slot: 'passive', text: l => `Half a second after you stop running, you stand like a kiln: blows do ${pct(0.12 + 0.12 * l)} less to you and cannot push you.`,
    hooks: { onStep(w) { const n = w.hero.move.name; if (n === 'run' || n === 'dash') w.mem.dug = 0; else { const was = w.mem.dug ?? 0; w.mem.dug = was + DT; if (was < 0.5 && w.mem.dug >= 0.5) show(w, 'tenmoku.dig', w.hero.x, w.hero.z, 0.9, { id: 1 }); } }, taken(w, s, l) { return (w.mem.dug ?? 0) >= 0.5 && s.kind !== 'burn' ? 0.88 - 0.12 * l : 1; }, onHurt(w) { if ((w.mem.dug ?? 0) >= 0.5) w.hero.kx = w.hero.kz = 0; } } },
  { id: 'breakages', name: 'All Breakages', glaze: 'tenmoku', slot: 'passive', text: l => `Pots and furniture that break throw ${1 + l} heavy pieces at enemies for ${12 + 8 * l} damage each.`,
    hooks: { onProp(w, p, l) { for (const a of nearest(w, p.x, p.z, 6.5, 1 + l)) { const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz) || 1; w.shoot({ def: 'tenmoku.piece', x: p.x, z: p.z, y: 0.7, vx: (dx / d) * 14, vz: (dz / d) * 14, radius: 0.3, life: 0.6, glaze: 'tenmoku' }); } } },
    projectiles: { 'tenmoku.piece': { bat: false, step(w, p, wall) {
      for (const a of w.actors) if (!a.dead && a.spawnT <= 0 && Math.hypot(a.x - p.x, a.z - p.z) < a.radius + p.radius) { p.dead = true; const v = Math.hypot(p.vx, p.vz) || 1; sting(w, a, 'tenmoku', 12 + 8 * (w.hero.boons.find(b => b.id === 'breakages')?.level ?? 1), p.vx / v, p.vz / v, 7, 18); return; }
      if (wall || p.t > p.life) p.dead = true;
    } } } },
  { id: 'hangtime', name: 'Hang Time', glaze: 'tenmoku', slot: 'passive', text: l => `Enemies you have sent flying take ${pct(0.2 + 0.15 * l)} more from everything. Hitting one keeps it in the air.`,
    hooks: { scale(_w, a, _s, l) { return a.thrown > 0 ? 1.2 + 0.15 * l : 1; }, onHit(w, a) { if (a.ai.flying !== undefined && a.ai.flying > w.time - 0.12 && a.mass < 250) { a.thrown = Math.max(a.thrown, 0.4); a.vy = Math.max(a.vy, 3.4); if (a.y <= 0) a.y = 0.01; } }, onStep(w) { for (const a of w.actors) if (a.thrown > 0) a.ai.flying = w.time; } } },
  { id: 'gatheringweight', name: 'Gathering Weight', glaze: 'tenmoku', slot: 'passive', text: l => `Every enemy you stagger makes your finisher ${pct(0.08)} wider until you leave the room, up to ${pct(0.16 + 0.16 * l)}.`,
    hooks: { onRoom(w) { widen(w, 0); }, onStagger(w, a, l) { const was = w.hero.ai.gather ?? 0, now = Math.min(0.16 + 0.16 * l, was + 0.08); if (now > was) { widen(w, now); show(w, 'tenmoku.gather', a.x, a.z, 1, { id: a.id }); } } } },
]);
