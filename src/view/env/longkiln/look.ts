// The Long Kiln's colours, its light, and what makes its rooms differ from each other.
import type { Rng } from '../../../core/rng.ts';
import type { Room } from '../../../sim/types.ts';
import type { Mood } from '../../contracts.ts';
import { clamp01, fbm, hex, mix, mul, noise, smooth, type RGB } from '../geo.ts';

/** Grey dawn down the chimneys, warm black everywhere else, no water. */
export const MOOD: Mood = { moon: '#c9d2e0', moonK: 2.7, sky: '#5d4a50', ground: '#2a1b1c', fill: 0.95, mist: [0.066, 0.054, 0.052], shade: [1.07, 0.98, 0.97], lift: [0.0032, 0.0016, 0.0018], air: '#57464a', dry: true };

export const BRICKS: RGB[] = ['#6a3a28', '#74402b', '#5c3224', '#804a33', '#653626', '#8a5a40'].map(hex);
export const FIREBRICK: RGB[] = ['#a08a6c', '#93795c', '#ac9678', '#8a7058'].map(hex);
export const ROCK: RGB[] = ['#33272b', '#3e3034', '#2b2024', '#4a3b3d'].map(hex);
export const SOOT = hex('#140d0f'), ASH = hex('#8a8580'), PALE = hex('#a9a39b'), IRON = hex('#2a2426'), GLASS = hex('#5a4a1e'), DARK = hex('#100a0c');

/** How sooted the brickwork is here: more overhead, in slow stains. */
export const sootAt = (x: number, y: number, z: number) => clamp01(0.1 + 0.5 * smooth(1.6, 4.6, y) + 0.75 * fbm(x * 0.33 + 3, y * 0.42, z * 0.33));
export const brickCol = (r: Rng, soot: number): RGB => mix(mul(r.pick(BRICKS), r.range(0.82, 1.2)), SOOT, Math.min(0.88, soot + r.range(-0.08, 0.08)));

export type BayKind = 'stoke' | 'ware' | 'saggars' | 'checker' | 'sealed' | 'rock' | 'plain' | 'door';
export interface Theme {
  /** What the wall bays hold, in turn. */
  bays: BayKind[]; floor: 'running' | 'basket' | 'herringbone'; heart: 'scales' | 'rings' | 'marks';
  /** Free-standing columns: saggars stacked to the vault, or brick flues with fire inside. */
  pillar: 'saggars' | 'flue'; /** How deep the ash lies, 0..1. */ ash: number; /** How far the ribs still reach, in radians. */ ribs: number; chains: number;
}
/** Six chambers up the hill, from the firemouth to the core. A run walks them in order. */
const THEMES: Theme[] = [
  { bays: ['stoke', 'sealed', 'stoke', 'plain'], floor: 'running', heart: 'rings', pillar: 'saggars', ash: 0.45, ribs: 0.95, chains: 0.4 }, // the firemouth
  { bays: ['saggars', 'stoke', 'saggars', 'saggars', 'checker'], floor: 'basket', heart: 'marks', pillar: 'saggars', ash: 0.55, ribs: 0.8, chains: 0.5 }, // the stacks
  { bays: ['ware', 'ware', 'sealed', 'stoke', 'ware'], floor: 'herringbone', heart: 'scales', pillar: 'flue', ash: 0.35, ribs: 1.05, chains: 0.3 }, // the ware chamber
  { bays: ['checker', 'stoke', 'checker', 'plain'], floor: 'running', heart: 'marks', pillar: 'flue', ash: 0.75, ribs: 0.9, chains: 1 }, // the flues
  { bays: ['rock', 'saggars', 'rock', 'ware', 'stoke'], floor: 'basket', heart: 'rings', pillar: 'saggars', ash: 0.9, ribs: 0.6, chains: 0.6 }, // the fallen chamber
  { bays: ['stoke', 'checker'], floor: 'herringbone', heart: 'scales', pillar: 'flue', ash: 0.25, ribs: 1.25, chains: 0.8 }, // the core
];
export const themeFor = (room: Room): Theme => THEMES[room.index % THEMES.length]!;

/** Share of the ground hidden by ash, 0..1. */
export const ashAt = (x: number, z: number, t: Theme) => smooth(0.42 - t.ash * 0.62, 0.95 - t.ash * 0.62, fbm(x * 0.21 + 11, z * 0.21, 7) + 0.18 * noise(x * 0.9, z * 0.9, 4));
