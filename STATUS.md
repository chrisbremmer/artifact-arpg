# Status

Updated 2026-12-23. **Milestone: the one-room slice** (step 2 in `docs/BRIEF.md`). It is not finished or published, and the owner has not approved it. Don't start scaling up content until they do.

## Works
- Clean clone: `npm ci && npm run bake && npm run typecheck && npm test && npm run build`. The bake writes models to `src/gen/` (gitignored), about 17 s.
- `src/sim/`: hero, Sherdblade (three-hit combo, dash slash, charged crescent), dash, Ember, two enemies (Waster, Slipjar), nine boons in three glazes, seeded rooms, waves, offers, doors, saves. Deterministic. Four tests pass.
- Bots: 80 runs with no soft locks. Median room reached 16 (the cap) at skill 0.8, 5 at skill 0.45. **Bot difficulty says little about human difficulty.**
- `src/game.ts`: the whole loop boots and plays with a bot (title, fight, offer, next room, death). `?bot`, `?bench`, `?seed=N`, `?room=N`, `?boons=a,b`, `?q=low|medium|high|ultra`, `?stats` help when testing.

## In progress on the owner's Mac: don't edit these elsewhere yet
Still being refined by the builders, so committed versions are snapshots: `src/view/**`, `src/audio/**`, `src/ui/**`, `dev/**`, `tools/bake.ts`, `tools/audio-*`. `src/game.ts`, `src/sim/**` and `index.html` are being tuned during integration.

## Missing or unknown
- Waster and Slipjar have no baked models yet (they show as capsules); only the hero is baked.
- Performance is unmeasured. One reading of 13 ms GPU at 720p was taken while other work shared the GPU, so it means nothing yet, but the room draws about 1.8 M triangles and probably needs trimming.
- Untested: the build inside an artifact, real mouse/keyboard play, a real gamepad, audio by ear, cloud save, `claude.hot` restore, whether it is fun.
- Not started: three of the weapons, 13 enemies, bosses, two biomes, hub, progression, secrets, daily seed, difficulty modifiers.

## Next
1. Finish the parts above, integrate, tune hit feel and readability.
2. Measure with `#bench` in a visible window at 2560x1440; trim until busy fights hold 60 fps.
3. Fresh reviewers (skeptical player, art director); fix what matters.
4. Publish the private artifact, send the owner the link and captures, and stop for approval.

Safe to do now without touching those files: nothing that adds content. Reading, planning and review notes are fine.
