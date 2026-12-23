// What is remembered between runs. One document per player: on this device, and in the artifact's cloud where the player may write there.
// It must survive being lost, being half written, coming from an older build and being merged with a copy from another device. So: counts and
// lists only ever grow, money is kept as earned and spent, and everything that can be worked out from those (weapons, balances) is not stored.
import type { WeaponId } from '../sim/types.ts';

/** How the last run went. Dialogue feeds on this. */
export interface RunResult {
  at: number; seed: number; won: boolean; /** Rooms reached, 1 for the first. */ room: number; biome: string; weapon: WeaponId; time: number; kills: number;
  /** Def of whoever broke the hero, or null. */ killer: string | null; /** Glaze worn most, or null. */ glaze: string | null;
  boons: number; grog: number; leaf: number; cones: number; daily: string | null; /** Bosses broken this time. */ broke: string[];
}
export interface DailyResult { room: number; won: boolean; time: number }
export interface Story {
  v: 1;
  runs: number; deaths: number; wins: number; kills: number; best: number;
  leafGot: number; leafSpent: number; grogGot: number; grogSpent: number;
  /** Upgrade id to rank. */ mends: Record<string, number>;
  /** Times met, times broken, times broken by, all by def. */ met: Record<string, number>; broke: Record<string, number>; brokenBy: Record<string, number>;
  /** Highest number of cones won with, and fastest win in seconds, by weapon. */ cones: Record<string, number>; fastest: Record<string, number>;
  /** Ids of lines, news and hints already given. */ heard: string[];
  /** Thumbprints found. */ prints: string[]; glazes: string[];
  daily: Record<string, DailyResult>;
  last: RunResult | null;
  /** Choices standing in the hub, and when they were made: the newer copy wins. */
  pick: { at: number; weapon: WeaponId; cones: Record<string, number>; pinch: string | null };
}
export const newStory = (): Story => ({
  v: 1, runs: 0, deaths: 0, wins: 0, kills: 0, best: 0, leafGot: 0, leafSpent: 0, grogGot: 0, grogSpent: 0, mends: {}, met: {}, broke: {}, brokenBy: {}, cones: {}, fastest: {}, heard: [], prints: [], glazes: [],
  daily: {}, last: null, pick: { at: 0, weapon: 'sherdblade', cones: {}, pinch: null },
});

const COUNTS = ['runs', 'deaths', 'wins', 'kills', 'best', 'leafGot', 'leafSpent', 'grogGot', 'grogSpent'] as const;
const MAPS = ['mends', 'met', 'broke', 'brokenBy', 'cones'] as const, LISTS = ['heard', 'prints', 'glazes'] as const;
const WEAPON_IDS: readonly string[] = ['sherdblade', 'tongs', 'wheel', 'blowpipe'], DAY = /^\d{4}-\d\d-\d\d$/;
const DAYS_KEPT = 14, MAX_LIST = 600, MAX_KEYS = 80;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown) => (typeof v === 'number' && isFinite(v) && v >= 0 ? Math.min(v, 1e15) : 0), int = (v: unknown) => Math.floor(num(v)), str = (v: unknown, max = 40) => (typeof v === 'string' && v.length <= max ? v : null);
/** Keys come from outside, so they are checked before they become property names. */
const safeKey = (k: string) => /^[\w:.-]{1,40}$/.test(k) && k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
const table = (v: unknown, read: (v: unknown) => number): Record<string, number> => { const o: Record<string, number> = {}; if (isObj(v)) for (const k of Object.keys(v).slice(0, MAX_KEYS)) if (safeKey(k)) { const n = read(v[k]); if (n > 0) o[k] = n; } return o; };
const list = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((q): q is string => typeof q === 'string' && safeKey(q)))].slice(0, MAX_LIST) : []);
const weapon = (v: unknown): WeaponId => (WEAPON_IDS.includes(v as string) ? (v as WeaponId) : 'sherdblade');

function readResult(v: unknown): RunResult | null {
  if (!isObj(v) || !num(v.at)) return null;
  return { at: num(v.at), seed: int(v.seed), won: v.won === true, room: Math.max(1, int(v.room)), biome: str(v.biome) ?? 'breakage', weapon: weapon(v.weapon), time: num(v.time), kills: int(v.kills), killer: str(v.killer), glaze: str(v.glaze), boons: int(v.boons), grog: int(v.grog), leaf: int(v.leaf), cones: int(v.cones), daily: str(v.daily), broke: list(v.broke) };
}
/** Anything in, a sound Story out. What makes no sense is dropped, the rest is kept. */
export function readStory(v: unknown): Story {
  const s = newStory(); if (!isObj(v)) return s;
  for (const k of COUNTS) s[k] = int(v[k]); for (const k of MAPS) s[k] = table(v[k], int); for (const k of LISTS) s[k] = list(v[k]); s.fastest = table(v.fastest, num);
  if (isObj(v.daily)) for (const k of Object.keys(v.daily).filter(k => DAY.test(k)).sort().slice(-DAYS_KEPT)) { const d = v.daily[k]; if (isObj(d)) s.daily[k] = { room: int(d.room), won: d.won === true, time: num(d.time) }; }
  s.last = readResult(v.last);
  if (isObj(v.pick)) s.pick = { at: num(v.pick.at), weapon: weapon(v.pick.weapon), cones: table(v.pick.cones, int), pinch: str(v.pick.pinch) };
  return s;
}

export const betterDaily = (a: DailyResult, b: DailyResult) => (a.won !== b.won ? (a.won ? a : b) : a.won ? (a.time <= b.time ? a : b) : a.room >= b.room ? a : b);
/** Two copies of the same player into one. Merging twice, or in the other order, gives the same story. */
export function mergeStory(a: Story, b: Story): Story {
  const s = newStory();
  for (const k of COUNTS) s[k] = Math.max(a[k], b[k]);
  for (const k of MAPS) for (const q of new Set([...Object.keys(a[k]), ...Object.keys(b[k])])) s[k][q] = Math.max(a[k][q] ?? 0, b[k][q] ?? 0);
  for (const q of new Set([...Object.keys(a.fastest), ...Object.keys(b.fastest)])) s.fastest[q] = Math.min(a.fastest[q] ?? Infinity, b.fastest[q] ?? Infinity);
  for (const k of LISTS) s[k] = [...new Set([...a[k], ...b[k]])].sort();
  for (const q of [...new Set([...Object.keys(a.daily), ...Object.keys(b.daily)])].sort().slice(-DAYS_KEPT)) { const x = a.daily[q], y = b.daily[q]; s.daily[q] = x && y ? betterDaily(x, y) : (x ?? y)!; }
  s.last = !a.last ? b.last : !b.last ? a.last : a.last.at >= b.last.at ? a.last : b.last;
  s.pick = structuredClone(a.pick.at >= b.pick.at ? a.pick : b.pick); return s;
}
/** Players from before there was a story keep what the older record knows about them. */
export function adopt(s: Story, meta: { deaths: number; bestRoom: number; kills: number; runs: number }): Story {
  s.deaths = Math.max(s.deaths, int(meta.deaths)); s.best = Math.max(s.best, int(meta.bestRoom)); s.kills = Math.max(s.kills, int(meta.kills)); s.runs = Math.max(s.runs, int(meta.runs), s.deaths); return s;
}

export const leaf = (s: Story) => Math.max(0, s.leafGot - s.leafSpent), grog = (s: Story) => Math.max(0, s.grogGot - s.grogSpent);
export const heard = (s: Story, id: string) => s.heard.includes(id);
export const hear = (s: Story, id: string) => { if (!s.heard.includes(id)) s.heard.push(id); };
export const choose = (s: Story, now: number) => { s.pick.at = Math.max(now, s.pick.at + 1); };
