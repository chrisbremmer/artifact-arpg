// The six halls of a run. Each has one large feature, its own floor, pillars, walls and surroundings, and light the colour of its glaze.
// Violet shadow and tiled walls run through all of them, so they are still one works.
import type { Mood } from '../../contracts.ts';
import { hex, mix, mul, type RGB } from '../geo.ts';
import { BISQUE, BONE, DADO, EMERALD, INDIGO, MILK, MILKY, MOOD, OCHRE, PLUM, TILE, WORN, type Hue } from './palette.ts';
import type { BayKind, PillarStyle } from './walls.ts';

export interface Hall {
  name: string; mood: Mood;
  /** hue: what this hall makes, and what its pool holds. second: the slicks and the tank, always easy to tell from the first. */
  hue: Hue; second: Hue;
  floor: 'octagon' | 'bond' | 'boards' | 'hex' | 'slab'; light: RGB; dark: RGB;
  feature: 'vat' | 'river' | 'trench' | 'rose' | 'wheel' | null;
  pillars: PillarStyle; bays: BayKind[]; outside: 'tanks' | 'lake' | 'stacks' | 'pipes' | 'steps';
  /** Wall tiles below and above the trim. */
  dado: RGB; tile: RGB;
}
const mood = (m: Partial<Mood>): Mood => ({ ...MOOD, ...m });

export const HALLS: readonly Hall[] = [
  { name: 'vats', mood: mood({ moon: '#ab9cff', sky: '#4c4090' }), hue: PLUM, second: EMERALD, floor: 'octagon', light: mul(WORN, 1.05), dark: DADO, feature: 'vat', pillars: 'vat', bays: ['vat', 'vat', 'spill', 'vat', 'swatch'], outside: 'tanks', dado: INDIGO.base, tile: TILE },
  { name: 'river', mood: mood({ moon: '#f0bcec', moonK: 2.7, sky: '#604684', ground: '#281830', mist: [0.062, 0.034, 0.078], air: '#5c4068' }), hue: PLUM, second: MILKY, floor: 'bond', light: hex('#5b5662'), dark: hex('#322c3a'), feature: 'river', pillars: 'drum', bays: ['spill', 'plain', 'spill', 'swatch'], outside: 'lake', dado: hex('#43284f'), tile: hex('#94849c') },
  { name: 'drying', mood: mood({ moon: '#ffdcaa', moonK: 2.7, sky: '#66546e', ground: '#291d26', mist: [0.052, 0.041, 0.047], shade: [1, 0.95, 1.08], air: '#5a4a52', dry: true }), hue: OCHRE, second: PLUM, floor: 'boards', light: mul(mix(BISQUE[1]!, WORN, 0.6), 0.85), dark: hex('#40343c'), feature: null, pillars: 'tree', bays: ['rack', 'rack', 'swatch', 'rack', 'plain'], outside: 'stacks', dado: hex('#5a4650'), tile: mix(BISQUE[0]!, TILE, 0.35) },
  { name: 'pipes', mood: mood({ moon: '#b4dca2', moonK: 2.6, sky: '#425a48', ground: '#1a231e', mist: [0.032, 0.05, 0.034], shade: [0.98, 1.02, 1.03], lift: [0.0018, 0.0026, 0.0032], air: '#465a46' }), hue: EMERALD, second: PLUM, floor: 'hex', light: hex('#565c58'), dark: hex('#2c3a34'), feature: 'trench', pillars: 'pipe', bays: ['pipes', 'pipes', 'plain', 'pipes'], outside: 'pipes', dado: hex('#1f3a2c'), tile: hex('#64786a') },
  { name: 'rose', mood: mood({ moon: '#e9e8fa', moonK: 2.7, sky: '#5e5c80', ground: '#24212f', mist: [0.04, 0.039, 0.062], air: '#58566e' }), hue: MILKY, second: PLUM, floor: 'slab', light: mul(mix(BONE, TILE, 0.5), 0.62), dark: hex('#2c2838'), feature: 'rose', pillars: 'column', bays: ['plain', 'vat', 'plain', 'swatch'], outside: 'steps', dado: hex('#26222f'), tile: MILK.base },
  { name: 'lustre', mood: mood({}), hue: PLUM, second: EMERALD, floor: 'octagon', light: mul(WORN, 0.96), dark: DADO, feature: 'wheel', pillars: 'drum', bays: ['swatch', 'vat', 'spill', 'rack', 'pipes'], outside: 'tanks', dado: INDIGO.base, tile: TILE },
];
export const hallAt = (index: number): Hall => HALLS[((index % 6) + 6) % 6]!;
