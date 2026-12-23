// Picks what someone says. Every line knows when it fits; the most fitting one not yet heard wins, and small talk fills the rest.
import { hash2 } from '../core/rng.ts';
import { hear, heard, type RunResult, type Story } from './state.ts';

export type Who = 'mender' | 'pip' | 'grog' | 'urn' | 'white';
export const NAME: Record<Who, string> = { mender: 'The Mender', pip: 'Pip', grog: 'Old Grog', urn: 'The Urn of Voices', white: 'The Unbroken' };
export type Beat = readonly [Who, string];
export interface Ctx { s: Story; /** The run just finished, if there was one. */ r: RunResult | null; /** Times broken. */ n: number; prints: number }
export interface Line { id: string; who: Who; beats: Beat[]; when?: (c: Ctx) => boolean; /** Higher goes first. Default 0. */ pri: number }
/** Story lines are said once each. Say it with plain strings for one speaker, or [who, text] when others join in. */
export const line = (who: Who) => (id: string, pri: number, when: ((c: Ctx) => boolean) | null, ...beats: (string | Beat)[]): Line => ({ id: who[0] + '.' + id, who, pri, beats: beats.map(b => (typeof b === 'string' ? [who, b] as const : b)), ...(when ? { when } : {}) });
/** Small talk comes back. */
export interface Chat { who: Who; text: string; when?: (c: Ctx) => boolean }

export const ctxOf = (s: Story): Ctx => ({ s, r: s.last, n: s.deaths, prints: s.prints.length });
const fits = (l: { when?: (c: Ctx) => boolean }, c: Ctx) => !l.when || l.when(c);

export class Talk {
  private lines: Line[]; private chats: Chat[]; private spoke = new Map<Who, number>(); private turn = new Map<Who, number>(); private lastChat = new Map<Who, string>();
  constructor(lines: Line[], chats: Chat[]) { this.lines = lines; this.chats = chats; }
  /** The story line someone is waiting to say, one per run each, so a visit never turns into a lecture. */
  waiting(who: Who, s: Story): Line | null {
    if (this.spoke.get(who) === s.runs) return null; const c = ctxOf(s); let best: Line | null = null;
    for (const l of this.lines) if (l.who === who && !heard(s, l.id) && fits(l, c) && (!best || l.pri > best.pri)) best = l;
    return best;
  }
  say(who: Who, s: Story): { id: string; beats: Beat[]; story: boolean } {
    const l = this.waiting(who, s); if (l) { hear(s, l.id); this.spoke.set(who, s.runs); return { id: l.id, beats: l.beats, story: true }; }
    const c = ctxOf(s), all = this.chats.filter(q => q.who === who && fits(q, c)), pool = all.length > 1 ? all.filter(q => q.text !== this.lastChat.get(who)) : all, t = (this.turn.get(who) ?? 0) + 1; this.turn.set(who, t);
    const q = pool[hash2(s.runs * 31 + who.charCodeAt(0), t * 7) % pool.length]!; this.lastChat.set(who, q.text); return { id: '', beats: [[who, q.text]], story: false };
  }
}

/** Names as people in the room say them. */
const FOE: Record<string, string> = { waster: 'a Waster', slipjar: 'a Slipjar', saggar: 'a Saggar', crockling: 'a Crockling', bellwarden: 'a Bellwarden', ladler: 'a Ladler', glasswight: 'a Glasswight', vatling: 'a Vatling', platter: 'a Platter', tileback: 'a Tileback', stoker: 'a Stoker', cinderling: 'a Cinderling', firedog: 'a Firedog', ashmoth: 'an Ashmoth', conewarden: 'a Conewarden', kneader: 'the Kneader', lustre: 'Mother Lustre', unbroken: 'the Unbroken' };
export const foe = (def: string | null) => (def && FOE[def]) || 'something';
export const PLACE: Record<string, string> = { breakage: 'the Breakage', glazeworks: 'the Glazeworks', longkiln: 'the Long Kiln' };
/** {foe}, {place}, {room}, {n} and {weapon} in a line are filled in from the last run. */
export function fill(text: string, s: Story): string {
  const r = s.last, w: Record<string, string> = { sherdblade: 'Sherdblade', tongs: 'Tongs', wheel: 'Wheel', blowpipe: 'Blowpipe' };
  const t = text.replace(/\{(foe|place|room|n|weapon)\}/g, (_, k: string) => (k === 'foe' ? foe(r?.killer ?? null) : k === 'place' ? PLACE[r?.biome ?? 'breakage'] ?? 'the dark' : k === 'room' ? '' + (r?.room ?? 1) : k === 'n' ? '' + s.deaths : w[r?.weapon ?? 'sherdblade']!));
  return t.charAt(0).toUpperCase() + t.slice(1);
}
