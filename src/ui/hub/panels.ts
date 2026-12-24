// What each person in the Mending Room offers, as rows to choose from. Panels know the story; hub.ts knows the room.
import { WEAPONS } from '../../sim/weapons/index.ts';
import type { WeaponId } from '../../sim/types.ts';
import { buyFlake, buyMend, buyPinch, choose, coneCount, CONES, CONES_MAX, conesOpen, dailySetup, dayOf, foe, FLAKE, fromCode, grog, hintFor, leaf, mergeStory, MENDS, NAME, PINCHES, PRINTS, priceOf, rank, setCone, toCode, WEAPON_CARDS, type RunSetup, type Story } from '../../story/index.ts';
import { svg, UI_ICON } from '../icons.ts';
import { picture } from './rack.ts';
import { button, clock, CONE, count, el, LEAF, pips, rule, thumb } from './dom.ts';
import type { StationId } from './world.ts';

/** One thing that can be chosen. adjust: left and right. act returns false when it cannot be done, which shakes the row. */
export interface Item { el: HTMLElement; act?: () => boolean | void; adjust?: (d: 1 | -1) => boolean | void }
export interface PanelHost {
  story(): Story; /** Keep the story and redraw what shows it. */ changed(): void; arm(w: WeaponId): void; begin(u: RunSetup): void; replace(s: Story): void;
  where(): 'cloud' | 'device' | 'nowhere'; now(): number; sound(n: 'select' | 'mend' | 'boon' | 'hover' | 'open'): void; close(): void; touch(): boolean;
}
export type PanelId = Exclude<StationId, 'door'>;
const TITLE: Record<PanelId, string> = { mender: 'The Mender', pip: 'Pip\'s Rack', grog: 'Old Grog', urn: NAME.urn, cones: 'The Cone Shelf' };

/** Today's Firing is for people who have been in once or twice. */
export const dailyOpen = (s: Story) => s.deaths + s.wins >= 3;

export function buildPanel(id: PanelId, greet: string, h: PanelHost): { root: HTMLElement; items: Item[]; first: number; refresh(): void } {
  const root = el('div', 'hb-in'), rows = el('div', 'hb-rows'), foot = el('div', 'hb-foot'), items: Item[] = [], fresh: (() => void)[] = []; let first = 0;
  root.append(el('h1', '', TITLE[id]), rule(id.length * 7 + 3)); if (greet) root.append(el('p', 'greet', greet)); const down = svg([['M6 6L32 28L58 6', 7]], 'hb-down', '0 0 64 36'), box = el('div', 'hb-list-box', '', rows, down); root.append(box, foot); const more = () => down.classList.toggle('on', rows.scrollHeight - rows.clientHeight - rows.scrollTop > 26); rows.addEventListener('scroll', more, { passive: true }); requestAnimationFrame(() => { more(); setTimeout(more, 400); });
  const S = () => h.story();
  /** Name, text and a price or state on the right, all rewritten by draw. */
  const row = (draw: (r: { h: HTMLElement; p: HTMLElement; em: HTMLElement; end: HTMLElement; b: HTMLElement }) => void, act?: Item['act'], adjust?: Item['adjust']) => {
    const r = { h: el('h4'), p: el('p'), em: el('em'), end: el('div', 'end'), b: null as unknown as HTMLElement }; r.b = button('hb-row', r.h, r.p, r.em, r.end); rows.append(r.b); const f = () => { r.h.textContent = r.em.textContent = r.end.textContent = ''; r.end.className = 'end'; draw(r); r.em.style.display = r.em.textContent ? '' : 'none'; }; f(); fresh.push(f);
    const it: Item = { el: r.b, ...(act ? { act } : {}), ...(adjust ? { adjust } : {}) }; items.push(it); return it;
  };
  const done = (it: Item) => { it.el.classList.remove('done'); void it.el.offsetWidth; it.el.classList.add('done'); }, now = () => h.now();

  if (id === 'mender') for (const m of MENDS) {
    const it = row(r => { const n = rank(S(), m.id), c = priceOf(S(), m); r.h.append(m.name, pips(n, m.cost.length)); r.p.textContent = m.text(Math.min(n + 1, m.cost.length)); if (c === null) { r.end.classList.add('word'); r.end.textContent = 'Done'; } else { r.end.append(svg(LEAF), '' + c); r.end.classList.toggle('no', c > leaf(S())); } }, () => { if (!buyMend(S(), m.id)) return false; h.sound('mend'); done(it); h.changed(); });
  }
  if (id === 'pip') WEAPON_CARDS.forEach((w, i) => {
    const ready = () => w.open(S()) && !!WEAPONS[w.id]; if (S().pick.weapon === w.id) first = i;
    const it = row(r => { const open = ready(); r.b.classList.toggle('shut', !open); r.h.textContent = open ? w.name : 'Under the sack'; r.p.textContent = open ? w.text : w.how; const best = S().fastest[w.id], c = S().cones[w.id]; if (open && best) r.em.textContent = `Out the far side in ${clock(best)}${c ? `, with ${count(c, 'cone')}` : ''}.`; r.end.classList.add('word'); if (open && S().pick.weapon === w.id) r.end.textContent = 'In hand'; r.b.querySelector('canvas')?.remove(); r.b.classList.add('pic'); r.b.append(picture(w.id, open)); }, () => { if (!ready()) return false; if (S().pick.weapon === w.id) { h.close(); return; } S().pick.weapon = w.id; choose(S(), now()); h.sound('select'); done(it); h.arm(w.id); h.changed(); });
  });
  if (id === 'grog') PINCHES.forEach(p => {
    const it = row(r => { const on = S().pick.pinch === p.id, had = PINCHES.find(q => q.id === S().pick.pinch)?.cost ?? 0; r.h.textContent = p.name; r.p.textContent = p.text; r.em.textContent = p.was; if (on) { r.end.classList.add('word'); r.end.textContent = 'In your clay'; } else { r.end.append(svg(UI_ICON.grog), '' + p.cost); r.end.classList.toggle('no', p.cost - had > grog(S())); } }, () => { if (!buyPinch(S(), p.id, now())) return false; h.sound('boon'); done(it); h.changed(); });
  });
  if (id === 'grog') { const it = row(r => { r.h.textContent = 'Flake of Gold Leaf'; r.p.textContent = 'One leaf, for the Mender.'; r.em.textContent = 'Fell off somebody. Nobody in particular.'; r.end.append(svg(UI_ICON.grog), '' + FLAKE); r.end.classList.toggle('no', FLAKE > grog(S())); }, () => { if (!buyFlake(S())) return false; h.sound('mend'); done(it); h.changed(); }); }
  if (id === 'cones') {
    if (dailyOpen(S())) {
      const day = dayOf(now()), u = dailySetup(day), w = WEAPON_CARDS.find(q => q.id === u.weapon)!, ready = !!WEAPONS[u.weapon];
      row(r => { const d = S().daily[day]; r.h.textContent = 'Today\'s Firing'; r.p.textContent = `The same run for everyone, today only: ${w.name}, ${Object.keys(u.cones).map(k => CONES.find(c => c.id === k)!.name).join(' and ')}, and a glaze to start with. Nothing you own comes along.`; r.em.textContent = d ? (d.won ? `Your best today: out the far side in ${clock(d.time)}.` : `Your best today: room ${d.room}.`) : 'You have not tried it today.'; r.end.classList.add('word'); r.end.textContent = 'Go in'; }, () => { if (!ready) return false; h.begin(u); });
    }
    if (conesOpen(S())) for (const c of CONES) {
      const at = () => S().pick.cones[c.id] ?? 0, put = (n: number) => { if (n < 0 || n > c.max) return false; setCone(S(), c.id, n, now()); h.sound('select'); h.changed(); };
      row(r => { const n = at(), s = el('span', 'hb-step'); for (let i = 0; i < c.max; i++) s.append(svg(CONE, i < n ? 'on' : '', '0 0 56 62')); r.h.textContent = c.name; r.p.textContent = c.text(Math.max(1, n)); r.end.append(s); }, () => put(at() >= c.max ? 0 : at() + 1), d => put(at() + d));
    }
    if (conesOpen(S())) { const n = el('p', 'hb-note'); fresh.push(() => { const k = coneCount(S().pick.cones); n.textContent = k ? `${count(k, 'cone')} of ${CONES_MAX}. ${k * 10}% more gold leaf.` : 'Each cone makes the run harder, and pays a tenth more gold leaf.'; }); fresh.at(-1)!(); foot.append(n); }
    else rows.append(el('p', 'hb-note', 'The cones themselves will not budge yet. They bend for anyone who has come out the far side once, or been broken twelve times trying.'));
  }
  if (id === 'urn') {
    const list = el('div', 'hb-list'), seven = el('div', 'hb-seven'), hint = el('p', 'hb-note'), kept = el('p', 'hb-note'); rows.append(list, seven, hint);
    const f = () => {
      const s = S(); list.textContent = ''; const add = (a: string, b: string) => list.append(el('span', '', a), el('b', '', b)); add('Broken', count(s.deaths, 'time')); if (s.wins) add('Out the far side', count(s.wins, 'time')); add('Furthest room', s.best ? '' + s.best : 'None yet'); add('Pots you broke', '' + s.kills);
      for (const b of ['kneader', 'mother', 'unbroken']) if (s.broke[b]) { const n = foe(b); add(n.charAt(0).toUpperCase() + n.slice(1), 'broken ' + count(s.broke[b]!, 'time')); } const worst = Object.entries(s.brokenBy).sort((a, b) => b[1] - a[1])[0]; if (worst) add('What breaks you most', foe(worst[0]));
      seven.textContent = ''; for (const p of PRINTS) { const t = thumb(s.prints.includes(p.id) ? 'on' : ''); t.setAttribute('role', 'img'); seven.append(t); } const n = s.prints.length, q = hintFor(s); hint.textContent = q ? `${n ? count(n, 'thumbprint') : 'No thumbprints'} found, of ${PRINTS.length}. Someone in there says: ${q}` : 'All seven thumbprints found. It has gone quiet in there. A good quiet.';
      const w = h.where(); kept.textContent = w === 'cloud' ? 'What you have done is kept with your account, on every device you play on.' : w === 'device' ? 'What you have done is kept in this browser only, and some phones forget it. Take a copy now and then.' : 'Nothing is being kept: this browser does not allow it. Take a copy before you close the game.';
    }; f(); fresh.push(f); rows.append(kept);
    const box = el('textarea') as HTMLTextAreaElement; box.style.display = 'none'; box.spellcheck = false; box.autocapitalize = 'off'; let pasting = false, note = '', bring = 'Bring one back';
    const copy = row(r => { r.h.textContent = 'Take a copy'; r.p.textContent = note || 'A piece of text that holds your progress. Paste it anywhere safe.'; }, () => { const t = toCode(S()); pasting = false; box.style.display = ''; box.readOnly = true; box.value = t; box.setAttribute('aria-label', 'Your progress as text'); const bad = () => { note = 'Select the text and copy it yourself: this page may not do it for you.'; box.focus(); box.select(); for (const q of fresh) q(); }; try { navigator.clipboard.writeText(t).then(() => { note = 'Copied. Paste it anywhere safe.'; for (const q of fresh) q(); }, bad); } catch { bad(); } h.sound('select'); done(copy); });
    const back = row(r => { r.h.textContent = bring; r.p.textContent = pasting ? 'Paste the text below, then choose this again. It is added to what you have here; nothing is lost.' : 'From another browser, or from before this one forgot.'; }, () => {
      if (!pasting) { pasting = true; bring = 'Bring it back'; box.style.display = ''; box.readOnly = false; box.value = ''; box.setAttribute('aria-label', 'Paste your copy here'); box.placeholder = 'KILN1. ...'; box.focus(); for (const q of fresh) q(); h.sound('open'); return; }
      const s = fromCode(box.value); if (!s) { bring = box.value.trim() ? 'That is not a whole copy' : 'Paste it first'; back.el.querySelector('h4')!.textContent = bring; return false; } h.replace(mergeStory(S(), s)); pasting = false; bring = 'Welcome back'; box.style.display = 'none'; h.sound('mend'); done(back); h.changed();
    });
    rows.append(box); for (const e of ['keydown', 'keyup'] as const) box.addEventListener(e, ev => { if (ev.key !== 'Escape') ev.stopPropagation(); }); // typing is not walking
  }
  return { root, items, first, refresh: () => { for (const f of fresh) f(); } };
}
