// One short line the first time a control would help, gone for good once the player has done it. Never more than one at a time.
import type { SimEvent, WorldView } from '../sim/types.ts';
import { actionGlyph, type Action } from './icons.ts';

export const TEACH_CSS = `
.kh-teach{position:absolute;left:50%;bottom:calc(var(--u)*96);transform:translate(-50%,calc(var(--u)*8));padding:calc(var(--u)*9) calc(var(--u)*20) calc(var(--u)*10);white-space:nowrap;font-size:calc(var(--t)*21);color:#fbf1de;background:rgba(7,9,15,.74);border-radius:3px 5px 4px 6px;box-shadow:inset 0 -2px 0 rgba(240,195,106,.55);opacity:0;transition:opacity .3s,transform .3s var(--out)}
.kh-teach.on{opacity:1;transform:translate(-50%,0)}
.kh-teach .kh-glyph{margin:0 .3em;color:#ffd98a}.kh-teach b{display:none;font-weight:600;color:#ffd98a}
.kh.touch .kh-teach b{display:inline}
.kh.phone .kh-teach{bottom:auto;top:53%;font-size:18px;padding:8px 14px;white-space:normal;width:max-content;max-width:84vw;text-align:center}
@media (orientation:landscape){.kh.phone .kh-teach{top:auto;bottom:14px;max-width:44vw}}
`;
const NAMES: Partial<Record<Action, string>> = { attack: 'Attack', special: 'Special', ember: 'Ember', dash: 'Dash' };
interface Lesson { id: string; text: string; /** Buttons with names teach these well enough on a touch screen. */ keysOnly?: boolean; when(w: WorldView, t: number): boolean }
const ring = (w: WorldView) => w.projectiles.some(p => p.def === 'bellwarden.ring' && !p.dead);
const SPECIAL: Record<string, string> = {
  sherdblade: 'Hold {special} to charge a crescent, then let go', tongs: '{special} grabs an enemy. Again to throw it', wheel: '{special} holds the wheel where it is', blowpipe: '{special} pops the bubbles you have stuck on',
};
const DOES: Record<string, string[]> = { tongs: ['hold', 'throw'], wheel: ['plant', 'catch'], blowpipe: ['pop'] };

/** knows and learn keep what the player has already done. */
export function createTeach(hud: HTMLElement, knows: (id: string) => boolean, learn: (id: string) => void) {
  const el = document.createElement('div'); el.className = 'kh-teach'; el.setAttribute('role', 'status'); hud.append(el);
  let up = '', shown = 0, quiet = 0, wound = -9, fight = 0, dodged = 0, touch = false, weapon = '';
  const lessons: Lesson[] = [
    { id: 'ring', text: '{dash} through the ring', when: ring },
    { id: 'attack', text: '{attack} to attack', keysOnly: true, when: (_, t) => t > 0.4 },
    { id: 'dash', text: '{dash} to dash clear of the red', keysOnly: true, when: (_, t) => t - wound < 1.4 },
    { id: 'special', text: '', when: (w, t) => t > 0.8 && (w.room.index > 0 || w.room.wave > 0 || t > 12) },
    { id: 'ember', text: '{ember} throws your Ember. Walk over it to pick it up', when: (w, t) => t > 0.8 && (w.room.index > 0 || w.room.wave > 1) && w.hero.emberOut < 0.5 },
  ];
  const key = (l: Lesson) => 'teach.' + l.id + (l.id === 'special' ? '.' + weapon : '');
  const done = (id: string) => { const l = lessons.find(q => q.id === id)!, k = key(l); if (!knows(k)) learn(k); if (up === k) { hide(); quiet = 1.2; } };
  const hide = () => { if (up) { up = ''; el.classList.remove('on'); } };
  const show = (l: Lesson) => {
    up = key(l); shown = 0; el.textContent = '';
    for (const part of (l.id === 'special' ? SPECIAL[weapon] ?? '' : l.text).split(/\{(\w+)\}/).entries()) { if (part[0] % 2 === 0) { if (part[1]) el.append(part[1]); continue; } const a = part[1] as Action, b = document.createElement('b'); b.textContent = NAMES[a]!; el.append(actionGlyph(a), b); }
    el.classList.add('on');
  };
  return {
    touch(v: boolean) { touch = v; },
    clear: hide,
    onEvent(e: SimEvent, w: WorldView) {
      if (e.e === 'windup') wound = fight;
      else if (e.e === 'dash' && e.id === w.hero.id) { done('dash'); if (ring(w) && ++dodged >= 2) done('ring'); }
      else if (e.e === 'shoot' && e.def === 'ember') done('ember');
      else if (e.e === 'charge' && e.stage === 'full') done('special');
      else if (e.e === 'room') { fight = quiet = 0; wound = -9; hide(); }
    },
    update(w: WorldView, dt: number) {
      weapon = w.hero.weapon; quiet -= dt; const m = w.hero.move.name;
      if (m !== 'idle' && !knows('teach.attack') && w.hero.combo > 0) done('attack');
      if (DOES[weapon]?.includes(m) && !knows('teach.special.' + weapon)) done('special');
      if (w.phase !== 'fight' || !w.actors.length) { hide(); return; } fight += dt;
      if (up) { shown += dt; if (shown > 9 || up === 'teach.ring' && !ring(w) && shown > 1) { hide(); quiet = 14; } }
      // A ring on its way outranks whatever else is up, or resting.
      for (const l of lessons) { const k = key(l), first = l.id === 'ring'; if (up && !(first && up !== k)) break; if (quiet > 0 && !first || knows(k) || touch && l.keysOnly || !l.when(w, fight)) continue; show(l); break; }
    },
  };
}
