# Kilnheart

Action roguelite that runs as a Claude artifact. Read `STATUS.md` for where things stand, `docs/BRIEF.md` for the goal, rules and approval stop, and `docs/DESIGN.md` before changing how anything looks, plays or reads, and `docs/CONTENT.md` before adding content.

## Commands
- After cloning: `npm ci && npm run bake`
- `npm run dev`: dev server on http://localhost:5180 (game at `/`, workbenches at `/dev/*.html`)
- `npm run bake`: build models into `src/gen/` (gitignored; run once after cloning and after changing models)
- `npm run typecheck`, `npm test`, `npm run build` (output in `dist/`)
- `node tools/shot.mjs <url> <out.png> [--w 1280 --h 720 --wait ms --eval "js"]`: screenshot with the real GPU

## Architecture
- `src/sim/`: the whole game as a deterministic simulation. No three.js, DOM, `Math.random` or `Date`. Runs in Node for bots and tests. Fixed step 1/120 s. All randomness through `src/core/rng.ts`.
- `src/view/`: three.js presentation. Reads `World` and consumes `SimEvent`s. Never changes sim state.
- `src/audio/`: synthesised sound and music, driven by the same events. `src/ui/`: DOM overlay.
- `src/game.ts`: the loop and glue. `src/sim/types.ts` and `src/view/contracts.ts` are the contracts; change them deliberately.
- Imports use explicit `.ts` extensions so Node can run the source. Only erasable TypeScript syntax (no enums, no parameter properties).

## Rules
- Everything (models, textures, animation, sound, music) is made in code. No downloaded assets.
- Original work only: no names, characters, art, text or music from other games.
- Allocate nothing per frame in hot paths. Pool particles, lights and events. Never change the number of three.js lights at runtime (it recompiles every shader).
- WebGL2 only for now; the probe (docs/PROBE.md) shows WebGPU works too.
- The repo is public: no secrets, personal details or private notes. Commit and push often. The artifact stays private.
- Performance is only real when measured in a visible browser window with the GPU. Headless or hidden-tab numbers don't count.
