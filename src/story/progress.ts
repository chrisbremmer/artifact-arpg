// What gold leaf and grog buy, which weapons are open, the cones that make a run harder, the daily run, and the reckoning after a run.
import { hash2, Rng } from '../core/rng.ts';
import type { WeaponId } from '../sim/types.ts';
import { neutral, type Rules, type RunSetup } from './rules.ts';
import { betterDaily, choose, grog, leaf, type RunResult, type Story } from './state.ts';

// ---------- Mends: permanent, for gold leaf, from the Mender ----------
export interface Mend { id: string; name: string; /** Price of each rank. */ cost: number[]; text(rank: number): string; apply(r: Rules, rank: number): void }
export const MENDS: Mend[] = [
  { id: 'walls', name: 'Thicker Walls', cost: [4, 7, 11, 16, 22], text: n => `Start with ${8 * n} more integrity.`, apply: (r, n) => { r.hp += 8 * n; } },
  { id: 'drying', name: 'Quick Drying', cost: [5, 9, 14, 20], text: n => `Mend ${3 * n} more integrity after every room.`, apply: (r, n) => { r.mend += 3 * n; } },
  { id: 'balance', name: 'Good Balance', cost: [6, 10, 16, 24], text: n => `Your blows deal ${4 * n}% more damage.`, apply: (r, n) => { r.damage += 0.04 * n; } },
  { id: 'core', name: 'Hotter Core', cost: [6, 10, 16], text: n => `Your Ember deals ${25 * n}% more damage.`, apply: (r, n) => { r.ember += 0.25 * n; } },
  { id: 'hand', name: 'Steady Hand', cost: [8, 14, 22], text: n => `Draw the glazes again ${n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'} a run.`, apply: (r, n) => { r.rerolls += n; } },
  { id: 'firing', name: 'Second Firing', cost: [15, 30], text: n => (n < 2 ? 'Once a run, a killing blow leaves you a third of your integrity.' : 'Twice a run, a killing blow leaves you a third of your integrity.'), apply: (r, n) => { r.revives += n; } },
  { id: 'foot', name: 'Loose Footing', cost: [35], text: () => 'A third dash.', apply: r => { r.dashes += 1; } },
];
export const rank = (s: Story, id: string) => Math.min(s.mends[id] ?? 0, MENDS.find(m => m.id === id)?.cost.length ?? 0);
export const priceOf = (s: Story, m: Mend): number | null => m.cost[rank(s, m.id)] ?? null;
export function buyMend(s: Story, id: string): boolean {
  const m = MENDS.find(q => q.id === id), p = m && priceOf(s, m); if (!m || p === null || p === undefined || leaf(s) < p) return false;
  s.leafSpent += p; s.mends[id] = rank(s, id) + 1; return true;
}

// ---------- Pinches: for one run, for grog, from Old Grog ----------
export interface Pinch { id: string; name: string; cost: number; text: string; /** Who it was. */ was: string; apply(r: Rules): void }
export const PINCHES: Pinch[] = [
  { id: 'crock', name: 'Pinch of Crock', cost: 80, text: '25 more integrity.', was: 'A pickling crock. Sat on by an ox, held.', apply: r => { r.hp += 25; } },
  { id: 'jug', name: 'Pinch of Jug', cost: 100, text: 'Move 8% faster.', was: 'A milk jug. Always first to the table.', apply: r => { r.speed += 0.08; } },
  { id: 'bank', name: 'Pinch of Money Jar', cost: 60, text: 'Enemies drop twice the grog.', was: 'Smashed for the savings. There were none.', apply: r => { r.grog *= 2; } },
  { id: 'goblet', name: 'Pinch of Goblet', cost: 120, text: 'Deal a quarter more damage. Take a quarter more damage.', was: 'Thin. Lovely. Short career.', apply: r => { r.damage += 0.25; r.taken += 0.25; } },
  { id: 'tile', name: 'Pinch of Test Tile', cost: 180, text: 'Start with a glaze you did not choose.', was: 'Was every colour, one after another.', apply: r => { r.surprises += 1; } },
];
/** Only one pinch goes in the clay. Changing your mind gives the last one back. */
export function buyPinch(s: Story, id: string | null, now: number): boolean {
  const had = PINCHES.find(p => p.id === s.pick.pinch), want = PINCHES.find(p => p.id === id) ?? null; if (id && !want) return false;
  const next = want && want !== had ? want : null, cost = (next?.cost ?? 0) - (had?.cost ?? 0); if (cost > grog(s)) return false;
  if (cost > 0) s.grogSpent += cost; else s.grogGot -= cost; s.pick.pinch = next?.id ?? null; choose(s, now); return true; // a refund is grog earned: neither count may shrink
}
/** What Old Grog asks for one flake of gold leaf, so that a rich run is worth something once the clay is full. */
export const FLAKE = 250;
export function buyFlake(s: Story): boolean { if (grog(s) < FLAKE) return false; s.grogSpent += FLAKE; s.leafGot += 1; return true; }

// ---------- Weapons ----------
export interface WeaponCard { id: WeaponId; name: string; text: string; how: string; open(s: Story): boolean }
export const WEAPON_CARDS: WeaponCard[] = [
  { id: 'sherdblade', name: 'Sherdblade', text: 'Most of a serving plate, with a grip. Wide, heavy blows, and every third one is a slam.', how: '', open: () => true },
  { id: 'tongs', name: 'Twin Tongs', text: 'Short, quick, and they hold on. Grab an enemy and throw it at its friends.', how: 'Break once.', open: s => s.deaths + s.wins >= 1 },
  { id: 'wheel', name: 'The Wheel', text: 'Throw it. It bounces, and it comes back. Catch it in time and it goes out harder.', how: 'Reach room 5, or break four times.', open: s => s.best >= 5 || s.deaths + s.wins >= 4 },
  { id: 'blowpipe', name: 'Blowpipe', text: 'Stick bubbles of molten glass on things, then pop them all at once.', how: 'Break the Kneader, or break seven times.', open: s => (s.broke.kneader ?? 0) >= 1 || s.deaths + s.wins >= 7 },
];
export const weaponOpen = (s: Story, id: WeaponId) => WEAPON_CARDS.find(w => w.id === id)?.open(s) ?? false;

// ---------- Cones: how hot the run is fired ----------
export interface Cone { id: string; name: string; max: number; text(n: number): string; apply(r: Rules, n: number): void }
export const CONES: Cone[] = [
  { id: 'crowd', name: 'Crowded Shelf', max: 2, text: n => `${n} more ${n > 1 ? 'enemies' : 'enemy'} in every wave.`, apply: (r, n) => { r.crowd += n; } },
  { id: 'hard', name: 'Harder Clay', max: 3, text: n => `Enemies have ${15 * n}% more health.`, apply: (r, n) => { r.enemyHp += 0.15 * n; } },
  { id: 'temper', name: 'Short Tempers', max: 3, text: n => `Blows hurt you ${15 * n}% more.`, apply: (r, n) => { r.taken += 0.15 * n; } },
  { id: 'draught', name: 'Strong Draught', max: 2, text: n => `Enemies walk ${12 * n}% faster.`, apply: (r, n) => { r.enemySpeed += 0.12 * n; } },
  { id: 'proud', name: 'Proud Pots', max: 2, text: n => `${n} more ${n > 1 ? 'elites' : 'elite'} in every last wave.`, apply: (r, n) => { r.elites += n; } },
  { id: 'raw', name: 'No Second Coat', max: 1, text: () => 'Choose from two glazes, not three.', apply: r => { r.offers = 2; } },
  { id: 'dry', name: 'Bone Dry', max: 1, text: () => 'You do not mend between rooms.', apply: r => { r.mend = -12; } },
  { id: 'cooling', name: 'Cooling Kiln', max: 1, text: () => 'After a minute in a room, your integrity drains away.', apply: r => { r.chill += 1; } },
];
export const CONES_MAX = CONES.reduce((n, c) => n + c.max, 0);
/** The cone shelf opens once a run has been won, or for the stubborn. */
export const conesOpen = (s: Story) => s.wins >= 1 || s.deaths >= 12;
export const coneCount = (c: Record<string, number>) => CONES.reduce((n, q) => n + Math.min(q.max, c[q.id] ?? 0), 0);
export function setCone(s: Story, id: string, n: number, now: number) { const c = CONES.find(q => q.id === id); if (!c || !conesOpen(s)) return; n = Math.max(0, Math.min(c.max, n)); if (n) s.pick.cones[id] = n; else delete s.pick.cones[id]; choose(s, now); }
const applyCones = (r: Rules, c: Record<string, number>) => { for (const q of CONES) { const n = Math.min(q.max, c[q.id] ?? 0); if (n) q.apply(r, n); } };

// ---------- The run about to start ----------
export function setupRun(s: Story, seed: number): RunSetup {
  const r = neutral(), cones = conesOpen(s) ? Object.fromEntries(Object.entries(s.pick.cones).filter(([k]) => CONES.some(c => c.id === k))) : {}, weapon = weaponOpen(s, s.pick.weapon) ? s.pick.weapon : 'sherdblade';
  for (const m of MENDS) { const n = rank(s, m.id); if (n) m.apply(r, n); }
  PINCHES.find(p => p.id === s.pick.pinch)?.apply(r); applyCones(r, cones); // cones last: "you do not mend" must hold whatever else is owned
  return { seed, weapon, daily: null, cones: { ...cones }, pinch: s.pick.pinch, rules: r };
}
/** Call when the run really starts: the pinch is in the clay now. */
export function startRun(s: Story, u: RunSetup, now: number) { s.runs++; if (u.pinch && !u.daily) { s.pick.pinch = null; choose(s, now); } }

/** Everyone in the world gets the same run on the same day: same rooms, same weapon, same cones, no help from home. */
export const dayOf = (now: number) => new Date(now).toISOString().slice(0, 10);
export const daySeed = (day: string) => { let h = 0x6b696c6e; for (let i = 0; i < day.length; i++) h = hash2(h, day.charCodeAt(i)); return h >>> 1 || 1; };
export function dailySetup(day: string): RunSetup {
  const seed = daySeed(day), g = new Rng(hash2(seed, 77)), weapon = g.pick(['sherdblade', 'tongs', 'wheel', 'blowpipe'] as const), cones: Record<string, number> = {}, r = neutral();
  for (const c of g.shuffle(CONES.filter(c => c.id !== 'dry')).slice(0, 2)) cones[c.id] = 1;
  applyCones(r, cones); r.surprises = 1; return { seed, weapon, daily: day, cones, pinch: null, rules: r };
}

// ---------- Afterwards ----------
/** Gold leaf for a run: a leaf a room, five for a boss, ten for coming out the far side, a tenth more per cone. Even the worst run earns one. */
export function leafFor(r: Pick<RunResult, 'room' | 'won' | 'broke' | 'cones'>): number { const base = (r.won ? r.room : r.room - 1) + 5 * r.broke.length + (r.won ? 10 : 0); return Math.max(1, Math.round(base * (1 + 0.1 * r.cones))); }
/** Write a finished run into the story. Returns what is new, for the end screen. */
export function finishRun(s: Story, r: RunResult): { leaf: number; best: boolean; opened: WeaponCard[]; cones: boolean } {
  const shut = WEAPON_CARDS.filter(w => !w.open(s)), had = conesOpen(s), best = r.room > s.best, day = r.daily;
  r.leaf = leafFor(r); s.leafGot += r.leaf; s.grogGot += r.grog; s.kills += r.kills; s.best = Math.max(s.best, r.room); s.runs = Math.max(s.runs, s.deaths + s.wins + 1);
  if (r.won) { s.wins++; if (r.cones) s.cones[r.weapon] = Math.max(s.cones[r.weapon] ?? 0, r.cones); s.fastest[r.weapon] = Math.min(s.fastest[r.weapon] ?? Infinity, r.time); }
  else { s.deaths++; if (r.killer) s.brokenBy[r.killer] = (s.brokenBy[r.killer] ?? 0) + 1; }
  for (const b of r.broke) s.broke[b] = (s.broke[b] ?? 0) + 1;
  if (day) { const d = { room: r.room, won: r.won, time: r.time }; s.daily[day] = s.daily[day] ? betterDaily(s.daily[day], d) : d; }
  s.last = r; return { leaf: r.leaf, best, opened: shut.filter(w => w.open(s)), cones: !had && conesOpen(s) };
}

// ---------- Thumbprints: seven places where the Maker's hand can still be seen ----------
export interface Print { id: string; name: string; hint: string; found: string }
export const PRINT_LEAF = 5;
export const PRINTS: Print[] = [
  { id: 'stock', name: 'Under the Stock', hint: '"Pip counts the pots every night. Pip has never had to count none."', found: 'With every pot in the room broken, there it is on the bare shelf: a thumbprint, pressed in when the clay was wet.' },
  { id: 'tea', name: 'Base of the Pot', hint: '"I hit the teapot once. Once was not enough to find out."', found: 'Pip falls over. There is a thumbprint on the bottom. Pip would like it known that you did not see that.' },
  { id: 'urn', name: 'Inside the Urn', hint: '"It is very dark in here. Would it kill you to throw in a light?"', found: 'Your Ember lights the Urn from inside. The wall is covered in prints, all by one hand.' },
  { id: 'still', name: 'On Your Shoulder', hint: '"Everyone runs to the door. I stood by the Mender once, and simply stood."', found: 'You hold still for once. The Mender turns your shoulder to the lamp. There is a print there, and a thumb that fits it.' },
  { id: 'lamps', name: 'Behind the Cold Lamps', hint: '"Two fires went out in this room. Nobody lit them again, and somebody should."', found: 'Both lamps burn. On the wall between them, soot has settled around a hand.' },
  { id: 'short', name: 'First Step', hint: '"I broke in the very first room. You see things down there, lying on your side."', found: 'Broken in the first room. From the floor you can see the threshold from below, and the thumb that smoothed it.' },
  { id: 'clean', name: 'On the Big One', hint: '"I broke a great one and it never touched me. I had time to look at the pieces."', found: 'You broke it without a scratch, so there is time to turn the pieces over. A thumbprint, as wide as your chest.' },
];
/** True the first time. */
export function findPrint(s: Story, id: string): Print | null { const p = PRINTS.find(q => q.id === id); if (!p || s.prints.includes(id)) return null; s.prints.push(id); s.leafGot += PRINT_LEAF; return p; }
