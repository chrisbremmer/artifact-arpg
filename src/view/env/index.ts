// The scenery of every biome behind one EnvView. A biome is built the first time a run reaches it, and kept.
import type { Biome } from '../../sim/types.ts';
import type { EnvView, ViewCtx } from '../contracts.ts';
import { createEnv } from './env.ts';
import { createGlazeworks } from './glazeworks/glazeworks.ts';

/** A biome without scenery of its own yet borrows the Breakage. */
const MAKE: Partial<Record<Biome, (ctx: ViewCtx) => EnvView>> & { breakage: (ctx: ViewCtx) => EnvView } = {
  breakage: createEnv,
};
const MAKE: Partial<Record<Biome, (ctx: ViewCtx) => EnvView>> & { breakage: (ctx: ViewCtx) => EnvView } = { breakage: createEnv, glazeworks: createGlazeworks };

/** Every EnvView adds one group to the scene; only the current one is shown. */
export function createScenery(ctx: ViewCtx): EnvView & { /** Switch to a room's biome. True if it had to be made, so its shaders are new. */ enter(b: Biome): boolean } {
  const made = new Map<string, { env: EnvView; groups: import('three').Object3D[] }>(); let now: EnvView;
  const enter = (b: Biome): boolean => {
    const id = MAKE[b] ? b : 'breakage'; let m = made.get(id); const fresh = !m;
    if (!m) { const had = new Set(ctx.engine.scene.children), env = MAKE[id]!(ctx); m = { env, groups: ctx.engine.scene.children.filter(o => !had.has(o) && !(o as { isLight?: boolean }).isLight) }; made.set(id, m); }
    for (const q of made.values()) for (const g of q.groups) g.visible = q === m; now = m.env; return fresh;
  };
  enter('breakage');
  return { get mood() { return now.mood; }, enter, build: r => now.build(r), update: (w, dt, t) => now.update(w, dt, t), onEvent: (e, w) => now.onEvent(e, w), propMesh: p => now.propMesh(p) };
}
