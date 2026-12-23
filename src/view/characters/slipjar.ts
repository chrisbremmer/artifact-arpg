// The Slipjar's in-game view. Capsule for now: replace with a Figure subclass that poses the sculpted model for every move.
import type { CharacterFactory } from '../contracts.ts';
import { createStandin } from './standin.ts';
export const createSlipjar: CharacterFactory = createStandin;
