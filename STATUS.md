# Status

Updated 2026-12-23. **Milestone: the one-room slice** (step 2 in `docs/BRIEF.md`). **The Claude Project now owns finishing the room.** It is not finished, not published, and not approved. Finish and publish it, then stop for the owner's approval before scaling up content.

Reference captures from an M1 Pro: `docs/captures/` (room with capsule stand-ins, title, glaze choice, hero model in its workbench). They set the quality bar; don't fall below it.

## Works
- Clean clone: `npm ci && npm run bake && npm run typecheck && npm test && npm run build`.
- The loop boots and plays with a bot: title, waves, glaze choice, next room, death. No console errors in a 60 s run.
- URL helpers: `?bot`, `?seed=N`, `?room=N`, `?boons=a,b`, `?q=low|medium|high|ultra`, `?stats`, `#bench`. `window.game` exposes the world and engine.
- `src/sim/`: hero, Sherdblade, dash, Ember, Waster, Slipjar, nine boons, seeded rooms, waves, saves. Deterministic, four tests pass, 80 bot runs with no soft locks.

## What remains, by part

**Characters (biggest gap).** The hero is sculpted and baked (67 meshes, 85 k triangles, target was about 45 k). `src/view/characters/index.ts` still returns capsules, so no model appears in the game.
- Ready to build on: `Figure` (shared base: interpolation, uniforms, recoil springs, shatter), `rig.ts` (springs, solver, keyed clips with a `beat()` helper that lines a pose up with `move.hitAt`, foot planting, gait), `cloth.ts`, `fire.ts`, `blade.ts`.
- To do: a hero class with all its moves (idle, run, dash, slash1, slash2, slam, dashslash, charge, crescent, ember, hurt, wake, dead); wire it into `createCharacter`; then sculpt, bake and animate Waster and Slipjar (specs in `docs/DESIGN.md`; move names and timing come from `src/sim/enemies/`); shatter for all three.
- Known hero issues: throwing rings read as heavy stripes, and the baked pale patches need checking in the game's light.
- The hero's head takes almost all of the bake time (about 9 s of 10).

**Performance (second gap, measured).** `#bench`, visible window, 2560x1440, high, M1 Pro, machine otherwise idle, capsules instead of characters: frame time p50 16.7 ms, **p95 25.5 ms, p99 28.3 ms**, up to 6 enemies. CPU is fine (0.7 ms p50). The target is not met, and real characters will add cost.
- Trust frame times, not `gpuMs`: the timer query overlaps passes and over-reports (it said 44 ms). For pass costs, time short batches with a forced readback and take the minimum.
- The engine workbench stress scene took about 27 to 31 ms: post chain alone about 7 ms; replacing the ceramic shader with a flat colour saved about 10 ms; turning MSAA off saved about 5 ms; `medium` took about 19 ms.
- Triangles: 3.2 M drawn per frame, most of it the same geometry again for shadow passes. Largest sources per room: loose sherds 382 k, props 306 k, walls 116 k. Likely wins: no shadows from sherds and dressing, levels of detail for props, cheaper cracks and seams when both are 0, fewer point lights per fragment, FXAA instead of MSAA on `high`.
- `src/view/materials.ts` still has temporary bench switches (`?x=` and `?y=`, marked TEMP). Remove them when this work ends.

**Engine and materials.** Look is close to target. Still open: crack contrast on brightly lit bodies, stray streaks in the glaze pour. Tone mapping was tuned so orange fire doesn't go pink; judge effect colours in the real engine, not a stand-in.

**Environment.** Rooms build in about 0.34 s. Open: triangle budget above; check readability with real enemies, and pillar fading near the hero.

**Effects and physics.** All event types have effects, and it runs in the game. Open: grade colours against the real engine, check telegraphs over bright floors, measure Rapier cost with many pieces. A three.js `#include` only expands when it starts its line.

**Audio.** Every event has its own sound: glaze blasts, wall crashes, ember on stone, jar wake-ups, arc hits, clay cut from the air, kills, glaze dashes and the waster's rush included. One heavy sound owns the low end at a time; debris dips under blows and warnings. Hum, heartbeat and drips stop on pause. `tools/audio-clarity.ts` measures masking and look-alike events. In a crowded late-room bot fight the typical light hit went from 20% to 37% clear of other sounds and heavy hits from 18% to 26%; the worst tenth did not improve (about 11%), and kill shatters are less prominent (55% to 43%). Nobody has listened to any of it. The rush sound depends on the move name `charge`, and wall crashes are told from hero slams by a radius under 1.3 with no glaze.

**UI.** Title, HUD, glaze choice, pause, settings and death screens are in, checked at several sizes. Open: play-test with real input and a gamepad; confirm the title does not cover the hero.

**Performance test.** Settings > Test performance (or `#bench`) plays a fixed crowded fight for about a minute, one setting at a time, shows a table and saves it under `bench/` in the artifact's database. Code: `src/bench.ts`. It uses `engine.ablations` and `engine.ablate()` when the renderer offers them.

**Tools.** `tools/film.mjs` steps the game with a stopped clock (`window.game.film(secs)`) and takes stills, so looks and logic can be checked without a GPU.

**Game feel.** Untuned by a human. Heavy blows that break poise throw even big enemies, a tapped special is never lost, waking can be cut short after 0.4 s. Numbers to start from: `src/sim/hero.ts` and `src/sim/weapons/sherdblade.ts` (timing), `onEvent` in `src/game.ts` (kick, shake, punch, slow motion), `damage()` in `src/sim/world.ts` (hit-stop, knockback). With bots, median room reached is 16 (the cap) at skill 0.8 and 5 at 0.45, so expect the early game to need difficulty work.

**Loading.** Each enemy builds a new view when it spawns. Watch for hitches once real models are in; pool them if needed. `boot()` already compiles shaders with one of each.

## Not tested at all
The game inside an artifact, real mouse and keyboard play, a real gamepad, audio by ear, cloud save, `claude.hot` restore, Safari and Firefox, and whether it is fun.

## Who owns what while the room is finished
Each part works on its own branch and touches only its own files. The integration thread merges to `main`, and is the only one that edits `src/game.ts`, `src/sim/`, `src/core/`, `src/ui/`, `src/view/vfx*`, `src/view/physics.ts`, `src/view/contracts.ts`, `test/`, `STATUS.md` and the artifact.
- Hero: `src/view/characters/{hero,rig,figure,body,cloth,fire,blade}.ts`, `src/view/models/{hero,paint,sdf,mesher,load,format}.ts`, `tools/bake.ts`, `dev/characters.*`, the hero block of `rigs.ts`.
- Enemies: `src/view/characters/{waster,slipjar}.ts`, `src/view/models/{waster,slipjar}.ts`, the two enemy blocks of `rigs.ts`. Builds on the hero's shared files without editing them.
- Rendering cost: `src/view/{engine,materials,post,textures}.ts`, `src/view/shaders/`, `src/view/env/`, `dev/{engine,env}*`.
- Audio: `src/audio/`, `tools/audio-*`, `dev/audio.*`.

## Publishing (first pipeline check done 2026-12-23: a private artifact exists, but the room in it is not finished)
Build, then publish everything in `dist/` as one new **private** artifact and keep updating that one. Then declare `{"db":{},"user":{},"ui":{"claims":"all"}}`. Progress is stored at `data/users/<id>/meta`; `#bench` writes results to `bench/`. Don't ship `.glb` or `.bin` files (see `docs/PROBE.md`).

## Order
1. Characters in the game. 2. Performance. 3. Integrate and tune feel. 4. Fresh reviewers (skeptical player, art director), fix what matters. 5. Publish, send the owner the link and captures, **stop for approval**.

Final GPU measurements need a visible browser window on the owner's Mac; a cloud machine's numbers don't count.

## Notes for contributors
- Several dev servers at once: give each its own cache, `VITE_CACHE=node_modules/.vite-name npx vite --port 5181 --strictPort --bypass-lock`.
- `CLAUDE.md` is the current instruction file. `AGENTS.md` is an older copy.
- Not started, and waiting on approval: three weapons, 13 enemies, bosses, two biomes, hub, progression, secrets, daily seed, difficulty modifiers.
