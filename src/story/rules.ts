// The terms of a run, as plain numbers. The story decides them, the simulation only reads them.
import type { WeaponId } from '../sim/types.ts';
export interface Rules {
  // For the hero
  /** Added to 100 integrity. */ hp: number; /** Factors, 1 = as usual. */ damage: number; ember: number; speed: number; grog: number;
  /** Added to the two dashes. */ dashes: number; /** Added to the 12 integrity mended after a room; the sum never drops below 0. */ mend: number;
  /** Killing blows survived, and the share of integrity each one leaves. */ revives: number; reviveHp: number;
  /** Times a glaze offer may be drawn again. */ rerolls: number; /** Glazes already on at the start. */ gifts: string[]; /** And this many more, drawn from the run's seed. */ surprises: number;
  // Against the hero
  /** Factor on every blow taken. */ taken: number; enemyHp: number; /** Walking only: warnings keep their length. */ enemySpeed: number;
  /** More enemies in every wave, and more elites in the last. */ crowd: number; elites: number;
  /** Glazes to choose from. */ offers: number; /** Integrity lost per second once a room has lasted a minute. Never kills: stops at 1. */ chill: number;
}
export const NEUTRAL: Readonly<Rules> = Object.freeze({ hp: 0, damage: 1, ember: 1, speed: 1, grog: 1, dashes: 0, mend: 0, revives: 0, reviveHp: 0.35, rerolls: 0, gifts: Object.freeze([]) as unknown as string[], surprises: 0, taken: 1, enemyHp: 1, enemySpeed: 1, crowd: 0, elites: 0, offers: 3, chill: 0 });
export const neutral = (): Rules => ({ ...NEUTRAL, gifts: [] });
/** Everything that makes one run differ from another before it starts. Kept with the run, so coming back to it changes nothing. */
export interface RunSetup { seed: number; weapon: WeaponId; /** UTC day of a daily run. */ daily: string | null; cones: Record<string, number>; pinch: string | null; rules: Rules }
export const plainSetup = (seed: number, weapon: WeaponId = 'sherdblade'): RunSetup => ({ seed, weapon, daily: null, cones: {}, pinch: null, rules: neutral() });

/** A stored setup may be old or damaged. Numbers outside what the hub can hand out are pulled back in. */
const LIMIT: Record<Exclude<keyof Rules, 'gifts'>, [number, number]> = { hp: [-90, 200], damage: [0.1, 4], ember: [0.1, 5], speed: [0.5, 2], grog: [0, 5], dashes: [-1, 4], mend: [-12, 60], revives: [0, 5], reviveHp: [0.05, 1], rerolls: [0, 20], surprises: [0, 6], taken: [0.1, 5], enemyHp: [0.2, 5], enemySpeed: [0.5, 2], crowd: [0, 6], elites: [0, 6], offers: [1, 3], chill: [0, 10] };
export function readRules(v: unknown): Rules {
  const o = neutral(); if (!v || typeof v !== 'object') return o; const q = v as Record<string, unknown>;
  for (const k of Object.keys(LIMIT) as (keyof typeof LIMIT)[]) { const n = q[k]; if (typeof n === 'number' && isFinite(n)) o[k] = Math.max(LIMIT[k][0], Math.min(LIMIT[k][1], n)); }
  if (Array.isArray(q.gifts)) o.gifts = q.gifts.filter((g): g is string => typeof g === 'string' && g.length < 40).slice(0, 6);
  return o;
}
export function readSetup(v: unknown, seed: number): RunSetup {
  const p = plainSetup(seed); if (!v || typeof v !== 'object') return p; const q = v as Partial<RunSetup>;
  if (['sherdblade', 'tongs', 'wheel', 'blowpipe'].includes(q.weapon as string)) p.weapon = q.weapon!;
  if (typeof q.daily === 'string' && /^\d{4}-\d\d-\d\d$/.test(q.daily)) p.daily = q.daily;
  if (q.cones && typeof q.cones === 'object') for (const [k, n] of Object.entries(q.cones).slice(0, 20)) if (/^\w{1,20}$/.test(k) && Number.isInteger(n) && n > 0 && n < 10) p.cones[k] = n;
  if (typeof q.pinch === 'string' && q.pinch.length < 40) p.pinch = q.pinch;
  p.rules = readRules(q.rules); return p;
}
