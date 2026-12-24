// Colours of the Glazeworks, and which glaze a room is making.
import { hex, mul, type RGB } from '../geo.ts';
import type { Glaze } from '../pots.ts';
import type { Mood } from '../../contracts.ts';

/** base: the body of a pool. deep: where it is thick. vein: the pale streaks. */
export interface Hue { base: RGB; deep: RGB; vein: RGB; pot: Glaze }
const hue = (base: string, deep: string, vein: string, pot: string, potDeep: string, edge: string): Hue => ({ base: hex(base), deep: hex(deep), vein: hex(vein), pot: { base: hex(pot), deep: hex(potDeep), edge: hex(edge), rough: 0.16 } });
export const PLUM = hue('#5c2866', '#260c30', '#b77ab4', '#57307c', '#1f1036', '#b48a9c');
export const EMERALD = hue('#2a7034', '#0c2812', '#86b478', '#2c743a', '#0e2e18', '#a8b07c');
export const OCHRE = hue('#765619', '#33220a', '#c4a868', '#a0762a', '#5a320e', '#d8b888');
export const MILKY = hue('#74667a', '#4a4052', '#d8d4e4', '#a8a0ac', '#6c647c', '#8a7a78');
/** The same order as the slicks that spill in play: seed % 3. */
export const HUES = [PLUM, EMERALD, OCHRE] as const;
export const hueOf = (seed: number) => HUES[((seed % 3) + 3) % 3]!;
export const INDIGO: Glaze = { base: hex('#343066'), deep: hex('#12102c'), edge: hex('#8a84a8'), rough: 0.18 };
export const MILK: Glaze = { base: hex('#b8b0b4'), deep: hex('#7c7488'), edge: hex('#a58c78'), rough: 0.26 };

export const TILE = hex('#8d87a3'), WORN = hex('#5d5870'), GROUT = hex('#17132c'), DADO = hex('#2e2950'), BONE = hex('#b3a8a6'), DARK = hex('#0d0a18');
export const COPPER = hex('#96604c'), TARNISH = hex('#4a2f28'), VERDIGRIS = hex('#5c7058');
/** Once-fired clay, still waiting for its glaze: paler than anything in the Breakage. */
export const BISQUE: RGB[] = ['#b4917a', '#a07c68', '#c0a28c', '#8e7264'].map(hex), WOOD: RGB[] = ['#4c3a3a', '#5a4642', '#3e3034'].map(hex);
export const TINTS: RGB[] = [...BISQUE, MILK.base, INDIGO.base, PLUM.pot.base, EMERALD.pot.base, OCHRE.pot.base].map(c => mul(c, 0.85));

/** Lilac light through round roof-lights, violet everywhere it does not reach. */
export const MOOD: Mood = { moon: '#b9a4ff', moonK: 2.9, sky: '#54428c', ground: '#1f1630', fill: 1.05, mist: [0.05, 0.035, 0.09], shade: [1, 0.94, 1.12], lift: [0.003, 0.0016, 0.005], air: '#4a3f68', dry: false };
