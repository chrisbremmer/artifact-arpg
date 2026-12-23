// The story in one place: what the rest of the game may use.
import { hash2 } from '../core/rng.ts';
import { DEATH_BEST, DEATH_BY, DEATH_FIRST, DEATH_LATER, MENDER, MENDER_CHAT, WIN_LINES } from './lines/mender.ts';
import { GROG, GROG_CHAT, PIP, PIP_CHAT, URN, URN_CHAT } from './lines/others.ts';
import { PRINTS } from './progress.ts';
import type { RunResult, Story } from './state.ts';
import { fill, Talk, type Chat, type Line } from './talk.ts';

export * from './state.ts'; export * from './rules.ts'; export * from './progress.ts'; export * from './copy.ts'; export { RunLog } from './log.ts'; export { fill, foe, NAME, PLACE, type Beat, type Line, type Who } from './talk.ts'; export { PIP_HIT, PIP_SMASH } from './lines/others.ts';
export const LINES: Line[] = [...MENDER, ...PIP, ...GROG, ...URN], CHATS: Chat[] = [...MENDER_CHAT, ...PIP_CHAT, ...GROG_CHAT, ...URN_CHAT];
export const createTalk = () => new Talk(LINES, CHATS);

/** What the Mender says over the end screen. Call after the run has been written into the story. */
export function endLine(s: Story, r: RunResult, best: boolean): { who: string; text: string } {
  const pick = (a: readonly string[], salt: number) => a[hash2(s.deaths * 13 + s.wins * 7 + salt, r.seed) % a.length]!, n = s.deaths; let t: string;
  if (r.won) t = WIN_LINES[s.wins - 1] ?? pick(WIN_LINES, 1);
  else if (n <= DEATH_FIRST.length) t = DEATH_FIRST[Math.max(0, n - 1)]!;
  else if (best && r.room > 3) t = pick(DEATH_BEST, 2);
  else { const by = r.killer ? DEATH_BY[r.killer] : undefined; t = by && hash2(n, 5) % 3 ? by[(s.brokenBy[r.killer!] ?? 0) % by.length]! : pick(DEATH_LATER, 3); }
  return { who: 'The Mender', text: fill(t, s) };
}
/** A riddle for a thumbprint not yet found. Each run moves on to the next. */
export function hintFor(s: Story): string | null { const left = PRINTS.filter(p => !s.prints.includes(p.id)); return left.length ? left[s.runs % left.length]!.hint : null; }
