# Kilnheart: design

Working title. You are a **vessel**: a hollow ceramic warrior with a fire burning inside. When you break, someone mends you with gold and sends you back down.

Original work. We learn from Diablo 4 (weight, lighting, build-changing loot), Hades (dash combat, readable telegraphs, boons, story through death) and Isaac (synergies that break the game, secrets). We copy no names, characters, art, text or music.

## Pillars
1. **Everything is pottery.** It rings, cracks, shatters and scatters. Physics is the reward for every hit.
2. **You are the light.** The hero's inner fire is the main light source in a dark world. Hurt means cracks open and more light leaks out. Health is readable on the body.
3. **Breaking is progress.** Each death adds permanent gold seams to the hero. The more you have broken, the more beautiful you are. The final boss has never been broken.
4. **Glazes change you.** A boon is a glaze. It changes how you fight and visibly changes your surface.
If showpiece and fun conflict, fun wins.

## World
The Maker threw vessels to carry fire down into the dark, then stopped answering. The kiln-city has gone cold from the top. Failed vessels were thrown in a heap, and the heap has started to move.
- **The Breakage** (biome 1): vaulted cisterns under a mountain of discarded pottery. Wet clay, cold moonlight through breaks in the roof, terracotta and slate. Boss: The Kneader.
- **The Glazeworks** (biome 2): vats, pipes and pools of molten colour. Slick floors, saturated reflections. Boss: Mother Lustre.
- **The Long Kiln** (biome 3): a climbing dragon kiln, white-hot at the core, ash like snow. Boss: the Unbroken, a flawless white porcelain vessel who believes broken things should stay broken.
- **Hub, the Mending Room**: the Mender (only their hands and gold brush are lit), Pip (a chipped teapot who runs supplies and is rude about it), the Urn of Voices (keeps what past vessels said), Old Grog (sells crushed remains).
- Currency: **grog** (crushed fired clay, a real potter's term) in a run; **gold leaf** permanently.

## Glazes (boon families)
| Glaze | Colour | Verb | Status |
|---|---|---|---|
| Oxblood | #d0281a | burn | **Scorch**: stacking damage over time, bakes wet clay |
| Cobalt | #2f6bff | arc | **Charged**: next hit chains to neighbours |
| Tenmoku | #7a3b12 with oil-black | weight | **Staggered**: poise damage, slams, pull |
| Celadon | #7fd6b0 | crackle | **Crazed**: stacks, then shatters for burst |
| Ash | #cfc8bd | vanish | dash, afterimages, evasion |
| Lustre | #ffc64a | luck | crits, gold, mending |
| Raku | #ff6ad5 / #28e0c8 iridescent | volatile | explosions, risk at low integrity |

## Weapons (four, each a craft tool)
1. **Sherdblade**: a great broken plate-edge lashed with gold. Three-hit combo ending in a slam.
2. **Twin tongs**: fast, grab and throw enemies.
3. **The Wheel**: a spinning potter's wheel you throw, bounce and recall.
4. **Blowpipe**: blow molten glass bubbles, then pop them.
Every hero also has a **dash** and the **Ember**: spit your own fire out as a projectile. While it is out you are dimmer and the shot lodges in the target, lighting it from inside.

## Feel targets (do not regress)
- Input to visible response: under 2 frames. Attack and dash inputs buffer for 160 ms. Dash cancels everything except the hit-stop itself.
- Hero run 6.4 m/s, reaches top speed in 70 ms, stops in 60 ms. Dash 4.4 m in 0.17 s, invulnerable throughout, 2 charges.
- Every hit: hit-stop (light 45 ms, heavy 90 ms, kill +40 ms), knockback with real mass, white-hot flash 60 ms, chips fly along the hit direction, one ceramic "tok" pitched by size, small directional camera kick.
- Enemy attacks always telegraph: body pose + ground shape + sound, at least 0.45 s. The ground shape fills as it nears the hit, and the hit lands exactly when it is full. A rush sets off when its strip is full; the strip stays lit ahead of the attacker until they arrive. Enemies start ranged attacks and rushes only from where the player can see them.
- No damage without a visible cause. The hero stays the brightest or best-outlined thing on screen.

## Art direction
Stylised ceramic diorama, lit like a night exhibition: tight pools of warm light, deep readable darks, glossy glaze highlights. Think "museum piece at midnight", not "low-poly mobile game".
- **Scale**: 1 unit = 1 m. Hero 1.9 m. Camera: perspective, 30° vertical FOV, yaw 45°, pitch about 50°, distance about 19.
- **Shape language**: bold, asymmetric silhouettes, thick forms with generous bevels (4 to 8 cm), visible wall thickness at broken edges. Hero: tall, narrow, elegant. Enemies: lopsided, misfired, fused. No flat-shaded primitives, no visible low-poly facets, no plain boxes.
- **Materials**: fired clay (rough, speckled, throwing rings, darker in recesses), glaze (clearcoat, pools dark in recesses, breaks light on edges, drips stop above the foot), raw broken edge (pale, matte), gold (metal, warm), wet stone, wet clay (glossy grey-brown).
- **Breakage palette**: ambient/shadow #0b1020 to #16203a; moonlight #8fb4ff; stone #3a4150 to #6b7080; terracotta #a4512e; wet clay #5a4a40; hero ceramic off-white #e8dfd0; inner fire #ff8a2a core #ffe0a0; gold #ffc04a. Warm and cool must both be on screen at all times.
- **Lighting**: hero inner fire (warm point light, casts real shadows) is the key; cold moon shaft with volumetrics is the fill and rim; braziers and embers are accents. Blacks never crush the play area: a player must see every enemy at all times.
- **Danger colour**: enemy telegraphs are #ff3b30 to hot white. Nothing else on the ground uses that red. Player effects are warm gold-orange or the glaze colour.
- **UI**: ink on fired clay. Fonts: "Cormorant SC" for titles, "Spectral" for body. Icons are drawn. No boxes with grey borders, no emoji.

## Room slice (current milestone)
One loop: wake in the room, three waves, choose one of three glazes after each room, door opens, next room is harder, repeat until you break; get mended (a new gold seam) and wake again.
- Enemies: **Waster** (melee: fused lump of misfired pots, telegraphed overhead slam, short charge) and **Slipjar** (ranged: hides among real jars, spits arcs of wet clay that leave slowing puddles; fire bakes the puddles hard).
- Boons: about nine, across Oxblood, Cobalt and Tenmoku.
