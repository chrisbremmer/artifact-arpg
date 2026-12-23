// The self-running benchmark. It plays the same crowded fight with one setting changed at a time, so a single run on a
// real machine says both how fast the game is and what each part of the picture costs.
import { Bot } from './sim/bot.ts';
import type { Input } from './sim/types.ts';
import type { World } from './sim/world.ts';
import type { Quality } from './view/contracts.ts';
import type { KilnEngine } from './view/engine.ts';

export interface StageResult { name: string; frames: number; p50: number; p95: number; p99: number; /** Share of frames over 17.5 ms. */ slow: number; cpu: number; tris: number; enemies: number; /** Mean share of full resolution, where it adapts. */ scale: number }
export interface BenchResult { v: 2; when: string; build: string; gpu: string; px: [number, number]; css: [number, number]; dpr: number; fullscreen: boolean; hidden: boolean; stages: StageResult[]; /** How sound was doing, for phones nobody can inspect. */ sound?: string }
interface Stage { name: string; q: Quality; off: string | null; secs: number; adapt?: boolean }
type Tunable = KilnEngine & { ablations?: string[]; ablate?(name: string | null): void };

/** Ablations that swap in a cheaper method rather than switch something off. */
const INSTEAD = new Set(['msaa4', 'upscale']);
const SETTLE = 0.7, CROWD = 6;
const quantile = (a: number[], p: number) => +(a[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0).toFixed(2);

export class Bench {
  done = false; private stages: Stage[]; private i = -1; private t = 0; private ms: number[] = []; private cpu = 0; private foes = 0; private res = 0; private out: StageResult[] = []; private hidden = false; private bot = new Bot(5, 0.97); private e: Tunable; private was: Quality;
  private onDone: (r: BenchResult | null) => void;
  constructor(engine: KilnEngine, onDone: (r: BenchResult | null) => void) {
    this.e = engine; this.was = engine.quality; this.onDone = onDone;
    // A phone only ever runs the lightest level, and the heavier ones could use up its graphics memory.
    this.stages = engine.handheld ? [{ name: 'phone adapting', q: 'low', off: null, secs: 24, adapt: true }, { name: 'phone', q: 'low', off: null, secs: 10 }] : [{ name: 'high', q: 'high', off: null, secs: 24 }, { name: 'high adapting', q: 'high', off: null, secs: 10, adapt: true }, { name: 'medium', q: 'medium', off: null, secs: 6 }, { name: 'low', q: 'low', off: null, secs: 5 }, ...(this.e.ablations ?? []).map(off => ({ name: INSTEAD.has(off) ? `high with ${off}` : `high without ${off}`, q: 'high' as Quality, off, secs: 4 })), { name: 'high again', q: 'high', off: null, secs: 8 }];
    this.next();
  }
  get label(): string { const s = this.stages[this.i]; return s ? `Measuring ${this.i + 1} of ${this.stages.length}: ${s.name}` : ''; }
  get left(): number { let s = 0; for (let i = this.i; i < this.stages.length; i++) s += this.stages[i]!.secs + SETTLE; return Math.max(0, Math.ceil(s - this.t)); }
  /** Keep the fight equally busy in every stage: same crowd size, nobody wins. */
  input(w: World): Input {
    const h = w.hero; h.hp = h.maxHp; while (w.actors.length < CROWD && w.phase === 'fight') { w.room.wave = -1; w.spawnWave(); } return this.bot.step(w);
  }
  private next() {
    this.i++; this.t = 0; this.ms.length = 0; this.cpu = this.foes = this.res = 0; const s = this.stages[this.i];
    if (!s) { this.stop(); this.onDone(this.result()); return; }
    this.e.adapt = !!s.adapt; this.e.ablate?.(null); if (this.e.quality !== s.q) this.e.setQuality(s.q); if (s.off) this.e.ablate?.(s.off);
  }
  private stop() { this.done = true; this.e.adapt = true; this.e.ablate?.(null); if (this.e.quality !== this.was) this.e.setQuality(this.was); }
  cancel() { if (this.done) return; this.stop(); this.onDone(null); }
  sample(dt: number, w: World) {
    if (this.done) return; if (document.hidden) this.hidden = true; if ((this.t += dt) < SETTLE) return; const s = this.stages[this.i]!;
    this.ms.push(dt * 1000); this.cpu += this.e.stats.cpuMs; this.foes += w.actors.length; this.res += this.e.scale;
    if (this.t < s.secs + SETTLE) return; const n = this.ms.length, a = this.ms.sort((x, y) => x - y);
    this.out.push({ name: s.name, frames: n, p50: quantile(a, 0.5), p95: quantile(a, 0.95), p99: quantile(a, 0.99), slow: +(a.filter(m => m > 17.5).length / n).toFixed(3), cpu: +(this.cpu / n).toFixed(2), tris: this.e.stats.tris, enemies: +(this.foes / n).toFixed(1), scale: +(this.res / n).toFixed(2) }); this.next();
  }
  private result(): BenchResult {
    const gl = this.e.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), c = this.e.renderer.domElement;
    return { v: 2, when: new Date().toISOString(), build: __BUILD__, gpu: x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : 'unknown', px: [c.width, c.height], css: [innerWidth, innerHeight], dpr: devicePixelRatio, fullscreen: !!document.fullscreenElement, hidden: this.hidden, stages: this.out };
  }
}
/** One line to paste into a message. */
export const benchLine = (r: BenchResult) => `Kilnheart bench ${r.build} ${r.px.join('x')}${r.fullscreen ? ' fullscreen' : ''}${r.hidden ? ' (window was hidden)' : ''}: ` + r.stages.map(s => `${s.name} ${s.p50}/${s.p95}/${s.p99}${s.scale < 1 ? ` at ${s.scale}` : ''}`).join(' | ');
