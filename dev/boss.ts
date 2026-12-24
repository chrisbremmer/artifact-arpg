// Boss workbench: any move of any boss, played by the real fight script and photographed in one sheet. Stills only, so it works without a GPU.
// /dev/boss.html?mode=boss&def=kneader&set=press@0.3,0.7,1.05,1.8;roar@0.3,0.8,1.2,1.4   one row per move, every row the same number of times.
// Besides the boss's own attacks: rise roar walk shift stagger stuck baked shatter end
//   &dist= metres to the hero &phase= &cam=game|close &yaw= &pitch= &zoom= (fov)
import { ctx, createCharacter, look, N, S, scene, sheet, THREE } from './characters.ts';
import type { Body } from '../src/sim/world.ts';
import type { CharacterView } from '../src/view/contracts.ts';

const { World, DT } = await import('../src/sim/world.ts'), { LIST } = await import('../src/sim/bosses/index.ts'), { bossRoom } = await import('../src/sim/bosses/arena.ts');
const id = S('def', 'kneader'), def = LIST.find(b => b.id === id)!, weights = def.attacks.map(a => a.weight), dist = N('dist', 3.4), rows = S('set', 'press@0.2,0.6,1,1.5').split(';').map(r => { const [move, t] = r.split('@'); return { move: move!, times: t!.split(',').map(Number) }; });
if (rows.some(r => r.move === 'shatter' || r.move === 'shift')) { const { createPhysics } = await import('../src/view/physics.ts'); ctx.physics = await createPhysics(); }
const idle = { mx: 0, mz: 0, ax: 0, az: 0, attack: false, attackHeld: false, special: false, specialHeld: false, ember: false, dash: false, interact: false }; let time = 0;

function play(want: string) {
  const w = new World(N('seed', 5)); while (w.room.index < 5) w.nextRoom(); if (w.room.boss !== id) Object.assign(w.room, bossRoom(5, 5, w.room.biome, id)); const h = w.hero, views = new Map<number, CharacterView>(), gone = { on: false }, boss = () => w.actors.find(a => a.def === id) as Body | undefined; let last: Body | undefined;
  def.attacks.forEach((a, i) => { a.weight = a.name === want || (want === 'stuck' && a.name === 'drive') ? () => 5 : ['roar', 'rise'].includes(want) ? weights[i]! : () => 0; });
  const step = (draw: boolean) => {
    const b = boss(); if (b) { last = b; h.hp = 100; h.hitstop = 0; h.vx = h.vz = 0; } w.step({ ...idle, ax: b?.x ?? 0, az: b?.z ?? 0 }); time += DT;
    for (const a of [h, ...w.actors]) { let v = views.get(a.id); if (!v) { views.set(a.id, (v = createCharacter(a.def, a.seed, ctx))); scene.add(v.root); } if (!gone.on || a === h) v.update(a, w, 1, DT, time); }
    if (draw) { ctx.vfx.update(w, 1, DT, time); ctx.physics?.step(DT); } for (const e of w.events) ctx.vfx.onEvent(e, w); w.events.length = 0;
  };
  const is = () => { const b = boss(); return !!b && (want === 'rise' ? b.spawnT > 0 : b.spawnT <= 0 && b.move.name === (want === 'baked' || want === 'shatter' ? 'idle' : want) && (!!b.ai.met || want === 'roar')); };
  for (let i = 0; i < 3000 && !is(); i++) {
    const b = boss(); if (b && b.spawnT <= 0) {
      b.ai.phase = Math.max(b.ai.phase ?? 0, N('phase', 0)); const still = b.move.name === 'idle' || b.move.name === 'walk', far = want === 'walk' ? 9 : want === 'drive' || want === 'stuck' || want === 'fling' ? 6 : dist; if (still) { h.x = b.x + Math.sin(b.facing + 0.1) * far; h.z = b.z + Math.cos(b.facing + 0.1) * far; }
      if (want === 'shift' && still && b.ai.met) b.hp = b.maxHp * ((def.phases[b.ai.phase ?? 0] ?? 0.6) - 0.02); if (want === 'end' && still && b.ai.met) { b.ai.phase = def.phases.length; w.damage(b, { base: 1e6, kind: 'heavy', nx: 0, nz: 1, knock: 0, poise: 0, slot: 'attack' }); } if (want === 'stagger' && still && b.ai.met) { b.armor = 0; w.damage(b, { base: 1, kind: 'heavy', nx: 0, nz: 1, knock: 0, poise: b.poise + 1, slot: 'attack' }); }
    } step(false);
  }
  if (want === 'baked') boss()!.ai.baked = 6; if (want === 'shift' && ctx.physics) ctx.physics.setRoom(w.room); if (want === 'shatter') { ctx.physics.setRoom(w.room); ctx.vfx.onEvent({ e: 'boss', id: boss()!.id, def: id, stage: 'down', n: 3 }, w); views.get(boss()!.id)!.shatter(0, 1, 9); gone.on = true; }
  return { w, h, step, body: () => boss() ?? last!, end() { ctx.vfx.clear(); for (const v of views.values()) { v.root.removeFromParent(); v.dispose(); } } };
}
let on: ReturnType<typeof play> | null = null, at = 0; const cols = rows[0]!.times.length;
sheet(cols, rows.length, i => {
  const r = rows[Math.floor(i / cols)]!; if (i % cols === 0) { on?.end(); on = play(r.move); at = 0; } const { h, step, body } = on!; while (at < r.times[i % cols]! - 1e-6) { step(true); at += DT; }
  const b = body(); if (S('cam', 'close') === 'game') ctx.engine.follow(h.x * 0.5 + b.x * 0.5, h.z * 0.5 + b.z * 0.5, 1 / 60, true); else look(b.facing * 57.3 + N('yaw', 40), N('pitch', 34), 22, b.x + Math.sin(b.facing) * 1.1, N('y', 1.3), b.z + Math.cos(b.facing) * 1.1, N('zoom', 20));
  ctx.engine.heroLight(h.x, 1.8, h.z, new THREE.Color('#ff9440'), 0.95); return `${b.move.name} ${b.move.t.toFixed(2)}`;
});
(window as unknown as { __done2: boolean }).__done2 = true;
