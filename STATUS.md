# Status

Updated 2026-12-24. **Milestone: the full game** (step 4 in `docs/BRIEF.md`). The owner approved the first room (build 17d805c) on 2026-12-23 and asked for the whole game, bosses included, playtested here and handed over once as one finished version. Don't ask the owner for checks in between. The first room sets the quality bar; `docs/captures/` shows it.

The artifact holds the full game, handed over 2026-12-24 for the owner to play and judge. Nothing new is added until the owner answers.

## What is in the game
- **A run**: 18 rooms, six each in the Breakage, the Glazeworks and the Long Kiln, with a boss in the last room of each. Dying, winning or giving up leads home to the Mending Room. A first-ever run starts straight from the title.
- **Weapons**: Sherdblade, tongs, wheel, blowpipe, each with its own hero animations. `node tools/weapons.mjs <dev url> <prefix> [weapon] [--touch]` plays every move with real input.
- **Enemies**: Waster, Slipjar, Crockling, Saggar, Bellwarden, Ladler, Vatling, Platter, Glasswight, Tileback, Cinderling, Stoker, Firedog, Ashmoth, Conewarden.
- **Bosses**: the Kneader (room 6), Mother Lustre (room 12) and the Unbroken (room 18).
- **Glazes**: 63 boons and 7 fired pairs in seven glazes. `node tools/boons.ts` measures them with bots.
- **Hub**: the Mending Room, its characters, story, gold leaf, unlocks, weapon pictures in Pip's list, and the terms of a run. Morning light after a win; a tea table from the first win on.
- **Sound**: music for every biome and boss; every enemy, boss, weapon and glaze has its own sounds. Measured with `tools/audio-clarity.ts`, never judged by ear. If a boss's move lengths change, the same numbers in `src/audio/content/` change too. Left for later: light hits get covered in crowds, elites sound like normal enemies.
- Only the creatures of the coming room load before it opens; the rest arrive in the background.

- **Long Kiln**: each room has its own light and one large feature, set by `mood` and `feature` in `longkiln/look.ts`.
- **Hints** (`src/ui/teach.ts`): attack, dash, special, Ember and the Bellwarden's ring are each explained once, the first time they help, and kept in the story's `heard` list.
- **Glazeworks**: six different halls, one per room, set in `halls.ts`.

How to add to any of it: `docs/CONTENT.md`.

## How it is tested
- Two whole bot runs in the production build, software renderer, health refilled: 18 rooms each, won, no console errors, shaders steady at 86 programs.
- `npm test`: the simulation, every boon with every weapon, bosses, saves, story, touch. Bot runs leave no soft locks.
- `node tools/desktop.mjs <url> <prefix>` plays with a real keyboard, mouse and stand-in gamepad; `node tools/phone.mjs <dev url> <prefix> [--device "iPhone SE"] [--landscape]` with emulated touch; `node tools/bossplay.mjs` plays a boss. `tools/film.mjs` steps the clock and takes stills. Allow each a few minutes.
- URL helpers: `?bot`, `?seed=N`, `?room=N` (from 0), `?boons=a,b`, `?weapon=tongs`, `?hub`, `?q=low|medium|high|ultra`, `?stats`, `#bench`. `window.game` exposes the world and engine.

## Balance, by bots
A middling bot (skill 0.75, no permanent progress) wins 16 of 40 runs with the Sherdblade, 18 with the tongs, 21 with the wheel and 24 with the blowpipe. Bots dodge badly up close, so this slightly overstates the ranged weapons. The Kneader ends about half of the losing runs. A fresh reviewer, playing whole runs with real input and no upgrades, won four of eight, in 13 to 19 minutes, before the Glazeworks was eased and the tongs were strengthened.

## Known weak spots
- **Speed is unmeasured** since build 284f4d7, and that build missed the target. See below.
- The hero can hide behind the Kneader on an upright phone, leaving only the outline. Hard to find in the densest fights.
- When the player stands still far from a boss, the hero is briefly off screen while the boss makes its entrance.
- Four or more warnings are up about 5% of the time in the middle rooms and up to 20% in room 17, mostly small circles.
- In bots' hands Closed Circuit, Baked Through and Mind the Wall (with the blowpipe) are weak.
- `src/core/report.ts` saves a phone's device and speed details to the artifact's database, only when the player turns on Settings > Send speed report (off by default).

**Rendering cost: misses the target.** Measured on the M1 Pro in the artifact, build 5d46036, 2429x1524 fullscreen, about nine enemies, typical / slowest 5% / slowest 1%: high 33.1 / 79.7 / 184.8 ms, medium 16.5 / 34.2 / 38.7, low 8.5 / 25 / 25.5. Turning off ceramic (16.7 typical, with fewer enemies on screen), MSAA (24.7) or stone (24.9) helped most. Script time was 1.3-2.9 ms, so the GPU is the limit. Second run, build 284f4d7, same screen and crowd, after a cheaper ceramic shader, a 17.8 k triangle hero and FXAA in place of MSAA: high 24.4 / 54.8 / 94.8, high with adapting resolution 16.4 / 30.7 / 33.1 at 0.72 of full width and height, medium 16.1 / 32.2 / 41.6, low 8.5 / 17.7 / 25. **Still misses:** typical frames reach 60 fps only at reduced resolution, and slow frames do not. Stone is now the largest cost (16.5 / 25.2 without it), then ceramic (16.7 / 33.4). Without bloom or hero shadow the typical frame is unchanged but the slowest 5% drop to 33 and 42 ms. **Not measured since:** pass 3 gave stone, ceramic and gold a leaner lighting shader, baked moonlight, puddles and slow tint into one ground map, and draws everything once in the first render so no shader is built during play. If slow frames remain, transparent effects (`vfx/ground.ts`, lit particles) are the next suspect; the test's `lighting`, `stoneNoise` and `effects` switches will show it.
- The last cost pass (pose-true bounds, simple shadows for flying shards, trimmed smoke, merged floor marks) brought peak triangles in rooms 4 to 14 to 600-790 k, bosses under 640 k, and halved the see-through layers with 13 glazes (9.7, still four times room 4). Counted, not timed.
- Counted at 1280x720 `high` with all real characters, room 4 bot fight: 0.9-1.05 M triangles, 260-490 draw calls (the high end is loose debris after several kills). Scenery alone dropped from 3.0-3.7 M to 0.66-0.82 M.
- Characters cast a coarse shadow twin, built when the model loads (`coarse()` in `models/load.ts`, about a sixth of the visible triangles).
- HDR and bloom targets are 32 bits per pixel, AO, reflections and fog share a half-size depth, and materials skip lights that cannot reach a pixel. Post is 19 passes.
- `engine.ablations` / `engine.ablate(name | null)` switch one cost at a time for the performance test. All tiers smooth edges with FXAA; `high with msaa4` shows what MSAA would cost. The main stages hold full resolution; `high adapting` lets it move and prints the average share.
- `engine.adapt` lets the picture drop to between 0.7 and 1 of full width and height when frames run long. `tune()` in `game.ts` lowers the quality tier only once that is used up. `engine.handheld` selects a much lighter `low` tier for phones; unmeasured.
- Pillars fade over the hero, a live actor or a hostile telegraph. Pool lights add less haze.
- The hero has an unglazed face (`bare` in `CeramicExtra`), a pale cyan outline, a flat silhouette through whatever stands in front (`characters/outline.ts`) and a ring underfoot. That cyan belongs to the hero alone; don't use it elsewhere. Waster lids and faces are darker for the same reason. The art reviewer found the hero at thumbnail size in 9 of 11 crowded stills (2 of 6 before). After that: overlapping hit flashes share a brightness budget (`share()` in `vfx.ts`), light near the hero dims, the ring is faint until enemies are close, and the silhouette is see-through and leaves out the blade. Known weak spot: during a slam in the densest fights the hero can still be hard to spot for a moment.
- Trust frame times, not `gpuMs`: the timer query overlaps passes and over-reports.

**Phones.** Thumbstick, four buttons, auto-aim, menus that fit, and a light `low` tier (`src/core/touch.ts`, `src/ui/touch.ts`, `src/ui/phone.ts`, `engine.handheld`). `node tools/phone.mjs <dev url> <outPrefix> [--device "iPhone SE"] [--landscape]` plays it with emulated multi-touch and checks every screen. Works in emulation; the owner has played it on an iPhone 16 Pro Max, where there was no sound; `src/audio/iphone.ts` and the tap handling in `src/audio/audio.ts` are the likely fixes and are unconfirmed. On handhelds, real play saves frame times, device type and sound state to `bench/p…` (`src/core/report.ts`). That is for the owner's own testing: **remove it, or make it ask, before the artifact is shared with anyone else.**

**Performance test.** Settings > Test performance (or `#bench`) plays a fixed crowded fight for about two minutes, one setting at a time, shows a table and saves it under `bench/` in the artifact's database. Code: `src/bench.ts`.

**Desktop test.** `node tools/desktop.mjs <url> <outPrefix>` plays with a real keyboard and mouse and a stand-in gamepad: every control, pause, clearing a room, the glaze choice, the door, cloud save, an update in the middle of a run, closing and reopening the page, death, fullscreen. It passes on the production build. A bot also played 32 rooms (1,289 kills, 24 minutes of game time) with constantly refilled health: no errors, script memory between 131 and 333 MB without growth, textures 36-49.

**Keeping a run.** A run in progress is stored on the device and at `data/users/<id>/run` as `{at, run}` on every change of screen, at every room and when the page is hidden. The newer copy wins, death stores `run: null`, and it comes back at the start of its room. Test pages and the performance test never write to it. Tested against stand-ins; coming back from the cloud copy inside the artifact is not confirmed.

**Lost graphics context.** If the browser drops the page's WebGL context and gives it back, everything drawn at start-up is drawn again and play pauses. Checked with forced losses in software Chromium at high, medium and the phone tier; never on a real device. iPhone 16 Pro Max Simulator, iOS 27.3, build b8d8ca7: six cold loads without a loss, three forced losses recovered, bot played rooms 1 to 18 in 11 minutes without errors. It happened by itself once in the iPhone Simulator, cause unknown.

## Not tested
- Speed of this version on the owner's Mac or on a real phone. Cloud numbers don't count; the owner runs Settings > Test performance.
- Difficulty and fun by a person, motion at full speed by eye, the sound by ear, sound on a real iPhone, a physical gamepad, Safari on a Mac.

## Who edits what
Content lives in its own files (`docs/CONTENT.md`). The integration thread merges to `main`, and is the only one that edits `src/game.ts`, `src/sim/world.ts`, `src/core/`, `src/ui/`, `src/view/vfx.ts`, `STATUS.md` and the artifact. After a merge: `python3 tools/tidy-lists.py`, `npm run bake`, `npm run typecheck`, `npm test`.

## Publishing
Build, then update the one **private** artifact with everything in `dist/`, removing old assets. Capabilities: `{"db":{},"user":{},"ui":{"claims":"all"}}`. Progress is at `data/users/<id>/story` and `/run`; the performance test writes to `bench/`. Don't ship `.glb` or `.bin` files (see `docs/PROBE.md`).

## Order
1. 2. Fresh reviewers play the whole game; fix what matters. 3. Full runs on desktop and phone sizes. 4. Update the artifact and hand over once, with the link, captures, what was tested, what is untested, and one short list for the owner.

## Notes for contributors
- Several dev servers at once: give each its own cache, `VITE_CACHE=node_modules/.vite-name npx vite --port 5181 --strictPort --bypass-lock`.
- `CLAUDE.md` is the current instruction file. `AGENTS.md` is an older copy.
