import * as THREE from 'three';
import { Controls, handheld } from './core/input.ts';
import { Touch } from './core/touch.ts';
import { PlayReport } from './core/report.ts';
import { Save, hot } from './core/save.ts';
import { damp, lerp } from './core/math.ts';
import { Bench, benchLine } from './bench.ts';
import { World, DT, type RunSave } from './sim/world.ts';
import { Bot } from './sim/bot.ts';
import type { SimEvent, WeaponId } from './sim/types.ts';
import type { RunSetup } from './sim/rules.ts';
import type { Hub } from './ui/hub/index.ts';
import { createEngine, type KilnEngine } from './view/engine.ts';
import { createMaterials } from './view/materials.ts';
import { createPhysics } from './view/physics.ts';
import { createVfx } from './view/vfx.ts';
import { createScenery } from './view/env/index.ts';
import { plainSetup } from './sim/rules.ts';
import { createCharacter, isReady, prepare } from './view/characters/index.ts';
import { BIOMES, castOf } from './sim/biomes.ts';
import type { CharacterView, Quality, ViewCtx } from './view/contracts.ts';
import { GLAZE } from './view/contracts.ts';
import { createAudio } from './audio/audio.ts';
import { createUi } from './ui/ui.ts';
import { createTouchUi } from './ui/touch.ts';
import type { MetaView, Settings, UiHost } from './ui/contracts.ts';
import { hear, heard, RunLog, endLine, setupRun, startRun } from './story/index.ts';

type Mode = 'title' | 'play' | 'pause' | 'offer' | 'dead';
/** Title framing: metres the camera looks past the hero, so the wordmark never covers them. */
const PAN = 2.1, /* camera distance on the title and in play */ CLOSE = 0.66, PLAY = 0.88, BENCH_SEED = 4242;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search), flag = (n: string) => params.has(n) || location.hash === '#' + n;
/** Runs set up by hand or played by the machine never touch the player's own. */
let testing = ['hub', 'seed', 'room', 'boons', 'weapon', 'bot', 'bench'].some(flag);

async function boot() {
  const canvas = $<HTMLCanvasElement>('game'), save = new Save(), audio = createAudio(), controls = new Controls(canvas);
  let mode: Mode = 'title', world: World = undefined!, bot: Bot | null = null, acc = 0, last = 0, time = 0, slow = 1, slowT = 0, deadT = 0, wonT = 0, ghost = 0, resumed = false, pan = 1, auto: Quality = 'high', hiddenAt = 0;
  let log: RunLog | null = null, line: { who: string; text: string } | null = null, gains: MetaView['gains'];
  const host: UiHost = {
    start, pickBoon, settings: save.settings, applySettings, sound: n => audio.ui(n),
    resume: () => setMode('play'), restart: () => { if (testing && !flag('hub')) { newRun(); setMode('play'); } else { goHub(); setMode('play'); } },
    knows: id => !!bench || !!bot || heard(save.story, id), learn: id => { hear(save.story, id); if (!testing) save.store(); },
    benchmark: startBench,
    project: (x, y, z, o) => engine.project(x, y, z, o),
    fullscreen: () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); },
  };
  const ui = createUi($('ui'), host);
  const touch = new Touch(), touchUi = createTouchUi($('ui').firstElementChild as HTMLElement, touch, () => controls.navs.push('pause'));
  /** Tall, narrow windows (a phone held upright) show too little floor from the usual distance, so the camera backs off and looks a little below the hero, clear of the thumbs. */
  let /** Seconds left of a boss's entrance, and how far that has drawn the camera over. */ meet = 0, drawn = 0, wide = 1, far = 1, below = 0, across = 1, narrow = 1; const frameUp = () => { const a = innerWidth / innerHeight; far = Math.max(1, Math.min(2.2, 1.15 / a)); narrow = a < 1.5 ? Math.min(1, a * far / 1.78) : 1; if (world) world.narrow = narrow; below = a < 0.8 ? 1.3 : 0; across = a < 0.8 ? 0 : 1; };
  frameUp(); ui.setDevice(controls.device);
  ui.loading(0.05, 'Wedging the clay'); $('wait').remove();
  const engine = createEngine(canvas); if (handheld()) { (engine as KilnEngine).handheld = true; auto = 'low'; }
  let lost = 0; const report = handheld() ? new PlayReport(() => save.db, () => { const gl = engine.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), c = engine.renderer.domElement; return { gpu: x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : 'unknown', os: /OS [\d_]+|Android [\d.]+/.exec(navigator.userAgent)?.[0] ?? '', px: [c.width, c.height], css: [innerWidth, innerHeight], dpr: devicePixelRatio, quality: engine.quality, scale: +engine.scale.toFixed(2), lost, room: world.room.index + 1, enemies: world.actors.length, tris: engine.stats.tris, calls: engine.stats.calls, sound: audio.status() }; }) : null;
  const mats = createMaterials(engine), physics = await createPhysics(), vfx = createVfx(engine), ctx: ViewCtx = { engine, mats, physics, vfx }; physics.onContact = (v, x, y, z, size) => audio.clink(v, x, y, z, size);
  ui.loading(0.35, 'Stacking the kiln');
  const env = createScenery(ctx), views = new Map<number, CharacterView>(); let hero: CharacterView;

  let ready = false, hub: Hub = undefined!;
  function viewOf(id: number, def: string, seed: number) { let v = views.get(id); if (!v) { v = createCharacter(def, seed, ctx); views.set(id, v); engine.scene.add(v.root); } return v; }
  /** The room's cast is still on its way: the world waits for it. */
  let cast = false; const needed = () => world.room.boss ? castOf(world.room.biome) : [...new Set(['waster', 'slipjar', ...world.room.waves.flatMap(q => q.map(e => e.def))])];
  const muster = () => { const defs = needed(); cast = defs.every(isReady); if (!cast) void prepare(defs).then(muster); };
  /** Fetch and unpack the later biomes one creature at a time while the first rooms are played, so that no door ever waits. */
  async function stock() { const rest = new Set(BIOMES.flatMap(castOf)); for (const d of rest) { if (isReady(d)) continue; await prepare([d]); await new Promise(r => (globalThis.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200)))(r)); createCharacter(d, 1, ctx).dispose(); await new Promise(r => setTimeout(r, 600)); } }
  function drop(id: number) { const v = views.get(id); if (v) { v.root.removeFromParent(); v.dispose(); views.delete(id); } }
  function enterRoom() {
    for (const id of [...views.keys()]) if (id !== 1) drop(id);
    vfx.clear(); physics.clear(); physics.setRoom(world.room); const fresh = env.enter(world.room.biome); engine.setMood(env.mood); vfx.setMood(env.mood); engine.setMoon(world.room.moon.x, world.room.moon.z, world.room.moon.r); env.build(world.room); (engine as KilnEngine).zoom((pan > 0.5 ? CLOSE : PLAY) * far); engine.follow(world.hero.x - pan * PAN * across + below, world.hero.z + pan * PAN * across + below, 0, true);
    if (fresh && ready) (engine as KilnEngine).warm(); // a new biome's shaders are built behind the fade, not in its first fight
    muster(); fade = 1;
  }
  /** Home between runs. Giving up a run ends here too, so it is let go. */
  function goHub() {
    if (hub.world) hub.exit(); if (!testing) save.storeRun(null); resumed = false; log = null; drop(1); world = hub.enter(); world.narrow = narrow; world.hero.seams = save.story.deaths; hero = viewOf(1, 'hero', 1); acc = 0; slow = 1; deadT = wonT = 0; engine.fx.death = 0; world.events.length = 0; enterRoom();
  }
  /** What the title shows: the run that waits, or home. Someone who has never played goes straight in. */
  function setOut(run?: RunSave | null) { resumed = !!run; if (run) newRun(run); else if (flag('hub') || (!testing && save.story.runs > 0)) goHub(); else newRun(); }
  function newRun(from?: RunSave, terms?: RunSetup) {
    if (hub?.world) hub.exit(); drop(1); const seed = from?.seed ?? terms?.seed ?? (params.has('seed') ? +params.get('seed')! : (crypto.getRandomValues(new Uint32Array(1))[0]! >>> 1));
    world = new World(seed, { seams: save.story.deaths, setup: from?.setup ?? terms ?? (testing ? plainSetup(seed, (params.get('weapon') ?? 'sherdblade') as WeaponId) : setupRun(save.story, seed)), ...(from ? { from } : {}) });
    log = new RunLog(world.setup, world.room.index); line = null;
    world.narrow = narrow; hero = viewOf(1, 'hero', 1); acc = 0; slow = 1; deadT = wonT = 0; engine.fx.death = 0;
    if (params.has('room')) while (world.room.index < +params.get('room')!) world.nextRoom();
    for (const b of params.get('boons')?.split(',') ?? []) world.addBoon(b);
    world.events.length = 0; enterRoom();
  }
  const over = () => world.phase === 'dead' || world.phase === 'won';
  // Kept on every change of screen, at every room and when the page is hidden, because a phone may never bring a hidden page back.
  const keep = () => { if (!testing && mode !== 'title' && !hub.world) save.storeRun(over() ? null : world.save()); };
  /** The run is really under way: it counts from here. */
  function begin() { if (testing) return; startRun(save.story, world.setup, Date.now()); save.store(); }
  /** Won or lost: write it into the story once. Test runs get their last line but leave no trace. */
  function finish(won: boolean) { if (!log) return; const s = testing ? structuredClone(save.story) : save.story, f = log.finish(s, world, won, Date.now()); log = null; line = endLine(s, f.result, f.best); gains = { leaf: f.leaf, news: [...f.opened.map(n => `${n} is on Pip's rack`), ...(f.cones ? ['The cone shelf is open'] : [])], won }; if (!testing) save.store(); keep(); }
  const metaView = () => ({ deaths: save.story.deaths, bestRoom: save.story.best, line: mode === 'dead' ? line : null, ...(mode === 'dead' && gains ? { gains } : {}), ...(resumed ? { resume: world.room.index + 1 } : {}) });
  function setMode(m: Mode) { mode = m; keep(); $('ui').firstElementChild!.classList.toggle('away', m !== 'play'); if (m === 'pause' || m === 'dead') { if (save.settings.shareSpeed) report?.send(); } ui.show(m, { offers: world.offers, meta: metaView(), world }); if (m === 'play') canvas.focus(); }
  function start() { if (mode !== 'title') return; if (hub.world) { void audio.unlock(); setMode('play'); return; } if (!resumed) begin(); resumed = false; void audio.unlock(); world.waveT = 1.6; setMode('play'); if (world.room.index === 0 && world.runTime < 1) world.hero.move = { name: 'wake', t: 0, dur: 1.5, hitAt: [], n: world.hero.move.n + 1 }; }
  function pickBoon(i: number) { if (world.phase !== 'offer') return; for (const k of ['M0', 'M2', 'KeyJ', 'KeyK']) controls.keys.delete(k); /* the click that chose a card is not an attack */ world.pickBoon(i); setMode('play'); }
  function applySettings(s: Settings) { Object.assign(save.settings, s); save.storeSettings(); Object.assign(audio.volumes, { master: s.master, music: s.music, sfx: s.sfx }); engine.setQuality(s.quality === 'auto' ? auto : s.quality); }

  // ---------- Events to feel ----------
  const col = new THREE.Color(), base = new THREE.Vector3(), tip = new THREE.Vector3(); let fade = 0;
  const shake = (v: number) => engine.shake(v * save.settings.shake), kick = (x: number, z: number, v: number) => engine.kick(x, z, v * save.settings.shake);
  function onEvent(e: SimEvent) {
    if (!bench) log?.onEvent(e);
    switch (e.e) {
      case 'hit':
        if (e.hero && e.kind === 'burn') { shake(0.12); engine.fx.hurt = Math.max(engine.fx.hurt, 0.4); controls.rumble(0.25, 0.2, 60); }
        else if (e.hero) { shake(0.45); kick(e.nx, e.nz, 0.35); engine.fx.hurt = 1; controls.rumble(0.8, 0.5, 160); }
        else if (e.kind !== 'burn' && e.kind !== 'arc' && e.kind !== 'glaze') { const big = e.kind === 'slam' || e.kind === 'heavy' || e.kind === 'wave' || e.kind === 'collide'; kick(e.nx, e.nz, big ? 0.26 : 0.11); if (big) shake(0.16); if (e.crit) engine.punch(0.25); controls.rumble(big ? 0.6 : 0.2, 0.3, big ? 90 : 45); }
        break;
      case 'death': {
        views.get(e.id)?.shatter(e.nx, e.nz, e.force); physics.impulse(e.x, 0.6, e.z, 2, 2.5, [e.nx, e.nz]); shake(e.elite ? 0.5 : 0.2); setTimeout(() => drop(e.id), 0);
        if (world.actors.length === 0 && world.room.wave === world.room.waves.length - 1) { slow = 0.22; slowT = 0.5; engine.punch(0.8); }
        break; }
      case 'heroDeath': hero.shatter(e.nx, e.nz, e.force); shake(1); slow = 0.15; slowT = 1.1; deadT = 0.0001; if (!bench) finish(false); controls.rumble(1, 1, 500); break;
      case 'won': wonT = 0.0001; slow = 0.3; slowT = 1.2; if (!bench) finish(true); break;
      case 'fx': if (e.name === 'vent') { shake(0.14); physics.impulse(e.x, 0, e.z, e.r + 0.6, 5); } else if (e.name === 'revive') { shake(0.6); engine.punch(0.6); } break;
      case 'boss': meet = e.stage === 'enter' ? 3.6 : e.stage === 'phase' ? 2 : e.def === 'unbroken' ? 4 : 1.6; /* hold the picture on its big moments */ shake(e.stage === 'enter' ? 0.5 : 0.8); if (e.stage === 'phase') { slow = 0.4; slowT = 0.6; engine.punch(0.4); } else if (e.stage === 'down') { slow = 0.16; slowT = 1.3; engine.punch(1); controls.rumble(1, 1, 600); } break;
      case 'slam': shake(e.hostile ? 0.34 : 0.26); physics.impulse(e.x, 0, e.z, e.r + 0.8, 6); break;
      case 'dash': physics.impulse(e.x + e.nx, 0.2, e.z + e.nz, 1.6, 3, [e.nx, e.nz]); break;
      case 'impact': if (e.def === 'ember') { shake(0.1); physics.impulse(e.x, 0.6, e.z, 1.2, 3); } break;
      case 'propBreak': kick(e.nx, e.nz, 0.07); break;
      case 'pickup': break;
      case 'offer': if (bench) { world.pickBoon(0); break; } setTimeout(() => { if (world.phase === 'offer') { if (bot) { world.pickBoon(ghost++ % 3); return; } setMode('offer'); } }, world.room.boss ? 2600 : 350); break; // time to watch it fall
      case 'room': if (e.index > 0) { enterRoom(); keep(); } break;
    }
  }

  // ---------- Frame ----------
  let held = false, blind = false;
  /** For tools: stop the clock and play `secs` in fixed frames, drawing only the last. */
  function film(secs: number, dt = 1 / 60) { held = true; const n = Math.max(1, Math.round(secs / dt)); for (let i = 1; i <= n; i++) { blind = i < n; frame(last + dt * 1000); } }
  function tick(now: number) { if (!held) frame(now); } // a frame still pending when a tool takes the clock must not turn it back
  function frame(now: number) {
    if (!held) requestAnimationFrame(tick); const frameMs = Math.max(0, (now - last) / 1000) || 0.016, real = Math.min(0.1, frameMs); last = now; let dt = Math.min(0.05, real); const t0 = performance.now();
    const h = world.hero, inp = controls.poll(h.x, h.z, h.facing, (x, y, o) => engine.pick(x, y, o));
    if (controls.device === 'touch' && mode === 'play' && !bot && !bench) touch.fill(inp, world);
    for (const n of controls.navs) {
      if (hub.world && mode === 'play' && hub.nav(n)) continue;
      if (n === 'pause' && bench) { bench.cancel(); continue; }
      if (n === 'pause' || (n === 'back' && mode === 'pause')) { if (mode === 'play') { setMode('pause'); } else if (mode === 'pause') { audio.ui('back'); setMode('play'); } }
      else if (mode !== 'play') ui.nav(n);
    }
    controls.navs.length = 0; controls.digit = 0;
    if (mode === 'pause' || !cast) dt = 0;
    if (slowT > 0) { slowT -= real; if (slowT <= 0) slow = 1; } else slow = 1;
    const sdt = dt * slow; time += sdt; engine.fx.slow = slow < 1 ? 1 : 0;
    if (mode === 'title') { inp.mx = inp.mz = 0; controls.clearEdges(); inp.attackHeld = inp.specialHeld = false; world.waveT = 9; }
    if (hub.world && mode === 'play') hub.input(inp);
    if (mode !== 'pause') {
      acc += sdt; let steps = 0;
      while (acc >= DT && steps++ < 8) { acc -= DT; if (mode === 'offer') { acc = 0; break; } world.step(mode !== 'play' ? inp : bench ? bench.input(world) : bot ? bot.step(world) : inp); controls.clearEdges(); }
      if (steps >= 8) acc = 0;
    } else controls.clearEdges();
    const ev = world.events.splice(0); for (const e of ev) { env.onEvent(e, world); vfx.onEvent(e, world); audio.onEvent(e, world); ui.onEvent(e, world); onEvent(e); if (hub.world) hub.onEvent(e); }
    const alpha = acc / DT;
    physics.syncActors(world); physics.step(sdt); env.update(world, sdt, time);
    vfx.ring = hero.traced = mode !== 'title'; if (!h.dead) hero.update(h, world, alpha, sdt, time); for (const a of world.actors) viewOf(a.id, a.def, a.seed).update(a, world, alpha, sdt, time);
    const x = lerp(h.px, h.x, alpha), z = lerp(h.pz, h.z, alpha), m = h.move, swinging = m.hitAt.length && /slash|slam|crescent/.test(m.name), p = m.t / m.dur;
    if (!h.dead && swinging) { const a = m.hitAt[0]!, b = m.hitAt[1] ?? a + 0.2; if (p > a - 0.18 && p < b + 0.22) vfx.trail(1, hero.point('weaponBase', base), hero.point('weaponTip', tip), world.glazeOf('swingGlaze'), m.name === 'slam' || m.name === 'crescent' ? 1 : 0.75); }
    vfx.update(world, alpha, sdt, time);
    // The hero's fire is the key light. It dims with the Ember out and flares while charging.
    const g = h.boons.length ? GLAZE[world.hooks.find(q => q.h.swingGlaze)?.h.swingGlaze ?? 'oxblood'] : null; col.set('#ffa05a'); if (g) col.lerp(new THREE.Color(g.hot), 0.35);
    const hp = h.hp / h.maxHp; if (!h.dead) hero.point('chest', base); engine.heroLight(base.x + 1.4, Math.max(2.6, base.y + 2), base.z + 1.4, /* off the body towards the camera, so the side the player sees is lit but not burnt out */ col, h.dead ? Math.max(0, 1 - deadT * 1.5) : (h.emberOut ? 0.6 : 1) * (0.85 + 0.15 * hp) + h.charge * 0.5);
    engine.fx.lowHp = mode === 'play' && hp < 0.35 ? 1 - hp / 0.35 : 0; engine.fx.hurt *= 1 - damp(5, real);
    if (deadT > 0) { deadT += real; engine.fx.death = Math.min(1, deadT / 1.6); if (deadT > 2.5 && mode === 'play') { if (bot) { newRun(); } else setMode('dead'); } }
    if (wonT > 0) { wonT += real; if (wonT > 4.5 && mode === 'play') { if (bot) newRun(); else setMode('dead'); } }
    fade = Math.max(0, fade - real * 2.2); canvas.style.opacity = String(1 - fade * fade);
    (engine as KilnEngine).zoom((mode === 'title' ? CLOSE : PLAY) * far * wide); const big = world.room.boss ? world.actors.find(a => a.def === world.room.boss) : undefined; wide += ((world.room.boss ? 1.2 + 0.32 * drawn : 1) - wide) * damp(2, sdt); /* a boss needs more sky, and a share of the frame */ pan += ((mode === 'title' ? 1 : 0) - pan) * damp(2.6, sdt); meet -= sdt; drawn += ((big && meet > 0 ? 1 : 0) - drawn) * damp(2.4, sdt); const lean = 0.4 + 0.2 * drawn, most = (big ? 3 : 2) + 4 * drawn, aim = controls.device === 'keyboard' && mode === 'play' && !bot && !bench ? 0.13 : 0, cx = x + (inp.ax - x) * aim + (big ? (big.x - x) * lean - drawn * 0.9 : 0), cz = z + (inp.az - z) * aim + (big ? (big.z - z) * lean - drawn * 0.9 : 0); const eye = hub.world && mode === 'play' ? hub.focus(far) : null; if (eye) { (engine as KilnEngine).zoom(eye.zoom); engine.follow(eye.x, eye.z, sdt); } else if (!h.dead) engine.follow(x - pan * PAN * across + below + Math.max(-most, Math.min(most, cx - x)), z + pan * PAN * across + below + Math.max(-most, Math.min(most, cz - z)), sdt);
    audio.update(mode === 'title' ? null : world, real); touchUi.show(controls.device === 'touch' && mode === 'play' && !bot && !bench && !hub.busy); if (mode === 'play') { if (!hub.world) ui.update(world, sdt); touchUi.update(world); }
    if (hub.world && mode === 'play') hub.update(sdt, time);
    engine.stats.cpuMs = performance.now() - t0; if (!blind) engine.render(real, time); tune(real); if (report && save.settings.shareSpeed && mode === 'play' && !bench && !held && !document.hidden) report.frame(frameMs, engine.stats.cpuMs); if (save.settings.showFps || flag('stats')) ui.stats(engine.stats); if (bench) { bench.sample(frameMs, world); if (bench) ui.bench({ status: bench.label, left: bench.left }); }
  }
  /** Auto quality: step down when real fights run slow, never up mid-run. */
  let bad = 0; const ORDER: Quality[] = ['low', 'medium', 'high', 'ultra'];
  function tune(dt: number) { if (save.settings.quality !== 'auto' || mode !== 'play' || document.hidden || bench) return; bad = dt > 0.0205 && engine.scale < 0.73 ? bad + dt : Math.max(0, bad - dt * 0.7); if (bad > 2.5 && auto !== 'low') { auto = ORDER[ORDER.indexOf(auto) - 1]!; engine.setQuality(auto); bad = -2; } }

  /** The performance test, from Settings or #bench: a fixed crowded room that plays itself. Results go on screen and to the owner's `bench/` records. */
  let bench: Bench | null = null;
  function startBench() {
    if (bench) return; if (hub.world) hub.exit(); const was = testing; testing = true; void audio.unlock(); if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    drop(1); world = new World(BENCH_SEED, { seams: 3, classic: true }); hero = viewOf(1, 'hero', 1); while (world.room.index < 6) world.nextRoom(); for (const b of ['slowburn', 'livewire', 'deadweight']) world.addBoon(b);
    world.events.length = 0; pan = 0; resumed = false; enterRoom(); setMode('play');
    bench = new Bench(engine, r => {
      bench = null; testing = was; setOut(testing ? null : save.run()); applySettings(save.settings); setMode('title'); if (!r) { ui.bench(null); return; }
      r.sound = audio.status(); Object.assign(window, { benchResult: r }); console.info('bench', JSON.stringify(r)); const show = (note: string) => ui.bench({ status: r.hidden ? 'Finished, but the window was hidden, so please run it again' : 'Finished', left: 0, rows: r.stages, note, copy: benchLine(r) });
      show('Saving the results.'); const put = save.db?.doc('bench/b' + Date.now()).set(r); if (put) put.then(() => show('Saved. Claude can read these results, so there is nothing to send.')).catch(() => show('Could not save. Copy the results and paste them to Claude.')); else show('Copy the results and paste them to Claude.');
    });
  }

  // The cloud answers while the shaders compile. A run it brings later still counts, as long as the title is up.
  const linked = save.connect(news => { if (!ready || mode !== 'title') return; if (!testing && (news || !resumed)) setOut(save.run()); world.hero.seams = save.story.deaths; ui.show('title', { meta: metaView(), world }); });
  hub = (await import('./ui/hub/index.ts')).createHub({
    ctx, root: $('ui').firstElementChild as HTMLElement, story: () => save.story, replace: s => { save.story = s; save.store(); }, save: () => { if (!testing) save.store(); }, where: () => save.where, device: () => controls.device, sound: n => audio.ui(n), rearm: () => {},
    begin: u => { newRun(undefined, u); begin(); world.waveT = 1.6; setMode('play'); }, seed: () => crypto.getRandomValues(new Uint32Array(1))[0]! >>> 1,
  });
  await prepare(['hero', 'waster', 'slipjar']); newRun(); applySettings(save.settings); if (params.has('q')) engine.setQuality(params.get('q') as Quality);
  ui.loading(0.7, 'Lighting the fire'); await new Promise(r => setTimeout(r, 0));
  // Compile every shader and build every creature once before play, so the first fight does not hitch.
  engine.render(0.016, 0);
  canvas.addEventListener('webglcontextlost', () => { lost++; if (mode === 'play' && !bot && !bench) setMode('pause'); }); // the picture stands still until it is back
  window.addEventListener('resize', () => { frameUp(); engine.resize(); }); controls.onDevice = d => ui.setDevice(d); controls.onAny = () => { if (mode === 'title') start(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hiddenAt = performance.now(); audio.suspend(); if (mode === 'play' && !bot && !bench) setMode('pause'); else keep(); } else { audio.resume(); last = performance.now(); } void hiddenAt; });
  window.addEventListener('blur', () => { if (mode === 'play' && !bot && !bench && !document.hidden) setMode('pause'); });
  hot.snapshot(() => (bench || hub.world || over() || (mode === 'title' && !resumed) ? {} : { run: world.save() })); const carried = (await hot.load())?.run; if (!carried && !save.run() && !testing) await Promise.race([linked, new Promise(r => setTimeout(r, 2500))]);
  const back = carried ?? (testing ? null : save.run()); if (back || flag('hub') || !testing) setOut(back); await prepare(needed()); muster();
  ui.loading(1, ''); ready = true; void stock(); world.hero.seams = save.story.deaths; setMode('title');
  if (flag('bot') || flag('bench')) { if (flag('bench')) startBench(); else { bot = new Bot(3, 0.9); start(); } }
  Object.assign(window, { game: { get world() { return world; }, engine, physics, views, setMode, get mode() { return mode; }, get hub() { return hub; }, save, controls, touch, audio, film, step: (n: number) => { while (n--) world.step(controls.input); } } });
  last = performance.now(); requestAnimationFrame(tick);
}
boot().catch(e => { console.error(e); if (!document.createElement('canvas').getContext('webgl2')) $('fatal').style.display = 'grid'; });
