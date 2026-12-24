// The Long Kiln's colours, its light, and what makes its rooms differ from each other.
import type { Rng } from '../../../core/rng.ts';
import type { Room } from '../../../sim/types.ts';
import type { Mood } from '../../contracts.ts';
import { clamp01, fbm, hex, type Geo, mix, mul, noise, smooth, type RGB } from '../geo.ts';

/** The kiln's own light: amber down the chimneys, brown-black shadow, no water. Each chamber turns it hotter or colder. */
export const MOOD: Mood = { moon: '#ffb877', moonK: 2.3, sky: '#6c5044', ground: '#3a1e14', fill: 1, mist: [0.0276, 0.0144, 0.0084], shade: [1.06, 0.97, 0.94], lift: [0.004, 0.0018, 0.0014], air: '#6a4a3a', dry: true };
const mood = (m: Partial<Mood>): Mood => ({ ...MOOD, ...m });
/** The one large thing in each chamber, set in its best far wall. */
export type Feature = 'furnace' | 'towers' | 'jar' | 'rose' | 'slide' | 'heart';

export const BRICKS: RGB[] = ['#6a3a28', '#74402b', '#5c3224', '#804a33', '#653626', '#8a5a40'].map(hex);
export const FIREBRICK: RGB[] = ['#a08a6c', '#93795c', '#ac9678', '#8a7058'].map(hex);
export const ROCK: RGB[] = ['#33272b', '#3e3034', '#2b2024', '#4a3b3d'].map(hex);
export const SOOT = hex('#140d0f'), ASH = hex('#8a8580'), PALE = hex('#a9a39b'), IRON = hex('#2a2426'), GLASS = hex('#5a4a1e'), DARK = hex('#100a0c');

/** How sooted the brickwork is here: more overhead, in slow stains. */
export const sootAt = (x: number, y: number, z: number) => clamp01(0.1 + 0.5 * smooth(1.6, 4.6, y) + 0.75 * fbm(x * 0.33 + 3, y * 0.42, z * 0.33));
export const brickCol = (r: Rng, soot: number): RGB => mix(mul(r.pick(BRICKS), r.range(0.82, 1.2)), SOOT, Math.min(0.88, soot + r.range(-0.08, 0.08)));

export type BayKind = 'stoke' | 'ware' | 'saggars' | 'checker' | 'sealed' | 'rock' | 'plain' | 'door' | 'great';
export interface Theme {
  /** What the wall bays hold, in turn. */
  bays: BayKind[]; floor: 'running' | 'basket' | 'herringbone'; heart: 'scales' | 'rings' | 'marks';
  /** Free-standing columns: saggars stacked to the vault, or brick flues with fire inside. */
  pillar: 'saggars' | 'flue'; /** How deep the ash lies, 0..1. */ ash: number; /** How far the ribs still reach, in radians. */ ribs: number; chains: number;
  /** The clay this chamber was built from: a colour, how far it pulls the walls and the floor towards it, and how bright it leaves the walls. */
  clay: RGB; wall: number; ground: number; lit: number;
  /** The floor's own colour: cooler than the walls, so clay enemies stand off it, and never red, because warnings are. */
  earth: RGB;
  feature: Feature; mood: Mood;
}
/** Six chambers up the hill, from the firemouth to the core. A run walks them in order. */
export const THEMES: Theme[] = [
  { bays: ['stoke', 'sealed', 'stoke', 'plain'], floor: 'running', heart: 'rings', pillar: 'saggars', ash: 0.45, ribs: 0.95, chains: 0.4, clay: hex('#a4583a'), wall: 0.15, ground: 0.6, lit: 1, earth: hex('#847b78'), feature: 'furnace', mood: mood({}) }, // the firemouth
  { bays: ['saggars', 'stoke', 'saggars', 'saggars', 'checker'], floor: 'basket', heart: 'marks', pillar: 'saggars', ash: 0.55, ribs: 0.8, chains: 0.5, clay: hex('#b98d4c'), wall: 0.6, ground: 0.55, lit: 1.1, earth: hex('#8c8475'), feature: 'towers', mood: mood({ moon: '#ffb070', moonK: 2, sky: '#74583e', mist: [0.03, 0.0162, 0.006] }) }, // the stacks
  { bays: ['ware', 'ware', 'sealed', 'stoke', 'ware'], floor: 'herringbone', heart: 'scales', pillar: 'flue', ash: 0.35, ribs: 1.05, chains: 0.3, clay: hex('#aeb09a'), wall: 0.62, ground: 0.65, lit: 1.35, earth: hex('#8d968f'), feature: 'jar', mood: mood({ moon: '#ffc4a4', moonK: 2.4, sky: '#66545a', ground: '#38201c', mist: [0.0264, 0.0156, 0.0144], air: '#6a5050' }) }, // the ware chamber
  { bays: ['checker', 'stoke', 'checker', 'plain'], floor: 'running', heart: 'marks', pillar: 'flue', ash: 0.75, ribs: 0.9, chains: 1, clay: hex('#7c7186'), wall: 0.66, ground: 0.65, lit: 0.9, earth: hex('#736f88'), feature: 'rose', mood: mood({ moon: '#ff9c5c', moonK: 1.9, sky: '#5c4654', ground: '#401c14', mist: [0.03, 0.0132, 0.012], shade: [1.06, 0.95, 0.99] }) }, // the flues
  { bays: ['rock', 'saggars', 'rock', 'ware', 'stoke'], floor: 'basket', heart: 'rings', pillar: 'saggars', ash: 0.9, ribs: 0.6, chains: 0.6, clay: hex('#9a9794'), wall: 0.6, ground: 0.75, lit: 1.1, earth: hex('#8a8e96'), feature: 'slide', mood: mood({ moon: '#c9d2e0', moonK: 3.4, sky: '#66687a', ground: '#3a241c', mist: [0.0289, 0.0281, 0.0323], shade: [1.02, 0.98, 1], lift: [0.0028, 0.0018, 0.0022], air: '#5a5658' }) }, // the fallen chamber
  { bays: ['stoke', 'stoke', 'checker'], floor: 'herringbone', heart: 'scales', pillar: 'flue', ash: 0.25, ribs: 0.68, chains: 0.8, clay: hex('#a8301f'), wall: 0.5, ground: 0.75, lit: 1.25, earth: hex('#57535f'), feature: 'heart', mood: mood({ moon: '#ffb47c', moonK: 3, sky: '#8a4c3a', ground: '#5c2010', mist: [0.051, 0.0216, 0.0084], shade: [1.1, 0.95, 0.92] }) }, // the core
];
export const themeFor = (room: Room): Theme => THEMES[room.index % THEMES.length]!;

/** Pulls everything built so far towards the chamber's own clay, keeping light and dark where they were. */
export function tint(g: Geo, clay: RGB, k: number, lit = 1) {
  const c = g.c.a, lum = (r: number, q: number, b: number) => 0.3 * r + 0.59 * q + 0.11 * b, L = lum(clay[0], clay[1], clay[2]);
  for (let i = 0; i < g.count * 3; i += 3) { const l = lum(c[i]!, c[i + 1]!, c[i + 2]!) / L; for (let j = 0; j < 3; j++) c[i + j] = (c[i + j]! + (clay[j]! * l - c[i + j]!) * k) * lit; }
}

/** Share of the ground hidden by ash, 0..1. */
export const ashAt = (x: number, z: number, t: Theme) => smooth(0.42 - t.ash * 0.62, 0.95 - t.ash * 0.62, fbm(x * 0.21 + 11, z * 0.21, 7) + 0.18 * noise(x * 0.9, z * 0.9, 4));
