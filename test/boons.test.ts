// Every boon does what its card says, with every weapon, and no combination loops or breaks a run.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { World, DT, has, type Body } from '../src/sim/world.ts'; import { Bot } from '../src/sim/bot.ts'; import { BOONS, offersFor } from '../src/sim/boons/index.ts'; import { WEAPONS } from '../src/sim/weapons/index.ts';
import { plainSetup } from '../src/sim/rules.ts'; import type { Input, WeaponId } from '../src/sim/types.ts';
const idle: Input = { mx: 0, mz: 0, ax: 0, az: 0, attack: false, attackHeld: false, special: false, specialHeld: false, ember: false, dash: false, interact: false };
/** An endless empty fight with these boons, and enemies that only stand there. */
const arena = (...boons: string[]) => {
  const w = new World(3); for (let i = 0; i < 400; i++) w.step(idle); w.actors.length = 0; w.zones.length = 0; w.room.wave = w.room.waves.length - 1; const h = w.hero, r = w.room; r.pillars.length = r.props.length = 0; r.grid.fill(1); h.x = h.px = r.moon.x; h.z = h.pz = r.moon.z; h.invuln = 0; for (const b of boons) w.addBoon(b); w.events.length = 0; return w;
};
const foe = (w: World, dx: number, dz = 0, hp = 1000): Body => { const a = w.body('enemy', 'waster', w.hero.x + dx, w.hero.z + dz); a.radius = 0.6; a.hp = a.maxHp = hp; a.poise = a.maxPoise = 1e6; Object.assign(a.ai, { cd: 99, rush: 99, side: 1 }); a.hitstop = 1e9; w.actors.push(a); return a; };
const step = (w: World, secs = DT, inp = idle) => { for (let i = 0, n = Math.round(secs / DT); i < Math.max(1, n); i++) { w.clearT = 0; w.step(inp); } };
const blow = { base: 20, kind: 'light', nx: 1, nz: 0, knock: 0, poise: 5, slot: 'attack' } as const;
const saw = (w: World, name: string) => w.events.filter(e => e.e === 'fx' && e.name === name).length;

// ---------- Celadon ----------
test('four cracks shatter, once, and hurt those beside it', () => {
  const w = arena('crackleglaze'), a = foe(w, 2), b = foe(w, 3.4), c = foe(w, 9); for (let i = 0; i < 3; i++) w.damage(a, blow); step(w, 0.3); assert.equal(has(a, 'crazed')!.stacks, 3); assert.equal(saw(w, 'celadon.shatter'), 0);
  const hp = a.hp; w.damage(a, blow); step(w, 0.3); assert.equal(saw(w, 'celadon.shatter'), 1); assert.ok(!has(a, 'crazed') && hp - a.hp > 50 && b.hp < 990 && c.hp === 1000);
  w.damage(a, blow); assert.ok(!has(a, 'crazed'), 'fresh skin holds for a moment'); step(w, 1); w.damage(a, blow); assert.ok(has(a, 'crazed'));
});
test('Hairline cracks first and shatters second', () => { const w = arena('hairline'), a = foe(w, 2); w.damage(a, { ...blow, slot: 'special' }); assert.equal(has(a, 'crazed')!.stacks, 2); step(w, 0.5); w.damage(a, { ...blow, slot: 'special' }); step(w, 0.2); assert.equal(saw(w, 'celadon.shatter'), 1); });
test('a ring of shatters runs through a crowd and ends', () => {
  const w = arena('crackleglaze', 'sympathy', 'sympathy', 'sympathy', 'sherdstorm', 'passiton'); for (let i = 0; i < 12; i++) foe(w, Math.cos(i) * 2, Math.sin(i) * 2, 1e5); for (const a of w.actors) w.status(a, 'crazed', 2, 9);
  w.damage(w.actors[0]!, { ...blow, heavy: true }); step(w, 12); const n = saw(w, 'celadon.shatter'); assert.ok(n >= 12 && n < 260, 'shatters ' + n);
});
test('Past Mending breaks the weak but never a boss', () => {
  for (const boss of [false, true]) { const w = arena('crackleglaze', 'pastmending'), a = foe(w, 2, 0, 1000); a.hp = 160; if (boss) w.room.boss = a.def; w.status(a, 'crazed', 4, 9); w.damage(a, { ...blow, base: 1 }); step(w, 0.3); assert.equal(a.dead, !boss); w.room.boss = null; }
});
test('Thin Ice cracks once a dash and gives one back', () => { const w = arena('thinice', 'thinice', 'thinice', 'thinice'), a = foe(w, 1.6); step(w, DT, { ...idle, dash: true, mx: 1 }); step(w, 0.4); assert.ok(saw(w, 'celadon.shatter') === 1 && !a.dead); assert.equal(w.hero.dashes, 2); });
test('Thermal Shock adds a crack only while the Ember is out', () => { const w = arena('thermalshock', 'crackleglaze'), a = foe(w, 3); w.damage(a, blow); assert.equal(has(a, 'crazed')!.stacks, 1); w.hero.emberOut = 1; w.damage(a, blow); assert.equal(has(a, 'crazed')!.stacks, 3); });
// ---------- Lustre ----------
test('Gilt Edge builds up and is spent by the crit it causes', () => { const w = arena('giltedge'), a = foe(w, 2, 0, 1e6); let crits = 0; for (let i = 0; i < 400; i++) { w.events.length = 0; w.damage(a, blow); if (w.events.some(e => e.e === 'hit' && e.crit)) { crits++; assert.ok(w.mods.crit < 0.06); } } assert.ok(crits > 70 && crits < 180, 'crits ' + crits); });
test('Sure of It makes one blow certain', () => { const w = arena('sureofit'), a = foe(w, -3, 0, 1e6); step(w, DT, { ...idle, dash: true, mx: 1 }); step(w, 0.3); w.events.length = 0; w.damage(a, blow); assert.ok(w.events.some(e => e.e === 'hit' && e.crit)); assert.ok(w.mods.crit < 0.06); step(w, DT, { ...idle, dash: true, mx: -1 }); step(w, 1.4); assert.ok(w.mods.crit < 0.06, 'it runs out'); });
test('Paid in Full takes grog once, and nothing without it', () => { const w = arena('paidinfull'), h = w.hero; h.hp = 5; h.grog = 160; w.hurtHero({ ...blow, base: 99 }); assert.ok(!h.dead && h.grog === 10 && h.hp > 30); h.invuln = 0; h.hp = 5; w.hurtHero({ ...blow, base: 99 }); assert.ok(h.dead); });
test('Open Seam needs two crits and spills grog', () => { const w = arena('openseam'), a = foe(w, 2); w.mods.crit = 1; w.damage(a, blow); assert.equal(saw(w, 'lustre.seam'), 1); step(w, 0.4); w.damage(a, blow); assert.equal(saw(w, 'lustre.tear'), 1); assert.equal(w.pickups.length, 1); });
test('a disc skips from body to body, never back', () => { const w = arena('skippingstones', 'skippingstones'), a = foe(w, 2), b = foe(w, 4), c = foe(w, 4, 2.5), d = foe(w, 13); w.mods.crit = 1; w.damage(a, blow); const hp = a.hp; step(w, 1.5); assert.ok(b.hp < 1000 && c.hp < 1000 && d.hp === 1000 && a.hp === hp); });
test('Called In cuts on the way and Fill the Cracks mends', () => { const w = arena('calledin', 'fillthecracks'), a = foe(w, 3); for (let i = 0; i < 9; i++) { w.drop('grog', w.hero.x + 5.5, w.hero.z, 1); const p = w.pickups.at(-1)!; p.vx = p.vz = 0; } w.hero.hp = 50; step(w, 0.1); step(w, DT, { ...idle, special: true }); step(w, 1.5); assert.ok(a.hp < 1000, 'cut'); assert.ok(w.hero.grog >= 8, 'home ' + w.hero.grog); assert.ok(w.hero.hp > 50); });
test('Not a Scratch grows, stops, and is lost', () => { const w = arena('notascratch'); foe(w, 9); step(w, 30); assert.ok(Math.abs(w.mods.crit - 0.25) < 1e-9, '' + w.mods.crit); w.hero.invuln = 0; w.hurtHero(blow); assert.ok(Math.abs(w.mods.crit - 0.05) < 1e-9); });

// ---------- Ash ----------
test('afterimages strike late, then follow the crowd as often as they may', () => { const w = arena('leftbehind', 'crowdofone', 'crowdofone'), a = foe(w, -0.8), b = foe(w, -4.5), c = foe(w, -8.5), d = foe(w, -12); step(w, DT, { ...idle, dash: true, mx: 1 }); step(w, 0.3); assert.equal(a.hp, 1000); step(w, 0.2); assert.ok(a.hp < 1000 && b.hp === 1000 && has(a, 'slowed')); step(w, 1.5); assert.ok(b.hp < 1000 && c.hp < 1000 && d.hp === 1000); });
test('one blow misses, is not doubled up, and the next one lands', () => {
  const w = arena('notthere', 'lightsout'), h = w.hero; w.mem.dark = 1; h.emberOut = 1; assert.ok(!w.hurtHero(blow)); assert.equal(saw(w, 'ash.miss'), 1); assert.ok(h.hp === 100 && h.invuln > 0.3); step(w, 1); assert.ok(!w.hurtHero(blow), 'the second boon still had its turn'); step(w, 1); assert.ok(w.hurtHero(blow)); assert.ok(h.hp <= 80); step(w, 13); h.invuln = 0; assert.ok(!w.hurtHero(blow), 'and back again');
});
test('Close Call needs a blow about to land', () => { for (const left of [0.2, 0.9]) { const w = arena('closecall'), h = w.hero; w.telegraph({ shape: 'circle', x: h.x, z: h.z, r: 1, dur: left }); step(w, DT, { ...idle, dash: true, mx: 1 }); assert.equal(saw(w, 'ash.close'), left < 0.4 ? 1 : 0); assert.equal(h.dashes, left < 0.4 ? 2 : 1); } });
test('Lights Out gives back the speed it lends', () => { const w = arena('lightsout'), was = w.mods.speed; step(w); w.hero.emberOut = 1; step(w); assert.ok(w.mods.speed > was); w.hero.emberOut = 0; step(w); assert.ok(Math.abs(w.mods.speed - was) < 1e-9); });
test('a cloud shelters and slows', () => { const w = arena('smokebreak'), a = foe(w, 1.5); step(w, DT, { ...idle, special: true }); step(w, 0.6); assert.ok(has(a, 'slowed')); w.hero.invuln = 0; w.hurtHero({ ...blow, base: 40 }); assert.equal(Math.round(w.hero.hp), 74); });
// ---------- Raku ----------
test('a fuse counts blows, and goes off even if its enemy breaks first', () => { let w = arena('shortfuse'), a = foe(w, 2), b = foe(w, 3.2); for (let i = 0; i < 3; i++) w.damage(a, blow); step(w, 0.8); assert.equal(b.hp, 1000); step(w, 0.3); assert.equal(saw(w, 'raku.boom'), 1); assert.ok(b.hp < 980); w = arena('shortfuse'); a = foe(w, 2, 0, 5); b = foe(w, 3.2); a.hp = 30; w.damage(a, blow); w.damage(a, blow); assert.ok(a.dead); step(w, 0.3); assert.ok(b.hp < 1000); });
test('explosions chain through the weak and stop', () => { const w = arena('lidoff', 'chainreaction', 'fedbyfire'); for (let i = 0; i < 8; i++) foe(w, 1.5 + i * 1.6, 0, 20); w.hero.hp = 40; w.hero.x -= 0; step(w, DT, { ...idle, special: true }); step(w, 3); assert.ok(w.actors.length === 0, 'left ' + w.actors.length); assert.equal(saw(w, 'raku.boom'), 9); assert.ok(w.hero.hp > 45); });
test('Lid Off never takes the last of it', () => { const w = arena('lidoff'); w.hero.hp = 2; step(w, DT, { ...idle, special: true }); step(w, 0.2); assert.equal(w.hero.hp, 2); });
test('a grudge is kept until the finisher', () => { const w = arena('grudge'), a = foe(w, 2); w.hurtHero(blow); w.hooks.forEach(b => b.h.onSlam?.(w, a.x, a.z, 1, b.level)); step(w, 0.2); assert.ok(a.hp < 950 && !w.mem.grudge); });
test('Emergency Vent opens once a room', () => { const w = arena('emergencyvent'), h = w.hero; h.hp = 40; w.hurtHero(blow); assert.equal(saw(w, 'raku.boom'), 1); assert.ok(h.invuln >= 1.5); h.invuln = 0; w.hurtHero({ ...blow, base: 5 }); assert.equal(saw(w, 'raku.boom'), 1); });
test('Warm Welcome waits for an Ember that hit something', () => { const w = arena('warmwelcome'), a = foe(w, 2); w.hero.emberOut = 1; w.drop('ember', w.hero.x, w.hero.z, 1); step(w, 2); assert.equal(saw(w, 'raku.boom'), 0); w.mem.guest = 1; w.drop('ember', w.hero.x, w.hero.z, 1); step(w, 2); assert.equal(saw(w, 'raku.boom'), 1); assert.ok(a.hp < 1000); });

// ---------- Oxblood ----------
test('Burn Out sets fire first and spends it second', () => { const w = arena('burnout'), a = foe(w, 2), sp = { ...blow, slot: 'special' as const }; w.damage(a, sp); assert.equal(has(a, 'scorch')!.stacks, 3); w.status(a, 'scorch', 5); step(w, 0.45); const hp = a.hp; w.damage(a, sp); assert.ok(!has(a, 'scorch') && hp - a.hp > 60, '' + (hp - a.hp)); });
test('Scorch spreads down to nothing, never up', () => { const w = arena('catching', 'catching', 'catching'); for (let i = 0; i < 6; i++) foe(w, i * 1.4 - 3, 1.5, 1e5); w.status(w.actors[0]!, 'scorch', 12, 4); step(w, 3); assert.ok(w.actors.filter(a => has(a, 'scorch')).length > 2); step(w, 12); assert.equal(w.actors.filter(a => has(a, 'scorch')).length, 0); });
test('Pilot Light and Stoke Hole leave fire, and Fire Walker needs to stand in it', () => { const w = arena('pilotlight', 'stokehole', 'firewalker'), a = foe(w, 4, 0, 1e4); a.embered = true; a.ai.emberT = 3; step(w, 0.5); assert.ok(w.zones.some(z => z.def === 'fire')); const hit = () => { const hp = a.hp; for (let i = 0; i < 60; i++) w.damage(a, { ...blow, slot: 'passive' }); return hp - a.hp; }; const cold = hit(); w.hooks.forEach(b => b.h.onSlam?.(w, w.hero.x, w.hero.z, 1.5, b.level)); step(w, 0.1); assert.ok(hit() > cold * 1.2); });
// ---------- Cobalt ----------
test('a charge waits for the next blow, and only one boon spends it', () => { const w = arena('stormfront', 'groundfault', 'conductor'), a = foe(w, 2), b = foe(w, 3.5); w.damage(a, { ...blow, slot: 'special' }); assert.ok(has(a, 'charged') && has(b, 'charged')); step(w, 0.2); w.events.length = 0; w.damage(a, blow); assert.ok(!has(a, 'charged')); assert.equal(w.events.filter(e => e.e === 'hit' && e.id === a.id && e.kind === 'arc').length, 1); });
test('three charges close the circuit', () => { const w = arena('closedcircuit'), l = [foe(w, 2), foe(w, 4), foe(w, -3)]; for (const a of l.slice(0, 2)) w.status(a, 'charged', 1); step(w, 0.1); assert.equal(l[0]!.hp, 1000); w.status(l[2]!, 'charged', 1); step(w, 0.1); assert.ok(l.every(a => a.hp < 976 && has(a, 'charged'))); const hp = l[0]!.hp; step(w, 1.5); assert.equal(l[0]!.hp, hp, 'and waits two seconds'); });
test('Wool Socks need twelve metres', () => { const w = arena('woolsocks'), a = foe(w, 9, 0); for (let i = 0; i < 4; i++) step(w, 0.4, { ...idle, mx: i % 2 ? 1 : -1 }); assert.equal(saw(w, 'cobalt.full'), 0); for (let i = 0; i < 4; i++) step(w, 0.4, { ...idle, mx: i % 2 ? 1 : -1 }); assert.equal(saw(w, 'cobalt.full'), 1); w.events.length = 0; w.damage(a, blow); w.damage(a, blow); assert.equal(w.events.filter(e => e.e === 'hit' && e.kind === 'arc').length, 1); });
// ---------- Tenmoku ----------
test('Dragnet brings them along, also when the dash turns into an attack', () => { for (const attack of [false, true]) { const w = arena('dragnet'), a = foe(w, 1, 1.2); a.hitstop = 0; a.ai.cd = 99; const far = () => Math.hypot(a.x - w.hero.x, a.z - w.hero.z); step(w, 0.1, { ...idle, dash: true, mx: 1 }); step(w, 0.1, { ...idle, attack, ax: 99 }); step(w, 0.5); assert.ok(a.hp < 1000 && far() < 2.9, 'far ' + far()); } });
test('Lead Core pulls, Dig In shelters, Gathering Weight is lost at the door', () => {
  let w = arena('leadcore'); const a = foe(w, 3), b = foe(w, 5.8); a.embered = true; a.ai.emberT = 5; b.hitstop = 0; const x = b.x; step(w, 1); assert.ok(b.x < x - 0.7, 'pulled ' + (x - b.x));
  w = arena('digin', 'digin'); step(w, 0.6); w.hurtHero({ ...blow, base: 50, knock: 9 }); assert.equal(Math.round(w.hero.hp), 68); assert.equal(w.hero.kx, 0); w.hero.invuln = 0; step(w, 0.4); w.hero.invuln = 0; step(w, 0.1, { ...idle, mx: 1 }); w.hurtHero({ ...blow, base: 10 }); assert.equal(Math.round(w.hero.hp), 58);
  w = arena('gatheringweight', 'deadweight'); const was = w.mods.slamR; for (let i = 0; i < 9; i++) w.hooks.forEach(q => q.h.onStagger?.(w, foe(w, 2), q.level)); assert.ok(Math.abs(w.mods.slamR - was - 0.32) < 1e-9); w.nextRoom(); assert.ok(Math.abs(w.mods.slamR - was) < 1e-9);
});
test('broken pots are thrown at enemies', () => { const w = arena('breakages'), a = foe(w, 3); w.room.props.push({ id: 900, def: 'jarM', x: w.hero.x + 1, z: w.hero.z, r: 0.4, facing: 0, seed: 1, hp: 1, broken: false, lit: false, solid: true, shake: 0 }); w.hurtProp(w.room.props[0]!, 9, 1, 0, 5); step(w, 0.4); assert.ok(a.hp < 1000); });
// ---------- Pairs ----------
test('pairs wait for both glazes and there are seven, two for each glaze', () => {
  const all = Object.values(BOONS), p = all.filter(b => b.pair), n: Record<string, number> = {}; assert.equal(p.length, 7); for (const b of p) for (const g of b.pair!) n[g] = (n[g] ?? 0) + 1; assert.ok(Object.values(n).every(k => k === 2) && Object.keys(n).length === 7);
  for (const g of Object.keys(n)) assert.equal(all.filter(b => b.glaze === g && !b.pair).length, 9, g);
  let seen = 0; for (let s = 1; s < 300; s++) { const w = arena('crackleglaze', 'deadweight'); w.rng.next(); for (let k = 0; k < s % 7; k++) w.rng.next(); const o = offersFor(w); for (const q of o) if (BOONS[q.id]!.pair) { assert.equal(q.id, 'faultline'); seen++; } if (s > 40) break; } assert.ok(seen > 2, 'offered ' + seen);
});
test('each pair does its work', () => {
  let w = arena('faultline'), l = [foe(w, 4), foe(w, 7), foe(w, 4, 4)]; w.hooks.forEach(b => b.h.onSlam?.(w, w.hero.x + 1.5, w.hero.z, 1.5, b.level)); step(w, 0.6); assert.ok(l[0]!.hp < 1000 && l[1]!.hp < 1000 && l[2]!.hp === 1000); assert.equal(has(l[1]!, 'crazed')!.stacks, 2);
  w = arena('fulgurite', 'crackleglaze'); l = [foe(w, 2), foe(w, 6)]; w.status(l[0]!, 'crazed', 3, 9); w.damage(l[0]!, blow); step(w, 0.6); assert.equal(saw(w, 'cobalt.strike'), 1); assert.ok(l[1]!.hp < 1000);
  w = arena('overfired', 'slowburn'); l = [foe(w, 2, 0, 1e4), foe(w, 3.4, 0, 1e4)]; w.status(l[0]!, 'scorch', 10, 4); step(w, 0.1); assert.equal(saw(w, 'raku.boom'), 1); assert.ok(has(l[1]!, 'scorch')); step(w, 20); assert.ok(saw(w, 'raku.boom') < 30 && !has(l[0]!, 'scorch'), 'it ends');
  w = arena('balllightning', 'lidoff'); l = [foe(w, 2), foe(w, 7)]; step(w, DT, { ...idle, special: true }); step(w, 3.5); assert.ok(l[1]!.hp < 1000, 'the ball arrives'); step(w, 2); assert.equal(w.projectiles.length, 0);
  w = arena('pallbearers', 'leftbehind'); l = [foe(w, -3)]; l[0]!.hitstop = 0; step(w, DT, { ...idle, dash: true, mx: 1 }); step(w, 0.6); assert.ok(l[0]!.hp < 970, 'dragged in and struck, ' + l[0]!.hp);
  w = arena('goldendouble'); l = [foe(w, 2)]; w.mods.crit = 1; w.damage(l[0]!, blow); step(w, 0.1); const hp = l[0]!.hp; step(w, 0.5); assert.ok(l[0]!.hp < hp);
  w = arena('moltengold'); l = [foe(w, 0.5, 0, 10)]; w.status(l[0]!, 'scorch', 1); w.hero.hp = 50; w.damage(l[0]!, blow); step(w, 3); assert.ok(w.hero.hp > 52 && w.hero.hp < 57, 'mended to ' + w.hero.hp);
});

// ---------- All of them ----------
test('every boon changes something the player can see, with every weapon', () => {
  for (const weapon of Object.keys(WEAPONS) as WeaponId[]) for (const b of Object.values(BOONS)) {
    if (b.pair || b.id === 'paidinfull' || b.id === 'emergencyvent') continue; // the pairs have their own tests, and so do the two that wait for the hero to be nearly broken
    // The same fight twice, side by side, until the boon makes a difference.
    let same = true;
    for (const seed of [21, 34, 55]) { if (!same) break; // some wait for a rare moment, so give them three different fights
    const start = (extra: string[]) => { const w = new World(seed, { setup: plainSetup(seed, weapon) }); w.nextRoom(); w.hero.grog = 20; w.hero.hp = 45; for (const id of [...(BASE[b.glaze] ?? []), ...extra]) w.addBoon(id); w.events.length = 0; return { w, bot: new Bot(4, 0.6) }; }, one = start([b.id, b.id]), two = start([]);
    const sign = ({ w, bot }: typeof one) => { w.hero.hp = Math.max(w.hero.hp, 30); w.step(bot.step(w)); let k = w.hero.x; for (const e of w.events) k += e.e.length + (e.e === 'hit' ? e.dmg : 0); w.events.length = 0; for (const a of w.actors) k += a.hp + a.x; return k; };
    for (let t = 0; same && t < 100; t += DT) same = sign(one) === sign(two);
    }
    assert.ok(!same, `${b.id} with ${weapon}`);
  }
});
/** Something for a glaze's passives to work with. */
const BASE: Record<string, string[]> = { celadon: ['crackleglaze'], lustre: ['giltedge'], oxblood: ['slowburn', 'hotfoot'], cobalt: ['livewire', 'staticcling', 'stormfront'], ash: ['afterthought', 'leftbehind'], raku: ['shortfuse', 'headfirst'] };
test('holding every boon at its highest level neither loops nor breaks a run', () => {
  for (const weapon of Object.keys(WEAPONS) as WeaponId[]) { const w = new World(8, { setup: plainSetup(8, weapon) }), bot = new Bot(8, 0.8); for (const b of Object.values(BOONS)) for (let l = 0; l < (b.max ?? 3); l++) w.addBoon(b.id); w.room.index = 7;
    for (let t = 0; t < 45 && w.phase !== 'won'; t += DT) { w.hero.hp = w.hero.maxHp; w.step(bot.step(w)); assert.ok(w.events.length < 900, 'events in one step: ' + w.events.length); w.events.length = 0; assert.ok(w.projectiles.length < 90 && w.zones.length < 48 && w.pickups.length < 400, `${w.projectiles.length} ${w.zones.length} ${w.pickups.length}`); for (const a of [w.hero, ...w.actors]) assert.ok(Number.isFinite(a.x + a.z + a.hp), a.def); } }
});
test('texts are short and plain, names are unique, and nothing is offered without what it needs', () => {
  const names = new Set<string>(); for (const b of Object.values(BOONS)) { assert.ok(!names.has(b.name), b.name); names.add(b.name); for (let l = 1; l <= (b.max ?? 3); l++) { const t = b.text(l); assert.ok(t.length <= 175 && !/[—–]|crescent|blade|third hit/i.test(t), b.id + ': ' + t.length); } }
  for (let s = 1; s < 200; s++) for (const o of offersFor(new World(s))) assert.ok(!BOONS[o.id]!.needs && !BOONS[o.id]!.pair, o.id);
});
