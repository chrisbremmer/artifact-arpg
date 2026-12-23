# Brief

What the owner asked for, and the rules that bind every contributor. `docs/DESIGN.md` says how we answer it.

## Goal
An original action roguelite that runs in a Claude artifact and shows what the model can do. Someone opening the link should doubt it is a web page, then want another run after they die. **If showpiece and fun conflict, choose fun.** The game should have lots of replayability.

Inspirations, for what they do well only (copy no names, characters, art, text or music): Diablo 4 (weight of hits, dark lighting, build-changing loot), Hades / Hades 2 (responsive dash combat, readable telegraphs, boon choices, story through death), Binding of Isaac (synergies that break the game in fun ways, secrets, run variety).

## Order of work
1. Done: probe the artifact frame, settle stack, art direction and interfaces.
2. **Now**: one room at near-final quality: one weapon, two enemies, a few boons, full lighting, sound and hit feedback. Publish it, send the owner the link and captures, and wait.
3. **STOP: the owner must approve the room before anything is scaled up.** Parallel work before a standard exists gives mismatched feel and style.
4. After approval, work in parallel. Each contributor owns their own files and uses the approved room as the quality reference. Combat, enemies, bosses, items, level generation, rendering and VFX, audio, and story and UI split cleanly. One owner integrates and keeps the published build playable.
5. Fresh reviewers who built none of it play as skeptical players and as art directors. Fix what they find; repeat until they stop finding serious problems.

## Target content
- A full run of 20 to 30 minutes: three distinct biomes, each with a boss, and seeded procedural rooms
- Four weapons that play differently, not just with different numbers
- About 15 enemy types that create new problems in combination
- 60 or more boons and items, with synergies that change how you play
- Permanent progression, unlockable difficulty modifiers, secrets, a daily seed, and a hub with characters who react to the player's runs

If something has to give, cut content and keep the quality of what remains.

## Direction
- Real-time 3D, isometric-style camera, stylised with strong art direction. Not photorealistic.
- All models, textures, animation, VFX, music and sound are made in code. If characters can't reach the bar this way, show the owner the evidence before bringing in outside assets.
- Physics felt in play: knockback, convincing death reactions, destructible props, projectiles that interact with the world.
- Keyboard and mouse, plus gamepad. Desktop first.

## Done means
- A full run can be won and lost in the **published artifact**, not only on localhost, with no console errors.
- 60 fps at 1440p on the owner's Mac (M1 Pro) in the busiest fights, measured in a visible browser with GPU rendering. Headless and hidden-tab numbers don't count. Quality settings exist for slower machines.
- Input feels immediate, attacks are readable, and every hit has animation, sound, VFX and a physical reaction.
- Automated seeded runs show no soft locks, no impossible rooms, and no single build that wins far more often than the rest.
- Ten seeds in a row produce runs that differ in ways a player would notice.
- Progress survives a reload and a republish.

Bots and screenshots can't tell whether it's fun. Report what was measured, say plainly what is untested or below the bar, and list what the owner should judge by playing.

## Ask the owner first
Only for: the room approval in step 3, spending money, sharing anything publicly (the repo is already public; **the artifact stays private**), or bringing in outside assets.

## Artifact constraints
- One private artifact for the game, updated in place. Page up to 16 MiB; a publish allows 256 files, 32 MiB per file, 64 MiB per call.
- Scripts load only from an allowlist (cdnjs, jsDelivr npm, unpkg) or the artifact's own files. Other hosts are blocked, often silently.
- Audio, fullscreen and pointer lock must start from a click. Service workers don't work; Web Workers do.
- localStorage can be missing or throw. Use the `db` capability for progress that must last.
- Republishing reloads open pages; `claude.hot` snapshots carry a run across.
- Measured details are in `docs/PROBE.md`.
