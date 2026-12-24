// Ash vanishes: dashes, afterimages and evasion.
import type { Strike, World } from '../world.ts';
import { haul } from './tenmoku.ts';
import { family, nearest, owns, pct, ready, show, soon, sting, type BoonDef } from './kit.ts';

const level = (w: World, id: string) => w.hero.boons.find(b => b.id === id)?.level ?? 0;
/** A copy of the hero in ash that strikes a circle after `wait` seconds. `met`: whom the ones before it went for. */
export function image(w: World, x: number, z: number, r: number, dmg: number, wait: number, met: number[] = []) {
  w.zone('ash.image', x, z, r, wait); const heavy = owns(w, 'pallbearers'); if (heavy) { dmg *= 2; show(w, 'tenmoku.pull', x, z, 4); w.around(x, z, 5, a => haul(w, a, x, z, 0.8)); }
  soon(w, wait, () => {
    show(w, 'ash.strike', x, z, r); let hit = 0; w.around(x, z, r, (a, nx, nz) => { hit++; if (!met.length) met = [a.id]; sting(w, a, 'ash', dmg, nx, nz, 4, 14); if (!a.dead) w.status(a, 'slowed', 1, 1.5); });
    for (const p of w.room.props) if (!p.broken && Math.hypot(p.x - x, p.z - z) < r + p.r) w.hurtProp(p, dmg, 0, 0, 5);
    if (owns(w, 'greyarea')) cloud(w, x, z, 1.7, 2.2);
    if (hit && met.length <= level(w, 'crowdofone')) { const to = nearest(w, x, z, 7, 12).find(a => !met.includes(a.id) && Math.hypot(a.x - x, a.z - z) > r * 0.6); if (to) image(w, to.x, to.z, 1.7, heavy ? dmg / 2 : dmg, 0.32, [...met, to.id]); }
  });
}
/** Ash that hangs in the air. Never more than four of them, or the floor disappears. */
function cloud(w: World, x: number, z: number, r: number, life: number) { const old = w.zones.filter(q => q.def === 'ash.cloud'); if (old.length > 3) old[0]!.life = Math.min(old[0]!.life, old[0]!.t + 0.2); w.zone('ash.cloud', x, z, r, life); }
const inCloud = (w: World, x: number, z: number) => w.zones.some(q => q.def === 'ash.cloud' && Math.hypot(q.x - x, q.z - z) < q.r + 0.2);
/** A blow that passes through. `use` spends whatever made it miss; two boons are never spent on one blow. */
function miss(w: World, s: Strike, can: boolean, use: () => void): number {
  const h = w.hero; if (s.kind === 'burn' || h.ai.missed === w.time) return 1; if (!can) return 1;
  h.ai.missed = w.time; use(); h.invuln = Math.max(h.invuln, 0.45); show(w, 'ash.miss', h.x, h.z, 1, { id: 1, y: 1, nx: s.nx, nz: s.nz }); return 0;
}
const images = (w: World) => owns(w, 'afterthought', 'leftbehind', 'goldendouble');

export const ash: BoonDef[] = family('ash', [
  { id: 'afterthought', name: 'Afterthought', glaze: 'ash', slot: 'attack', text: l => `Your finisher leaves an afterimage that strikes the same ground again a moment later for ${16 + 10 * l} damage.`,
    hooks: { swingGlaze: 'ash', onSlam(w, x, z, r, l) { if (ready(w, 'afterthought', 0.3)) image(w, x, z, Math.max(1.6, r), 16 + 10 * l, 0.38); } },
    zones: { 'ash.image': {} } },
  { id: 'smokebreak', name: 'Smoke Break', glaze: 'ash', slot: 'special', text: l => `Your special leaves a cloud of ash where you stand. It slows enemies, and inside it blows do ${pct(CLOAK(l))} less to you.`,
    hooks: { specialGlaze: 'ash', onSpecial(w) { if (ready(w, 'smoke', 2)) cloud(w, w.hero.x, w.hero.z, 2.3, 4); }, taken(w, _s, l) { return inCloud(w, w.hero.x, w.hero.z) ? 1 - CLOAK(l) : 1; } },
    zones: { 'ash.cloud': { step(w, z, tick) { if (tick) w.around(z.x, z.z, z.r, a => w.status(a, 'slowed', 1, 0.6)); } } } },
  { id: 'lightsout', name: 'Lights Out', glaze: 'ash', slot: 'ember', text: l => `Without your Ember you are hard to see. While it is out you run ${pct(0.08 * l)} faster, and the first blow after each throw misses.`,
    hooks: { onEmber(w) { w.mem.dark = 1; }, onEmberHome(w) { w.mem.dark = 0; }, taken(w, s) { return miss(w, s, !!w.mem.dark && w.hero.emberOut > 0, () => { w.mem.dark = 0; }); },
      onStep(w, l) { const m = w.hero.ai, want = w.hero.emberOut ? 0.08 * l : 0, was = m.dark ?? 0; if (want !== was) { w.mods.speed += want - was; m.dark = want; } } } },
  { id: 'leftbehind', name: 'Left Behind', glaze: 'ash', slot: 'dash', text: l => `Your dash leaves an afterimage behind. It bursts for ${14 + 8 * l} damage and slows whoever came for you.`,
    hooks: { dashGlaze: 'ash', onDash(w, l) { image(w, w.hero.x, w.hero.z, 1.8, 14 + 8 * l, 0.45); } } },
  { id: 'closecall', name: 'Close Call', glaze: 'ash', slot: 'dash', text: l => `Dash out of a blow just before it lands and you get the dash back, and deal ${pct(0.2 + 0.2 * l)} more damage for 2 seconds.`,
    hooks: { onDash(w) { const h = w.hero; if (!(w.telegraphs.some(t => t.hostile && t.dur - t.t < 0.42 && t.dur - t.t > -0.02 && w.inShape(t)) || w.projectiles.some(p => p.hostile && !p.dead && p.y < 2 && Math.hypot(p.x - h.x, p.z - h.z) < 1.7))) return; w.mem.close = w.time + 2.2; if (ready(w, 'close.back', 0.5)) h.dashes = Math.min(h.maxDashes, h.dashes + 1); show(w, 'ash.close', h.x, h.z, 1, { id: 1, y: 1 }); },
      scale(w, _a, _s, l) { return (w.mem.close ?? -1) > w.time ? 1.2 + 0.2 * l : 1; } } },
  { id: 'lightfeet', name: 'Light Feet', glaze: 'ash', slot: 'passive', max: 2, text: l => l === 1 ? 'You can dash once more before you have to wait.' : 'Your dashes come back half again as fast.',
    hooks: { onGain(w, l) { const h = w.hero; if (l === 1) { h.maxDashes++; h.dashes++; } else w.mods.dash += 0.5; } } },
  { id: 'greyarea', name: 'Grey Area', glaze: 'ash', slot: 'passive', text: l => `Afterimages leave ash hanging where they strike. It slows enemies, and everything hits them ${pct(0.1 + 0.1 * l)} harder inside it.`, needs: w => images(w) || owns(w, 'smokebreak'),
    hooks: { scale(w, a, _s, l) { return inCloud(w, a.x, a.z) ? 1.1 + 0.1 * l : 1; } } },
  { id: 'notthere', name: 'Not There', glaze: 'ash', slot: 'passive', text: l => `Every ${REST(l)} seconds, the next blow goes straight through you.`,
    hooks: { taken(w, s, l) { return miss(w, s, (w.mem.solid ?? 0) <= w.time, () => { w.mem.solid = w.time + REST(l); }); }, onStep(w) { if (w.mem.solid && w.mem.solid <= w.time) { w.mem.solid = 0; show(w, 'ash.ready', w.hero.x, w.hero.z, 1, { id: 1, y: 1 }); } } } },
  { id: 'crowdofone', name: 'Crowd of One', glaze: 'ash', slot: 'passive', text: l => `An afterimage that hits something sends another to the next enemy, ${['once', 'twice', 'three times'][l - 1]} in a row.`, needs: images, hooks: {} },
]);
function CLOAK(l: number) { return 0.2 + 0.15 * l; }
function REST(l: number) { return 15 - 3 * l; }
