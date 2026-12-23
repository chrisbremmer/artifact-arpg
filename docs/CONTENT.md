# Content plan

What the full game contains, who builds which files, and the limits that keep it fast and consistent. The first room (hero, Waster, Slipjar, the Breakage) is the approved standard for everything here: look at it running before you start.

## The run
18 rooms, 20 to 30 minutes: three biomes of six rooms, the sixth a boss (index 5, 11, 17). After an ordinary room: choose a glaze, walk through the door. Beating the third boss wins the run. A run starts in the hub, where the weapon is chosen.

## How the work is split
Each piece of content lives in its own files. You add exactly one import and one entry for it to the registries named below, and touch nothing else that is shared. If you need more, ask the integration thread.

| Content | Your files | Registries (one line each) |
|---|---|---|
| Enemy | `src/sim/enemies/<id>.ts`, `src/view/models/<id>.ts` (sculpt), `src/view/models/rigs/<id>.ts` (bones), `src/view/characters/<id>.ts` (animation) | `index.ts` of enemies, models and characters; `rigs.ts` |
| Boss | `src/sim/bosses/`, and models, rig, character as for an enemy | the same |
| Glaze | `src/sim/boons/<glaze>.ts` | none |
| Weapon | `src/sim/weapons/<id>.ts`, `src/view/characters/weapons/<id>.ts`, its sculpt and rig | `index.ts` of weapons; models |
| Biome | `src/view/env/<biome>/` | none, the integration thread connects it |
| Hub and story | `src/story/`, `src/ui/hub/` | none, the integration thread connects it |

Work on your own branch from the commit you were given, commit often, and message the integration thread when a piece is ready. Deliver one piece at a time, finished, not everything at the end. Send your STATUS.md text with it; don't edit that file.

A piece is ready when: typecheck and all tests pass; bots play 40 runs without a soft lock; you looked at stills of every move at play distance, in a crowd and next to the first room's characters; every attack shows body pose, ground shape and sound at least 0.45 s before it lands; it breaks well.

## Limits
- Common enemy: at most 10 k triangles, elite looks included. Swarm enemy: 3 k. Boss: 30 k. Biome scenery: no more than the Breakage (0.66 to 0.82 M per room, most of it off screen).
- Use the existing ceramic, stone and gold materials. A new shader program needs a reason and must be built before play. Never add lights to the scene; use `engine.light` and `engine.addLight`.
- Allocate nothing per frame. Pools have fixed sizes.
- Baked data: about 0.35 MB for a common enemy, 1 MB for a boss. The whole game must stay loadable on a phone.
- Colours that already mean something: red to white hot on the ground is an enemy warning; pale cyan (0.3, 0.58, 0.56) belongs to the hero; gold is mending and reward. Don't use them for anything else.
- Original work only. Dry humour is welcome in names and text. Sentences are short.

## Biomes
All share: tight pools of warm light, deep readable darks, warm and cool both on screen, bold thick forms, everything made or broken by potters.

**The Breakage** (built). Cold moonlight, slate and terracotta, wet clay.

**The Glazeworks.** Where colour was made, and still leaks. Long vaulted halls of pale tile gone violet in the dark, copper pipes as thick as a body, open vats, drying racks of half-dipped pots, colour run down every wall in thick frozen drips.
- Ambient and shadow #140f2a to #2a1f48. Cool light: lilac #b9a4ff through round roof-lights. Tile #8d87a3 with dark indigo grout, floor worn to #5d5870. Copper #b06a3c. Glaze pools: plum #8a2f7a, emerald #1f8f5a and ochre #b8862a, glossy, lit from within only at the rim. No teal: that is the hero's.
- Tile 2 in the room grid is a shallow pool of glaze. Hazard: **slick** floor, where everyone keeps sliding, enemies included.
- Props: vats (break and spill a slick), racks, buckets of pigment, pipes that hiss.

**The Long Kiln.** A dragon kiln climbing through rock, still hot at the core. Brick barrel vaults, soot, stacked shelves of finished ware warped by heat, ash falling like snow.
- Ambient and shadow #1c1216 to #34222a. Cool light: grey dawn #c9d2e0 falling through chimneys. Brick #6a3a28 going black, floor under pale ash #8a8580 so that warnings still read. Core #ffe6b0 seen through stoke-holes, as an accent, never as the ground.
- Hazard: **vents** in the floor that breathe out fire on a slow beat, with a full warning, and burn enemies too.
- Props: stacks of saggars, fire-bricks, glowing cones, hanging chains, drifts of ash that puff.

## Enemies
Fifteen. Each must make a different demand on the player, and a new problem next to the others.

| Id | Where | What it is | What it does | Asks the player to | Health, size |
|---|---|---|---|---|---|
| waster | all | built | slam, short rush | keep moving | 85, big |
| slipjar | 1, 2 | built | lobs slowing clay | close in | 40, medium |
| saggar | 1, 2 | a square firing-box that walks, lid as a visor | blocks from the front; shoves with its box; the box opens after a shove | get behind it, or break its guard with heavy blows | 95, big |
| crockling | 1, 2, 3 | a cup on crab legs, in packs of four to six | circles, then leaps in turns | use wide blows, not single ones | 12, tiny |
| bellwarden | 1, 3 | a cracked bell carried by thin arms | rings: a slow ring of force to dash through, and hurries every ally that hears it | reach the back row | 55, tall |
| ladler | 2 | a tilting ladle on a tripod | pours a line of molten glaze that stays hot; swings round when crowded | cross the line at the right moment | 60, medium |
| glasswight | 2 | a half-blown glass figure, almost empty | blinks beside you, two quick cuts, then stands still and rings | wait, then punish | 45, tall and thin |
| vatling | 2 | a lump of glaze in a cracked pot | hops with a splash; breaks into two smaller ones, once | choose when to break it | 60, medium |
| platter | 2, 3 | a great plate that rolls on its rim | rolls in straight lines, bouncing off walls; throws projectiles back while spinning | stand where it will hit a wall and stun itself | 50, wide |
| tileback | 2, 3 | a low beast roofed in tiles | tiles soak hits and fall off one by one; lobs its loose tiles; bites | strip it, or turn it over with a slam | 120, low |
| stoker | 3 | a bellows on legs | long sweeping cone of fire; feeds vents and burning allies | keep to its side | 80, big |
| cinderling | 3 | an ember in a clay fist | runs at you, swells, bursts; bursts early if struck | knock it into others | 14, tiny |
| firedog | 3 | an andiron knight, iron and clay | three-blow chain with pauses that change; answers a blow with a parry when standing ready | bait, dodge, answer | 130, big |
| ashmoth | 3 | porcelain wings, soot body | hovers over gaps, sheds blinding ash, dives | break it as it lands from the dive | 35, small |
| conewarden | 3 | a robed row of three pyrometric cones | marks spots that erupt in a pattern; its cones bend as it tires | read the pattern, reach it while it bends | 75, tall |

Enemies may cooperate but never lock the hero down: at most three attackers commit at once, and no attack stuns for longer than 0.26 s.

## Weapons
Each has attack, special and a dash attack, works with every glaze, and must reward a different rhythm.
- **Sherdblade** (built): wide, heavy, three blows ending in a slam.
- **Tongs**: two short tongs, five fast blows. Special grabs an enemy (big ones are only held for a moment); attack throws it, and the thrown body hurts what it hits.
- **Wheel**: a spinning stone wheel. Attack throws it to bounce between enemies and come back; catching it in time makes the next throw stronger. Without it you kick. Special plants it where it lies to grind and pull.
- **Blowpipe**: attack blows drifting bubbles of molten glass that stick and grow. Special pops all of them at once; more bubbles on one body make a much bigger burst. Dash attack is a sweep of the hot pipe.

## Glazes
Nine for each of the seven glazes, 63 or more in all, over the slots attack, special, ember, dash and passive. At least two of the nine should be passives that only make sense with others. A boon changes how a fight plays, not only a number, and stays useful with every weapon. Then seven **fired pairs**: strong boons offered only to a hero who holds both glazes. Statuses are in `docs/DESIGN.md`.

Bots check that no single build wins far more often than the rest.
