// Workbench for sound: play every cue and music state by hand, or render the real engine offline for measuring (tools/audio-mix.ts).
import { createAudio } from '../src/audio/audio.ts';
import { Engine } from '../src/audio/engine.ts';
import { Bank } from '../src/audio/bank.ts';
import { World } from '../src/sim/world.ts';
import { Bot } from '../src/sim/bot.ts';
import { SFX } from '../src/audio/sfx.ts';
import type { SimEvent, WorldView, Hero, Actor } from '../src/sim/types.ts';

const actor = (id: number, def: string, x: number, z: number): Actor => ({ id, kind: id === 1 ? 'hero' : 'enemy', def, x, y: 0, z, px: x, pz: z, py: 0, pfacing: 0, vx: 0, vy: 0, vz: 0, facing: 0, radius: 0.5, height: def === 'slipjar' ? 1.3 : 2, mass: 100, hp: 100, maxHp: 100, poise: 1, maxPoise: 1, move: { name: 'idle', t: 0, dur: 1, hitAt: [], n: 0 }, speed: 0, statuses: [], flash: 0, hitstop: 0, dead: false, spawnT: 0, elite: false, seed: 1, embered: false });
export function mockWorld(): WorldView {
  const hero = { ...actor(1, 'hero', 0, 0), weapon: 'sherdblade', dashes: 2, maxDashes: 2, dashCd: 0, emberOut: 0, charge: 0, invuln: 0, seams: 0, boons: [], aimX: 0, aimZ: 1, grog: 0, combo: 0 } as Hero;
  return { time: 0, hero, actors: [actor(2, 'waster', 2, 1), actor(3, 'slipjar', -5, 4)], projectiles: [], telegraphs: [], zones: [], pickups: [], room: { biome: 'breakage', seed: 1, index: 0, w: 20, d: 20, ox: -10, oz: -10, grid: new Uint8Array(400).fill(1), pillars: [], props: [], doors: [{ x: 0, z: -9, facing: 0, open: false, reward: null, taken: false }], entry: { x: 0, z: 0, facing: 0 }, moon: { x: 0, z: 0, r: 4 }, waves: [], wave: 0, cleared: false }, phase: 'fight', offers: [], kills: 0, runTime: 0, heat: 0 };
}
const hit = (o: Partial<Extract<SimEvent, { e: 'hit' }>>): SimEvent => ({ e: 'hit', id: 2, by: 1, x: 2, y: 1, z: 1, nx: 1, nz: 0, dmg: 17, kind: 'light', crit: false, kill: false, glaze: null, hero: false, ...o });
const swing = (move: string, heavy = false): SimEvent => ({ e: 'swing', id: 1, move, x: 0, z: 0, facing: 0, reach: 2, arc: 2, dir: 1, heavy, glaze: null });
export const EV: Record<string, () => SimEvent[]> = {
  slash1: () => [swing('slash1')], slash2: () => [swing('slash2')], slam: () => [swing('slam', true)], light: () => [hit({})], heavy: () => [hit({ kind: 'heavy' })], crit: () => [hit({ crit: true })], hurt: () => [hit({ hero: true, id: 1, dmg: 20, kind: 'slam' })],
  killWaster: () => [hit({ kill: true, kind: 'heavy' }), { e: 'death', id: 2, def: 'waster', x: 2, y: 0, z: 1, nx: 1, nz: 0, force: 9, kind: 'heavy', elite: false }], killSlipjar: () => [hit({ id: 3, kill: true, x: -5, z: 4 }), { e: 'death', id: 3, def: 'slipjar', x: -5, y: 0, z: 4, nx: 1, nz: 0, force: 5, kind: 'light', elite: false }], killElite: () => [{ e: 'death', id: 2, def: 'waster', x: 2, y: 0, z: 1, nx: 1, nz: 0, force: 9, kind: 'heavy', elite: true }],
  windWaster: () => [{ e: 'windup', id: 2, def: 'waster', move: 'slam', x: 3, z: 2, dur: 0.72 }], windCharge: () => [{ e: 'windup', id: 2, def: 'waster', move: 'charge', x: 3, z: 2, dur: 0.72 }], windSlip: () => [{ e: 'windup', id: 3, def: 'slipjar', move: 'spit', x: -5, z: 4, dur: 0.55 }],
  slamFoe: () => [{ e: 'slam', x: 2, z: 1, r: 1.95, hostile: true, glaze: null }], slamHero: () => [{ e: 'slam', x: 1, z: 1, r: 1.55, hostile: false, glaze: null }], dash: () => [{ e: 'dash', id: 1, x: 0, z: 0, nx: 1, nz: 0, dur: 0.17, glaze: null }],
  ember: () => [{ e: 'shoot', id: 9, def: 'ember', x: 0, y: 1, z: 0, vx: 1, vy: 0, vz: 0 }], emberHit: () => [hit({ kind: 'ember' })], emberHome: () => [{ e: 'emberHome' }], crescent: () => [swing('crescent', true), { e: 'shoot', id: 9, def: 'crescent', x: 0, y: 1, z: 0, vx: 1, vy: 0, vz: 0 }],
  spitClay: () => [{ e: 'shoot', id: 8, def: 'slip', x: -5, y: 1, z: 4, vx: 1, vy: 1, vz: 0 }], splat: () => [{ e: 'impact', def: 'slip', x: 1, y: 0, z: 0, nx: 0, nz: 0, r: 1.25 }], arc: () => [{ e: 'arc', x0: 1, y0: 1, z0: 0, x1: 4, y1: 1, z1: 2, glaze: 'cobalt' }],
  jar: () => [{ e: 'propBreak', id: 5, def: 'jarM', x: 2, z: 0, nx: 1, nz: 0, force: 6 }], shelf: () => [{ e: 'propBreak', id: 5, def: 'shelf', x: 2, z: 0, nx: 1, nz: 0, force: 6 }], ignite: () => [{ e: 'ignite', id: 5, x: 3, z: 0 }], step: () => [{ e: 'step', id: 1, x: 0, z: 0, surface: 'stone', heavy: false }], stepHeavy: () => [{ e: 'step', id: 2, x: 2, z: 1, surface: 'stone', heavy: true }],
  grog: () => [{ e: 'pickup', def: 'grog', x: 0, z: 0, value: 1 }], mendUp: () => [{ e: 'pickup', def: 'mend', x: 0, z: 0, value: 10 }], wave: () => [{ e: 'wave', n: 1, of: 3 }], cleared: () => [{ e: 'cleared' }, { e: 'offer', offers: [] }], boon: () => [{ e: 'boon', id: 'x', glaze: 'cobalt' }], heroDeath: () => [hit({ hero: true, id: 1, kill: true }), { e: 'heroDeath', x: 0, z: 0, nx: 1, nz: 0, force: 9 }], spawn: () => [{ e: 'spawn', id: 2, def: 'waster', x: 3, z: 2, dur: 0.85 }],
};
export interface Shot { sec: number; title?: boolean; heat?: [number, number][]; ev?: [number, string][]; music?: number; sfx?: number; hp?: number; solo?: string; /** play the real simulation with a bot */ bot?: number; seed?: number; charge?: [number, number]; revive?: number }
let bank: Bank | null = null;
/** Drives the real engine through an OfflineAudioContext at 60 updates a second. */
async function render(s: Shot): Promise<{ ch: string[]; stats: object }> {
  bank ??= new Bank(); await bank.ready; const ctx = new OfflineAudioContext(2, s.sec * 48000, 48000), en = new Engine(ctx, bank, { master: 0.9, music: s.music ?? 0.7, sfx: s.sfx ?? 1 }), sim = s.bot ? new World(s.bot) : null, bot = new Bot(s.bot ?? 1, 0.9), log: Record<string, number> = {}, w = s.title ? null : sim ?? mockWorld(), H = 800 / 48000; if (s.solo) for (const l in en.bus) if (l !== s.solo) en.bus[l as 'low'].gain.value = 0; let next = 0, cost = 0, max = 0, over = 0, frames = 0; const evs = [...(s.ev ?? [])].sort((a, b) => a[0] - b[0]);
  let heats = '', heard = 0;
  const frame = (t: number) => {
    if (sim) {
      for (let i = 0; i < 2; i++) { sim.step(bot.step(sim)); } const evs = sim.events.splice(0), t0 = performance.now(); for (const e of evs) { log[e.e] = (log[e.e] ?? 0) + 1; en.onEvent(e, sim); } en.update(sim, H); const c = performance.now() - t0; cost += c; max = Math.max(max, c); if (c > 0.5) over++; frames++; if (t >= heard) { heard += 2; heats += sim.heat.toFixed(2) + en.score.mood[0] + ' '; } return;
    }
    if (w) { w.time = t; const p = s.heat ?? [[0, 0]]; let k = 0; while (k < p.length - 1 && p[k + 1]![0] <= t) k++; const a = p[k]!, b = p[k + 1]; w.heat = b ? a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]) : a[1]; if (s.hp) w.hero.hp = s.hp; if (s.charge) { const [c0, c1] = s.charge; w.hero.charge = t < c0 || t > c1 ? 0 : Math.min(1, (t - c0) / 0.62); w.hero.move.name = w.hero.charge ? 'charge' : 'idle'; } if (s.revive && t > s.revive) w.phase = 'fight'; }
    const t0 = performance.now(); while (w && next < evs.length && evs[next]![0] <= t) { const n = evs[next++]![1]; if (n === 'chargeStart') en.onEvent({ e: 'charge', stage: 'start' }, w); else if (n === 'chargeFull') en.onEvent({ e: 'charge', stage: 'full' }, w); else if (n.startsWith('ui:')) en.ui(n.slice(3) as 'boon'); else if (n.startsWith('sfx:')) en.play(n.slice(4)); else { if (n === 'heroDeath') w.phase = 'dead'; for (const e of EV[n]!()) en.onEvent(e, w); } }
    en.update(w, H); const c = performance.now() - t0; cost += c; max = Math.max(max, c); frames++;
  };
  frame(0); for (let t = H; t < s.sec - 0.02; t += H) void ctx.suspend(t).then(() => { frame(ctx.currentTime); void ctx.resume(); });
  const buf = await ctx.startRendering(), b64 = (f: Float32Array) => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let o = ''; for (let i = 0; i < u.length; i += 32768) o += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(o); };
  return { ch: [b64(buf.getChannelData(0)), b64(buf.getChannelData(1))], stats: { frameMs: +(cost / frames).toFixed(4), maxMs: +max.toFixed(2), over, log, heats, played: en.played, dropped: en.dropped, bakeMs: Math.round(bank.ms), bakeMode: bank.mode, bars: en.score.bars } };
}
Object.assign(window, { renderShot: render, SHOT_EVENTS: Object.keys(EV) });

// ---------- by hand
const audio = createAudio(), app = document.getElementById('app')!, info = document.getElementById('info')!, w = mockWorld(); let title = true;
const row = (name: string) => { const h = document.createElement('h2'); h.textContent = name; app.append(h); const d = document.createElement('div'); app.append(d); return d; };
const btn = (d: HTMLElement, name: string, f: () => void) => { const b = document.createElement('button'); b.textContent = name; b.onclick = () => { void audio.unlock().then(f); }; d.append(b); };
const m = row('Music'); btn(m, 'title', () => { title = true; }); for (const [n, h] of [['explore', 0], ['tension', 0.2], ['combat', 0.8]] as const) btn(m, n, () => { title = false; w.phase = 'fight'; w.heat = h; }); btn(m, 'low health', () => { w.hero.hp = w.hero.hp < 50 ? 100 : 20; });
const ev = row('Events'); for (const n in EV) btn(ev, n, () => { title = false; if (n === 'heroDeath') w.phase = 'dead'; for (const e of EV[n]!()) audio.onEvent(e, w); });
const ui = row('Interface'); for (const n of ['hover', 'select', 'back', 'open', 'boon', 'mend', 'start'] as const) btn(ui, n, () => audio.ui(n));
const raw = row('Raw sounds'); for (const n in SFX) btn(raw, n, () => { audio.debug.engine?.play(n); });
const vols = row('Levels'); for (const n of ['master', 'music', 'sfx'] as const) { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.01'; i.value = String(audio.volumes[n]); i.oninput = () => { audio.volumes[n] = +i.value; }; l.append(n + ' ', i); vols.append(l); }
let last = performance.now(); const loop = (t: number) => { const dt = Math.min(0.1, (t - last) / 1000); last = t; audio.update(title ? null : w, dt); const d = audio.debug, e = d.engine; info.textContent = `baked ${d.bank.ms ? Math.round(d.bank.ms) + ' ms ' : '...' + d.bank.left} (${d.bank.mode})   context ${d.ctx?.state ?? 'none'}   mood ${e?.score.mood ?? '-'}   update ${d.cost.ms.toFixed(3)} ms   voices played ${e?.played ?? 0}, dropped ${e?.dropped ?? 0}`; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
Object.assign(window, { audio });
