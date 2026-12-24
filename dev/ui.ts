// UI workbench. ?s=title|play|pause|offer|dead|load  &hp=0..1 &deaths=n &bar=1 &pad=1 &set=glazeset &demo=1
import { BOONS } from '../src/sim/boons/index.ts';
import type { Actor, BoonOffer, GlazeId, Rarity, WorldView } from '../src/sim/types.ts';
import type { Settings, UiHost } from '../src/ui/contracts.ts';
import { createUi } from '../src/ui/ui.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => +(q.get(k) ?? d);
// A stand-in for the game picture: cool stone, a moon pool, a warm figure and some dark shapes.
const bg = document.getElementById('bg') as HTMLCanvasElement, c = bg.getContext('2d')!;
function back() {
  const w = bg.width = innerWidth, h = bg.height = innerHeight, u = h / 720; c.fillStyle = '#141b2b'; c.fillRect(0, 0, w, h);
  c.save(); c.translate(w / 2, h / 2); c.scale(1, 0.72); c.rotate(Math.PI / 4); for (let i = -14; i < 14; i++) for (let j = -14; j < 14; j++) { const v = Math.abs(Math.sin(i * 12.9 + j * 78.2) * 43758) % 1; c.fillStyle = `hsl(222 ${14 + v * 6}% ${11 + v * 6}%)`; c.fillRect(i * 74 * u, j * 74 * u, 72 * u, 72 * u); } c.restore();
  const glow = (x: number, y: number, r: number, col: string) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(0, 0, w, h); };
  c.globalCompositeOperation = 'screen'; glow(w * 0.72, h * 0.3, 330 * u, 'rgba(110,150,255,.6)'); glow(w / 2, h / 2, 300 * u, 'rgba(255,140,50,.62)'); glow(w * 0.12, h * 0.3, 160 * u, 'rgba(255,120,40,.5)'); c.globalCompositeOperation = 'source-over';
  for (const [x, y, s] of [[0.36, 0.4, 1], [0.63, 0.36, 1.3], [0.68, 0.62, 1], [0.3, 0.66, 0.9]]) { c.fillStyle = '#6a3a24'; c.beginPath(); c.ellipse(w * x, h * y, 24 * s * u, 34 * s * u, 0.2, 0, 7); c.fill(); }
  c.fillStyle = '#f2e6d2'; c.beginPath(); c.ellipse(w / 2, h / 2 - 8 * u, 12 * u, 38 * u, 0, 0, 7); c.fill();
}
back(); addEventListener('resize', back);

const settings: Settings = { quality: 'auto', master: 0.8, music: 0.6, sfx: 0.9, shake: 0.5, damageNumbers: true, showFps: !!q.get('fps') , shareSpeed: false};
const spot = (x: number, z: number, o: { x: number; y: number }) => { const k = innerHeight / 10.2; o.x = innerWidth / 2 + (x - z) * 0.707 * k; o.y = innerHeight / 2 + (x + z) * 0.707 * 0.766 * k; };
const log: string[] = ((window as any).log = []);
const host: UiHost = {
  knows: () => true, learn() {}, settings, applySettings(s) { Object.assign(settings, s); }, start() { log.push('start'); ui.show('play'); ev({ e: 'room', index: 2 }); }, pickBoon(i) { log.push('pick ' + i); const o = offers[i]; world.hero.boons.push({ id: o.id, rarity: o.rarity, level: 1 }); ui.show('play'); },
  resume() { log.push('resume'); ui.show('play'); }, restart() { log.push('restart'); world.hero.hp = world.hero.maxHp; world.hero.boons = []; ui.show('play'); },
  project(x, y, z, o) { spot(x, z, o); o.y -= y * 0.643 * innerHeight / 10.2; }, sound(n) { log.push('sound ' + n); }, benchmark() {}, fullscreen() { document.documentElement.requestFullscreen(); },
};
const actor = (id: number, x: number, z: number, hp: number, elite = false): Actor => ({ id, kind: 'enemy', def: 'waster', x, y: 0, z, px: x, pz: z, py: 0, pfacing: 0, vx: 0, vy: 0, vz: 0, facing: 0, radius: 0.6, height: 1.6, mass: 80, hp: hp * 100, maxHp: 100, poise: 1, maxPoise: 1, move: { name: 'idle', t: 0, dur: 1, hitAt: [], n: 0 }, speed: 0, statuses: id % 2 ? [{ id: 'scorch', t: 1, stacks: 2, tick: 0 }, { id: 'staggered', t: 1, stacks: 1, tick: 0 }] : [], flash: 0, hitstop: 0, dead: false, spawnT: 0, elite, seed: id, embered: false });
const boon = (id: string, level: number, rarity: Rarity) => ({ id, level, rarity });
const world = {
  time: 0, hero: { ...actor(0, 0, 0, num('hp', 0.84)), kind: 'hero', hp: 125 * num('hp', 0.84), maxHp: 125, weapon: 'sherdblade', dashes: num('dash', 2), maxDashes: 2, dashCd: 0, emberOut: num('out', 0), charge: num('charge', 0), invuln: 0, seams: 2, boons: [boon('slowburn', 2, 'glazed'), boon('staticcling', 1, 'raw'), boon('castiron', 3, 'gilded'), boon('lightningrod', 1, 'raw')], aimX: 0, aimZ: 0, grog: 47, combo: 0 },
  actors: [actor(1, -2.6, -0.4, 0.62), actor(2, 0.4, -3.6, 0.35, true), actor(3, 3.4, -1.2, 1), actor(4, -1, 3.6, 0.8)], projectiles: [], telegraphs: [], zones: [], pickups: [],
  room: { biome: 'breakage', seed: 1, index: 2, w: 1, d: 1, ox: 0, oz: 0, grid: new Uint8Array(1), pillars: [], props: [], doors: [], entry: { x: 0, z: 0, facing: 0 }, moon: { x: 0, z: 0, r: 1 }, waves: [[], [], []], wave: 1, cleared: false },
  phase: 'fight', offers: [], kills: 37, runTime: 372, heat: 0.5,
} as unknown as WorldView;
const make = (id: string, rarity: Rarity, level: number): BoonOffer => { const b = BOONS[id]; return { id, name: b.name + (level > 1 ? ' ' + 'I'.repeat(level) : ''), glaze: b.glaze, slot: b.slot, rarity, text: b.text(level) }; };
const sets: Record<string, BoonOffer[]> = {
  a: [make('slowburn', 'raw', 1), make('lightningrod', 'glazed', 2), make('backwall', 'gilded', 3)], b: [make('flashover', 'gilded', 3), make('staticcling', 'raw', 1), make('deadweight', 'glazed', 2)], c: [make('hotfoot', 'glazed', 2), make('livewire', 'gilded', 3), make('castiron', 'raw', 1)],
  d: (['celadon', 'lustre', 'raku'] as GlazeId[]).map((glaze, i) => ({ ...make('slowburn', (['raw', 'glazed', 'gilded'] as const)[i], 1), glaze, slot: (['ember', 'passive', 'special'] as const)[i], id: glaze, name: ['Hairline', 'Finders Keepers', 'Bad Idea'][i], ...(i === 1 ? { replaces: 'slowburn' } : {}) })),
};
const offers = sets[q.get('set') ?? 'a'], meta = { deaths: num('deaths', 3), bestRoom: 5, line: null };
const t0 = performance.now(), ui = createUi(document.getElementById('root')!, host); console.log('createUi ms', Math.round(performance.now() - t0));
const ev = (e: any) => ui.onEvent(e, world);
Object.assign(window, { ui, world, ev, settings, host, offers });
if (q.get('pad')) ui.setDevice('gamepad');
const open = (s: string) => { if (s === 'load') { ui.show('title', { meta }); ui.loading(num('p', 0.62), 'Warming the kiln'); } else ui.show(s as any, { offers, meta, world }); };
open(q.get('s') ?? 'title');
const NAV: Record<string, any> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'confirm', Escape: 'back' };
window.addEventListener('keydown', e => { const n = NAV[e.key]; if (n) ui.nav(n); });
if (q.get('bar')) { const b = document.getElementById('bar')!; b.style.display = 'flex'; for (const s of ['title', 'play', 'pause', 'offer', 'dead', 'load']) { const x = document.createElement('button'); x.textContent = s; x.onclick = () => open(s); b.append(x); } }
let last = performance.now(), hitT = 0, k = 0;
const spawnHit = () => { const a = world.actors[k % 4], crit = k % 5 === 2, burn = k % 3 === 1; k++; ev({ e: 'hit', id: a.id, by: 0, x: a.x, y: 1.1, z: a.z, nx: k % 2 ? 0.7 : -0.7, nz: 0.2, dmg: crit ? 64 : burn ? 6 : 18 + k % 9, kind: burn ? 'burn' : crit ? 'heavy' : 'light', crit, kill: false, glaze: burn ? (k % 2 ? 'oxblood' : 'cobalt') : null, hero: false }); };
(function frame(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; ui.update(world, dt); ui.stats({ fps: 1 / Math.max(dt, 0.001), gpuMs: 4.2, cpuMs: 2.1, calls: 143, tris: 812000 }); if (q.get('demo') && (hitT -= dt) < 0) { hitT = 0.11; spawnHit(); } requestAnimationFrame(frame); })(last);
