// Enemy workbench, driven by tools/enemies.mjs: one page load, many pictures. Open with ?mode=enemy so that characters.ts only lends its stage.
//   bench({ def, view: 'rest', yaws, pitch, dist, y, fov })                       the sculpt alone
//   bench({ def, view: 'move', move, n, span, from, ai, at: [dx, dz], cam })      the real simulation runs until that move starts, then n frames of it
import { prepare } from '../src/view/characters/index.ts';
import { ctx, createCharacter, scene, look, sheet, THREE } from './characters.ts';
import { World, DT } from '../src/sim/world.ts';
import { ENEMIES } from '../src/sim/enemies/index.ts';
import { Body } from '../src/view/characters/body.ts';
import { loadModel } from '../src/view/models/load.ts';
import { RIGS } from '../src/view/models/rigs.ts';
import { createPhysics } from '../src/view/physics.ts';
import type { CharacterView } from '../src/view/contracts.ts';

interface Job { def: string; view?: 'rest' | 'move'; yaws?: number[]; pitch?: number; dist?: number; y?: number; fov?: number; cols?: number; move?: string; n?: number; span?: number; from?: number; ai?: Record<string, number>; at?: [number, number]; ahead?: number; yaw?: number; elite?: boolean; hp?: number; fire?: number; light?: number; hero?: boolean; hit?: { base: number; knock: number; poise: number; during?: string; t?: number }; vfx?: boolean; seed?: number }
ctx.physics = await createPhysics();
const idle = { mx: 0, mz: 0, ax: 5, az: 5, attack: false, attackHeld: false, special: false, specialHeld: false, ember: false, dash: false, interact: false }, warm = new THREE.Color('#ff9440');
const bench = async (j: Job): Promise<string> => {
  await prepare([j.def, 'hero']);
  document.getElementById('out')?.remove(); const pitch = j.pitch ?? 30, dist = j.dist ?? 10, fov = j.fov ?? 17, y = j.y ?? 0.8, junk: THREE.Object3D[] = []; let note = '';
  if (j.view === 'rest') {
    return import(`../src/gen/${j.def}.ts`).then(({ default: pack }) => { const b = new Body(loadModel(j.def, pack, RIGS[j.def]!), ctx, 1); scene.add(b.root); b.mat.u.fire.value.set(1, 0.3, 0.045).multiplyScalar(j.fire ?? 1); ctx.engine.heroLight(0.5, 2.1, 1.2, warm, j.light ?? 0.5); const ys = j.yaws ?? [30, 120, 210]; sheet(ys.length, 1, i => { look(ys[i]!, pitch, dist, 0, y, 0, fov); }); b.root.removeFromParent(); return ''; });
  }
  const w = new World(j.seed ?? 3), h = w.hero; w.room.props = []; w.room.pillars = []; ctx.physics.clear(); ctx.physics.setRoom(w.room); w.room.wave = w.room.waves.length - 1; h.move = { ...h.move, name: 'idle', t: 0, dur: 1 }; const [dx, dz] = j.at ?? [0, 3]; h.x = h.px = w.room.moon.x; h.z = h.pz = w.room.moon.z;
  const d = ENEMIES[j.def]!, a = w.body('enemy', j.def, h.x + dx, h.z + dz), k = j.elite ? 1.2 : 1; Object.assign(a, { radius: d.radius * k, height: d.height * k, mass: d.mass, hp: d.hp, maxHp: d.hp, poise: d.poise, maxPoise: d.poise, elite: !!j.elite, seed: 7, spawnT: j.move === 'rise' ? 1 : 0 }); a.facing = a.pfacing = Math.atan2(-dx, -dz); d.init?.(w, a); Object.assign(a.ai, j.ai); if (j.hp) a.hp = j.hp * d.hp; w.actors.push(a);
  const v = createCharacter(j.def, 7, ctx); scene.add(v.root); junk.push(v.root); let hv: CharacterView | null = null; if (j.hero !== false) { hv = createCharacter('hero', 1, ctx); scene.add(hv.root); junk.push(hv.root); }
  let time = 0, fell: [number, number] | null = null; const step = () => { w.clearT = 0; h.invuln = 9; w.step(idle); if (j.vfx !== false) for (const e of w.events) { ctx.vfx.onEvent(e, w); if (e.e === 'death' && e.id === a.id) { v.shatter(e.nx, e.nz, e.force); fell = [a.x, a.z]; } } else for (const e of w.events) if (e.e === 'death' && e.id === a.id) v.shatter(e.nx, e.nz, e.force); w.events.length = 0; time += DT; v.update(a, w, 1, DT, time); hv?.update(h, w, 1, DT, time); ctx.physics.step(DT); ctx.vfx.update(w, 1, DT, time); };
  let guard = 0; const want = j.move ?? 'idle'; if (want !== 'rise') { for (let i = 0; i < 30 && a.move.name !== want; i++) step(); if (j.hit?.during) while ((a.move.name !== j.hit.during || a.move.t < (j.hit.t ?? 0)) && guard++ < 2400) step(); if (j.hit) w.damage(a, { kind: 'heavy', nx: Math.sin(a.facing + Math.PI), nz: Math.cos(a.facing + Math.PI), slot: 'attack', heavy: true, ...j.hit }); while (a.move.name !== want && guard++ < 2400) step(); if (guard > 2399) note = `never reached ${want}, is in ${a.move.name}`; }
  const n = j.n ?? 8, from = j.from ?? 0, span = j.span ?? (want === 'rise' ? 1 : a.move.dur), t0 = time, f = a.facing;
  sheet(j.cols ?? Math.min(n, 4), Math.ceil(n / (j.cols ?? Math.min(n, 4))), i => { while (time - t0 < from + span * i / Math.max(1, n - 1) - 1e-6) step(); const [px, pz] = fell ?? [a.x, a.z]; look(f * 180 / Math.PI + (j.yaw ?? 40), pitch, dist, px + Math.sin(f) * (j.ahead ?? 0), y, pz + Math.cos(f) * (j.ahead ?? 0), fov); ctx.engine.heroLight(h.x, 1.5, h.z, warm, j.light ?? 0.95); return `${a.move.name} ${a.move.t.toFixed(2)}/${a.move.dur.toFixed(2)}${a.move.hitAt.length ? ' hit ' + (a.move.hitAt[0]! * a.move.dur).toFixed(2) : ''}${a.dead ? ' DEAD' : ''}`; });
  for (const o of junk) o.removeFromParent(); ctx.vfx.clear(); return note;
};
Object.assign(window, { bench, ready: true });
