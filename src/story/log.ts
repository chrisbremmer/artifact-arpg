// Watches a run through its events and sums it up at the end. Reads the world, never changes it.
import type { SimEvent, WorldView } from '../sim/types.ts';
import { BOONS } from '../sim/boons/index.ts';
import { coneCount, findPrint, finishRun, type Print } from './progress.ts';
import type { RunSetup } from './rules.ts';
import type { RunResult, Story } from './state.ts';

/** Who waits at the end of each biome, for runs picked up again after their boss is already broken. */
const BOSS_AT: [number, string][] = [[5, 'kneader'], [11, 'lustre'], [17, 'unbroken']];
type BossEvent = { e: 'boss'; id: number; def: string; stage: string; n: number };

export class RunLog {
  setup: RunSetup; private defs = new Map<number, string>(); private met = new Set<string>(); private broke = new Set<string>(); private hitBy: string | null = null; private windup: string | null = null; private boss = ''; private clean = false; private cleanBoss = false;
  constructor(setup: RunSetup, startRoom = 0) { this.setup = setup; for (const [i, b] of BOSS_AT) if (startRoom > i) this.broke.add(b); }
  onEvent(e: SimEvent | BossEvent) {
    switch (e.e) {
      case 'spawn': this.defs.set(e.id, e.def); this.met.add(e.def); break;
      case 'windup': this.windup = e.def; break;
      case 'hit': if (e.hero) { this.clean = false; const by = (e as { by: number | string }).by; this.hitBy = typeof by === 'string' ? by : this.defs.get(by) ?? (e.kind === 'clay' ? 'slipjar' : this.boss || this.windup); } break;
      case 'room': this.defs.clear(); this.windup = null; this.boss = ''; break;
      case 'boss': if (e.stage === 'enter') { this.boss = e.def; this.clean = true; this.met.add(e.def); this.defs.set(e.id, e.def); } else if (e.stage === 'down') { this.broke.add(e.def); if (this.clean) this.cleanBoss = true; this.boss = ''; } break;
    }
  }
  /** Write the run into the story. Call once, when it is won or lost. */
  finish(s: Story, w: WorldView, won: boolean, now: number): { result: RunResult; leaf: number; best: boolean; opened: string[]; cones: boolean; prints: Print[] } {
    const worn: Record<string, number> = {}; let glaze: string | null = null;
    for (const b of w.hero.boons) { const g = BOONS[b.id]?.glaze; if (!g) continue; worn[g] = (worn[g] ?? 0) + b.level; if (!glaze || worn[g] > worn[glaze]!) glaze = g; if (!s.glazes.includes(b.id)) s.glazes.push(b.id); }
    const r: RunResult = { at: now, seed: this.setup.seed, won, room: w.room.index + 1, biome: w.room.biome, weapon: this.setup.weapon, time: Math.round(w.runTime), kills: w.kills, killer: won ? null : this.hitBy, glaze, boons: w.hero.boons.length, grog: Math.floor(w.hero.grog), leaf: 0, cones: coneCount(this.setup.cones), daily: this.setup.daily, broke: [...this.broke] };
    for (const d of this.met) s.met[d] = (s.met[d] ?? 0) + 1;
    const prints: Print[] = [], add = (id: string) => { const p = findPrint(s, id); if (p) prints.push(p); };
    if (!won && r.room === 1) add('short'); if (this.cleanBoss) add('clean');
    const f = finishRun(s, r); return { result: r, leaf: f.leaf, best: f.best, opened: f.opened.map(o => o.name), cones: f.cones, prints };
  }
}
