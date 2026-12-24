// The mixer and the mapping from game events to sound. Works on any BaseAudioContext, so the exact game mix can be rendered offline and measured.
import type { Actor, SimEvent, WorldView } from '../sim/types.ts';
import type { Audio } from './contracts.ts';
import type { Bank } from './bank.ts';
import { CONTENT_SOUND, type ContentSound, type SoundKit } from './content/index.ts';
import { ownerOf } from '../sim/owner.ts';
import { Score, type Layer, type Out } from './score.ts';
import { BIOMES } from '../sim/biomes.ts';

/** Who wins when voices run out. WARN and up are never dropped, never ducked. */
const LOW = 0, MID = 1, HIGH = 2, WARN = 3, HURT = 4;
const VOICES = 30, PANS = 7, LOOKAHEAD = 0.22;
const clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const vary = (k: number) => 1 + (Math.random() * 2 - 1) * k;
/** Sounds that carry a low thump. Only one may own the bottom at a time; the rest play without it, or a crowd turns to mud. */
const HEAVY = new Set(['hitH', 'hitEmber', 'collide', 'crash', 'iron', 'flashover', 'breakM', 'breakL', 'breakWet', 'crate', 'crescent']);
/** Quiet sounds that are the point of a blow, not its debris: they never step back with the bed. */
const CLEAR = new Set(['stagger', 'iron', 'hitL', 'zap', 'arc', 'charged']);
/** A sound tied to something in the world. It freezes with it and dies with it. */
interface Tied { strip: Strip; src: AudioBufferSourceNode; id: number; move: string /* '' = a projectile */; rate: number; frozen: boolean }
interface Strip { thin: BiquadFilterNode; pan: StereoPannerNode; bed: GainNode; wet: GainNode; dry: GainNode; crit: GainNode; src: AudioBufferSourceNode | null; g: GainNode | null; prio: number; t0: number; end: number }
interface Loop { src: AudioBufferSourceNode; g: GainNode; v: number }
/** Layer level, reverb send. */
const MIX: Record<Layer, [number, number]> = { low: [0.44, 0.3], pad: [0.4, 0.85], idio: [1.75, 0.6], lead: [0.85, 0.7], ost: [0.95, 0.25], perc: [0.6, 0.2], brass: [0.46, 0.5] };
/** Short bright instruments need more level than their loudest 50 ms suggests. */
const TRIM: Record<string, number> = { glass: 1.7, copper: 2, brick: 2.4, anvil: 1.5, tak: 2.5, shake: 3.6, clack: 2.2, ghost: 2.2, tom: 1.15, udu: 1.3, pluck: 1.2 };

/** What each biome sounds like when nothing happens: its room tone, and the small noises in it. */
const AIR: Record<string, readonly [tone: string, small: string]> = { breakage: ['air', 'drip'], glazeworks: ['airGlaze', 'pipeSigh'], longkiln: ['airKiln', 'brickTick'] };

export class Engine implements Out {
  ctx: BaseAudioContext; bank: Bank; vol: Audio['volumes']; score: Score; bus = {} as Record<Layer, GainNode>; dropped = 0; played = 0;
  private master: GainNode; private sfx: GainNode; private crit: GainNode; private sfxDuck: GainNode; private bed: GainNode; private room: ConvolverNode; private hall: ConvolverNode; private roomIn: GainNode;
  private music: GainNode; private duckG: GainNode; private gate: GainNode; private tone: BiquadFilterNode; private vm = -1; private vu = -1; private vs = -1;
  private strips: Strip[] = []; private layers = {} as Record<Layer, StereoPannerNode[]>; private last = new Map<string, { t: number; v: number; n: number }>();
  private loops = new Map<string, Loop>(); private duckEnd = 0; private duckAmt = 1; private dead = false; private throbT = 0; private dripT = 2; private clinkT = 0; private clinkN = 0; private charging = false; private lowHp = false; private burst = 0; private burstT = 0; private title = false; private bellAt = 0; private lowT = -1; private kills = 0; private killT = -9; private dipEnd = 0; private shock = 0; private shockT = -9; private slamN = -1; private rushed = new WeakMap<Actor, number>(); private tied: Tied[] = []; private dipTo = 1; private bell: Strip | null = null; private bellSrc: AudioBufferSourceNode | null = null; private clock = -1; private still = 0; private hx = 0; private hz = 0;

  constructor(ctx: BaseAudioContext, bank: Bank, vol: Audio['volumes']) {
    this.ctx = ctx; this.bank = bank; this.vol = vol; const G = (v: number, to?: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    // master: gentle glue, then a fast limiter, then a curve that cannot exceed -0.4 dBFS whatever arrives
    const clip = ctx.createWaveShaper(), curve = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.155 * Math.tanh((a - 0.8) / 0.155)); } clip.curve = curve; clip.connect(ctx.destination);
    const pre = G(0.5, clip), lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12; lim.connect(pre);
    this.master = G(0, lim);
    const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -16; glue.knee.value = 12; glue.ratio.value = 2.5; glue.attack.value = 0.012; glue.release.value = 0.2; this.sfx = G(1, this.master); this.sfxDuck = G(1, glue); this.bed = G(1, this.sfxDuck); glue.connect(G(0.72, this.sfx)); this.crit = G(1, this.sfx);   // 0.72 undoes the node's automatic make-up gain
    this.room = ctx.createConvolver(); const thin = ctx.createBiquadFilter(); thin.type = 'highpass'; thin.frequency.value = 190; thin.Q.value = 0.5; thin.connect(this.room); this.roomIn = G(1, thin); this.room.connect(G(0.42, this.sfx));   // no sub in the reverb, or slams turn to fog
    // music: layers -> tone -> gate (death) -> duck (heavy hits) -> volume
    this.music = G(1, this.master); this.duckG = G(1, this.music); this.gate = G(1, this.duckG); this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 18000; this.tone.Q.value = 0.4; this.tone.connect(this.gate);
    this.hall = ctx.createConvolver(); this.hall.connect(G(0.55, this.tone));
    for (const l of Object.keys(MIX) as Layer[]) { const [lv, wet] = MIX[l], bus = this.bus[l] = G(lv, this.tone); bus.connect(G(wet, this.hall)); this.layers[l] = Array.from({ length: PANS }, (_, i) => { const p = ctx.createStereoPanner(); p.pan.value = (i / (PANS - 1) * 2 - 1) * 0.75; p.connect(bus); return p; }); }
    for (let i = 0; i < VOICES; i++) { const pan = ctx.createStereoPanner(), dry = G(1, this.sfxDuck), crit = G(0, this.crit), wet = G(0, this.roomIn), bed = G(0, this.bed), thin = ctx.createBiquadFilter(); thin.type = 'highpass'; thin.frequency.value = 190; thin.connect(pan); pan.connect(dry); pan.connect(bed); pan.connect(crit); pan.connect(wet); this.strips.push({ thin, bed, pan, dry, crit, wet, src: null, g: null, prio: -1, t0: 0, end: 0 }); }
    this.score = new Score(this, (Math.random() * 1e9) | 0);
    bank.onIr = () => this.irs(); this.irs();
  }
  private irs() { for (const [n, c] of [[this.rev, this.room], ['hall', this.hall]] as const) { const b = this.bank.ir.get(n); if (b && this.irOf.get(c) !== b) { this.irOf.set(c, b); c.normalize = false; c.buffer = this.fitIr(b); } } }
  /** A convolver only takes a buffer at its own rate. */
  private fitIr(b: AudioBuffer): AudioBuffer {
    if (b.sampleRate === this.ctx.sampleRate) return b; const k = b.sampleRate / this.ctx.sampleRate, o = new AudioBuffer({ length: Math.floor(b.length / k), numberOfChannels: 2, sampleRate: this.ctx.sampleRate });
    for (let q = 0; q < 2; q++) { const s = b.getChannelData(q), d = o.getChannelData(q); for (let i = 0; i < d.length; i++) { const x = i * k, j = x | 0; d[i] = (s[j]! + ((s[j + 1] ?? 0) - s[j]!) * (x - j)) * Math.sqrt(k); } } return o;
  }
  // ---------- Where we are ----------
  private rev = 'cistern'; private irOf = new Map<ConvolverNode, AudioBuffer>(); private airs = 'breakage'; private boss = false; private bare = false; private bossId = 0; private roomN = -1; private setN = '';
  /** Follows the run: bakes the next biome's sounds ahead, changes the air, the reverb and the band, and gives the boss its own music. */
  private place(w: WorldView) {
    const r = w.room, i = BIOMES.indexOf(r.biome), here = i > 0 ? r.biome : '';
    if (r.index !== this.roomN || r.biome !== this.setN) {
      this.roomN = r.index; this.setN = r.biome; const next = i >= 0 && r.index % 6 >= 3 ? BIOMES[i + 1] ?? '' : '';
      for (const q of this.bank.sets) if (q !== here && q !== next && !(q === 'late' && (here || next))) this.bank.drop(q); void this.bank.want(here); void this.bank.want(next); if (here || next) void this.bank.want('late');
    }
    if (!this.bank.has(here)) return;   // a run picked up in a later biome: keep the old air until the new one is made
    if (this.airs !== r.biome) { this.airs = r.biome; this.rev = here || 'cistern'; this.irs(); }
    this.boss = false; if (r.boss) for (const a of w.actors) if (a.def === r.boss && !a.dead) { this.boss = true; if (a.id !== this.bossId) { this.bossId = a.id; this.score.phase = 0; } }
    if (!this.boss) { this.score.phase = 0; this.bare = false; }
    this.score.place(w.phase === 'won' ? 'breakage' : this.boss ? this.bare ? r.boss! + '.bare' : r.boss! : r.biome);
  }

  // ---------- Voices ----------
  /** x,z in the world, or NaN for "at the listener". */
  play(name: string, gain = 1, rate = 1, prio = MID, x = NaN, z = NaN, delay = 0, wet = 0.32): Strip | null {
    const set = this.bank.sfx.get(name); if (!set?.length) return null; const now = this.ctx.currentTime, t = now + delay;
    let h = this.last.get(name); if (!h) this.last.set(name, h = { t: -1, v: -1, n: 0 });
    if (t - h.t < 0.03) { if (++h.n > 2 && prio < WARN) return null; gain *= 0.6; } else h.n = 0;   // three at once is a chord, ten is a mess
    h.t = Math.max(h.t, t); let v = (Math.random() * set.length) | 0; if (v === h.v) v = (v + 1) % set.length; h.v = v; const buf = set[v]; if (!buf) return null;
    let pan = 0; if (x === x) { const dx = x - this.hx, dz = z - this.hz, d = Math.hypot(dx, dz); pan = clamp((dx - dz) * 0.7071 / 11, -1, 1) * 0.72; const near = 1 / (1 + (d / 11) ** 2); gain *= prio >= WARN ? 0.55 + 0.45 * near : near; wet *= 1 + d * 0.09; }   // warnings carry further
    if (gain < 0.004) return null;
    let s: Strip | null = null, worst: Strip | null = null; for (const q of this.strips) { if (q.end <= now) { s = q; break; } const p = this.rank(q, now); if (p <= prio && (!worst || p < this.rank(worst, now) || (p === this.rank(worst, now) && q.t0 < worst.t0))) worst = q; }
    if (!s) { if (!worst || (worst.prio >= WARN && prio < HURT)) { this.dropped++; return null; } s = worst; this.cut(s, now); }
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = buf; src.playbackRate.value = rate; g.gain.value = gain; src.connect(g);
    let thin = false; if (HEAVY.has(name)) { if (t - this.lowT < 0.17 && t >= this.lowT) thin = true; else this.lowT = t; } else if (name === 'slamHero' || name === 'slamFoe') this.lowT = t; g.connect(thin ? s.thin : s.pan);
    s.pan.pan.value = pan; s.wet.gain.value = wet; const bed = (prio < HIGH && !CLEAR.has(name)) || (prio === HIGH && this.kills > 1 && name.startsWith('break')); s.dry.gain.value = prio === HIGH && !bed ? 1 : 0; s.bed.gain.value = bed ? 1 : 0; s.crit.gain.value = prio >= WARN ? 1 : 0;
    src.start(t); s.src = src; s.g = g; s.prio = prio; s.t0 = t; s.end = t + buf.duration / rate; this.played++; return s;
  }
  /** A tail that has rung for a while gives way to anything new. */
  private rank(q: Strip, now: number) { return q.prio < WARN && now - q.t0 > 0.7 ? -1 : q.prio; }
  /** Debris, sparks and feet step back for a moment, so a blow or a warning lands in clear air. */
  private dip(to: number, hold: number) {
    const now = this.ctx.currentTime, g = this.bed.gain; if (now < this.dipEnd) { to = Math.min(to, this.dipTo); hold = Math.max(hold, this.dipEnd - now); } this.dipTo = to; this.dipEnd = now + hold; g.cancelScheduledValues(now); g.setTargetAtTime(to, now, 0.004); g.setTargetAtTime(1, now + hold, 0.07);
  }
  private tie(strip: Strip | null, id: number, move: string, rate: number) { if (strip) this.tied.push({ strip, src: strip.src!, id, move, rate, frozen: false }); }
  /** A warning must stop when the attack does, and wait when the attacker is caught in hit-stop or the game is paused. */
  private follow(w: WorldView, dt: number, paused: boolean) {
    const now = this.ctx.currentTime, l = this.tied; let k = 0;
    for (const q of l) {
      if (q.strip.src !== q.src || now >= q.strip.end) continue;
      let alive = false, hold = paused;
      if (q.move) { for (const a of w.actors) if (a.id === q.id) { alive = a.move.name === q.move; if (a.hitstop > 0) hold = true; if (q.move === 'charge_wind' && a.move.name === 'charge') alive = true; break; } }
      else for (const p of w.projectiles) if (p.id === q.id) { alive = true; break; }
      if (!alive) { this.cut(q.strip, now, 0.05); continue; }
      if (hold !== q.frozen) { q.frozen = hold; q.src.playbackRate.value = hold ? 0 : q.rate; } if (hold) q.strip.end += dt;
      l[k++] = q;
    }
    l.length = k;
  }
  private hushBell(fade: number) { if (this.bell && this.bell.src === this.bellSrc && this.ctx.currentTime < this.bell.end) this.cut(this.bell, this.ctx.currentTime, fade); this.bell = null; }
  /** Blasts that come in chains (glazes, wall crashes): the first is the loudest. */
  private blast(name: string, x: number, z: number, rate: number) {
    const now = this.ctx.currentTime; if (now - this.shockT > 0.35) this.shock = 0; this.shockT = now; const k = 1 / (1 + 0.45 * this.shock++); this.play(name, k, rate * vary(0.05), this.shock > 2 ? MID : HIGH, x, z, 0, 0.32); if (this.shock === 1) this.duck(0.6, 0.1, 0.16);
  }
  private cut(s: Strip, now: number, fade = 0.012) { s.g?.gain.setTargetAtTime(0, now, fade / 3); s.src?.stop(now + fade * 2); s.end = now; }
  private loop(name: string, v: number, rate = 1, slew = 0.08) {
    let l = this.loops.get(name); const now = this.ctx.currentTime;
    if (!l) { const b = this.bank.sfx.get(name)?.[0]; if (!b || v <= 0) return; const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = b; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(this.sfxDuck); src.start(now, Math.random() * b.duration); this.loops.set(name, l = { src, g, v: 0 }); }
    if (Math.abs(l.v - v) > 0.01 || (v === 0 && l.v !== 0)) { l.v = v; l.g.gain.setTargetAtTime(v, now, slew); }
    if (Math.abs(l.src.playbackRate.value - rate) > 0.004) l.src.playbackRate.setTargetAtTime(rate, now, 0.03);
  }
  /** Music steps back for a blow, then returns. */
  private duck(to: number, hold: number, rel: number, sfxToo = 1) {
    const now = this.ctx.currentTime; if (now < this.duckEnd && to >= this.duckAmt) return; this.duckAmt = to; this.duckEnd = now + hold;
    const f = (p: AudioParam, a: number) => { p.cancelScheduledValues(now); p.setTargetAtTime(a, now, 0.007); p.setTargetAtTime(1, now + hold, rel); }; f(this.duckG.gain, to); if (sfxToo < 1) f(this.sfxDuck.gain, sfxToo);
  }
  // ---------- Score output ----------
  note(layer: Layer, inst: string, midi: number, vel: number, t: number, dur: number, atk: number, rel: number, pan: number) {
    const s = this.bank.inst.get(inst); if (!s) return; let k = 0; for (let i = 1; i < s.keys.length; i++) if (Math.abs(s.keys[i]! - midi) < Math.abs(s.keys[k]! - midi)) k = i;
    const set = s.bufs[k]!, buf = set[(Math.random() * set.length) | 0]; if (!buf) return;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = g.gain, v = Math.pow(vel, 1.4) * (TRIM[inst] ?? 1) * (this.score.mood === 'combat' ? 1 : 1.35), end = Math.min(t + dur, t + buf.duration - 0.02); src.buffer = buf; src.playbackRate.value = 2 ** ((midi - s.keys[k]!) / 12) * (layer === 'perc' ? vary(0.015) : 1);
    if (atk > 0) { p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + atk); } else p.setValueAtTime(v, t);
    p.setTargetAtTime(0, Math.max(end, t + atk), rel / 4); src.connect(g); g.connect(this.layers[layer][Math.round((clamp(pan, -1, 1) + 1) / 2 * (PANS - 1))]!); src.start(t); src.stop(Math.max(end, t + atk) + rel * 1.6);
  }

  // ---------- Frame ----------
  update(w: WorldView | null, dt: number) {
    const now = this.ctx.currentTime, v = this.vol;
    if (v.master !== this.vm) { this.vm = v.master; this.master.gain.setTargetAtTime(v.master ** 1.5 * 1.25, now, 0.03); } if (v.music !== this.vu) { this.vu = v.music; this.music.gain.setTargetAtTime(v.music ** 1.5 * 0.74, now, 0.03); } if (v.sfx !== this.vs) { this.vs = v.sfx; this.sfx.gain.setTargetAtTime(v.sfx ** 1.5 * 0.68, now, 0.03); }
    const sc = this.score;
    if (!w) { if (!this.title) { this.title = true; this.revive(); } sc.heat = 0; sc.place('breakage'); sc.to('title'); this.airs = 'breakage'; this.rev = 'cistern'; this.irs(); this.air(0.7); this.loop('fire', 0.8, 1, 0.8); this.loop('chargeLoop', 0); sc.tick(now, now + LOOKAHEAD); return; }
    const h = w.hero; this.hx = h.x; this.hz = h.z; this.title = false;
    if (this.dead && w.phase !== 'dead') { this.revive(); this.play('rekindle', 1, 1, HIGH, NaN, NaN, 0.1, 0.5); }
    if (w.time !== this.clock) { this.clock = w.time; this.still = 0; } else this.still += dt; const paused = this.still > 0.15 && w.phase !== 'dead';   // a pause or a menu: held sounds let go
    this.follow(w, dt, paused); this.place(w); this.content(w, paused);
    if (!this.dead) {
      const m = sc.want, q = this.bare ? 0 : this.boss ? Math.max(w.heat, 0.7) : w.heat; sc.heat = q;
      if (w.phase === 'won') { if (m === 'explore') sc.to('title'); } else if (m !== 'resolve' || q > 0.35) sc.to(q > (m === 'combat' ? 0.18 : 0.33) ? 'combat' : q > (m === 'tension' || m === 'combat' ? 0.03 : 0.07) ? 'tension' : 'explore');
      const hp = h.hp / h.maxHp, low = hp < 0.32;
      if (low !== this.lowHp) { this.lowHp = low; this.tone.frequency.setTargetAtTime(low ? 1500 : 18000, now, 0.35); }
      for (const a of w.actors) if (a.move.name === 'charge' && this.rushed.get(a) !== a.move.n) { this.rushed.set(a, a.move.n); const k = clamp(0.62 / Math.max(a.move.dur, 0.1), 0.7, 1.5) * (a.elite ? 0.88 : 1); this.tie(this.play('rush', 0.85, k, WARN, a.x, a.z, 0, 0.25), a.id, 'charge', k); }   // the simulation has no event for the run itself
      if (low && !paused && (this.throbT -= dt) <= 0) { this.throbT = 0.78 + hp * 1.6; this.play('throb', 0.5 + (0.32 - hp), vary(0.02), WARN, NaN, NaN, 0, 0.1); } else if (!low) this.throbT = 0.15;
      this.loop('fire', 1 - 0.8 * h.emberOut, 0.95 + 0.1 * hp, 0.1);
    } else {
      this.loop('fire', 0, 1, 0.3); if (this.bellAt && now > this.bellAt) { this.bellAt = 0; this.gate.gain.setTargetAtTime(1, now + 4, 2.5); this.bell = this.play('deathBell', 1, 1, HURT, NaN, NaN, 0, 0.9); this.bellSrc = this.bell?.src ?? null; }   // shatter, silence, one bell
      if (!this.bellAt) sc.to('dead');
    }
    this.air(this.dead ? 0.35 : 1);
    const c = h.charge, ch = this.charging && c > 0 && !paused; this.loop('chargeLoop', ch ? 0.12 + 0.88 * c * c : 0, 0.75 + 0.75 * c, ch ? 0.04 : 0.03); if (this.charging && c === 0 && h.move.name !== 'charge') this.charging = false;
    if (!paused && (this.dripT -= dt) < 0) { this.dripT = 1.2 + Math.random() * 5 * (1 + w.heat); this.play(AIR[this.airs]![1], 0.5 + Math.random() * 0.5, vary(0.15), LOW, h.x + (Math.random() - 0.5) * 18, h.z + (Math.random() - 0.5) * 18, 0, 1.1); }
    sc.tick(now, now + LOOKAHEAD);
  }
  private air(v: number) { for (const b in AIR) this.loop(AIR[b]![0], b === this.airs ? v : 0, 1, 0.8); }
  private revive() { const now = this.ctx.currentTime; this.dead = false; this.bellAt = 0; this.hushBell(0.3); this.slamN = -1; this.gate.gain.cancelScheduledValues(now); this.gate.gain.setTargetAtTime(1, now, 0.4); this.sfxDuck.gain.cancelScheduledValues(now); this.sfxDuck.gain.setTargetAtTime(1, now, 0.1); this.lowHp = false; this.tone.frequency.setTargetAtTime(18000, now, 0.3); if (this.score.mood === 'dead') this.score.stop(); }

  clink(speed: number, x: number, y: number, z: number, size: number) {
    const now = this.ctx.currentTime; void y; if (speed < 0.5) return; if (now - this.clinkT > 0.1) { this.clinkT = now; this.clinkN = 0; } if (++this.clinkN > 3) return;   // at most 30 a second, the loudest first come
    this.play(size < 0.14 ? 'clinkS' : size < 0.32 ? 'clinkM' : 'clinkL', clamp(speed / 7, 0.05, 1) ** 1.2, clamp((size < 0.14 ? 0.09 : size < 0.32 ? 0.22 : 0.45) / Math.max(size, 0.03), 0.75, 1.45) ** 0.6 * vary(0.08), LOW, x, z, Math.random() * 0.02, 0.3);
  }
  ui(n: Parameters<Audio['ui']>[0]) {
    if (n === 'boon') { this.boon(); return; } if (n === 'mend') { this.hushBell(0.5); this.bellAt = 0; this.play('mend', 1, 1, HURT, NaN, NaN, 0, 0.5); return; }
    this.play(n === 'hover' ? 'uiHover' : n === 'select' ? 'uiSelect' : n === 'back' ? 'uiBack' : n === 'open' ? 'uiOpen' : 'uiStart', 1, n === 'hover' ? vary(0.05) : 1, n === 'start' ? HURT : HIGH, NaN, NaN, 0, n === 'start' ? 0.5 : 0.12);
  }
  private boon() { if (this.ctx.currentTime - (this.last.get('boon')?.t ?? -9) > 0.5) this.play('boon', 1, 1, HURT, NaN, NaN, 0, 0.45); }   // the UI and the simulation both announce it

  // ---------- Content ----------
  private seen = new WeakMap<Actor, number>(); private heldBy = Object.values(CONTENT_SOUND).filter(c => c.held).map(c => c.held!);
  private began(a: Actor, c: ContentSound | undefined, w: WorldView) { if (!c?.moves || this.seen.get(a) === a.move.n) return; this.seen.set(a, a.move.n); c.moves[a.move.name]?.(this.kit, a, w); }
  /** What no event tells: moves that begin, and sounds that last. */
  private content(w: WorldView, paused: boolean) {
    if (!paused && !this.dead) { this.began(w.hero, CONTENT_SOUND[w.hero.weapon], w); for (const a of w.actors) if (!a.dead) this.began(a, CONTENT_SOUND[a.def], w); }
    for (const h of this.heldBy) this.loop(h.sound, paused || this.dead ? 0 : h.level(w), h.rate?.(w) ?? 1, 0.05);
  }

  // ---------- Events ----------
  private chains = new Map<string, { t: number; n: number }>();
  private kit: SoundKit = { play: (n, g, r, p, x, z, d, w) => this.play(n, g, r, p, x, z, d, w), LOW, MID, HIGH, WARN, HURT, vary, duck: (a, b, c) => this.duck(a, b, c), hush: () => { this.bare = true; this.score.stop(); this.duck(0.05, 1.6, 1); }, chain: (n, gap) => { const now = this.ctx.currentTime; let c = this.chains.get(n); if (!c) this.chains.set(n, c = { t: -9, n: 0 }); c.n = now - c.t < gap ? c.n + 1 : 0; c.t = now; return c.n; }, warn: (n, id, m, d, x, z, g = 1) => this.warn(n, id, m, d, x, z, g) };
  /** Stretched so the peak lands on the blow. */
  private defOf(id: number, w: WorldView) { for (const a of w.actors) if (a.id === id) return a.def; return ''; }
  private warn(name: string, id: number, move: string, dur: number, x: number, z: number, gain: number) { const k = clamp(0.8 / Math.max(dur, 0.1), 0.5, 1.9); this.tie(this.play(name, gain, k, WARN, x, z, 0, 0.18), id, move, k); }
  onEvent(e: SimEvent, w: WorldView) {
    this.hx = w.hero.x; this.hz = w.hero.z; const now = this.ctx.currentTime, own: ContentSound | undefined = CONTENT_SOUND[e.e === 'swing' && e.id === w.hero.id ? w.hero.weapon : e.e === 'slam' && e.hostile && this.boss ? w.room.boss! : e.e === 'status' || e.e === 'swing' || e.e === 'hit' ? this.defOf(e.id, w) : ownerOf(e)];
    if ((own?.on?.[e.e] as ((k: SoundKit, e: SimEvent, w: WorldView) => boolean | void) | undefined)?.(this.kit, e, w)) return;
    switch (e.e) {
      case 'swing': {
        const hero = e.id === w.hero.id, P = hero ? HIGH : LOW; if (!hero) { this.play('whooshE', 1, vary(0.1), P, e.x, e.z); break; }
        if (e.move === 'crescent') this.play('whoosh2', 1.3, 0.85, P); else if (e.move === 'dashslash') { this.play('whoosh1', 1.35, 0.86, P); this.play('whoosh2', 0.7, 1.2, P); } else if (e.heavy || /slam|3/.test(e.move)) this.play('whoosh3', 1, vary(0.04), P); else this.play(/2/.test(e.move) ? 'whoosh2' : 'whoosh1', 1, vary(0.06), P);
        if (e.glaze === 'oxblood') this.play('edgeFire', e.heavy ? 1.3 : 1, vary(0.1) * (e.heavy ? 0.85 : 1), HIGH); else if (e.glaze === 'cobalt') this.play('charged', 0.9, vary(0.1), LOW); break;
      }
      case 'hit': {
        if (e.hero) { const clay = e.kind === 'clay'; this.play('hurt', (clay ? 0.6 : 0.75) + clamp(e.dmg / 40) * 0.35, vary(0.03), HURT, NaN, NaN, 0, 0.25); if (clay) this.play('hitClay', 1.7, 0.85, WARN); if (!e.kill) this.duck(0.35, 0.28, 0.22, 0.45); break; }
        if (e.blocked) { this.play('iron', 0.55, 1.9 * vary(0.06), HIGH, e.x, e.z, 0, 0.35); this.play('hitL', 0.45, 0.62, MID, e.x, e.z); break; }
        let a: Actor | null = null; for (const q of w.actors) if (q.id === e.id) { a = q; break; } const r = clamp((1.9 / Math.max(0.5, a?.height ?? 1.6)) ** 0.55, 0.7, 1.5) * vary(0.045);   // small bodies ring higher
        switch (e.kind) {
          case 'burn': this.play('burn', 1, vary(0.12), LOW, e.x, e.z); return;
          case 'glaze': this.play('hitL', 0.28, r * (e.glaze === 'celadon' ? 2 : e.glaze === 'lustre' ? 1.7 : e.glaze === 'ash' ? 0.8 : e.glaze === 'raku' ? 0.65 : 1.35), LOW, e.x, e.z); return;   // the glaze's own event carries its character
          case 'light': if (!e.kill && now - this.killT > 0.1) this.dip(0.42, 0.07); this.play('hitL', 1, r * (1 + 0.018 * Math.min(w.hero.combo, 6)), HIGH, e.x, e.z); break;
          case 'heavy': case 'slam': if (!e.kill && now - this.killT > 0.1) this.dip(0.36, 0.09); this.play('hitH', e.kind === 'slam' ? 0.8 : 1, r, HIGH, e.x, e.z); this.play('hitL', 0.45, r * 0.85, MID, e.x, e.z); break;
          case 'ember': this.play('hitEmber', 1, r, HIGH, e.x, e.z); break; case 'wave': this.play('hitL', 1, r * 0.8, HIGH, e.x, e.z); this.play('hitEmber', 0.5, r, MID, e.x, e.z); break;
          case 'arc': this.play('zap', 1, r, LOW, e.x, e.z); break; case 'clay': this.play('hitClay', 1, vary(0.08), MID, e.x, e.z); break; case 'collide': this.play('collide', 1, r, HIGH, e.x, e.z); break;
        }
        if (e.crit) this.play('crit', 1, 1, HIGH, e.x, e.z, 0, 0.6); if (e.crit || e.kill || e.kind === 'heavy') this.duck(0.55, 0.1, 0.14); break;
      }
      case 'death': {
        const body = own?.body, wet = e.def === 'slipjar' || body === 'wet', small = body === 'small'; if (now - this.killT > 0.3) this.kills = 0; this.killT = now; const k = e.elite ? 1 : 1 / (1 + 0.2 * this.kills++); if (small) { this.play('breakS', 1.15 * k, 1.25 * vary(0.1), HIGH, e.x, e.z, 0, 0.35); } else if (e.elite || body === 'huge') { this.play('breakL', 1, vary(0.05), HIGH, e.x, e.z, 0, 0.45); this.duck(0.35, 0.22, 0.25); } else if (wet) this.play('breakWet', k, vary(0.07), HIGH, e.x, e.z, 0, 0.4); else if (body === 'glass') { this.play('plates', 1.2 * k, 1.25 * vary(0.06), HIGH, e.x, e.z, 0, 0.45); this.play('crit', 0.5 * k, 0.75, MID, e.x, e.z, 0, 0.5); } else this.play('breakM', 1.1 * k, 0.88 * vary(0.06), HIGH, e.x, e.z, 0, 0.4);
        if (!small) this.play('last', e.elite ? 1.3 : k, (e.elite ? 0.75 : wet ? 1.35 : 1) * vary(0.05), HIGH, e.x, e.z, 0.02, 0.4); this.play('breakS', 0.5 * k, vary(0.12), MID, e.x, e.z, 0.03, 0.4);
        let more = w.room.wave < w.room.waves.length - 1; for (const a of w.actors) if (!a.dead && a.id !== e.id) more = true; if (!more) { this.play('finale', 1, 1, HIGH, NaN, NaN, 0.03, 0.7); this.duck(0.25, 0.7, 0.5); } break;
      }
      case 'heroDeath': { this.dead = true; this.charging = false; for (const s of this.strips) if (s.end > now && s.prio < HURT) this.cut(s, now, 0.08); this.play('heroDeath', 1, 1, HURT, NaN, NaN, 0, 0.5); this.score.stop(); this.gate.gain.cancelScheduledValues(now); this.gate.gain.setTargetAtTime(0, now, 0.05); this.sfxDuck.gain.cancelScheduledValues(now); this.sfxDuck.gain.setTargetAtTime(0.12, now + 0.25, 0.25); this.sfxDuck.gain.setTargetAtTime(0.6, now + 7, 1.5); this.bellAt = now + 2.3; break; }
      case 'dash': this.play('dash', 1, vary(0.06), HIGH); if (e.glaze === 'oxblood') this.play('dashFire', 1, vary(0.08), HIGH); else if (e.glaze === 'cobalt') this.play('dashSpark', 1, vary(0.08), HIGH); break;
      case 'propHit': this.play('propHit', clamp(e.force / 8, 0.4, 1), vary(0.12), LOW, e.x, e.z); break;
      case 'propBreak': {
        if (now - this.burstT > 0.12) this.burst = 0; this.burstT = now; const k = 1 / (1 + 0.35 * this.burst++), P = this.burst > 2 ? LOW : MID, j = vary(0.08), g = k * clamp(0.65 + e.force * 0.03, 0.6, 1);
        const br = (n: string, q: number, r: number) => this.play(n, g * q, r * j, P, e.x, e.z, 0, 0.42);
        if (e.def === 'jarS') br('breakS', 1, 1.18); else if (e.def === 'jarM') br('breakS', 1.2, 0.88); else if (e.def === 'jarL') br('breakM', 1, 0.95); else if (e.def === 'urn') br('breakM', 1.05, 0.84); else if (e.def === 'crate') br('crate', 1, 1); else if (e.def === 'plates') br('plates', 1, 1); else if (e.def === 'shelf') { br('crate', 0.8, 0.9); br('plates', 0.9, 0.95); } else if (e.def === 'column') { br('column', 1, 1); this.duck(0.5, 0.3, 0.3); } else { br('collide', 1, 0.8); br('breakS', 0.8, 0.8); }
        break;
      }
      case 'ignite': this.play('ignite', 1, vary(0.08), MID, e.x, e.z); break;
      case 'shoot': if (e.def === 'slip') { this.play('slipSpit', 1, vary(0.08), MID, e.x, e.z); const f = (e.vy + Math.sqrt(e.vy * e.vy + 28 * e.y)) / 14, k = clamp(0.8 / f, 0.6, 1.8); this.tie(this.play('falling', 1, k, WARN, e.x + e.vx * f, e.z + e.vz * f, 0, 0.2), e.id, '', k); } else if (e.def === 'crescent') { this.charging = false; this.play('crescent', 1, vary(0.04), HIGH, NaN, NaN, 0, 0.45); for (const b of w.hero.boons) if (b.id === 'backwall') this.play('iron', 0.8, 0.62, HIGH, NaN, NaN, 0.02, 0.4); /* Mind the Wall */ this.duck(0.6, 0.12, 0.2); } else this.play('spit', 1, vary(0.06), HIGH); break;
      case 'impact': if (e.def === 'slip' && e.y > 0.3) this.play('bat', 1, vary(0.06), HIGH, e.x, e.z); else if (e.def === 'slip') this.play('splat', clamp(0.6 + e.r * 0.4, 0.5, 1), vary(0.1), MID, e.x, e.z); else if (e.def === 'crescent') this.play('fizzle', 0.6, 0.7 * vary(0.06), MID, e.x, e.z); else if (e.nx === 0 && e.nz === 0) this.play('fizzle', 1, vary(0.08), MID, e.x, e.z); break;   // an ember in a body sounds through its own hit
      case 'slam': {
        if (e.hostile && e.glaze === 'oxblood') { this.blast('flashover', e.x, e.z, 1.2); break; }
        if (!e.hostile) {
          if (e.glaze === 'oxblood') { this.blast('flashover', e.x, e.z, 1); break; }
          const h = w.hero, own = h.move.name === 'slam' && h.move.n !== this.slamN && Math.abs(e.r - 2.3) > 0.005 && Math.hypot(h.x + Math.sin(h.facing) * 1.6 - e.x, h.z + Math.cos(h.facing) * 1.6 - e.z) < 0.4;   // Dead Weight and Cast Iron share a glaze; only one starts at the blade
          if (e.glaze === 'tenmoku' && !own) { this.blast('iron', e.x, e.z, 1); break; } if (!e.glaze && e.r < 1.3) { this.blast('crash', e.x, e.z, 1); break; }
          this.slamN = h.move.n; if (e.glaze === 'tenmoku') this.play('iron', 0.6, 0.72, MID, e.x, e.z, 0.02, 0.3);
        }
        this.play(e.hostile ? 'slamFoe' : 'slamHero', e.hostile ? 1 : 0.95, vary(0.05) * clamp((1.9 / Math.max(e.r, 0.5)) ** 0.2, 0.8, 1.15), HIGH, e.x, e.z, 0, 0.42); this.duck(0.42, 0.16, 0.2); break;
      }
      case 'arc': this.play('arc', 1, vary(0.12), now - (this.last.get('arc')?.t ?? -9) > 0.08 ? HIGH : MID, (e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2, Math.random() * 0.02, 0.35); break;
      case 'windup': { if (e.move === 'wake') { this.play('lid', 1, clamp(0.55 / Math.max(e.dur, 0.1), 0.7, 1.5), HIGH, e.x, e.z, 0, 0.3); break; } this.dip(0.55, 0.25); this.duck(0.75, 0.3, 0.25); let busy = 0; for (const q of this.strips) if (q.prio === WARN && q.end > now && now - q.t0 < 0.7) busy++;   // several at once share the room
        const mine = own?.windup?.[e.move]; if (mine && this.bank.sfx.get(mine.sound)?.length) { this.warn(mine.sound, e.id, mine.during ?? e.move, e.dur, e.x, e.z, Math.max(0.8, 1 / (1 + 0.08 * busy))); break; }
        const n = e.def === 'slipjar' ? 'windSlip' : /charge|rush/.test(e.move) ? 'windCharge' : 'windWaster'; const k = clamp(0.8 / Math.max(e.dur, 0.1), 0.6, 1.9); this.tie(this.play(n, Math.max(0.8, 1 / (1 + 0.08 * busy)), k, WARN, e.x, e.z, 0, 0.18), e.id, n === 'windSlip' ? 'spit' : n === 'windCharge' ? (e.def === 'waster' ? 'charge_wind' : e.move) : e.def === 'waster' ? 'slam' : e.move, k); break; }   // stretched so the peak lands on the blow
      case 'spawn': this.play('spawn', 1, clamp(0.9 / Math.max(e.dur, 0.1), 0.6, 1.9), MID, e.x, e.z, 0, 0.45); break;
      case 'status': if (!e.on) break; if (e.status === 'staggered') this.play('stagger', 1.15, vary(0.06), HIGH, e.x, e.z, 0.05); else if (e.status === 'crazed') this.play('crazed', 1, vary(0.08), LOW, e.x, e.z); else if (e.status === 'charged') this.play('charged', 1, vary(0.1), LOW, e.x, e.z); else if (e.status === 'slowed') this.play('squelch', 1, 1, LOW, e.x, e.z); else this.play('burn', 1.6, 0.8, LOW, e.x, e.z); break;
      case 'zone': if (e.def === 'baked') this.play('baked', 1, vary(0.08), LOW, e.x, e.z); else if (e.def === 'fire') this.play('flare', 1, vary(0.1), LOW, e.x, e.z); break;
      case 'pickup': if (e.def === 'grog') this.play('grog', 1, vary(0.08), LOW); else if (e.def === 'mend') this.play('pickMend', 1, 1, HIGH); break;   // the ember's return has its own event
      case 'step': { const hero = e.id === w.hero.id; if (e.surface === 'stone') this.play(hero ? 'stepStone' : e.heavy ? 'stepHeavy' : 'stepStone', hero ? 1 : 0.8, vary(0.1), LOW, e.x, e.z, 0, 0.35); else this.play(e.surface === 'slip' || e.surface === 'ash' ? 'stepSlip' : 'stepWater', e.surface === 'ash' ? 0.5 : 1, vary(0.12) * (e.heavy ? 0.8 : 1), LOW, e.x, e.z, 0, 0.3); break; }
      case 'charge': if (e.stage === 'start') { this.charging = true; this.play('chargeStart', 1, 1, MID); } else if (e.stage === 'full') this.play('chargeFull', 1, 1, HIGH, NaN, NaN, 0, 0.4); else this.charging = false; break;
      case 'emberHome': this.play('emberHome', 1, 1, HIGH); break; case 'dashReady': this.play('dashReady', 1, 1, LOW); break; case 'denied': this.play(e.what === 'ember' ? 'cough' : 'denied', 1, vary(0.03), MID); break;
      case 'wave': if (this.score.want === 'resolve') this.score.to('tension');   // relief ends when something climbs out of the heap
        this.play('wave', 0.9, e.n === e.of ? 0.84 : 1, HIGH, NaN, NaN, 0, 0.6); break;
      case 'boss':
        if (e.stage === 'phase') { this.score.phase = clamp(e.n, 0, 2); this.duck(0.3, 0.8, 0.5); } else if (e.stage === 'down') { this.duck(0.1, 1.1, 0.8); this.play('finale', own?.body === 'small' ? 0.8 : 1.2, own?.body === 'small' ? 1 : 0.72, HURT, NaN, NaN, 0.35, 0.9); if (own?.body !== 'small') this.play('column', 1, 0.7, HIGH, NaN, NaN, 0, 0.6); } break;
      case 'cleared': this.play('cleared', 1, 1, HIGH, NaN, NaN, 0, 0.7); this.score.to('resolve'); break;
      case 'offer': this.play('offer', 0.9, 1, HIGH, NaN, NaN, 0.5, 0.6); break;
      case 'boon': this.boon(); { const d = w.room.doors[0]; if (d) this.play('door', 0.9, 1, MID, d.x, d.z, 0.7, 0.5); } break;
      case 'room': if (e.index > 0) this.play('passage', 1, 1, HIGH, NaN, NaN, 0, 0.6); break;
    }
  }
}
