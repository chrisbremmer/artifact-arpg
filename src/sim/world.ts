// The simulation: movement, collision, damage and rules shared by every weapon, enemy and boon.
import { Rng, hash2 } from '../core/rng.ts';
import { angDiff, clamp } from '../core/math.ts';
import { generateRoom, tileAt } from './room.ts';
import { BOONS, type BoonDef, type Hooks, offersFor } from './boons/index.ts';
import { ENEMIES } from './enemies/index.ts';
import { WEAPONS } from './weapons/index.ts';
import { VENT, projectileDef, zoneDef } from './things.ts';
import { bossAt } from './bosses/plan.ts';
import { ROOMS } from './biomes.ts';
import { plainSetup, type RunSetup } from './rules.ts';
import { stepHero, type HeroCtl, newHeroCtl } from './hero.ts';
import type { Actor, GlazeId, Hero, HitKind, Input, Phase, Pickup, Projectile, Prop, Room, SimEvent, StatusId, Telegraph, WorldView, Zone } from './types.ts';

export const DT = 1 / 120;
/** Simulation-only state on every actor. */
export interface Body extends Actor {
  kx: number; kz: number;          // knockback velocity, separate from walking
  wx: number; wz: number;          // walking velocity
  ai: Record<string, number>;      // timers and targets for the brain
  armor: number;                   // 0..1 poise damage ignored during committed attacks
  /** Extra poise damage taken, as a share: baked clay is hard but shakes apart. */
  brittle: number;
  slamCd: number;                  // stops one shove from hurting twice
  stepD: number;
  /** Set when thrown hard: hits walls, props and neighbours for damage. */
  thrown: number;
  /** Seconds left on slick floor: the feet keep going where they were going. gx, gz: where. */
  glide: number; gx: number; gz: number;
}
export interface Strike { base: number; kind: HitKind; nx: number; nz: number; knock: number; poise: number; slot: 'attack' | 'special' | 'ember' | 'dash' | 'passive'; glaze?: GlazeId | null; crit?: number; heavy?: boolean }
export interface RunSave { seed: number; room: number; setup?: RunSetup; /** Times the hero has got up again, and offers redrawn. */ used?: { revives: number; rerolls: number }; hp: number; grog: number; kills: number; runTime: number; boons: { id: string; level: number }[] }
export type HeroBody = Hero & Body;

export const setMove = (a: Actor, name: string, dur: number, hitAt: readonly number[] = []) => { a.move = { name, t: 0, dur, hitAt, n: a.move.n + 1 }; };
export const has = (a: Actor, id: StatusId) => a.statuses.find(s => s.id === id);

export class World implements WorldView {
  time = 0; runTime = 0; heat = 0; kills = 0; seed: number; rng: Rng; phase: Phase = 'fight';
  hero: HeroBody; ctl: HeroCtl = newHeroCtl(); actors: Body[] = [];
  projectiles: Projectile[] = []; telegraphs: Telegraph[] = []; zones: Zone[] = []; pickups: Pickup[] = [];
  room: Room; offers: WorldView['offers'] = []; events: SimEvent[] = []; nextId = 100;
  flow = new Float32Array(0); flowT = 0; clearT = 0; waveT = 0; hooks: { h: Hooks; level: number }[] = [];
  mods = { damage: 1, maxHp: 100, collide: 1, scorch: 1, speed: 1, slamR: 1, crit: 0.05, critMul: 1.5, taken: 1, dash: 1, ember: 1, poise: 1, knock: 1, burst: 1 };
  /** Numbers that boons keep, named '<boon>.<what>'. They start again with each room. */
  mem: Record<string, number> = {};
  setup: RunSetup; used = { revives: 0, rerolls: 0 }; readonly classic: boolean; pierced = new Map<number, Set<number>>();
  /** Whose doing the current step is: named in the hero's own hits, so the story knows. */
  culprit = '';
  /** Called after every hit on an enemy; test bots use it for balance numbers. */
  dmgBySource: Record<string, number> = {};

  constructor(seed: number, opts: { seams?: number; from?: RunSave; setup?: RunSetup; /** The first biome's crowd at any depth, for the performance test. */ classic?: boolean } = {}) {
    this.setup = opts.from?.setup ?? opts.setup ?? plainSetup(seed); this.classic = opts.classic ?? false; const u = this.setup.rules;
    this.seed = seed; this.rng = new Rng(hash2(seed, 0x51ed));
    this.room = generateRoom(seed, opts.from?.room ?? 0, this.classic);
    this.hero = { ...this.body('hero', 'hero', this.room.entry.x, this.room.entry.z), weapon: WEAPONS[this.setup.weapon] ? this.setup.weapon : 'sherdblade', dashes: Math.max(0, 2 + u.dashes), maxDashes: Math.max(0, 2 + u.dashes), dashCd: 0, emberOut: 0, charge: 0, invuln: 0, seams: opts.seams ?? 0, boons: [], aimX: 0, aimZ: 0, grog: 0, combo: 0 };
    this.hero.radius = 0.38; this.hero.height = 1.9; this.hero.mass = 80; this.hero.hp = this.hero.maxHp = this.mods.maxHp = Math.max(10, 100 + u.hp); this.mods.damage = u.damage; this.mods.ember = u.ember; this.mods.speed = u.speed; this.mods.taken = u.taken; this.hero.facing = this.hero.pfacing = this.room.entry.facing;
    setMove(this.hero, 'wake', 1.5);
    if (opts.from) { const f = opts.from; for (const b of f.boons) for (let l = 0; l < b.level; l++) this.addBoon(b.id); this.hero.hp = f.hp; this.hero.grog = f.grog; this.kills = f.kills; this.runTime = f.runTime; if (f.used) this.used = { ...f.used }; this.events.length = 0; }
    else { for (const id of u.gifts) if (BOONS[id]) this.addBoon(id); }
    if (!opts.from) for (let k = 0; k < u.surprises; k++) { const o = offersFor(this)[0]; if (o) this.addBoon(o.id); }
    this.enter();
  }
  body(kind: 'hero' | 'enemy', def: string, x: number, z: number): Body {
    return { id: kind === 'hero' ? 1 : this.nextId++, kind, def, x, y: 0, z, px: x, py: 0, pz: z, pfacing: 0, vx: 0, vy: 0, vz: 0, facing: 0, radius: 0.5, height: 1.5, mass: 80, hp: 10, maxHp: 10, poise: 10, maxPoise: 10, move: { name: 'idle', t: 0, dur: 1, hitAt: [], n: 0 }, speed: 0, statuses: [], flash: 0, hitstop: 0, dead: false, spawnT: 0, elite: false, seed: this.rng.int(1, 1e6), embered: false, kx: 0, kz: 0, wx: 0, wz: 0, ai: {}, armor: 0, brittle: 0, slamCd: 0, stepD: 0, thrown: 0, glide: 0, gx: 0, gz: 0 };
  }
  /** Enough to resume at the start of the current room. */
  save(): RunSave { const h = this.hero; return { seed: this.seed, setup: this.setup, used: { ...this.used }, room: this.room.index, hp: h.hp, grog: h.grog, kills: this.kills, runTime: this.runTime, boons: h.boons.map(b => ({ id: b.id, level: b.level })) }; }
  emit(e: SimEvent) { this.events.push(e); }

  // ---------- Rooms and waves ----------
  enter() {
    const r = this.room; this.phase = 'fight'; this.actors = []; this.projectiles = []; this.telegraphs = []; this.zones = []; this.pickups = []; this.clearT = 0; this.waveT = r.index ? 0.9 : 1.9;
    this.flow = new Float32Array(r.w * r.d); this.flowT = 0; this.hero.emberOut = 0; this.pierced.clear(); this.mem = {}; this.roomT = 0;
    for (const h of r.hazards) this.zones.push({ id: this.nextId++, def: h.def, x: h.x, z: h.z, r: h.r, t: 0, life: Infinity, seed: h.seed });
    WEAPONS[this.hero.weapon]!.reset?.(this); this.emit({ e: 'room', index: r.index }); for (const b of this.hooks) b.h.onRoom?.(this, b.level);
  }
  nextRoom() {
    this.room = generateRoom(this.seed, this.room.index + 1, this.classic); const h = this.hero, e = this.room.entry;
    h.x = h.px = e.x; h.z = h.pz = e.z; h.facing = h.pfacing = e.facing; h.wx = h.wz = h.kx = h.kz = 0; setMove(h, 'idle', 1); this.enter();
  }
  spawnWave() {
    const r = this.room; r.wave++; const wave = [...r.waves[r.wave]!], u = this.setup.rules;
    if (!r.boss) for (let k = 0; k < u.crowd; k++) wave.push({ def: this.rng.pick(wave).def, elite: false });
    if (!r.boss && r.wave === r.waves.length - 1) { let e = u.elites; for (let k = 0; k < wave.length && e; k++) if (!wave[k]!.elite) { wave[k] = { ...wave[k]!, elite: true }; e--; } }
    this.emit({ e: 'wave', n: r.wave + 1, of: r.waves.length });
    for (const s of wave) {
      if (ENEMIES[s.def]!.boss) { this.spawn(s.def, false, r.moon.x, r.moon.z); continue; }
      const d = ENEMIES[s.def]!; let x = 0, z = 0;
      for (let k = 0; k < 60; k++) { x = this.rng.range(r.ox + 2, r.ox + r.w - 2); z = this.rng.range(r.oz + 2, r.oz + r.d - 2); const dh = Math.hypot(x - this.hero.x, z - this.hero.z); if (this.open(x, z, d.radius + 0.3) && dh > 4.5 && (dh < 12 || k > 40) && this.actors.every(o => Math.hypot(o.x - x, o.z - z) > o.radius + d.radius + 0.4)) break; }
      this.spawn(s.def, s.elite, x, z);
    }
  }
  /** One enemy starts climbing out of the floor here. */
  spawn(def: string, elite: boolean, x: number, z: number): Body {
      const s = { def, elite }, d = ENEMIES[def]!, r = this.room, a = this.body('enemy', s.def, x, z), hp = d.hp * this.setup.rules.enemyHp * (1 + r.index * 0.15 + (d.boss ? 0 : Math.max(0, r.index - 11) * 0.12)) * (s.elite ? 2.4 : 1);
      Object.assign(a, { radius: d.radius * (s.elite ? 1.2 : 1), height: d.height * (s.elite ? 1.2 : 1), mass: d.mass * (s.elite ? 1.7 : 1), hp, maxHp: hp, poise: d.poise, maxPoise: d.poise * (s.elite ? 2 : 1), elite: s.elite, spawnT: 0.85 + this.rng.next() * 0.35 });
      a.facing = a.pfacing = Math.atan2(this.hero.x - x, this.hero.z - z); d.init?.(this, a); this.actors.push(a);
      this.emit({ e: 'spawn', id: a.id, def: a.def, x, z, dur: a.spawnT }); return a;
  }
  /** Is a circle here free of walls, pillars and solid props? */
  open(x: number, z: number, r: number): boolean {
    for (let a = 0; a < 8; a++) if (!tileAt(this.room, x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r)) return false;
    return this.room.pillars.every(p => Math.hypot(p.x - x, p.z - z) > p.r + r) && this.room.props.every(p => p.broken || !p.solid || Math.hypot(p.x - x, p.z - z) > p.r + r);
  }

  // ---------- Step ----------
  step(input: Input) {
    if (this.phase === 'offer') return;
    this.time += DT; const h = this.hero;
    if (this.phase !== 'dead') this.runTime += DT;
    for (const a of [h, ...this.actors] as Body[]) { a.px = a.x; a.py = a.y; a.pz = a.z; a.pfacing = a.facing; }
    if (this.phase !== 'dead') stepHero(this, input);
    this.computeFlow();
    for (const t of this.telegraphs) if (!this.frozen(t.owner)) t.t += DT;   // in step with the owner's own clock: a warning waits while a hit freezes them
    for (const a of this.actors) {
      this.culprit = a.def; this.stepEnemy(a);
      // Hurry is extra whole steps, warnings included, so a blow still lands exactly when its warning is full.
      if (a.hitstop <= 0 && has(a, 'hurried') && (a.ai.hurry = (a.ai.hurry ?? 0) + 0.3) >= 1) { a.ai.hurry--; for (const t of this.telegraphs) if (t.owner === a.id) t.t += DT; this.stepEnemy(a); }
    }
    this.culprit = '';
    this.move(h); for (const a of this.actors) this.move(a);
    this.separate();
    for (const a of [h, ...this.actors] as Body[]) a.speed = Math.hypot(a.x - a.px, a.z - a.pz) / DT;   // after collisions, so nobody runs on the spot
    this.stepProjectiles(); WEAPONS[h.weapon]!.tick?.(this, input); this.stepZones(); this.stepPickups(); this.stepStatuses();
    this.telegraphs = this.telegraphs.filter(t => t.t < t.dur + t.hold && (t.owner === 0 || this.alive(t.owner) || this.projectiles.some(p => p.id === t.owner && !p.dead)));
    for (const p of this.room.props) if (p.shake > 0) p.shake = Math.max(0, p.shake - DT * 3);
    if (this.actors.some(a => a.dead)) this.actors = this.actors.filter(a => !a.dead);
    for (const b of this.hooks) b.h.onStep?.(this, b.level);
    this.roomT += DT; const u = this.setup.rules; if (u.chill && this.roomT > 60 && this.phase === 'fight' && !h.dead) h.hp = Math.max(1, h.hp - u.chill * DT);
    this.flowRoom();
  }
  roomT = 0;
  /** Glaze to show on this move. With several on the same slot, moves take turns so each one is seen and heard. */
  glazeOf(k: 'swingGlaze' | 'dashGlaze'): GlazeId | null {
    let n = 0; for (const b of this.hooks) if (b.h[k]) n++; if (!n) return null;
    let i = this.hero.move.n % n; for (const b of this.hooks) if (b.h[k] && i-- === 0) return b.h[k]!; return null;
  }
  frozen(id: number) { return id !== 0 && (this.byId(id)?.hitstop ?? 0) > 0; }
  alive(id: number) { return id === 1 ? !this.hero.dead : this.actors.some(a => a.id === id && !a.dead); }
  byId(id: number): Body | undefined { return id === 1 ? this.hero : this.actors.find(a => a.id === id); }

  flowRoom() {
    const r = this.room;
    const near = this.actors.reduce((s, a) => s + (a.spawnT > 0 ? 0.3 : 1) / (1 + Math.max(0, Math.hypot(a.x - this.hero.x, a.z - this.hero.z) - 4) * 0.15), 0);
    this.heat += (clamp(near / 6) - this.heat) * DT * 1.2;
    if (this.phase === 'fight') {
      if (this.actors.length <= (r.wave >= 0 && r.wave < r.waves.length - 1 ? 1 : 0)) {
        if (r.wave < r.waves.length - 1) { if ((this.waveT -= DT) <= 0) { this.spawnWave(); this.waveT = 0.7; } }
        else if ((this.clearT += DT) > 1.15) {
          r.cleared = true; this.emit({ e: 'cleared' }); this.telegraphs = this.telegraphs.filter(t => !t.hostile); this.projectiles = this.projectiles.filter(p => !p.hostile);
          for (const b of this.hooks) b.h.onClear?.(this, b.level);
          if (r.index === ROOMS - 1 && !this.classic) { this.phase = 'won'; this.emit({ e: 'won' }); return; }
          this.offers = offersFor(this); this.phase = 'offer'; this.emit({ e: 'offer', offers: this.offers });
        }
      }
    } else if (this.phase === 'exit') {
      const d = r.doors[0]!; if (Math.hypot(d.x + Math.sin(d.facing) * 0.5 - this.hero.x, d.z + Math.cos(d.facing) * 0.5 - this.hero.z) < 1.15) { d.taken = true; this.nextRoom(); }
    }
  }
  pickBoon(i: number) {
    const o = this.offers[i]; if (this.phase !== 'offer' || !o) return;
    this.addBoon(o.id); this.offers = []; this.phase = 'exit'; this.heal(Math.max(0, 12 + this.setup.rules.mend));
    if (this.setup.rules.mend >= 0 && bossAt(this.room.index + 1)) for (let k = 0; k < 3; k++) this.drop('mend', this.hero.x, this.hero.z, 8); // something for the road before a boss
    this.room.doors[0]!.open = true; this.room.doors[0]!.reward = o.glaze;
  }
  /** Draw the choice again, while redraws last. */
  reroll(): boolean {
    if (this.phase !== 'offer' || this.used.rerolls >= this.setup.rules.rerolls) return false;
    this.used.rerolls++; this.offers = offersFor(this); this.emit({ e: 'offer', offers: this.offers }); return true;
  }
  boon(id: string): BoonDef { return BOONS[id]!; }
  addBoon(id: string) {
    const d: BoonDef = BOONS[id]!, have = this.hero.boons.find(b => b.id === id);
    if (have) have.level++; else this.hero.boons.push({ id, rarity: 'raw', level: 1 });
    this.hooks = this.hero.boons.map(b => ({ h: BOONS[b.id]!.hooks, level: b.level }));
    d.hooks.onGain?.(this, have?.level ?? 1); this.emit({ e: 'boon', id, glaze: d.glaze });
  }
  heal(n: number) { this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + n); }

  // ---------- Movement ----------
  stepEnemy(a: Body) {
    if (a.spawnT > 0) { a.spawnT -= DT; return; }
    if (a.hitstop > 0) return;
    a.move.t += DT; a.slamCd -= DT;
    ENEMIES[a.def]!.think(this, a);
  }
  move(a: Body) {
    if (a.flash > 0) a.flash -= DT;
    if (a.hitstop > 0) { a.hitstop -= DT; return; }
    const slow = (has(a, 'slowed') ? 0.55 : 1) * (a.kind === 'enemy' ? this.setup.rules.enemySpeed * (has(a, 'hurried') ? 1.3 : 1) : 1);
    if (a.glide > 0) { a.glide -= DT; if (a.move.name === 'dash') { a.gx = a.wx; a.gz = a.wz; } else { const k = DT * 2.4; a.gx += (a.wx - a.gx) * k; a.gz += (a.wz - a.gz) * k; } } else { a.gx = a.wx; a.gz = a.wz; }
    a.vx = a.gx * slow + a.kx; a.vz = a.gz * slow + a.kz;
    a.x += a.vx * DT; a.z += a.vz * DT;
    const fr = Math.exp(-(a.thrown > 0 ? 4.2 : 9) * DT); a.kx *= fr; a.kz *= fr; if (a.thrown > 0) a.thrown -= DT;
    if (a.y > 0 || a.vy > 0) { a.vy -= 26 * DT; a.y += a.vy * DT; if (a.y <= 0) { a.y = 0; a.vy = 0; } }
    this.collide(a);
    if (a.move.name === 'run' || a.move.name === 'walk') { a.stepD += a.speed * DT; const stride = a.kind === 'hero' ? 1.25 : 0.95; if (a.stepD > stride) { a.stepD = 0; const t = tileAt(this.room, a.x, a.z); this.emit({ e: 'step', id: a.id, x: a.x, z: a.z, surface: t === 2 ? (this.room.biome === 'longkiln' ? 'ash' : 'water') : has(a, 'slowed') || a.glide > 0 ? 'slip' : 'stone', heavy: a.mass > 120 }); } }
  }
  collide(a: Body) {
    const r = this.room; let nx = 0, nz = 0; const flies = a.kind === 'enemy' && !!ENEMIES[a.def]!.flies;
    for (let j = Math.floor(a.z - a.radius - r.oz); j <= Math.floor(a.z + a.radius - r.oz); j++) for (let i = Math.floor(a.x - a.radius - r.ox); i <= Math.floor(a.x + a.radius - r.ox); i++) {
      if (i >= 0 && j >= 0 && i < r.w && j < r.d && r.grid[j * r.w + i]) continue; if (flies && i >= 1 && j >= 1 && i < r.w - 1 && j < r.d - 1) continue;
      const x0 = r.ox + i, z0 = r.oz + j, cx = clamp(a.x, x0, x0 + 1), cz = clamp(a.z, z0, z0 + 1), dx = a.x - cx, dz = a.z - cz, d = Math.hypot(dx, dz);
      if (d >= a.radius) continue;
      if (d > 1e-5) { a.x = cx + (dx / d) * a.radius; a.z = cz + (dz / d) * a.radius; nx += dx / d; nz += dz / d; }
      else { a.x = a.px; a.z = a.pz; } // centre is inside a wall: undo the step
    }
    for (const p of r.pillars) { const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz) || 1e-4, m = p.r + a.radius; if (d < m) { a.x = p.x + (dx / d) * m; a.z = p.z + (dz / d) * m; nx += dx / d; nz += dz / d; } }
    for (const p of r.props) {
      if (p.broken || !p.solid) continue; const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz) || 1e-4, m = p.r + a.radius; if (d >= m) continue;
      const sp = Math.hypot(a.vx, a.vz), ux = a.vx / (sp || 1), uz = a.vz / (sp || 1);
      if (p.def !== 'brazier' && sp > 8.5 && (a.kind === 'enemy' || p.hp <= 1 || a.move.name === 'dash')) { this.hurtProp(p, 60, ux, uz, sp * 0.6); a.kx *= 0.8; a.kz *= 0.8; if (!p.solid || p.broken) continue; }
      a.x = p.x + (dx / d) * m; a.z = p.z + (dz / d) * m; nx += dx / d; nz += dz / d;
      if (p.def === 'brazier' && a.thrown > 0 && p.lit && a.kind === 'enemy') this.status(a, 'scorch', 4);
    }
    const nl = Math.hypot(nx, nz);
    if (nl > 0) {
      nx /= nl; nz /= nl; const into = -(a.vx * nx + a.vz * nz);
      if (into > 7 && a.thrown > 0 && a.slamCd <= 0) this.crash(a, into, nx, nz);
      const k = a.kx * nx + a.kz * nz; if (k < 0) { a.kx -= nx * k * 1.35; a.kz -= nz * k * 1.35; }
      a.ai.wall = into;
    } else a.ai.wall = 0;
  }
  /** A thrown body meets something solid. */
  crash(a: Body, speed: number, nx: number, nz: number) {
    a.slamCd = 0.4; a.thrown = 0; if (a.kind !== 'enemy') return;
    this.damage(a, { base: speed * 1.5 * this.mods.collide, kind: 'collide', nx, nz, knock: 0, poise: 30, slot: 'passive', heavy: true });
  }
  separate() {
    const all = this.actors; const h = this.hero;
    for (let i = 0; i < all.length; i++) {
      const a = all[i]!; if (a.spawnT > 0) continue;
      for (let j = i + 1; j < all.length; j++) {
        const b = all[j]!; if (b.spawnT > 0) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-4, m = a.radius + b.radius; if (d >= m) continue;
        const nx = dx / d, nz = dz / d, o = (m - d) * 0.5, wa = b.mass / (a.mass + b.mass); a.x -= nx * o * 2 * wa; a.z -= nz * o * 2 * wa; b.x += nx * o * 2 * (1 - wa); b.z += nz * o * 2 * (1 - wa);
        // Bowling: a thrown body passes its momentum on.
        for (const [s, t, sx, sz] of [[a, b, nx, nz], [b, a, -nx, -nz]] as const) { const v = s.vx * sx + s.vz * sz; if (s.thrown > 0 && v > 6 && s.slamCd <= 0) { s.slamCd = 0.3; this.damage(t, { base: v * 1.1 * this.mods.collide, kind: 'collide', nx: sx, nz: sz, knock: v * 0.75, poise: 25, slot: 'passive' }); this.damage(s, { base: v * 0.8 * this.mods.collide, kind: 'collide', nx: -sx, nz: -sz, knock: 0, poise: 20, slot: 'passive' }); s.kx *= 0.45; s.kz *= 0.45; } }
      }
      if (h.dead || h.move.name === 'dash') continue;
      const dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1e-4, m = a.radius + h.radius; if (d < m) { const k = ENEMIES[a.def]!.boss ? 1 : 0.6; h.x += (dx / d) * (m - d) * k; h.z += (dz / d) * (m - d) * k; a.x -= (dx / d) * (m - d) * (1 - k); a.z -= (dz / d) * (m - d) * (1 - k); }
    }
    for (const a of all) this.collide(a); this.collide(h);
  }
  /** Distance field to the hero over walkable tiles, for pathing around pillars and corners. */
  computeFlow() {
    if ((this.flowT -= DT) > 0) return; this.flowT = 0.2;
    const r = this.room, f = this.flow; f.fill(1e6); const q: number[] = [], s = Math.floor(this.hero.z - r.oz) * r.w + Math.floor(this.hero.x - r.ox);
    if (s < 0 || s >= f.length) return; f[s] = 0; q.push(s);
    const block = new Uint8Array(f.length);
    for (const p of [...r.pillars, ...r.props.filter(p => !p.broken && p.r > 0.45)]) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = Math.floor(p.x + i * p.r - r.ox), z = Math.floor(p.z + j * p.r - r.oz); if (x >= 0 && z >= 0 && x < r.w && z < r.d && Math.hypot(r.ox + x + 0.5 - p.x, r.oz + z + 0.5 - p.z) < p.r + 0.45) block[z * r.w + x] = 1; }
    for (let c = 0; c < q.length; c++) { const k = q[c]!, i = k % r.w, j = (k / r.w) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const x = i + a, z = j + b, n = z * r.w + x; if (x < 0 || z < 0 || x >= r.w || z >= r.d || !r.grid[n] || block[n]) continue; if (a && b && (!r.grid[j * r.w + x] || !r.grid[z * r.w + i])) continue; const v = f[k]! + (a && b ? 1.41 : 1); if (v < f[n]! - 0.01) { f[n] = v; q.push(n); } } }
  }
  sight(x0: number, z0: number, x1: number, z1: number, pad = 0.35): boolean {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.5); if (d < 0.1) return true; const ux = (x1 - x0) / d, uz = (z1 - z0) / d;
    // Two parallel lines, a body's width apart, so nobody tries to walk through a corner.
    for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n; if (!tileAt(this.room, x - uz * pad, z + ux * pad) || !tileAt(this.room, x + uz * pad, z - ux * pad)) return false; }
    const block = (p: { x: number; z: number; r: number }) => { const t = clamp((p.x - x0) * ux + (p.z - z0) * uz, 0, d); return Math.hypot(x0 + ux * t - p.x, z0 + uz * t - p.z) < p.r + pad; };
    return !this.room.pillars.some(block) && !this.room.props.some(p => !p.broken && p.r > 0.45 && block(p));
  }
  /** Unit direction that leads to the hero. */
  seek(a: Body, out: { x: number; z: number }) {
    const h = this.hero, dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1;
    if (d < 2 || this.sight(a.x, a.z, h.x, h.z)) { out.x = dx / d; out.z = dz / d; return; }
    const r = this.room, i = Math.floor(a.x - r.ox), j = Math.floor(a.z - r.oz); let best = 1e9, bx = dx / d, bz = dz / d;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const x = i + u, z = j + v; if ((!u && !v) || x < 0 || z < 0 || x >= r.w || z >= r.d) continue; const f = this.flow[z * r.w + x]!; if (f < best) { best = f; const tx = r.ox + x + 0.5 - a.x, tz = r.oz + z + 0.5 - a.z, l = Math.hypot(tx, tz) || 1; bx = tx / l; bz = tz / l; } }
    out.x = bx; out.z = bz;
  }

  // ---------- Damage ----------
  damage(a: Body, s: Strike): boolean {
    if (a.dead || a.spawnT > 0) return false;
    if (a.kind === 'hero') return this.hurtHero(s);
    const h = this.hero, E = ENEMIES[a.def]!, through = s.kind === 'burn' ? 1 : clamp(E.guard?.(this, a, s) ?? 1), blocked = through < 1; let dmg = s.base; const direct = s.slot === 'attack' || s.slot === 'special' || s.slot === 'dash';
    let crit = false;
    const big = E.boss; if (a.ai.guard) dmg *= 0.25;
    if (direct || s.slot === 'ember') { dmg *= this.mods.damage; if (a.embered && direct) dmg *= 1.3; if (s.slot === 'ember') dmg *= this.mods.ember; if (this.rng.chance((s.crit ?? 0) + this.mods.crit) || has(a, 'staggered')) { crit = true; dmg *= this.mods.critMul; } dmg *= this.rng.range(0.93, 1.07); }
    for (const b of this.hooks) if (b.h.scale) dmg *= b.h.scale(this, a, s, b.level); dmg *= through;
    a.hp -= dmg; if (a.hp <= 0 && E.spare?.(this, a, s)) a.hp = 1; const kill = a.hp <= 0; this.dmgBySource[s.kind] = (this.dmgBySource[s.kind] ?? 0) + dmg;
    if (s.kind !== 'burn') {
      a.flash = 0.07; const breaks = !!s.heavy && a.poise - s.poise * this.mods.poise * (1 - a.armor) <= 0;   // the heavy blow that breaks poise sends even a big body flying
      const k = s.knock * this.mods.knock * through * Math.min(2, 100 / a.mass) * (breaks ? 1.75 : a.armor > 0 && !kill ? 0.25 : 1); a.kx += s.nx * k; a.kz += s.nz * k; if (k > 8.5) a.thrown = 0.45;
      const stop = (s.heavy ? 0.09 : 0.045) + (kill ? 0.04 : 0);
      if (direct) { a.hitstop = Math.max(a.hitstop, big && !kill ? stop * 0.35 : stop); h.hitstop = Math.max(h.hitstop, stop * (s.kind === 'wave' ? 0.3 : 0.9)); }
    }
    this.emit({ e: 'hit', id: a.id, by: s.kind === 'collide' ? 0 : 1, x: a.x, y: a.height * 0.55, z: a.z, nx: s.nx, nz: s.nz, dmg, kind: s.kind, crit, kill, glaze: s.glaze ?? null, hero: false, ...(blocked ? { blocked } : {}) });
    if (kill) { this.kill(a, s); return true; }
    a.poise -= s.poise * this.mods.poise * (1 - (a.brittle ? 0 : a.armor)) * (1 + a.brittle);
    if (a.poise <= 0 && a.poise > -900) { a.poise = a.maxPoise; E.stagger(this, a, s); for (const b of this.hooks) b.h.onStagger?.(this, a, b.level); }
    if (direct || s.slot === 'ember') for (const b of this.hooks) { if (a.dead) break; if (!blocked) { b.h.onHit?.(this, a, s, dmg, b.level); if (crit && !a.dead) b.h.onCrit?.(this, a, s, dmg, b.level); } }
    return true;
  }
  kill(a: Body, s: Strike) {
    a.dead = true; this.kills++; const force = Math.max(5, s.knock) * (s.heavy ? 1.25 : 1);
    this.emit({ e: 'death', id: a.id, def: a.def, x: a.x, y: a.y, z: a.z, nx: s.nx, nz: s.nz, force, kind: s.kind, elite: a.elite });
    for (let k = a.elite ? 6 : this.rng.int(1, 3); k--;) this.drop('grog', a.x, a.z, 1);
    if (this.rng.chance(a.elite ? 0.8 : 0.09)) this.drop('mend', a.x, a.z, 8);
    if (a.embered) { a.embered = false; this.drop('ember', a.x, a.z, 1); }
    ENEMIES[a.def]!.onDeath?.(this, a);
    for (const b of this.hooks) b.h.onKill?.(this, a, s, b.level);
  }
  hurtHero(s: Strike): boolean {
    const h = this.hero; if (h.dead || h.invuln > 0 || this.phase !== 'fight') return false;
    let base = s.base * (1 + 0.04 * Math.min(12, this.room.index)) * this.mods.taken; for (const b of this.hooks) if (b.h.taken) base *= b.h.taken(this, s, b.level); // blows grow with depth, not just crowds
    s = { ...s, base: Math.round(base) }; if (s.base <= 0) return false;
    h.hp -= s.base; h.flash = 0.1; h.kx += s.nx * s.knock; h.kz += s.nz * s.knock; if (s.kind !== 'burn') h.invuln = 0.55; // floors that burn must not shield the hero from blows
    let kill = h.hp <= 0; if (kill) for (const b of this.hooks) if (b.h.onFatal?.(this, s, b.level)) { kill = false; h.hp = Math.max(1, h.hp); break; }
    if (kill && this.used.revives < this.setup.rules.revives) { this.used.revives++; kill = false; h.hp = Math.max(1, h.maxHp * this.setup.rules.reviveHp); h.invuln = 1.6; this.emit({ e: 'fx', name: 'revive', id: 1, x: h.x, y: 1, z: h.z, nx: 0, nz: 0, r: 3 }); this.blastOff(h.x, h.z, 4); }
    this.emit({ e: 'hit', id: 1, by: 0, src: this.culprit, x: h.x, y: 1.1, z: h.z, nx: s.nx, nz: s.nz, dmg: s.base, kind: s.kind, crit: false, kill, glaze: null, hero: true });
    if (kill) { h.hp = 0; h.dead = true; h.seams++; this.phase = 'dead'; setMove(h, 'dead', 9); this.emit({ e: 'heroDeath', x: h.x, z: h.z, nx: s.nx, nz: s.nz, force: Math.max(6, s.knock) }); return true; }
    if (s.base >= 8 && s.kind !== 'burn') { h.hitstop = 0.07; setMove(h, 'hurt', 0.26); h.charge = 0; h.combo = 0; }
    for (const b of this.hooks) b.h.onHurt?.(this, s, s.base, b.level);
    return true;
  }
  /** A small bite from the ground. */
  singe(dmg: number) { this.hurtHero({ base: dmg, kind: 'burn', nx: 0, nz: 0, knock: 0, poise: 0, slot: 'passive' }); }
  /** Throws every enemy back without hurting it. */
  blastOff(x: number, z: number, r: number) { this.around(x, z, r, (a, nx, nz) => { a.kx += nx * 9; a.kz += nz * 9; }); }
  /** Knock a hostile shot out of the air. */
  bat(q: Projectile, nx: number, nz: number, r = 0.4) {
    if (!q.hostile || q.dead || projectileDef(q.def).bat === false) return; q.dead = true;
    this.emit({ e: 'impact', def: q.def, x: q.x, y: q.y, z: q.z, nx, nz, r }); this.telegraphs = this.telegraphs.filter(t => t.owner !== q.id);
  }
  /** Is the floor already full of warnings? One limit for everybody, thrown and lingering warnings included, so mixed crowds stay readable. Small ones count half. Ask before starting an attack. */
  crowded(a: Body, most = 3): boolean {
    let n = 0; for (const t of this.telegraphs) if (t.hostile && t.owner !== a.id && t.t < t.dur) n += t.shape === 'circle' && t.r < 1.3 ? 0.5 : 1; return n >= most;
  }
  status(a: Body, id: StatusId, stacks: number, dur = 4) {
    if (a.dead) return; const s = has(a, id); if (s) { s.stacks = Math.min(id === 'scorch' ? 12 : 9, s.stacks + stacks); s.t = Math.max(s.t, dur); return; }
    a.statuses.push({ id, t: dur, stacks, tick: 0.5 }); this.emit({ e: 'status', id: a.id, status: id, x: a.x, z: a.z, on: true }); if (a.kind === 'enemy') for (const b of this.hooks) b.h.onStatus?.(this, a, id, b.level);
  }
  stepStatuses() {
    for (const a of [this.hero, ...this.actors] as Body[]) {
      if (!a.statuses.length) continue;
      for (const s of a.statuses) { s.t -= DT; if (s.id === 'scorch' && (s.tick -= DT) <= 0) { s.tick += 0.5; this.damage(a, { base: s.stacks * 1.5 * this.mods.scorch, kind: 'burn', nx: 0, nz: 0, knock: 0, poise: 0, slot: 'passive', glaze: 'oxblood' }); if (a.dead) break; } }
      for (const s of a.statuses) if (s.t <= 0) this.emit({ e: 'status', id: a.id, status: s.id, x: a.x, z: a.z, on: false });
      a.statuses = a.statuses.filter(s => s.t > 0);
    }
  }
  /** Everything in a circle. cb gets the outward direction. */
  around(x: number, z: number, r: number, cb: (a: Body, nx: number, nz: number, d: number) => void, skip = 0) {
    for (const a of this.actors) { if (a.dead || a.id === skip || a.spawnT > 0) continue; const dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz); if (d < r + a.radius) cb(a, dx / (d || 1), dz / (d || 1), d); }
  }
  blast(x: number, z: number, r: number, s: Omit<Strike, 'nx' | 'nz'>, skip = 0) {
    this.around(x, z, r, (a, nx, nz) => this.damage(a, { ...s, nx, nz }), skip);
    for (const p of this.room.props) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; if (!p.broken && d < r + p.r) this.hurtProp(p, s.base, dx / d, dz / d, s.knock, s.glaze === 'oxblood'); }
  }
  hurtProp(p: Prop, dmg: number, nx: number, nz: number, force: number, fire = false) {
    if (p.broken) return; p.shake = 1;
    if (p.def === 'brazier') {
      if (!p.lit) { p.lit = true; this.emit({ e: 'ignite', id: p.id, x: p.x, z: p.z }); }
      else if (dmg > 25) { p.lit = false; for (let k = 1; k < 4; k++) this.zone('fire', p.x + nx * k * 1.5, p.z + nz * k * 1.5, 0.8 + k * 0.2, 5); }
      this.emit({ e: 'propHit', id: p.id, x: p.x, z: p.z, nx, nz, force }); return;
    }
    p.hp -= dmg; if (p.hp > 0) { this.emit({ e: 'propHit', id: p.id, x: p.x, z: p.z, nx, nz, force }); return; }
    p.broken = true; p.solid = false; this.emit({ e: 'propBreak', id: p.id, def: p.def, x: p.x, z: p.z, nx, nz, force: Math.max(4, force) }); this.flowT = 0;
    if (p.def === 'urn' && this.room.biome === 'glazeworks') this.zone('slick', p.x, p.z, 1.6, 9); // its vats are full
    for (const b of this.hooks) b.h.onProp?.(this, p, b.level);
    if (this.rng.chance(0.14)) this.drop('grog', p.x, p.z, 1); void fire;
  }

  // ---------- Projectiles, zones, pickups ----------
  shoot(p: Partial<Projectile> & { def: string; x: number; z: number }): Projectile {
    const q: Projectile = { id: this.nextId++, owner: 1, hostile: false, y: 1.1, vx: 0, vy: 0, vz: 0, radius: 0.3, t: 0, life: 2, glaze: null, dead: false, src: this.culprit, px: p.x, py: p.y ?? 1.1, pz: p.z, ...p };
    this.projectiles.push(q); this.emit({ e: 'shoot', id: q.id, def: q.def, x: q.x, y: q.y, z: q.z, vx: q.vx, vy: q.vy, vz: q.vz }); return q;
  }
  stepProjectiles() {
    for (const p of this.projectiles) {
      if (p.dead) continue; p.px = p.x; p.py = p.y; p.pz = p.z; p.t += DT; p.x += p.vx * DT; p.y += p.vy * DT; p.z += p.vz * DT; this.culprit = p.src;
      projectileDef(p.def).step(this, p, !tileAt(this.room, p.x, p.z) || this.room.pillars.some(q => Math.hypot(q.x - p.x, q.z - p.z) < q.r + p.radius * 0.5));
    }
    this.culprit = ''; if (this.projectiles.some(p => p.dead)) this.projectiles = this.projectiles.filter(p => !p.dead);
  }
  /** Wet clay lands. */
  splat(p: Projectile) {
    this.emit({ e: 'impact', def: 'slip', x: p.x, y: 0, z: p.z, nx: 0, nz: 0, r: 1.25 }); const h = this.hero, d = Math.hypot(h.x - p.x, h.z - p.z);
    if (d < 1.25 + h.radius * 0.5) this.damage(h, { base: 14, kind: 'clay', nx: (h.x - p.x) / (d || 1), nz: (h.z - p.z) / (d || 1), knock: 3, poise: 0, slot: 'passive' });
    for (const q of this.room.props) if (!q.broken && q.hp <= 1 && Math.hypot(q.x - p.x, q.z - p.z) < 1 + q.r) this.hurtProp(q, 5, 0, 0, 5);
    if (tileAt(this.room, p.x, p.z)) this.zone('slip', p.x, p.z, 1.45, 8);
  }
  zone(def: Zone['def'], x: number, z: number, r: number, life: number) {
    if (!tileAt(this.room, x, z)) return;
    if (def === 'fire') { this.bake(x, z, r); const near = this.zones.find(q => q.def === 'fire' && Math.hypot(q.x - x, q.z - z) < r * 0.6); if (near) { near.t = Math.min(near.t, 0.3); return; } }
    if (def === 'slip' && this.zones.some(q => q.def === 'fire' && Math.hypot(q.x - x, q.z - z) < q.r)) def = 'baked';
    this.zones.push({ id: this.nextId++, def, x, z, r, t: 0, life, src: this.culprit, seed: this.rng.int(1, 1e6) }); this.emit({ e: 'zone', def, x, z, r });
  }
  bake(x: number, z: number, r: number) { for (const q of this.zones) if (q.def === 'slip' && Math.hypot(q.x - x, q.z - z) < q.r + r) { q.def = 'baked'; q.t = 0; q.life = 5; this.emit({ e: 'zone', def: 'baked', x: q.x, z: q.z, r: q.r }); } }
  fireTick = 0;
  stepZones() {
    this.fireTick -= DT; const tick = this.fireTick <= 0; if (tick) this.fireTick = 0.4;
    for (const q of this.zones) { q.t += DT; if (q.t < 0.12) continue; this.culprit = q.src ?? q.def; zoneDef(q.def).step?.(this, q, tick); }
    this.culprit = '';
    if (this.zones.some(q => q.t > q.life)) this.zones = this.zones.filter(q => q.t <= q.life);
  }
  /** A vent breathes out: whoever stands on it burns. */
  ventBlow(z: Zone) {
    this.emit({ e: 'fx', name: 'vent', id: z.id, x: z.x, y: 0, z: z.z, nx: 0, nz: 0, r: z.r }); const h = this.hero, dx = h.x - z.x, dz = h.z - z.z, d = Math.hypot(dx, dz) || 1;
    if (d < z.r + h.radius * 0.5) this.damage(h, { base: VENT.dmg, kind: 'slam', nx: dx / d, nz: dz / d, knock: 6, poise: 0, slot: 'passive' });
    this.around(z.x, z.z, z.r, (a, nx, nz) => { if (ENEMIES[a.def]!.flies) return; this.damage(a, { base: VENT.dmg * 2, kind: 'slam', nx, nz, knock: 7, poise: 20, slot: 'passive', heavy: true }); if (!a.dead) this.status(a, 'scorch', 3, 4); });
  }
  drop(def: Pickup['def'], x: number, z: number, value: number) { const a = this.rng.range(0, 6.28), s = this.rng.range(1.5, 4); this.pickups.push({ id: this.nextId++, def, x, y: 0.8, z, vx: Math.cos(a) * s, vy: this.rng.range(4, 6.5), vz: Math.sin(a) * s, t: 0, dead: false, value }); }
  stepPickups() {
    const h = this.hero;
    for (const p of this.pickups) {
      p.t += DT; const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1, home = !h.dead && p.t > 0.35 && (p.def === 'ember' ? p.t > 0.9 || d < 4 : d < 3.4 || this.phase === 'exit');
      if (home) { const s = 6 + p.t * 14; p.vx += ((dx / d) * s - p.vx) * DT * 12; p.vz += ((dz / d) * s - p.vz) * DT * 12; p.y += (1 - p.y) * DT * 8; p.vy = 0; }
      else { p.vy -= 22 * DT; if (p.y <= 0.14 && p.vy < 0) { p.y = 0.14; p.vy *= -0.4; p.vx *= 0.6; p.vz *= 0.6; } p.vx *= 1 - DT * 1.5; p.vz *= 1 - DT * 1.5; }
      const nx = p.x + p.vx * DT, nz = p.z + p.vz * DT; if (home || tileAt(this.room, nx, nz)) { p.x = nx; p.z = nz; } else { p.vx *= -0.5; p.vz *= -0.5; } p.y += p.vy * DT;
      if (d < 0.6 && p.t > 0.3 && !h.dead) { p.dead = true; this.emit({ e: 'pickup', def: p.def, x: p.x, z: p.z, value: p.value }); if (p.def === 'grog') h.grog += p.value * this.setup.rules.grog; else if (p.def === 'mend') this.heal(p.value); else { h.emberOut = 0; this.emit({ e: 'emberHome' }); for (const b of this.hooks) b.h.onEmberHome?.(this, b.level); } }
    }
    this.pickups = this.pickups.filter(p => !p.dead);
    // A lodged ember burns its way out.
    for (const a of this.actors) if (a.embered && (a.ai.emberT = (a.ai.emberT ?? 6) - DT) <= 0) { a.embered = false; this.drop('ember', a.x, a.z, 1); }
  }
  telegraph(t: Partial<Telegraph> & { shape: Telegraph['shape']; x: number; z: number; dur: number }): Telegraph { const q: Telegraph = { id: this.nextId++, owner: 0, facing: 0, r: 1, r2: 0, angle: 1, len: 0, width: 0, t: 0, hold: 0, hostile: true, ...t }; this.telegraphs.push(q); return q; }
  /** Share of the usual width that the player's screen shows: 1 from 3:2 up, less on a phone held upright. */
  narrow = 1;
  /** Can the player see this spot? A fixed 16:9 frame around the hero stands in for the camera, so fights stay the same on every wide screen. */
  onScreen(x: number, z: number): boolean {
    const dx = x - this.hero.x, dz = z - this.hero.z, up = -(dx + dz) * Math.SQRT1_2, side = Math.abs(dx - dz) * Math.SQRT1_2;
    return up > -3.8 && up < 7.6 && side < (6.9 + 0.38 * up) * this.narrow;
  }
  /** Is the hero inside a warned shape? */
  inShape(t: Telegraph, a: Actor = this.hero): boolean {
    const dx = a.x - t.x, dz = a.z - t.z, d = Math.hypot(dx, dz), fx = Math.sin(t.facing), fz = Math.cos(t.facing), pad = a.radius * 0.5;
    if (t.shape === 'circle') return d < t.r + pad; if (t.shape === 'ring') return d < t.r + pad && d > t.r2 - pad;
    if (t.shape === 'cone') return d < t.r + pad && Math.abs(angDiff(t.facing, Math.atan2(dx, dz))) < t.angle / 2;
    const f = dx * fx + dz * fz, s = Math.abs(-dx * fz + dz * fx); return f > -pad && f < t.len + pad && s < t.width / 2 + pad;
  }
}
