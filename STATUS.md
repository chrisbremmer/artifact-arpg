# Status

Updated 2026-12-23. **Milestone: the one-room slice** (step 2 in `docs/BRIEF.md`). **The Claude Project now owns finishing the room.** It is finished as far as it can be without the owner and handed over for judgement; not approved. **Stop: no new content until the owner approves the room.**

Captures in `docs/captures/`: `title`, `offer`, `room` and `fight` show the room as handed over, taken with a software renderer; `hero-workbench` is older, from an M1 Pro. They set the quality bar; don't fall below it.

## Works
- Clean clone: `npm ci && npm run bake && npm run typecheck && npm test && npm run build`.
- The loop boots and plays with a bot: title, waves, glaze choice, next room, death. No console errors in a 60 s run.
- URL helpers: `?bot`, `?seed=N`, `?room=N`, `?boons=a,b`, `?q=low|medium|high|ultra`, `?stats`, `#bench`. `window.game` exposes the world and engine.
- `src/sim/`: hero, Sherdblade, dash, Ember, Waster, Slipjar, nine boons, seeded rooms, waves, saves. Deterministic, tests pass, 40 bot runs at each of three skills with no soft locks.

## What remains, by part

**Characters.** All three are sculpted, animated for every simulation move and in the game: hero 17.8 k triangles, Waster 10.4 k, Slipjar 4.8 k. They crack with damage, stagger, and shatter into pieces. Workbench: `/dev/characters.html?mode=sheet&move=slam`, `mode=live`, `mode=shatter`, `mode=soak`. Known: the hero's feet skid for a frame or two when an attack snaps the facing. Only a break's nine biggest pieces become loose bodies; they turn ash grey and sink within about five seconds, so debris is not mistaken for enemies. Not checked: motion at full speed by eye.

**Rendering cost: misses the target.** Measured on the M1 Pro in the artifact, build 5d46036, 2429x1524 fullscreen, about nine enemies, typical / slowest 5% / slowest 1%: high 33.1 / 79.7 / 184.8 ms, medium 16.5 / 34.2 / 38.7, low 8.5 / 25 / 25.5. Turning off ceramic (16.7 typical, with fewer enemies on screen), MSAA (24.7) or stone (24.9) helped most. Script time was 1.3-2.9 ms, so the GPU is the limit. Second run, build 284f4d7, same screen and crowd, after a cheaper ceramic shader, a 17.8 k triangle hero and FXAA in place of MSAA: high 24.4 / 54.8 / 94.8, high with adapting resolution 16.4 / 30.7 / 33.1 at 0.72 of full width and height, medium 16.1 / 32.2 / 41.6, low 8.5 / 17.7 / 25. **Still misses:** typical frames reach 60 fps only at reduced resolution, and slow frames do not. Stone is now the largest cost (16.5 / 25.2 without it), then ceramic (16.7 / 33.4). Without bloom or hero shadow the typical frame is unchanged but the slowest 5% drop to 33 and 42 ms. **Not measured since:** pass 3 gave stone, ceramic and gold a leaner lighting shader, baked moonlight, puddles and slow tint into one ground map, and draws everything once in the first render so no shader is built during play. If slow frames remain, transparent effects (`vfx/ground.ts`, lit particles) are the next suspect; the test's `lighting`, `stoneNoise` and `effects` switches will show it.
- Counted at 1280x720 `high` with all real characters, room 4 bot fight: 0.9-1.05 M triangles, 260-490 draw calls (the high end is loose debris after several kills). Scenery alone dropped from 3.0-3.7 M to 0.66-0.82 M.
- Characters cast a coarse shadow twin, built when the model loads (`coarse()` in `models/load.ts`, about a sixth of the visible triangles).
- HDR and bloom targets are 32 bits per pixel, AO, reflections and fog share a half-size depth, and materials skip lights that cannot reach a pixel. Post is 19 passes.
- `engine.ablations` / `engine.ablate(name | null)` switch one cost at a time for the performance test. All tiers smooth edges with FXAA; `high with msaa4` shows what MSAA would cost. The main stages hold full resolution; `high adapting` lets it move and prints the average share.
- `engine.adapt` lets the picture drop to between 0.7 and 1 of full width and height when frames run long. `tune()` in `game.ts` lowers the quality tier only once that is used up. `engine.handheld` selects a much lighter `low` tier for phones; unmeasured.
- Pillars fade over the hero, a live actor or a hostile telegraph. Pool lights add less haze.
- The hero has an unglazed face (`bare` in `CeramicExtra`), a pale cyan outline, a flat silhouette through whatever stands in front (`characters/outline.ts`) and a ring underfoot. That cyan belongs to the hero alone; don't use it elsewhere. Waster lids and faces are darker for the same reason. The art reviewer found the hero at thumbnail size in 9 of 11 crowded stills (2 of 6 before). After that: overlapping hit flashes share a brightness budget (`share()` in `vfx.ts`), light near the hero dims, the ring is faint until enemies are close, and the silhouette is see-through and leaves out the blade. Known weak spot: during a slam in the densest fights the hero can still be hard to spot for a moment.
- Trust frame times, not `gpuMs`: the timer query overlaps passes and over-reports.

**Environment.** Rooms build in about 0.34 s. Open: triangle budget above; check readability with real enemies, and pillar fading near the hero.

**Effects and physics.** All event types have effects, and it runs in the game. Open: grade colours against the real engine, check telegraphs over bright floors, measure Rapier cost with many pieces. A three.js `#include` only expands when it starts its line.

**Audio.** Every event has its own sound: glaze blasts, wall crashes, ember on stone, jar wake-ups, arc hits, clay cut from the air, kills, glaze dashes and the waster's rush included. One heavy sound owns the low end at a time; debris dips under blows and warnings. Hum, heartbeat and drips stop on pause. `tools/audio-clarity.ts` measures masking and look-alike events. Reviewed by three agents, not by a trained ear; the owner says it is alright for v1. Later tuning: light hits in crowds, arc volume, fights about 4 dB louder than the reviewer's target, elites barely differ from normal enemies, boon choice sounds the same for every glaze, Lightning Rod and Live Wire share a sound, grog and dash-ready repeat often. Loose pieces clink when they land (`physics.onContact`). The rush sound depends on the move name `charge`, and wall crashes are told from hero slams by a radius under 1.3 with no glaze.

**UI.** Title, HUD, glaze choice, pause, settings and death screens are in, checked at several sizes. Tested with real input by `tools/desktop.mjs`.

**Phones.** Thumbstick, four buttons, auto-aim, menus that fit, and a light `low` tier (`src/core/touch.ts`, `src/ui/touch.ts`, `src/ui/phone.ts`, `engine.handheld`). `node tools/phone.mjs <dev url> <outPrefix> [--device "iPhone SE"] [--landscape]` plays it with emulated multi-touch and checks every screen. Works in emulation; the owner has played it on an iPhone 16 Pro Max, where there was no sound; `src/audio/iphone.ts` and the tap handling in `src/audio/audio.ts` are the likely fixes and are unconfirmed. On handhelds, real play saves frame times, device type and sound state to `bench/p…` (`src/core/report.ts`). That is for the owner's own testing: **remove it, or make it ask, before the artifact is shared with anyone else.**

**Performance test.** Settings > Test performance (or `#bench`) plays a fixed crowded fight for about two minutes, one setting at a time, shows a table and saves it under `bench/` in the artifact's database. Code: `src/bench.ts`.

**Desktop test.** `node tools/desktop.mjs <url> <outPrefix>` plays with a real keyboard and mouse and a stand-in gamepad: every control, pause, clearing a room, the glaze choice, the door, cloud save, an update in the middle of a run, closing and reopening the page, death, fullscreen. It passes on the production build. A bot also played 32 rooms (1,289 kills, 24 minutes of game time) with constantly refilled health: no errors, script memory between 131 and 333 MB without growth, textures 36-49.

**Tools.** `tools/film.mjs` steps the game with a stopped clock (`window.game.film(secs)`) and takes stills, so looks and logic can be checked without a GPU.

**Game feel.** Fixed after the skeptical player's review: held attack and special repeat, special beats attack, glaze cards ignore clicks for 0.7 s, rush strips stay lit until the rush ends, enemies only start attacks on screen, an arrow points to the open door, hero damage taken grows 4% per room. Untuned by a human. Heavy blows that break poise throw even big enemies, a tapped special is never lost, presses made while reeling from a blow are remembered and an interrupted Ember throw is retried, waking can be cut short after 0.4 s. Numbers to start from: `src/sim/hero.ts` and `src/sim/weapons/sherdblade.ts` (timing), `onEvent` in `src/game.ts` (kick, shake, punch, slow motion), `damage()` in `src/sim/world.ts` (hit-stop, knockback). With bots, median room reached is 4 at skill 0.3, 4 at 0.45 and 7 at 0.6. Slipjars now spit twice, once at the hero and once ahead of them, and cause about a quarter of the damage bots take (it was 2-8%). Room 1 is easy on purpose; adding a Waster to its second and third waves is the tested way to sharpen it.

**Keeping a run.** A run in progress is stored on the device and at `data/users/<id>/run` as `{at, run}` on every change of screen, at every room and when the page is hidden. The newer copy wins, death stores `run: null`, and it comes back at the start of its room. Test pages and the performance test never write to it. Tested against stand-ins; coming back from the cloud copy inside the artifact is not confirmed.

**Lost graphics context.** If the browser drops the page's WebGL context and gives it back, everything drawn at start-up is drawn again and play pauses. Checked with forced losses in software Chromium at high, medium and the phone tier; never on a real device. iPhone 16 Pro Max Simulator, iOS 27.3, build b8d8ca7: six cold loads without a loss, three forced losses recovered, bot played rooms 1 to 18 in 11 minutes without errors. It happened by itself once in the iPhone Simulator, cause unknown.

**Loading.** The first render builds every shader (76 programs, none added in 6 s of a room 9 fight). Building an enemy view takes 0.1-0.3 ms of script, so they are not pooled; the graphics upload on a real GPU is unmeasured.

## Not tested
- **Speed of this version.** The last measured build is 284f4d7. Since then stone, clay and gold got cheaper shaders, every shader is built at the start, and effects skip lighting on empty pixels. None of that has been measured. The owner runs Settings > Test performance.
- A physical gamepad (only a stand-in), Safari on a Mac (its engine on Linux works), the sound mix by a trained ear, motion at full speed by eye, difficulty and fun by a human.
- Firefox 162 and WebKitGTK 2.52 on Linux with software rendering: load, play, make sound, save, no page errors.

Confirmed by the owner inside the artifact on 2026-12-23: a run paused in room 2 came back with health and glaze after an update, sound plays, the performance test runs fullscreen. The game felt laggy on build 5d46036.

## Who owns what while the room is finished
Each part works on its own branch and touches only its own files. The integration thread merges to `main`, and is the only one that edits `src/game.ts`, `src/sim/`, `src/core/`, `src/ui/`, `src/view/vfx*`, `src/view/physics.ts`, `src/view/contracts.ts`, `test/`, `STATUS.md` and the artifact.
- Hero: `src/view/characters/{hero,rig,figure,body,cloth,fire,blade}.ts`, `src/view/models/{hero,paint,sdf,mesher,load,format}.ts`, `tools/bake.ts`, `dev/characters.*`, the hero block of `rigs.ts`.
- Enemies: `src/view/characters/{waster,slipjar}.ts`, `src/view/models/{waster,slipjar}.ts`, the two enemy blocks of `rigs.ts`. Builds on the hero's shared files without editing them.
- Rendering cost: `src/view/{engine,materials,post,textures}.ts`, `src/view/shaders/`, `src/view/env/`, `dev/{engine,env}*`.
- Audio: `src/audio/`, `tools/audio-*`, `dev/audio.*`.

## Publishing
Build, then publish everything in `dist/` as one new **private** artifact and keep updating that one. Then declare `{"db":{},"user":{},"ui":{"claims":"all"}}`. Progress is stored at `data/users/<id>/meta`; `#bench` writes results to `bench/`. Don't ship `.glb` or `.bin` files (see `docs/PROBE.md`).

## Order
1. Characters in the game. 2. Performance. 3. Integrate and tune feel. 4. Fresh reviewers (skeptical player, art director), fix what matters. 5. Publish, send the owner the link and captures, **stop for approval**.

Final GPU measurements need a visible browser window on the owner's Mac; a cloud machine's numbers don't count.

## Notes for contributors
- Several dev servers at once: give each its own cache, `VITE_CACHE=node_modules/.vite-name npx vite --port 5181 --strictPort --bypass-lock`.
- `CLAUDE.md` is the current instruction file. `AGENTS.md` is an older copy.
- Not started, and waiting on approval: three weapons, 13 enemies, bosses, two biomes, hub, progression, secrets, daily seed, difficulty modifiers.
