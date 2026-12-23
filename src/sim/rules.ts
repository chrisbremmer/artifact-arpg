// The terms of one run: set in the hub, kept with the run, read by the simulation. Every default leaves the game as designed.
import type { WeaponId } from './types.ts';

export interface Rules {
  /** Added to 100 integrity; to 2 dashes; to the 12 mended after each room. */ maxHp: number; dashes: number; heal: number;
  /** Multipliers on what the hero does. */ damage: number; ember: number; speed: number; grog: number;
  /** Times the hero gets up again; times a glaze offer can be redrawn; glazes held at the start. */ revives: number; rerolls: number; start: number;
  /** Glazes to choose from after a room. */ offers: number;
  /** Multiplier on damage taken; integrity lost each second after a minute in one room. */ taken: number; decay: number;
  foeHp: number; foeSpeed: number;
  /** Extra enemies in every wave; extra champions in the last. */ foes: number; elites: number;
}
export const PLAIN: Rules = { maxHp: 0, dashes: 0, heal: 0, damage: 1, ember: 1, speed: 1, grog: 1, revives: 0, rerolls: 0, start: 0, offers: 3, taken: 1, decay: 0, foeHp: 1, foeSpeed: 1, foes: 0, elites: 0 };
export interface Setup { weapon: WeaponId; /** The day of a daily run, else ''. */ daily: string; /** Difficulty, as the hub counts it. */ cones: number; rules: Rules }
export const setup = (s: Partial<Omit<Setup, 'rules'>> & { rules?: Partial<Rules> } = {}): Setup => ({ weapon: s.weapon ?? 'sherdblade', daily: s.daily ?? '', cones: s.cones ?? 0, rules: { ...PLAIN, ...s.rules } });

/** Terms read back from storage: anything missing or damaged becomes the default. */
export function readSetup(v: unknown, weapons: readonly string[]): Setup {
  const s = (v && typeof v === 'object' ? v : {}) as Partial<Setup>, r = (s.rules && typeof s.rules === 'object' ? s.rules : {}) as Partial<Rules>, out = setup();
  for (const k of Object.keys(PLAIN) as (keyof Rules)[]) if (typeof r[k] === 'number' && isFinite(r[k]!) && r[k]! >= 0 && r[k]! < 1000) out.rules[k] = r[k]!;
  if (weapons.includes(s.weapon as string)) out.weapon = s.weapon!; if (typeof s.daily === 'string') out.daily = s.daily.slice(0, 16); if (typeof s.cones === 'number' && isFinite(s.cones)) out.cones = s.cones;
  return out;
}
