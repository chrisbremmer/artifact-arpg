// Visual effects: turns SimEvents and world state into particles, decals, ribbons and light. Look: ceramic, fire and molten glaze.
import * as THREE from 'three';
import type { Actor, GlazeId, HitKind, SimEvent, WorldView } from '../sim/types.ts';
import { GLAZE } from './contracts.ts';
import type { BurstName, Engine, Mood, Vfx } from './contracts.ts';
import { DEC, SPR, bakeTextures } from './vfx/atlas.ts';
import { DM, createDecals, createTelegraphs, createZones } from './vfx/ground.ts';
import { MODE, createParticles } from './vfx/particles.ts';
import { createBolts, createTrails } from './vfx/ribbons.ts';
import { makeShared, rgb } from './vfx/shared.ts';
import type { RGB } from './vfx/shared.ts';
import { createThings } from './vfx/things.ts';
import { CONTENT_FX, type FxKit, type Pal } from './vfx/content/index.ts';
import { ownerOf, ownerOfDef } from '../sim/owner.ts';

// Fire ramp (linear HDR): heart, body, rim.
const HEART: RGB = [2.7, 1.3, 0.34], FIRE: RGB = [1.75, 0.4, 0.04], RIM: RGB = [0.42, 0.03, 0.004], WHITE: RGB = [3.6, 2.8, 1.9];
const DUST: RGB = rgb('#8d8378'), DUST2: RGB = rgb('#5c5a60'), SMOKE: RGB = rgb('#2a2528'), CLAY: RGB = rgb('#6b5546'), TERRA: RGB = rgb('#a4512e'), PALE: RGB = rgb('#d9b89a'), CERAMIC: RGB = rgb('#e8dfd0'), SLATE: RGB = rgb('#59606e');
const LEAF: RGB = rgb('#ffc04a', 1.15), GLINT: RGB = [3, 1.9, 0.55];
const pal = (id: GlazeId): Pal => ({ hot: rgb(GLAZE[id].hot, 2.2), mid: rgb(GLAZE[id].base, 2.1), rim: rgb(GLAZE[id].base, 0.4), hex: GLAZE[id].hot });
const PAL = Object.fromEntries((Object.keys(GLAZE) as GlazeId[]).map(k => [k, pal(k)])) as Record<GlazeId, Pal>;
PAL.tenmoku = { hot: [2.5, 0.95, 0.2], mid: [1.05, 0.27, 0.035], rim: [0.16, 0.03, 0.008], hex: GLAZE.tenmoku.hot };
PAL.oxblood = { hot: [3, 1.05, 0.2], mid: [1.9, 0.27, 0.035], rim: [0.42, 0.014, 0.008], hex: '#ff6a2c' };
/** Marks on the floor. Red belongs to danger alone, so oxblood burns orange down there. */
const onFloor = (c: Pal): RGB => (c === PAL.oxblood ? FIRE : c.mid);
const HERO: Pal = { hot: HEART, mid: FIRE, rim: RIM, hex: '#ff9a40' };
const BODY: Record<string, RGB> = { hero: CERAMIC, waster: TERRA, slipjar: rgb('#7d5a45') };
for (const id in CONTENT_FX) { const b = CONTENT_FX[id]!.body; if (b) BODY[id] = rgb(b); }
const PROP: Record<string, RGB> = { jarS: TERRA, jarM: rgb('#b0623a'), jarL: rgb('#8f4a2d'), crate: rgb('#6a4a30'), urn: rgb('#7c8a86'), brazier: SLATE, shelf: rgb('#6a4a30'), plates: PALE, column: SLATE };

const R = Math.random, rr = (a: number, b: number) => a + (b - a) * R(), TAU = Math.PI * 2;

export function createVfx(engine: Engine): Vfx {
  const root = new THREE.Group(); root.name = 'vfx'; root.matrixAutoUpdate = false; engine.scene.add(root);
  const sh = makeShared(), tex = bakeTextures(engine.renderer); sh.tTile.value = tex.tile; sh.tSprite.value = tex.sprite; sh.tDecal.value = tex.decal;
  const ps = createParticles(root, sh), p = ps.p, decals = createDecals(root, sh), teles = createTelegraphs(root, sh), zones = createZones(root, sh), trails = createTrails(root, sh, engine.camera), bolts = createBolts(root, sh, engine.camera), things = createThings(root, sh);
  const tint = new THREE.Color();

  // Recent flashes light the smoke around them.
  let lk = 0; const lit = [0, 1, 2, 3].map(() => ({ c: [0, 0, 0] as [number, number, number], t: 0, life: 1 }));
  function light(x: number, y: number, z: number, hex: THREE.ColorRepresentation, i: number, r: number, life: number) {
    engine.light(x, y, z, hex, i, r, life); const k = lk++ % 4, l = lit[k]!; sh.uL.value[k]!.set(x, y, z, r); tint.set(hex); l.c[0] = tint.r * i * 0.12; l.c[1] = tint.g * i * 0.12; l.c[2] = tint.b * i * 0.12; l.t = 0; l.life = life;
  }

  // ---------- Building blocks. (nx,ny,nz) is the way the matter flies. ----------
  function sparks(x: number, y: number, z: number, nx: number, ny: number, nz: number, n: number, speed: number, spread: number, c: Pal, size = 0.03, life = 0.42) {
    const ang = Math.atan2(nx, nz), flat = Math.hypot(nx, nz);
    for (let i = 0; i < n; i++) {
      const u = R() * R(), a = ang + (R() - 0.5) * 2 * spread, s = speed * (0.25 + 0.95 * (1 - u)), up = ny + (R() - 0.3) * spread * 0.9; p.reset(); p.x = x; p.y = y; p.z = z;
      p.vx = Math.sin(a) * s * flat; p.vz = Math.cos(a) * s * flat; p.vy = up * s * 0.75; p.life = life * rr(0.45, 1.5); p.s0 = size * rr(0.7, 1.5); p.s1 = p.s0 * 0.35; p.drag = 3.2; p.grav = 13; p.bounce = 0.45; p.stretch = rr(0.02, 0.042); p.sprite = SPR.streak; p.c0 = R() < 0.3 ? WHITE : c.hot; p.c1 = c.mid; ps.emit();
    }
  }
  // Several hits in one beat share one flash. `glare` counts recent blows and drains in about a quarter second; the more there are, the less each adds.
  let glareT = -1, glare = 0;
  const share = (add: number) => { const now = sh.uTime.value; glare = Math.max(0, glare - Math.max(0, now - glareT) * 9); glareT = now; const k = 1 / (1 + 0.55 * glare); glare = Math.min(10, glare + add); return k; };
  function star(x: number, y: number, z: number, size: number, c: Pal, life = 0.09) {
    const k = share(1); size *= 0.3 + 0.7 * k;
    p.reset(); p.x = x; p.y = y; p.z = z; p.s0 = size * 0.7; p.s1 = size * 1.15; p.rot = R() * TAU; p.life = life; p.sprite = SPR.star; p.c0 = WHITE; p.c1 = c.hot; p.opacity = 0.35 + 0.65 * k; ps.emit();
    p.sprite = SPR.halo; p.mode = MODE.halo; p.s0 = size * 1.3; p.s1 = size * 0.9; p.life = life * 1.5; p.c0 = c.mid; p.c1 = c.mid; p.opacity = 0.55 * k; ps.emit();
  }
  /** A cut across the target, along the blade's travel. */
  function cut(x: number, y: number, z: number, nx: number, nz: number, size: number, c: Pal) {
    p.reset(); p.x = x; p.y = y; p.z = z; p.vx = nx * 0.4; p.vz = nz * 0.4; p.life = 0.12; p.s0 = size * 0.6; p.s1 = size * 1.25; const cs = (nx - nz) * 0.7071, sn = -(nx + nz) * 0.7071 * 0.77; p.rot = -Math.atan2(sn, cs) + rr(-0.2, 0.2) + 1.57; p.sprite = SPR.cut; p.c0 = WHITE; p.c1 = c.hot; ps.emit();
  }
  function chips(x: number, y: number, z: number, nx: number, ny: number, nz: number, n: number, speed: number, spread: number, c: RGB, size = 0.06, heat = 0) {
    const ang = Math.atan2(nx, nz), flat = Math.hypot(nx, nz);
    for (let i = 0; i < n; i++) {
      const a = ang + (R() - 0.5) * 2 * spread, s = speed * rr(0.3, 1.15), k = size * (0.45 + 1.1 * R() * R()); p.reset(); p.x = x + rr(-0.12, 0.12); p.y = Math.max(0.05, y + rr(-0.15, 0.15)); p.z = z + rr(-0.12, 0.12);
      p.vx = Math.sin(a) * s * flat; p.vz = Math.cos(a) * s * flat; p.vy = (ny + rr(0.15, 0.9)) * s * 0.7; p.life = rr(1.6, 3.6); p.drag = 0.5; p.grav = 16; p.bounce = 0.38; p.sx = k * rr(0.8, 1.5); p.sz = k * rr(0.6, 1.1); p.sy = k * rr(0.2, 0.4); p.spin = rr(8, 26); p.heat = heat * rr(0.5, 1.2);
      const t = rr(0.75, 1.2), pale = R() < 0.3; const q = pale ? PALE : c; p.c0 = [q[0] * t, q[1] * t, q[2] * t]; ps.chip();
    }
  }
  /** Square metres of smoke lately put into the air. Past what a busy fight in the first rooms makes, more and more puffs are left out: they would only hide each other, and every layer costs. */
  let thick = 0; const HAZE = 320;
  function smoke(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, c: RGB, op = 0.8, grow = 2.4) {
    if (thick > HAZE && R() * thick > HAZE) return; thick += (size * grow * 2) ** 2;
    p.reset(); p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = life; p.s0 = size; p.s1 = size * grow; p.drag = 3; p.grav = -0.25; p.turb = 0.05; p.rot = R() * TAU; p.spin = rr(-0.8, 0.8); p.mode = MODE.smoke; p.sprite = SPR.puff + Math.floor(R() * 4); p.opacity = op; p.floor = false; const t = rr(0.8, 1.2); p.c0 = [c[0] * t, c[1] * t, c[2] * t]; p.c1 = c; ps.emit();
  }
  function dustRing(x: number, z: number, r: number, n: number, speed: number, c: RGB, op = 0.7, size = 0.32) {
    for (let i = 0; i < n; i++) { const a = ((i + R() * 0.8) / n) * TAU, s = speed * rr(0.7, 1.2), sx = Math.sin(a), cz = Math.cos(a); smoke(x + sx * r * 0.45, rr(0.08, 0.2), z + cz * r * 0.45, sx * s, rr(0.2, 0.9), cz * s, size * rr(0.6, 1.2), rr(0.45, 0.95), c, op); }
  }
  function embers(x: number, y: number, z: number, n: number, speed: number, up: number, c: Pal = HERO, spread = 0.2, life = 1.2) {
    for (let i = 0; i < n; i++) { const a = R() * TAU, s = speed * Math.sqrt(R()); p.reset(); p.x = x + rr(-spread, spread); p.y = y + rr(-spread, spread); p.z = z + rr(-spread, spread); p.vx = Math.sin(a) * s; p.vz = Math.cos(a) * s; p.vy = up * rr(0.3, 1.3); p.life = life * rr(0.5, 1.6); p.s0 = rr(0.018, 0.045); p.s1 = 0.008; p.drag = 1.6; p.grav = -0.7; p.turb = rr(0.08, 0.3); p.sprite = SPR.dot; p.c0 = c.hot; p.c1 = c.mid; ps.emit(); }
  }
  function flames(x: number, y: number, z: number, vx: number, vy: number, vz: number, n: number, size: number, life: number, spread: number, c: Pal = HERO) {
    for (let i = 0; i < n; i++) { p.reset(); p.x = x + rr(-spread, spread); p.y = Math.max(0.05, y + rr(-spread, spread) * 0.5); p.z = z + rr(-spread, spread); p.vx = vx * rr(0.4, 1.2) + rr(-0.5, 0.5); p.vy = vy * rr(0.5, 1.3); p.vz = vz * rr(0.4, 1.2) + rr(-0.5, 0.5); p.life = life * rr(0.6, 1.3); p.s0 = size * rr(0.6, 1.1); p.s1 = p.s0 * rr(0.9, 1.5); p.drag = 2.4; p.grav = -2; p.rot = rr(-0.35, 0.35); p.spin = rr(-0.8, 0.8); p.mode = MODE.flame; p.sprite = R() < 0.55 ? SPR.flame + Math.floor(R() * 2) : SPR.puff + Math.floor(R() * 4); if (p.sprite < 4) p.rot = R() * TAU; p.add = 0.75; p.floor = false; p.c0 = c.mid; p.c1 = c.rim; ps.emit(); }
  }
  /** Fire thrown outward from a point: a burst that reads as volume, not a sprite. */
  function fireball(x: number, y: number, z: number, r: number, c: Pal, n = 16) {
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R(), e = rr(-0.1, 1), s = r * rr(2.2, 5.2), h = Math.cos(e); flames(x + Math.sin(a) * r * 0.15, y, z + Math.cos(a) * r * 0.15, Math.sin(a) * h * s, Math.sin(e) * s, Math.cos(a) * h * s, 1, r * rr(0.3, 0.55), 0.34, r * 0.08, c); }
  }
  function drops(x: number, y: number, z: number, nx: number, ny: number, nz: number, n: number, speed: number, spread: number, size = 0.05, c: RGB = CLAY) {
    const ang = Math.atan2(nx, nz), flat = Math.max(0.25, Math.hypot(nx, nz));
    for (let i = 0; i < n; i++) { const a = ang + (R() - 0.5) * 2 * spread, s = speed * rr(0.2, 1.1); p.reset(); p.x = x; p.y = y; p.z = z; p.vx = Math.sin(a) * s * flat; p.vz = Math.cos(a) * s * flat; p.vy = (ny + rr(-0.1, 0.9)) * s * 0.7; p.life = rr(0.5, 1.1); p.s0 = size * rr(0.4, 1.5); p.s1 = p.s0 * 0.7; p.drag = 0.8; p.grav = 14; p.stretch = 0.016; p.mode = MODE.wet; p.sprite = SPR.drop; p.c0 = c; p.c1 = c; ps.emit(); }
  }
  function flakes(x: number, y: number, z: number, n: number, speed: number, up: number, spread = 0.2) {
    for (let i = 0; i < n; i++) { const a = R() * TAU, s = speed * Math.sqrt(R()); p.reset(); p.x = x + rr(-spread, spread); p.y = y + rr(-spread, spread); p.z = z + rr(-spread, spread); p.vx = Math.sin(a) * s; p.vz = Math.cos(a) * s; p.vy = up * rr(0.3, 1.2); p.life = rr(0.9, 2.2); p.s0 = rr(0.03, 0.07); p.s1 = p.s0 * 0.8; p.drag = 3; p.grav = 1.6; p.turb = 0.25; p.rot = R() * TAU; p.spin = rr(-6, 6); p.mode = MODE.gold; p.sprite = SPR.flake; p.c0 = LEAF; p.c1 = GLINT; ps.emit(); }
  }
  function motes(x: number, y: number, z: number, n: number, r: number, inward: number, c: Pal, life = 0.35) { // drawn in towards a point
    for (let i = 0; i < n; i++) { const a = R() * TAU, e = rr(-0.5, 1), d = r * rr(0.6, 1.1), h = Math.cos(e); p.reset(); const dx = Math.sin(a) * h, dy = Math.sin(e), dz = Math.cos(a) * h; p.x = x + dx * d; p.y = Math.max(0.06, y + dy * d); p.z = z + dz * d; const s = (-d / life) * inward; p.vx = dx * s; p.vy = dy * s; p.vz = dz * s; p.life = life; p.s0 = rr(0.02, 0.04); p.s1 = 0.012; p.drag = 0.1; p.stretch = 0.05; p.sprite = SPR.streak; p.floor = false; p.c0 = c.hot; p.c1 = c.mid; ps.emit(); }
  }
  const ringMark = (x: number, z: number, r: number, c: Pal, life = 0.38, white = 1) => decals.add(DM.shock, 0, x, z, r, life, onFloor(c), white);
  const crackMark = (x: number, z: number, r: number, c: RGB, k = 1, life = 7) => decals.add(DM.crack, DEC.crack + Math.floor(R() * 4), x, z, r, life, c, k);
  const clayMark = (x: number, z: number, r: number, life = 9, delay = 0) => decals.add(DM.clay, DEC.splat + Math.floor(R() * 2), x, z, r, life, CLAY, 1, undefined, delay);
  const sootMark = (x: number, z: number, r: number, c: RGB = FIRE, life = 9) => decals.add(DM.soot, DEC.scorch, x, z, r, life, c, 1);

  /** The heavy landing shared by hero slams, enemy slams and explosions. */
  function slam(x: number, z: number, r: number, c: Pal, k: number, dust: RGB) {
    crackMark(x, z, r * 1.12, onFloor(c), k); ringMark(x, z, r * 1.3, c, 0.36, k);
    dustRing(x, z, r, Math.round(9 + r * 5), r * 3.4, dust, 0.75, 0.2 + r * 0.09); for (let i = 0; i < 5; i++) smoke(x + rr(-0.4, 0.4), 0.2, z + rr(-0.4, 0.4), rr(-0.8, 0.8), rr(1, 2.6), rr(-0.8, 0.8), 0.3, rr(0.6, 1.1), dust, 0.6);
    // Flagstone chips thrown up in a crown, faster at the rim.
    const n = Math.round(12 + r * 9); for (let i = 0; i < n; i++) { const a = R() * TAU, d = r * rr(0.1, 0.75); chips(x + Math.sin(a) * d, 0.08, z + Math.cos(a) * d, Math.sin(a) * 0.45, 1, Math.cos(a) * 0.45, 1, rr(4, 8.5), 0.3, SLATE, 0.1, 0.25); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + R(); sparks(x + Math.sin(a) * 0.3, 0.12, z + Math.cos(a) * 0.3, Math.sin(a), 0.35, Math.cos(a), 3, 9 + r * 2, 0.35, c, 0.035, 0.45); }
    star(x, 0.35, z, 0.7 + r * 0.3, c, 0.08);
  }

  function hit(ev: Extract<SimEvent, { e: 'hit' }>, w: WorldView) {
    const { x, y, z, nx, nz } = ev, c = ev.glaze ? PAL[ev.glaze] : HERO, a = find(w, ev.id), body = BODY[a?.def ?? ''] ?? TERRA, k: HitKind = ev.kind, boost = ev.crit ? 1.5 : 1;
    // Contact point: the near face of the body, so the flash is never buried inside it.
    const rad = (a?.radius ?? 0.4) * 0.7, cx = x - nx * rad, cz = z - nz * rad;
    if (ev.hero) { // the hero is hit: shell cracks and fire escapes
      star(cx, y, cz, 0.75, HERO, 0.1); sparks(cx, y, cz, nx, 0.3, nz, 16, 8, 1.1, HERO, 0.035); chips(x, y, z, nx, 0.4, nz, 9, 5, 0.9, CERAMIC, 0.06, 0.5); flames(x, y, z, nx * 2.5, 1.2, nz * 2.5, 6, 0.2, 0.3, 0.15); embers(x, y, z, 12, 2.4, 1.6); if (k === 'clay') { drops(cx, y, cz, nx, 0.4, nz, 18, 5, 1.3); }
      light(cx, y + 0.3, cz, '#ff5a2a', 26, 6, 0.16); return;
    }
    if (ev.blocked) { // stopped by a guard: a hard, dry clank with nothing broken off
      star(cx, y, cz, 0.55, HERO, 0.08); sparks(cx, y, cz, -nx, 0.5, -nz, 22, 9, 1.1, HERO, 0.028, 0.35); smoke(cx, y, cz, -nx, 0.3, -nz, 0.14, 0.35, DUST, 0.4); return;
    }
    if (k === 'burn') { flames(x, y - 0.2, z, 0, 1.6, 0, 2, 0.2, 0.4, 0.22, PAL.oxblood); embers(x, y, z, 3, 0.8, 1.6, PAL.oxblood); return; }
    if (k === 'arc') { star(x, y, z, 0.6, PAL.cobalt, 0.09); sparks(x, y, z, nx, 0.4, nz, 12, 8, 3.14, PAL.cobalt, 0.028, 0.35); return; } // the bolt itself comes from the arc event
    if (k === 'glaze') { star(x, y, z, 0.4, c, 0.08); sparks(x, y, z, nx, 0.4, nz, 7, 6, 1.4, c, 0.026, 0.3); chips(x, y, z, nx, 0.4, nz, 3, 4, 1.2, body, 0.06); return; }
    if (k === 'clay') { drops(cx, y, cz, nx, 0.3, nz, 16, 5, 1.2); return; }
    const heavy = k === 'heavy' || k === 'slam' || k === 'collide' || k === 'wave', calm = Math.max(0.35, share(0));
    star(cx, y, cz, (heavy ? 0.95 : 0.62) * boost, c, heavy ? 0.1 : 0.075);
    if (k !== 'collide') cut(cx, y, cz, nx, nz, (heavy ? 1.5 : 1.05) * boost * (0.4 + 0.6 * calm), c);
    sparks(cx, y, cz, nx, 0.22, nz, Math.round((heavy ? 34 : 19) * boost * calm), heavy ? 15 : 11.5, heavy ? 0.75 : 0.52, c, heavy ? 0.042 : 0.032); sparks(cx, y, cz, -nx, 0.5, -nz, heavy ? 8 : 5, 5, 0.9, c, 0.024, 0.3);
    chips(cx, y, cz, nx, 0.15, nz, heavy ? 15 : 8, heavy ? 8 : 6, 0.65, body, heavy ? 0.1 : 0.07); for (let i = 0; i < (heavy ? 4 : 2); i++) smoke(cx, y, cz, nx * rr(1, 3), rr(0, 0.8), nz * rr(1, 3), heavy ? 0.24 : 0.15, rr(0.3, 0.55), DUST, 0.5);
    if (k === 'ember') { fireball(x, y, z, 0.75, HERO, 14); embers(x, y, z, 18, 3, 2.4); light(x, y + 0.2, z, '#ff8a2a', 40, 7, 0.28); return; }
    if (ev.glaze === 'oxblood' || k === 'wave') { flames(x, y, z, nx * 3, 1, nz * 3, heavy ? 8 : 5, 0.26, 0.34, 0.16, c); embers(x, y, z, 6, 2, 1.8, c); }
    else if (ev.glaze === 'cobalt') for (let i = 0; i < 3; i++) { const q = R() * TAU; bolts.add(cx, y, cz, cx + Math.sin(q) * rr(0.4, 0.9), y + rr(-0.6, 0.5), cz + Math.cos(q) * rr(0.4, 0.9), 0.035, 0.14, PAL.cobalt.hot, PAL.cobalt.mid, 1); }
    else if (ev.glaze === 'lustre') flakes(x, y, z, 10, 3, 2);
    if (ev.crit) { flakes(cx, y, cz, 12, 4, 3); ringMark(x, z, 1.2, PAL.lustre, 0.28, 1); }
    light(cx, y + 0.2, cz, c.hex, heavy ? 30 : 17, heavy ? 7 : 5, heavy ? 0.16 : 0.11);
  }

  function death(ev: Extract<SimEvent, { e: 'death' }>) {
    const { x, z, nx, nz } = ev, y = Math.max(ev.y, 0.6), body = BODY[ev.def] ?? TERRA, big = ev.elite ? 1.5 : 1, c = ev.kind === 'arc' ? PAL.cobalt : ev.kind === 'burn' ? PAL.oxblood : HERO;
    star(x, y, z, 1.35 * big, c, 0.12); ringMark(x, z, 2.1 * big, c, 0.34, 0.8); fireball(x, y, z, 0.7 * big, c, 13); chips(x, y, z, nx * 0.9, 0.5, nz * 0.9, Math.round(46 * big), 8 + Math.min(ev.force, 14) * 0.3, 1.5, body, 0.11, 0.5); chips(x, y + 0.3, z, 0.4, 1, 0.4, Math.round(14 * big), 7, 3.14, body, 0.08, 0.3);
    sparks(x, y, z, nx, 0.4, nz, 34, 14, 1.2, c, 0.04, 0.5); embers(x, y, z, 30, 3, 2.6, c, 0.4, 1.7); dustRing(x, z, 1.1, 9, 3.2, DUST, 0.7, 0.34); for (let i = 0; i < 7; i++) smoke(x + rr(-0.3, 0.3), y + rr(-0.4, 0.5), z + rr(-0.3, 0.3), nx * rr(0.5, 2.5) + rr(-1, 1), rr(0.4, 1.8), nz * rr(0.5, 2.5) + rr(-1, 1), 0.36 * big, rr(0.6, 1.2), DUST, 0.7);
    if (ev.def === 'slipjar') { drops(x, y, z, nx, 0.6, nz, 46, 7, 3.14, 0.07); clayMark(x + nx * 0.5, z + nz * 0.5, 1.5); } else crackMark(x, z, 1.1 * big, onFloor(c), 0.5, 5);
    if (ev.elite) flakes(x, y, z, 36, 5, 4, 0.4); light(x, y + 0.4, z, c.hex, 60 * big, 9, 0.3);
  }

  const find = (w: WorldView, id: number): Actor | null => { if (w.hero.id === id) return w.hero; for (const a of w.actors) if (a.id === id) return a; return null; };

  function onEvent(ev: SimEvent, w: WorldView) {
    if ((CONTENT_FX[ownerOf(ev)]?.on?.[ev.e] as ((k: FxKit, e: SimEvent, w: WorldView) => boolean | void) | undefined)?.(kit, ev, w)) return;
    switch (ev.e) {
      case 'hit': hit(ev, w); break;
      case 'death': death(ev); break;
      case 'heroDeath': {
        const { x, z, nx, nz } = ev; star(x, 1.1, z, 2, HERO, 0.16); fireball(x, 1, z, 1.3, HERO, 22); chips(x, 1.1, z, nx, 0.6, nz, 70, 8, 2.2, CERAMIC, 0.12, 0.8); sparks(x, 1.1, z, nx, 0.5, nz, 60, 13, 3.14, HERO, 0.04, 0.8); embers(x, 1.1, z, 110, 3.4, 2.4, HERO, 0.4, 3.2); flakes(x, 1.1, z, 20 + w.hero.seams * 8, 4, 3.5, 0.3);
        ringMark(x, z, 4.5, HERO, 0.7, 1); crackMark(x, z, 2.2, FIRE, 1, 12); dustRing(x, z, 1.6, 16, 5, DUST, 0.7, 0.42); light(x, 1.4, z, '#ff8a2a', 120, 14, 0.9); break;
      }
      case 'swing': if (ev.heavy) { const fx = Math.sin(ev.facing), fz = Math.cos(ev.facing); for (let i = 0; i < 4; i++) smoke(ev.x - fx * 0.3 + rr(-0.2, 0.2), 0.1, ev.z - fz * 0.3 + rr(-0.2, 0.2), -fx * rr(0.5, 2), 0.4, -fz * rr(0.5, 2), 0.2, 0.5, DUST, 0.5); } break;
      case 'slam': {
        const c = ev.glaze ? PAL[ev.glaze] : HERO; slam(ev.x, ev.z, ev.r, c, ev.hostile ? 0.7 : 1, DUST);
        if (ev.glaze === 'oxblood') { fireball(ev.x, 0.6, ev.z, ev.r * 0.62, c, 20); embers(ev.x, 0.6, ev.z, 50, 5, 3.4, c, 0.5, 1.6); sootMark(ev.x, ev.z, ev.r * 0.95); for (let i = 0; i < 6; i++) smoke(ev.x + rr(-0.6, 0.6), 0.9, ev.z + rr(-0.6, 0.6), rr(-1, 1), rr(1.5, 3), rr(-1, 1), 0.5, rr(0.8, 1.4), SMOKE, 0.75); light(ev.x, 1.2, ev.z, '#ff6a24', 90, 10, 0.4); }
        else if (ev.glaze === 'tenmoku') { // weight: matter is dragged inward before it is thrown
          motes(ev.x, 0.15, ev.z, 46, ev.r + 1.6, 0.9, c, 0.2); decals.add(DM.shock, 0, ev.x, ev.z, ev.r * 1.75, 0.55, [0.9, 0.3, 0.06], 0.5); dustRing(ev.x, ev.z, ev.r * 1.2, 16, ev.r * 4, SMOKE, 0.8, 0.4); light(ev.x, 0.8, ev.z, '#ffa04a', 55, 8, 0.25);
        } else if (ev.glaze === 'cobalt') { for (let i = 0; i < 6; i++) { const a = R() * TAU; bolts.add(ev.x, 0.15, ev.z, ev.x + Math.sin(a) * ev.r, 0.06, ev.z + Math.cos(a) * ev.r, 0.06, 0.24, c.hot, c.mid, 2); } light(ev.x, 0.8, ev.z, c.hex, 60, 9, 0.25); }
        else light(ev.x, 0.8, ev.z, ev.hostile ? '#ff7a3a' : '#ffa040', ev.hostile ? 40 : 55, 8, 0.22);
        break;
      }
      case 'arc': {
        const c = PAL[ev.glaze]; bolts.add(ev.x0, ev.y0, ev.z0, ev.x1, ev.y1, ev.z1, 0.14, 0.24, c.hot, c.mid, 4); bolts.add(ev.x0, ev.y0, ev.z0, ev.x1, ev.y1, ev.z1, 0.035, 0.15, c.hot, c.mid, 1, 1.25);
        star(ev.x1, ev.y1, ev.z1, 0.55, c, 0.1); star(ev.x0, ev.y0, ev.z0, 0.35, c, 0.08); sparks(ev.x1, ev.y1, ev.z1, ev.x1 - ev.x0, 0.3, ev.z1 - ev.z0, 3, 6, 1, c, 0.026, 0.3); light((ev.x0 + ev.x1) / 2, 1.3, (ev.z0 + ev.z1) / 2, c.hex, 42, 8, 0.18); break;
      }
      case 'dash': {
        const c = ev.glaze ? PAL[ev.glaze] : HERO; for (let i = 0; i < 7; i++) smoke(ev.x + rr(-0.2, 0.2), rr(0.08, 0.2), ev.z + rr(-0.2, 0.2), -ev.nx * rr(0.5, 3.5) + rr(-0.7, 0.7), rr(0.1, 0.6), -ev.nz * rr(0.5, 3.5) + rr(-0.7, 0.7), 0.24, rr(0.35, 0.7), DUST, 0.6);
        for (let i = 0; i < 16; i++) { const l = rr(-0.45, 0.45), s = rr(5, 13); p.reset(); p.x = ev.x + ev.nz * l; p.z = ev.z - ev.nx * l; p.y = rr(0.15, 1.8); p.vx = ev.nx * s; p.vz = ev.nz * s; p.life = rr(0.14, 0.32); p.s0 = rr(0.012, 0.03); p.s1 = 0.006; p.drag = 3; p.stretch = 0.12; p.sprite = SPR.streak; p.floor = false; p.c0 = c.hot; p.c1 = c.mid; ps.emit(); }
        if (ev.glaze === 'oxblood') flames(ev.x, 0.3, ev.z, ev.nx * 2, 1.4, ev.nz * 2, 8, 0.3, 0.4, 0.25, c); dash = { id: ev.id, t: ev.dur + 0.03, c, k: ev.glaze ? 1 : 0.75 }; break;
      }
      case 'propHit': chips(ev.x, 0.6, ev.z, ev.nx, 0.3, ev.nz, 7, 5, 0.8, TERRA, 0.06); sparks(ev.x, 0.7, ev.z, ev.nx, 0.3, ev.nz, 6, 7, 0.7, HERO, 0.024, 0.3); smoke(ev.x, 0.5, ev.z, ev.nx, 0.4, ev.nz, 0.22, 0.5, DUST, 0.5); break;
      case 'propBreak': {
        const c = PROP[ev.def] ?? TERRA, s = ev.def === 'jarS' || ev.def === 'plates' ? 0.6 : ev.def === 'jarL' || ev.def === 'column' || ev.def === 'shelf' ? 1.5 : 1, wood = ev.def === 'crate' || ev.def === 'shelf'; chips(ev.x, 0.35 * s + 0.2, ev.z, ev.nx * 0.8, 0.4, ev.nz * 0.8, Math.round(20 * s), 5 + Math.min(ev.force, 12) * 0.25, 1.5, c, 0.08);
        for (let i = 0; i < 6 * s; i++) smoke(ev.x + rr(-0.3, 0.3), rr(0.1, 0.7 * s), ev.z + rr(-0.3, 0.3), ev.nx * rr(0.3, 2.4) + rr(-0.8, 0.8), rr(0.2, 1), ev.nz * rr(0.3, 2.4) + rr(-0.8, 0.8), 0.24 * s + 0.08, rr(0.5, 1), wood ? DUST2 : DUST, 0.65); if (ev.def === 'jarM' && R() < 0.3) { drops(ev.x, 0.4, ev.z, ev.nx, 0.5, ev.nz, 16, 5, 2); clayMark(ev.x, ev.z, 0.8, 7); } break;
      }
      case 'ignite': fireball(ev.x, 1.15, ev.z, 0.7, HERO, 14); embers(ev.x, 1.2, ev.z, 34, 1.8, 3); star(ev.x, 1.2, ev.z, 0.9, HERO, 0.12); light(ev.x, 1.6, ev.z, '#ff8a2a', 60, 9, 0.45); break;
      case 'shoot': {
        const v = Math.hypot(ev.vx, ev.vz) || 1, nx = ev.vx / v, nz = ev.vz / v;
        if (ev.def === 'slip') { drops(ev.x, ev.y, ev.z, nx, 0.6, nz, 14, 4.5, 0.7); smoke(ev.x, ev.y, ev.z, nx, 0.6, nz, 0.16, 0.35, CLAY, 0.6); }
        else if (ev.def === 'ember') { star(ev.x, ev.y, ev.z, 0.8, HERO, 0.1); sparks(ev.x, ev.y, ev.z, nx, 0.12, nz, 18, 13, 0.4, HERO, 0.032, 0.35); flames(ev.x, ev.y, ev.z, nx * 4, 0.4, nz * 4, 7, 0.24, 0.26, 0.1); light(ev.x, ev.y, ev.z, '#ffa040', 40, 7, 0.16); }
        else if (ev.def === 'crescent') { for (let i = -4; i <= 4; i++) { const px = ev.x - nz * i * 0.28, pz = ev.z + nx * i * 0.28; flames(px, 0.35, pz, nx * 5, 0.8, nz * 5, 1, 0.34, 0.28, 0.1); sparks(px, 0.4, pz, nx, 0.25, nz, 3, 13, 0.4, HERO, 0.03, 0.35); } ringMark(ev.x, ev.z, 1.6, HERO, 0.28, 0.8); light(ev.x, 0.8, ev.z, '#ffa040', 60, 9, 0.22); }
        break;
      }
      case 'impact': {
        if (ev.def === 'slip') { drops(ev.x, Math.max(ev.y, 0.1), ev.z, ev.nx, 0.9, ev.nz, 34, 5.5, 3.14, 0.062); if (ev.y < 0.7) { clayMark(ev.x, ev.z, Math.max(ev.r, 0.4) * 1.35); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; drops(ev.x + Math.sin(a) * 0.3, 0.1, ev.z + Math.cos(a) * 0.3, Math.sin(a), 0.5, Math.cos(a), 1, 5, 0.2, 0.08); } } for (let i = 0; i < 4; i++) smoke(ev.x, 0.2, ev.z, rr(-1.6, 1.6), rr(0.3, 1), rr(-1.6, 1.6), 0.2, 0.4, CLAY, 0.55); }
        else { const e = ev.def === 'ember'; star(ev.x, ev.y, ev.z, 0.7, HERO, 0.1); sparks(ev.x, ev.y, ev.z, -ev.nx, 0.5, -ev.nz, 18, 8, 1.2, HERO, 0.03); flames(ev.x, ev.y, ev.z, -ev.nx, 1, -ev.nz, 7, 0.25, 0.35, 0.12); embers(ev.x, ev.y, ev.z, 12, 2, 1.5); if (ev.y < 0.8) sootMark(ev.x, ev.z, e ? 0.5 : 0.8, FIRE, 6); light(ev.x, ev.y + 0.2, ev.z, '#ff8a2a', 30, 6, 0.2); }
        break;
      }
      case 'windup': { const a = find(w, ev.id), h = a?.height ?? 1.6; star(ev.x, h * 0.95, ev.z, 0.34, DANGER, 0.14); for (let i = 0; i < 3; i++) smoke(ev.x + rr(-0.4, 0.4), 0.1, ev.z + rr(-0.4, 0.4), rr(-1, 1), 0.3, rr(-1, 1), 0.18, 0.5, DUST, 0.45); break; }
      case 'spawn': { ringMark(ev.x, ev.z, 1.3, DUSTY, 0.5, 0); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + R(), s = Math.sin(a), c = Math.cos(a); smoke(ev.x + s * 0.9, 0.12, ev.z + c * 0.9, -s * 1.1 + c * 1.6, rr(0.5, 1.8), -c * 1.1 - s * 1.6, 0.26, ev.dur * rr(0.7, 1.4) + 0.2, DUST, 0.65); } chips(ev.x, 0.2, ev.z, 0.2, 1, 0.2, 10, 4, 3.14, BODY[ev.def] ?? TERRA, 0.07); break; }
      case 'status': {
        if (!ev.on) break; const y = (find(w, ev.id)?.height ?? 1.6) * 0.55; if (ev.status === 'scorch') { flames(ev.x, y, ev.z, 0, 1.6, 0, 5, 0.26, 0.4, 0.25, PAL.oxblood); embers(ev.x, y, ev.z, 6, 1.2, 1.6, PAL.oxblood); }
        else if (ev.status === 'charged') for (let i = 0; i < 4; i++) crackle(ev.x, y, ev.z, 0.55); else if (ev.status === 'staggered') { ringMark(ev.x, ev.z, 1.2, PAL.tenmoku, 0.3, 0.4); sparks(ev.x, y * 1.5, ev.z, 0, 0.8, 1, 14, 6, 3.14, PAL.tenmoku, 0.03); chips(ev.x, y * 1.4, ev.z, 0.6, 0.6, 0.6, 8, 4, 3.14, TERRA, 0.07); }
        else if (ev.status === 'crazed') { star(ev.x, y, ev.z, 0.5, PAL.celadon); sparks(ev.x, y, ev.z, 0, 0.3, 1, 10, 4, 3.14, PAL.celadon, 0.022); } else if (ev.status === 'slowed') drops(ev.x, y, ev.z, 0.5, 0.3, 0.5, 8, 2.5, 3.14); break;
      }
      case 'zone': if (ev.def === 'baked') { for (let i = 0; i < 12; i++) { const a = R() * TAU, d = ev.r * Math.sqrt(R()); smoke(ev.x + Math.sin(a) * d, 0.1, ev.z + Math.cos(a) * d, 0, rr(1, 2.4), 0, 0.22, rr(0.5, 1.1), [0.7, 0.68, 0.66], 0.4); } embers(ev.x, 0.1, ev.z, 14, 1.4, 1.6, HERO, ev.r * 0.5); chips(ev.x, 0.1, ev.z, 0.4, 1, 0.4, 8, 3, 3.14, PALE, 0.07); }
        else if (ev.def === 'fire') { flames(ev.x, 0.2, ev.z, 0, 1.8, 0, 7, 0.32, 0.45, ev.r * 0.4); light(ev.x, 0.6, ev.z, '#ff7a28', 26, 6, 0.3); } break;
      case 'pickup': if (ev.def === 'mend') { flakes(ev.x, 0.9, ev.z, 26, 2, 3, 0.3); star(ev.x, 1, ev.z, 0.7, PAL.lustre, 0.14); light(ev.x, 1, ev.z, '#ffc64a', 30, 6, 0.35); } else if (ev.def === 'ember') { embers(ev.x, 0.8, ev.z, 18, 1.6, 2.2); star(ev.x, 0.9, ev.z, 0.5, HERO); } else { sparks(ev.x, 0.7, ev.z, 0, 0.9, 1, 7, 4, 3.14, PAL.lustre, 0.02, 0.35); star(ev.x, 0.8, ev.z, 0.3, PAL.lustre, 0.1); } break;
      case 'step': if (ev.surface === 'water') { ringMark(ev.x, ev.z, 0.42, WET, 0.45, 0); drops(ev.x, 0.05, ev.z, 0.3, 1, 0.3, 4, 2.2, 3.14, 0.024, [0.25, 0.32, 0.42]); } else if (ev.surface === 'slip') drops(ev.x, 0.05, ev.z, 0.3, 1, 0.3, 5, 2.4, 3.14, 0.035); else for (let i = 0; i < (ev.heavy ? 5 : ev.surface === 'ash' ? 3 : 1); i++) smoke(ev.x + rr(-0.12, 0.12), 0.06, ev.z + rr(-0.12, 0.12), rr(-0.7, 0.7) * (ev.heavy ? 2 : 1), 0.25, rr(-0.7, 0.7) * (ev.heavy ? 2 : 1), ev.heavy ? 0.24 : 0.12, rr(0.35, 0.6), DUST, ev.heavy ? 0.55 : 0.34); break;
      case 'charge': { const h = w.hero; if (ev.stage === 'full') { star(h.x, 1.3, h.z, 1.1, HERO, 0.14); ringMark(h.x, h.z, 1.7, HERO, 0.34, 1); embers(h.x, 1, h.z, 18, 2.4, 2.4); light(h.x, 1.3, h.z, '#ffc060', 40, 7, 0.22); } else if (ev.stage === 'start') ringMark(h.x, h.z, 0.9, HERO, 0.3, 0.2); break; }
      case 'emberHome': motes(w.hero.x, 1.15, w.hero.z, 26, 1.5, 1, HERO, 0.24); star(w.hero.x, 1.15, w.hero.z, 0.55, HERO, 0.12); break;
      case 'dashReady': ringMark(w.hero.x, w.hero.z, 0.7, HERO, 0.3, 0.2); break;
      case 'denied': for (let i = 0; i < 3; i++) smoke(w.hero.x + rr(-0.1, 0.1), 1.1, w.hero.z + rr(-0.1, 0.1), rr(-0.4, 0.4), 0.9, rr(-0.4, 0.4), 0.12, 0.5, SMOKE, 0.6); break;
      case 'cleared': { if (CONTENT_FX[w.room.boss ?? '']?.on?.cleared?.(kit, ev, w)) break; const h = w.hero; ringMark(h.x, h.z, 7, PAL.lustre, 1.1, 0.4); flakes(h.x, 0.4, h.z, 60, 9, 4.5, 0.6); embers(h.x, 0.4, h.z, 50, 6, 3, HERO, 0.6, 2.4); break; }
      case 'boon': { const h = w.hero, c = PAL[ev.glaze]; star(h.x, 1.2, h.z, 1.4, c, 0.2); ringMark(h.x, h.z, 3.2, c, 0.6, 0.6); light(h.x, 1.6, h.z, c.hex, 70, 10, 0.7); motes(h.x, 1.2, h.z, 40, 2.4, 1, c, 0.4); // glaze pours over the body and runs off the foot
        for (let i = 0; i < 46; i++) { const a = R() * TAU; p.reset(); p.x = h.x + Math.sin(a) * 0.34; p.z = h.z + Math.cos(a) * 0.34; p.y = rr(1.9, 2.5); p.vy = rr(-0.5, 1); p.vx = Math.sin(a) * rr(0.2, 1); p.vz = Math.cos(a) * rr(0.2, 1); p.life = rr(0.6, 1.1); p.s0 = rr(0.04, 0.09); p.s1 = p.s0 * 0.6; p.grav = 9; p.delay = R() * 0.35; p.stretch = 0.03; p.sprite = SPR.drop; p.c0 = c.hot; p.c1 = c.mid; ps.emit(); } break; }
      case 'room': clear(); break;
    }
  }
  const DANGER: Pal = { hot: [6, 1.6, 1], mid: [4, 0.35, 0.15], rim: [1, 0.05, 0.02], hex: '#ff3b30' }, DUSTY: Pal = { hot: [0.5, 0.45, 0.4], mid: [0.22, 0.2, 0.19], rim: [0.1, 0.1, 0.1], hex: '#888888' }, WET: Pal = { hot: [0.6, 0.75, 1], mid: [0.16, 0.22, 0.32], rim: [0.1, 0.1, 0.2], hex: '#88aaff' };
  let dash: { id: number; t: number; c: Pal; k: number } | null = null;

  /** One small arc over the skin of something charged. */
  function crackle(x: number, y: number, z: number, r: number) { const a = R() * TAU, b = a + rr(0.6, 2.2), y0 = y + rr(-0.6, 0.6), c = PAL.cobalt; bolts.add(x + Math.sin(a) * r, y0, z + Math.cos(a) * r, x + Math.sin(b) * r, y0 + rr(-0.5, 0.5), z + Math.cos(b) * r, 0.03, 0.13, c.hot, c.mid, 0, 0.8); }

  function trail(id: number, base: THREE.Vector3, tip: THREE.Vector3, glaze: GlazeId | null, strength: number) {
    const c = glaze ? PAL[glaze] : HERO, k = Math.min(1.4, Math.max(0, strength)); if (k <= 0) return;
    trails.push(id, base.x, base.y, base.z, tip.x, tip.y, tip.z, c.hot, c.mid, k, 0.17 + 0.07 * k); // sparks shed from the edge
    const n = R() < k * 0.9 ? 2 : 1; for (let i = 0; i < n; i++) { const f = rr(0.6, 1); embers(base.x + (tip.x - base.x) * f, base.y + (tip.y - base.y) * f, base.z + (tip.z - base.z) * f, 1, 1.2, 0.9, c, 0.06, 0.4); }
  }

  /** `speed` is a multiplier; callers that pass a force or m/s (anything above 3) are scaled down to one. */
  const pace = (s: number) => (s > 3 ? Math.min(2.4, s / 6) : s);
  function burst(name: BurstName, x: number, y: number, z: number, o: Parameters<Vfx['burst']>[4] = {}) {
    if (!Number.isFinite(x + y + z)) return; const nx = o.nx ?? 0, ny = o.ny ?? 0.6, nz = o.nz ?? 0, dir = Math.hypot(nx, nz) > 0.01, s = o.scale ?? 1, v = pace(o.speed ?? 1), n = (d: number) => Math.max(1, Math.round(o.count ?? d)), spread = dir ? 0.7 : Math.PI, fx = dir ? nx : 0, fz = dir ? nz : 1;
    let c = HERO, m: RGB | null = null; if (o.color !== undefined) { m = rgb(o.color); c = { hot: rgb(o.color, 2.4), mid: rgb(o.color, 1.6), rim: rgb(o.color, 0.35), hex: '#' + new THREE.Color(o.color).getHexString() }; }
    if (name === 'spark') sparks(x, y, z, fx, ny * 0.5, fz, n(14), 9 * v, spread, c, 0.03 * s); else if (name === 'chip') chips(x, y, z, fx, ny * 0.6, fz, n(10), 5 * v, spread, m ?? TERRA, 0.07 * s);
    else if (name === 'dust' || name === 'smoke') for (let i = 0, k = n(6); i < k; i++) smoke(x + rr(-0.15, 0.15) * s, Math.max(0.06, y + rr(-0.1, 0.1) * s), z + rr(-0.15, 0.15) * s, (nx * 2 + rr(-1, 1)) * v, (name === 'smoke' ? rr(0.8, 1.8) : rr(0.2, 0.8)) * v, (nz * 2 + rr(-1, 1)) * v, 0.24 * s, rr(0.5, 1.1), m ?? (name === 'smoke' ? SMOKE : DUST), 0.7);
    else if (name === 'ember') { embers(x, y, z, n(14), 2 * v, 1.8 * v, c, 0.15 * s); if ((o.count ?? 14) > 5) flames(x, y, z, nx * 2, 1.4 * v, nz * 2, Math.ceil(n(14) / 4), 0.22 * s, 0.35, 0.1 * s, c); } else if (name === 'slip') drops(x, y, z, fx, ny, fz, n(16), 5 * v, spread, 0.055 * s, m ?? CLAY);
    else if (name === 'gold') flakes(x, y, z, n(16), 2.4 * v, 2.4 * v, 0.15 * s); else if (name === 'arc') for (let i = 0, k = n(4); i < k; i++) crackle(x, y, z, 0.5 * s); else if (name === 'shock') { ringMark(x, z, 2 * s, c, 0.36 / v, 1); dustRing(x, z, 1.2 * s, n(10), 3 * v, DUST, 0.6, 0.26 * s); }
  }

  /** Flames that start narrow and open out, spread along the whole tongue so it reads as one jet. */
  function jet(x: number, y: number, z: number, dx: number, dz: number, len: number, n: number, c: Pal = HERO, size = 0.34) {
    for (let i = 0; i < n; i++) { const u = R() * 0.55, s = len * rr(2.1, 2.7), k = 0.35 + u, sx = rr(-1, 1) * (0.6 + u * 2.4); flames(x + dx * len * u, y - u * 0.35, z + dz * len * u, dx * s * (1 - u * 0.6) + dz * sx, rr(0.1, 0.9), dz * s * (1 - u * 0.6) - dx * sx, 1, size * k * 1.4, 0.36, 0.06 + u * 0.22, c); }
    if (R() < n * 0.35) embers(x + dx * len * 0.5, y, z + dz * len * 0.5, 1, 2.4, 1.4, c, len * 0.2, 0.8);
  }

  // ---------- Per frame ----------
  const side = new THREE.Vector3(), eye = new THREE.Vector3();
  let dt = 0; const every = (rate: number) => { const n = rate * dt; return Math.floor(n) + (R() < n % 1 ? 1 : 0); };
  function statuses(a: Actor, alpha: number) {
    if (a.dead || a.spawnT > 0) return; const x = a.px + (a.x - a.px) * alpha, z = a.pz + (a.z - a.pz) * alpha, h = a.height, r = a.radius * 0.75;
    if (a.embered) { if (every(22)) embers(x, h * rr(0.4, 0.95), z, 1, 0.8, 1.6, HERO, r); if (every(9)) flames(x, h * 0.85, z, 0, 1.5, 0, 1, 0.2, 0.35, r * 0.5); }
    for (const s of a.statuses) {
      if (s.id === 'scorch') { const k = Math.min(1, 0.4 + s.stacks * 0.1); for (let i = every(13 * k); i--;) { const q = R() * TAU; flames(x + Math.sin(q) * r, h * rr(0.3, 0.95), z + Math.cos(q) * r, 0, 1.4, 0, 1, 0.15 + 0.08 * k, 0.4, 0.05, PAL.oxblood); } if (every(14 * k)) embers(x, h * 0.6, z, 1, 0.7, 1.8, PAL.oxblood, r); if (every(3 * k)) smoke(x, h, z, rr(-0.2, 0.2), 1.1, rr(-0.2, 0.2), 0.2, 0.9, SMOKE, 0.5); }
      else if (s.id === 'charged') { if (every(9)) crackle(x, h * 0.5, z, r * 1.25); if (every(7)) sparks(x, h * rr(0.3, 0.9), z, 0, 0.3, 1, 1, 3, 3.14, PAL.cobalt, 0.02, 0.3); }
      else if (s.id === 'crazed') { if (every(5 + s.stacks)) embers(x, h * rr(0.3, 0.9), z, 1, 0.5, 0.6, PAL.celadon, r, 0.8); }
      else if (s.id === 'staggered') { if (every(16)) { const q = sh.uTime.value * 7 + R() * 0.4 + (R() < 0.5 ? 3.14 : 0); p.reset(); p.x = x + Math.sin(q) * 0.42; p.z = z + Math.cos(q) * 0.42; p.y = h + 0.22; p.life = 0.28; p.s0 = 0.06; p.s1 = 0.01; p.sprite = SPR.star; p.rot = R(); p.c0 = PAL.tenmoku.hot; p.c1 = PAL.tenmoku.mid; ps.emit(); } }
      else if (s.id === 'slowed') { if (every(8)) drops(x + rr(-r, r), h * rr(0.1, 0.6), z + rr(-r, r), 0, -0.1, 0, 1, 0.5, 3.14, 0.035); }
    }
  }
  const kit: FxKit = { PAL, HERO, DANGER, DUST, SMOKE, CLAY, TERRA, PALE, CERAMIC, SLATE, rgb, R, rr, every, light, sparks, star, chips, smoke, dustRing, embers, flames, fireball, jet, drops, flakes, motes, ringMark, crackMark, clayMark, sootMark, slam,
    pal: (hot, mid, rim) => ({ hot: rgb(hot, 2.2), mid: rgb(mid, 1.8), rim: rgb(rim, 0.4), hex: hot }),
    bolt: (x0, y0, z0, x1, y1, z1, width, life, c, forks = 1) => bolts.add(x0, y0, z0, x1, y1, z1, width, life, c.hot, c.mid, forks),
    pool: (x, z, r, c) => decals.frame(DM.pool, x, z, r, c), shadow: (x, z, r, k) => decals.frame(DM.shadow, x, z, r, BLACK, k), glob: things.glob, coal: things.ember, sherd: things.sherd };
  let ringK = 0; const TERRAS = ['#a4512e', '#7fa39a', '#c9b79c', '#8a4026', '#4f6d86'], BLACK: RGB = [0, 0, 0], /** The hero's own colour: the outline and the ring underfoot. */ YOU: RGB = [0.29, 0.58, 0.56];

  let floorOf: WorldView['room'] | null = null;
  function layFloor(r: WorldView['room']) { floorOf = r; const t = sh.uFloor.value, px = t.image.data as Uint8Array; px.fill(0); for (let j = 0; j < Math.min(64, r.d); j++) for (let i = 0; i < Math.min(64, r.w); i++) px[j * 64 + i] = r.grid[j * r.w + i] ? 255 : 0; t.needsUpdate = true; sh.uRoom.value.set(r.ox, r.oz, r.w, r.d); }

  function update(w: WorldView, alpha: number, d: number, _time: number) {
    dt = Number.isFinite(d) ? Math.min(Math.max(d, 0), 0.1) : 0; const now = (sh.uTime.value += dt), h = w.hero; thick *= Math.exp(-dt / 0.7);
    const hx = h.px + (h.x - h.px) * alpha, hz = h.pz + (h.z - h.pz) * alpha; if (Number.isFinite(hx + hz)) sh.uHero.value.set(hx, h.y + 1.15, hz, h.dead ? 0 : Math.max(0.25, 1 - h.emberOut * 0.6));
    const mn = w.room.moon; sh.uMoon.value.set(mn.x, mn.z, mn.r, 1); if (w.room !== floorOf) layFloor(w.room);
    for (let i = 0; i < 4; i++) { const l = lit[i]!; l.t += dt; const k = Math.max(0, 1 - l.t / l.life); sh.uLC.value[i]!.set(l.c[0] * k, l.c[1] * k, l.c[2] * k); }
    // Dash after-image: a tall strip hung along the path.
    if (dash) { const a = find(w, dash.id); if (a && dash.t > 0) { const x = a.px + (a.x - a.px) * alpha, z = a.pz + (a.z - a.pz) * alpha; trails.push(dash.id, x, 0.1, z, x, a.height * 1.02, z, dash.c.hot, dash.c.mid, dash.k, 0.34, 1); if (every(60)) embers(x, rr(0.3, 1.6), z, 1, 0.6, 0.6, dash.c, 0.2, 0.6); if (every(40)) smoke(x, 0.1, z, rr(-0.6, 0.6), 0.3, rr(-0.6, 0.6), 0.16, 0.5, DUST, 0.45); } dash.t -= dt; if (dash.t <= -0.05) dash = null; }
    if (!h.dead) statuses(h, alpha); for (const a of w.actors) statuses(a, alpha);
    if (h.charge > 0 && h.move.name === 'charge') { for (let i = every(50 + 70 * h.charge); i--;) motes(hx, 1.1, hz, 1, 1.5, 0.92, HERO, 0.3); if (h.charge >= 1 && every(30)) embers(hx, 1.2, hz, 1, 1, 2, HERO, 0.35, 0.6); }

    // The ring underfoot is barely there until enemies close in.
    let near = 0; for (const a of w.actors) if (!a.dead && a.spawnT <= 0) near += Math.max(0, 1 - Math.hypot(a.x - hx, a.z - hz) / 6);
    ringK += (Math.min(1, near * 0.6) - ringK) * Math.min(1, dt * 5); if (!h.dead && api.ring) decals.frame(DM.ring, hx, hz, 0.72, YOU, (0.12 + 0.88 * ringK) * (h.move.name === 'slam' ? 1.7 : 1)); // a crouched slam is where the hero is easiest to lose

    things.begin();
    for (const q of w.projectiles) {
      if (q.dead) continue; const x = q.px + (q.x - q.px) * alpha, y = q.py + (q.y - q.py) * alpha, z = q.pz + (q.z - q.pz) * alpha, v = Math.hypot(q.vx, q.vz) || 1, fx = q.vx / v, fz = q.vz / v;
      const own = CONTENT_FX[ownerOfDef(q.def)]?.projectile?.[q.def]; if (own !== undefined) { own?.(kit, q, x, y, z, fx, fz); continue; }
      if (q.def === 'ember') {
        things.ember(x, y, z, fx, fz, q.radius * 0.95, 1, q.id); { eye.set(x, y, z).sub(engine.camera.position); side.crossVectors(eye, side.set(fx, q.vy / v, fz)).normalize().multiplyScalar(q.radius * 0.72); trails.push(q.id + 5000, x - side.x, y - side.y, z - side.z, x + side.x, y + side.y, z + side.z, HEART, FIRE, 1, 0.16, 2); }
        for (let i = every(90); i--;) { const b = R() * 0.5; flames(x - fx * b, y, z - fz * b, fx * 5, 0.5, fz * 5, 1, 0.24, 0.24, 0.07); } for (let i = every(80); i--;) embers(x, y, z, 1, 1.4, 0.8, HERO, 0.12, 0.7); if (every(22)) smoke(x - fx * 0.5, y, z - fz * 0.5, fx, 0.5, fz, 0.13, 0.5, SMOKE, 0.45);
        p.reset(); p.x = x; p.y = y; p.z = z; p.life = 0.05; p.s0 = p.s1 = q.radius * 3; p.sprite = SPR.halo; p.mode = MODE.halo; p.c0 = FIRE; p.c1 = FIRE; p.opacity = 0.35; ps.emit(); decals.frame(DM.pool, x, z, 1.7, [0.9, 0.3, 0.06]); if (every(30)) engine.light(x, y, z, '#ff8a2a', 26, 7, 0.09);
      } else if (q.def === 'crescent') {
        const c = q.glaze ? PAL[q.glaze] : HERO, left = Math.min(1, (q.life - q.t) / 0.14, q.t / 0.05 + 0.35); things.crescent(x, z, fx, fz, q.radius, Math.max(0, left), q.id, c.mid);
        for (let i = every(120); i--;) { const u = rr(-0.95, 0.95), an = u * 1.22, ox = Math.sin(an) * q.radius, oz = (Math.cos(an) - 1) * q.radius * 0.85, ex = x + fz * ox + fx * oz, ez = z - fx * ox + fz * oz; if (R() < 0.5) embers(ex, rr(0.2, 1), ez, 1, 1.4, 1.8, c, 0.08, 0.8); else if (R() < 0.6) flames(ex - fx * 0.5, 0.25, ez - fz * 0.5, fx * 3, 0.9, fz * 3, 1, 0.26, 0.3, 0.1, c); else chips(ex, 0.08, ez, fx * 0.5, 0.7, fz * 0.5, 1, 5, 0.6, SLATE, 0.06, 0.5); }
        if (every(26)) sootMark(x - fx * 0.4, z - fz * 0.4, q.radius * 0.8, FIRE, 2.4); if (every(30)) engine.light(x, 0.8, z, c.hex, 48, 9, 0.1);
      } else { // lobbed clay, and anything new until it gets a look of its own
        things.glob(x, y, z, q.vx, q.vy, q.vz, Math.max(q.radius, 0.2) * 1.05); for (let i = every(34); i--;) drops(x, y, z, -fx * 0.3, 0.1, -fz * 0.3, 1, 1.6, 1.4, 0.045); const k = 1 - Math.min(1, Math.max(0, y) / 3.4); decals.frame(DM.shadow, x, z, 0.3 + 0.55 * k, BLACK, 0.3 + 0.55 * k);
      }
    }
    for (const q of w.pickups) {
      if (q.dead) continue; const s = (q.id * 0.618) % 1, t = now * (1.6 + s) + s * 20, bob = q.y + 0.22 + 0.06 * Math.sin(t * 2), pop = Math.min(1, q.t * 6);
      if (q.def === 'grog') { for (let i = 0; i < 3; i++) { const a = t * 1.7 + (i * TAU) / 3, o = 0.12 + 0.03 * i; things.sherd(q.x + Math.sin(a) * o, bob + 0.05 * i - 0.05, q.z + Math.cos(a) * o, a * 0.9 + i, a + i * 2, t + i * 1.7, pop * (0.36 - i * 0.07), TERRAS[(q.id + i) % 5]!); } decals.frame(DM.pool, q.x, q.z, 0.42, [0.34, 0.17, 0.06]); if (every(1.3)) star(q.x + rr(-0.08, 0.08), bob + 0.06, q.z + rr(-0.08, 0.08), 0.15, PAL.lustre, 0.16); }
      else if (q.def === 'mend') { things.gold(q.x, bob + 0.1, q.z, t, 0.42 * pop); decals.frame(DM.pool, q.x, q.z, 0.8, [0.8, 0.42, 0.08]); if (every(7)) { p.reset(); const a = R() * TAU; p.x = q.x + Math.sin(a) * 0.3; p.z = q.z + Math.cos(a) * 0.3; p.y = rr(0.1, 0.3); p.vx = Math.cos(a) * 0.5; p.vz = -Math.sin(a) * 0.5; p.vy = 0.5; p.life = 1.2; p.s0 = rr(0.02, 0.045); p.s1 = 0.02; p.grav = 0; p.floor = false; p.rot = R() * 6; p.spin = 4; p.mode = MODE.gold; p.sprite = SPR.flake; p.c0 = LEAF; p.c1 = GLINT; ps.emit(); } if (every(2)) star(q.x, bob + 0.2, q.z, 0.22, PAL.lustre, 0.2); }
      else { things.ember(q.x, bob, q.z, 0, 1, 0.11 * pop, 0.15, q.id); if (every(16)) flames(q.x, bob, q.z, 0, 1, 0, 1, 0.14, 0.4, 0.03); if (every(6)) embers(q.x, bob, q.z, 1, 0.4, 1); decals.frame(DM.pool, q.x, q.z, 0.8, [0.7, 0.24, 0.05]); }
    }
    for (const z of w.zones) CONTENT_FX[ownerOfDef(z.def)]?.zone?.[z.def]?.(kit, z, w);
    things.end();
    for (const z of w.zones) if (z.def === 'fire' && z.life - z.t > 0.25) { for (let i = every(20 * z.r * z.r); i--;) { const a = R() * TAU, e = z.r * Math.sqrt(R()) * 0.9; flames(z.x + Math.sin(a) * e, 0.16, z.z + Math.cos(a) * e, 0, rr(1, 2.1) * (1.25 - e / z.r * 0.6), 0, 1, 0.3 - 0.1 * (e / z.r), 0.5, 0.04); } if (every(6 * z.r)) embers(z.x, 0.2, z.z, 1, 0.8, 1.8, HERO, z.r * 0.6, 1.4); if (every(1.6)) smoke(z.x + rr(-0.4, 0.4), 0.9, z.z + rr(-0.4, 0.4), 0, 1, 0, 0.28, 1.2, SMOKE, 0.4); if (every(11)) engine.light(z.x, 0.6, z.z, '#ff7a28', 15 * rr(0.8, 1.2), 5, 0.2); }
    zones.update(w.zones); teles.update(w.telegraphs, dt); trails.update(); bolts.update(); decals.flush(); ps.flush();
  }
  function clear() { ps.clear(); decals.clear(); teles.clear(); zones.clear(); trails.clear(); bolts.clear(); things.clear(); dash = null; for (const l of lit) l.t = l.life; }
  function setMood(m: Mood) { sh.uAmb.value.set(m.air).multiplyScalar(0.9); sh.uMoonCol.value.set(m.moon).multiplyScalar(0.9 * m.moonK / 3.4); }
  const api = Object.assign({ onEvent, trail, burst, update, clear, setMood, ring: true }, { stats: ps.stats }) as Vfx & { stats: Particles['stats'] }; return api;
}
type Particles = ReturnType<typeof createParticles>;
