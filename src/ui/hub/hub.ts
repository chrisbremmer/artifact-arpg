// The Mending Room, as game.ts uses it: enter() gives a World to run as usual, input() and nav() come first, update() last. Everything the
// player reads here is drawn by this module; everything it changes is in the Story.
import * as THREE from 'three';
import { WEAPONS } from '../../sim/weapons/index.ts';
import type { Input, SimEvent, WeaponId } from '../../sim/types.ts';
import type { ViewCtx } from '../../view/contracts.ts';
import type { KilnEngine } from '../../view/engine.ts';
import { coneCount, createTalk, fill, findPrint, grog, hear, heard, leaf, NAME, PIP_HIT, PIP_SMASH, PINCHES, PRINT_LEAF, PRINTS, conesOpen, setupRun, WEAPON_CARDS, type Beat, type RunSetup, type Story, type Who } from '../../story/index.ts';
import { glyph, svg, UI_ICON } from '../icons.ts';
import { button, count, DROP, el, LEAF, thumb } from './dom.ts';
import { buildPanel, dailyOpen, type Item, type PanelId } from './panels.ts';
import { createScene, DAWN, HOME } from './scene.ts';
import { HUB_CSS } from './style.ts';
import { HubWorld, station, STATIONS, TABLE, type StationId } from './world.ts';

export type Nav = 'left' | 'right' | 'up' | 'down' | 'confirm' | 'back' | 'pause';
export interface HubHost {
  ctx: ViewCtx; /** The .kh element, so sizes, fonts and device classes are shared. */ root: HTMLElement;
  story(): Story; /** Swap in another story (a copy brought back). */ replace(s: Story): void; /** Write it down. Called after every change. */ save(): void;
  where(): 'cloud' | 'device' | 'nowhere'; device(): 'keyboard' | 'gamepad' | 'touch'; sound(n: 'hover' | 'select' | 'back' | 'open' | 'boon' | 'mend' | 'start'): void;
  /** The hero took another weapon from the rack: rebuild its view. world.hero.weapon is already changed. */ rearm(w: WeaponId): void;
  /** Through the door. The screen is dark when this is called, and stays dark until exit(). */ begin(u: RunSetup): void; /** A seed for the next run. */ seed(): number; now?(): number;
}
export interface Hub {
  world: HubWorld | null; /** Someone is speaking or a panel is up: the hero stands still, touch controls and pause stay away. */ readonly busy: boolean;
  /** Build the World for a visit. The caller builds scenery, physics and hero for it exactly as for a run. */ enter(): HubWorld; exit(): void;
  /** Before stepping: takes the presses that belong to the hub. */ input(i: Input): void; /** True when the hub used it. Offer every nav here first, 'pause' too. */ nav(n: Nav): boolean;
  onEvent(e: SimEvent): void; update(dt: number, time: number): void;
  /** Where the camera should look and from how far (as engine.zoom), or null to follow the hero. `far` is the caller's factor for narrow windows. */ focus(far: number): { x: number; z: number; zoom: number } | null;
}
const ASK: Record<StationId, string> = { mender: 'The Mender', pip: 'Pip', grog: 'Old Grog', urn: 'The Urn of Voices', cones: 'The Cone Shelf', door: 'Into the kiln' }, WHAT: Record<PanelId, string> = { mender: 'Mends that last, for gold leaf', pip: 'Weapons', grog: 'A pinch of somebody, for grog', urn: 'What it remembers', cones: 'Harder runs' };
/** Pip, when the hero walks in for the first time. */
const PIP_HOME = ['It is WALKING. In here. On its FEET.', 'Mender! MENDER! Put the brush down!', 'There is tea. I am the tea. Sit.'];
const PEOPLE = ['mender', 'pip', 'grog', 'urn'] as const, CPS = 46, isWho = (id: StationId): id is (typeof PEOPLE)[number] => id !== 'cones' && id !== 'door';

export function createHub(h: HubHost): Hub {
  if (!document.getElementById('hb-css')) { const s = el('style', '', HUB_CSS); s.id = 'hb-css'; document.head.append(s); }
  const { engine, vfx } = h.ctx, scene = createScene(h.ctx), talk = createTalk(), now = () => h.now?.() ?? Date.now(), S = () => h.story(); scene.show(false);
  let used = false, seen: Story | null = null, world: HubWorld | null = null, near: StationId | null = null, at: StationId | null = null, time = 0, leaving: RunSetup | null = null, gone = 0;

  // ---------- The page ----------
  const root = el('div', 'hb'), leafN = el('b'), grogN = el('b'), leafEl = el('span', 'leaf', '', svg(LEAF), leafN), grogEl = el('span', 'grog', '', svg(UI_ICON.grog), grogN), placeP = el('p'), place = el('div', 'hb-place', '', el('h2', '', 'The Mending Room'), placeP);
  const mk = (cls: string, ...k: Node[]) => { const w = el('div', 'hb-at', '', ...k); w.classList.add(cls); return w; };
  const askB = el('b'), askI = el('i'), ask = button('hb-ask', askB, askI), askAt = mk('ask', ask), bark = el('div', 'hb-bark'), barkAt = mk('bark', bark), marks = PEOPLE.map(id => { const m = el('div', 'hb-mark', '', svg(DROP)); return { id, m, w: mk('mark', m), on: false }; });
  const sayH = el('h3'), sayP = el('p'), said = document.createElement('span'), unsaid = el('span', 'no'), more = el('div', 'hb-more'), talkEl = el('div', 'hb-talk', '', el('div', 'hb-say', '', sayH, sayP, more)); sayP.append(said, unsaid); sayP.setAttribute('aria-live', 'polite');
  const panelEl = el('div', 'hb-panel'), printEl = el('div', 'hb-print'), newsH = el('h2'), newsP = el('p'), news = el('div', 'hb-news', '', newsH, newsP), dark = el('div', 'hb-dark');
  root.append(...marks.map(m => m.w), barkAt, askAt, el('div', 'hb-purse', '', leafEl, grogEl), place, news, panelEl, talkEl, printEl, dark); h.root.append(root);
  // A press on the page is not a swing in the room, and the browser must not press a focused button a second time.
  for (const e of [talkEl, panelEl, printEl, ask]) { e.addEventListener('pointerdown', ev => ev.stopPropagation()); e.addEventListener('contextmenu', ev => ev.preventDefault()); }
  const had = { leaf: -1, grog: -1 };
  const purse = () => { for (const [k, n, e, v] of [['leaf', leafN, leafEl, leaf(S())], ['grog', grogN, grogEl, grog(S())]] as const) if (had[k] !== v) { if (had[k] >= 0) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } had[k] = v; n.textContent = '' + v; } };
  const changed = () => { purse(); scene.dress(S()); panel?.refresh(); h.save(); };

  // ---------- Speech ----------
  let beats: readonly Beat[] = [], beat = 0, shown = 0, after: (() => void) | null = null, openedAt = 0;
  const showBeat = () => { const [who, t] = beats[beat]!, text = fill(t, S()); sayH.textContent = NAME[who]; said.textContent = ''; unsaid.textContent = text; shown = 0; more.classList.remove('on'); openedAt = time; };
  function speak(id: (typeof PEOPLE)[number], list: readonly Beat[], then: () => void) { at = id; beats = list; beat = 0; after = then; ask.classList.remove('on'); talkEl.classList.add('on'); showBeat(); }
  function advance() {
    if (!beats.length) return; const len = said.textContent!.length + unsaid.textContent!.length; if (shown < len) { if (time - openedAt < 0.12) return; shown = len; type(); return; }
    if (++beat < beats.length) { h.sound('hover'); showBeat(); return; } beats = []; talkEl.classList.remove('on'); const f = after; after = null; f?.();
  }
  function type() { const all = said.textContent! + unsaid.textContent!, n = Math.min(all.length, Math.floor(shown)); if (n !== said.textContent!.length) { said.textContent = all.slice(0, n); unsaid.textContent = all.slice(n); } if (n >= all.length && !more.classList.contains('on')) { more.textContent = ''; more.append(...(h.device() === 'touch' ? ['Tap'] : [glyph('Enter', 'd')])); more.classList.add('on'); } }
  talkEl.addEventListener('click', advance);
  let barkT = 0, barks = 0, welcome = 0, cheers = 0; const shout = (t: string) => { bark.textContent = t; bark.classList.add('on'); barkT = 1.1 + t.length * 0.05; };

  // ---------- Panels ----------
  let panel: ReturnType<typeof buildPanel> | null = null, items: Item[] = [], sel = -1;
  const select = (i: number, quiet = false) => { if (i === sel || !items[i]) return; items[sel]?.el.classList.remove('sel'); sel = i; const e = items[i]!.el; e.classList.add('sel'); if (!quiet) { h.sound('hover'); e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
  const press = (i: number) => { const it = items[i]; if (!it?.act) return; select(i, true); if (it.act() === false) { it.el.classList.remove('shake'); void it.el.offsetWidth; it.el.classList.add('shake'); h.sound('hover'); } };
  function openPanel(id: PanelId, greet: string) {
    at = id; h.sound('open'); panel = buildPanel(id, greet, { story: S, changed, where: h.where, now, sound: h.sound, touch: () => h.device() === 'touch', close, begin, replace: h.replace, arm(w) { if (!world || !WEAPONS[w]) return; world.hero.weapon = w; world.hero.charge = 0; WEAPONS[w]!.reset?.(world); h.rearm(w); } });
    const leave = button('', id === 'pip' || id === 'cones' ? 'Done' : 'Leave', glyph('Esc', 'r')); panel.root.querySelector('.hb-foot')!.prepend(leave); items = [...panel.items, { el: leave, act: close }]; sel = -1;
    items.forEach((it, i) => { it.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') select(i); }); it.el.addEventListener('click', () => press(i)); });
    panelEl.textContent = ''; panelEl.append(panel.root); panelEl.classList.add('on'); select(panel.first, true);
  }
  function close() { if (!panel) return; panel = null; items = []; sel = -1; panelEl.classList.remove('on'); at = null; h.sound('back'); (document.activeElement as HTMLElement | null)?.blur?.(); h.save(); }

  // ---------- Thumbprints and news ----------
  const cards: string[] = []; let cardT = 0, card = false, tellT = 0; const tell: [string, string][] = []; let newsPlay: Animation | null = null;
  const found = (id: string, wait = 1) => { if (!findPrint(S(), id)) return; cards.push(id); cardT = Math.max(cardT, wait); changed(); };
  function showCard() { const p = PRINTS.find(q => q.id === cards[0])!; card = true; hear(S(), 'print.' + p.id); h.save(); h.sound('mend'); const n = S().prints.length - cards.length + 1; printEl.textContent = ''; printEl.append(thumb(), el('h1', '', p.name), el('p', '', p.found), el('i', '', `Thumbprint ${n} of ${PRINTS.length}. ${PRINT_LEAF} gold leaf.`), el('span', 'hb-go', '', h.device() === 'touch' ? 'Tap' : glyph('Enter', 'd'))); printEl.classList.add('on'); openedAt = time; }
  const hideCard = () => { if (time - openedAt < 0.8) return; card = false; cards.shift(); cardT = 0.5; printEl.classList.remove('on'); h.sound('back'); }; printEl.addEventListener('click', hideCard);
  function gather() { // what is new since the last visit
    const s = S(), fresh = (id: string) => { if (heard(s, id)) return false; hear(s, id); return true; };
    for (const p of PRINTS) if (s.prints.includes(p.id) && !heard(s, 'print.' + p.id)) { cards.push(p.id); cardT = 1.4; }
    for (const w of WEAPON_CARDS) if (w.id !== 'sherdblade' && w.open(s) && fresh('open.' + w.id)) tell.push([w.name, 'New on Pip\'s rack.']);
    if (dailyOpen(s) && fresh('open.daily')) tell.push(['Today\'s Firing', 'One run a day, the same for everyone. The card is by the door.']); if (conesOpen(s) && fresh('open.cones')) tell.push(['The Cone Shelf', 'For when the kiln feels too kind.']);
  }

  // ---------- Coming and going ----------
  function begin(u: RunSetup) { if (leaving) return; leaving = u; gone = 0; panel = null; items = []; panelEl.classList.remove('on'); dark.classList.add('on'); h.sound('start'); }
  function use(id: StationId) {
    if (id === 'door') { begin(setupRun(S(), h.seed())); return; } const who = isWho(id) ? id : null; if (!who) { openPanel(id, ''); return; }
    const q = talk.say(who as Who, S()); if (q.story) speak(who, q.beats, () => openPanel(id, '')); else openPanel(id, fill(q.beats.map(b => b[1]).join(' '), S())); if (q.story) h.save();
  }
  ask.addEventListener('click', () => { if (near && !busy()) use(near); });
  const busy = () => !!beats.length || !!panel || card || !!leaving;
  let stillT = 0, knocks = 0, smashed = 0, caught = false; const P = new THREE.Vector3(), Q = { x: 0, y: 0 }, last = { x: 0, z: 0 };
  const pin = (w: HTMLElement, id: StationId, dy: number) => { scene.head(id, P); engine.project(P.x, P.y + dy, P.z, Q); const r = h.root.getBoundingClientRect(), W = r.width; w.style.transform = `translate(${Math.round(Math.max(90, Math.min(W - 90, Q.x - r.left)))}px,${Math.round(Math.max(84, Q.y - r.top))}px)`; };

  const onScreen = (id: StationId) => { scene.head(id, P); engine.project(P.x, P.y, P.z, Q); const r = h.root.getBoundingClientRect(); return Q.x > r.left + 14 && Q.x < r.right - 14 && Q.y > r.top + 40 && Q.y < r.bottom; };
  function look(id: StationId | null) {
    if (near === id) return; near = id; if (!id) { ask.classList.remove('on'); return; } askB.textContent = ''; askB.append(glyph('E', 'd'), ASK[id]);
    if (id === 'door') { const s = S(), n = coneCount(conesOpen(s) ? s.pick.cones : {}), p = PINCHES.find(q => q.id === s.pick.pinch); askI.textContent = [WEAPON_CARDS.find(w => w.id === (world?.hero.weapon ?? s.pick.weapon))!.name, ...(n ? [count(n, 'cone')] : []), ...(p ? [p.name] : [])].join(', '); } else askI.textContent = WHAT[id];
  }

  return {
    get world() { return world; }, get busy() { return busy(); },
    enter() {
      const s = S(); if (!WEAPON_CARDS.find(w => w.id === s.pick.weapon)?.open(s) || !WEAPONS[s.pick.weapon]) s.pick.weapon = 'sherdblade';
      world = new HubWorld({ seams: s.deaths, weapon: s.pick.weapon, table: s.wins > 0 }); near = at = null; leaving = null; stillT = knocks = smashed = 0; caught = false; had.leaf = had.grog = -1; cards.length = tell.length = 0; tellT = 1.1; card = false; beats = []; panel = null;
      placeP.textContent = s.wins ? `Mended ${count(s.deaths, 'time')}, and out the far side ${count(s.wins, 'time')}` : s.deaths ? `Mended ${s.deaths === 1 ? 'once' : s.deaths === 2 ? 'twice' : s.deaths + ' times'}` : 'Not broken yet';
      // Home from a win: morning light. From the first one: everyone knows, and Pip is waiting by a table that was not there before.
      const won = !!s.last?.won, first = won && s.wins === 1 && !heard(s, 'home.first'), pip = scene.people.pip, p = station('pip'); scene.glad = won ? 1.35 : 1; first ? pip.post(TABLE.x + 1.15, TABLE.z - 0.5) : pip.post(p.x, p.z); welcome = first ? 1.3 : 0; cheers = 0; if (first) { hear(s, 'home.first'); placeP.textContent = 'Someone came home'; }
      gather(); scene.show(true); scene.dress(s); scene.update({ hx: 99, hz: 99, dt: 0.016, t: 1, voice: 0 }, null); /* in their poses even before the first update, behind the title */ purse(); h.root.classList.add('in-hub'); root.classList.add('on'); dark.classList.remove('on'); for (const e of [talkEl, panelEl, printEl]) e.classList.remove('on'); h.save();
      queueMicrotask(() => { if (world) { (engine as KilnEngine).setMood(won ? DAWN : HOME); vfx.setMood(won ? DAWN : HOME); } }); /* after the caller has built the scenery, which brings the biome's own light */ return world;
    },
    exit() { world = null; leaving = null; scene.show(false); h.root.classList.remove('in-hub'); root.classList.remove('on'); dark.classList.remove('on'); for (const e of [talkEl, panelEl, printEl]) e.classList.remove('on'); beats = []; panel = null; items = []; card = false; near = at = null; },
    input(i) {
      if (!world) return; const go = i.interact && !busy() && near;
      if (busy()) { if ((i.attack || i.interact || i.dash) && !used) { if (beats.length) advance(); else if (card) hideCard(); } i.mx = i.mz = 0; i.attack = i.attackHeld = i.special = i.specialHeld = i.ember = i.dash = false; } if (used) i.attack = i.special = i.ember = i.dash = false; /* the press that closed a panel is not also a dash */ i.interact = false; if (go && !used) use(go); used = false;
    },
    nav(n) {
      if (!world) return false; if (leaving) return true; if (busy()) used = true;
      if (card) { if (n === 'confirm' || n === 'back' || n === 'pause') hideCard(); return true; }
      if (beats.length) { if (n === 'confirm') advance(); else if (n === 'back' || n === 'pause') { shown = 1e4; beat = beats.length - 1; type(); advance(); } return true; }
      if (panel) { if (n === 'up' || n === 'down') select((sel + (n === 'up' ? -1 : 1) + items.length) % items.length); else if (n === 'left' || n === 'right') items[sel]?.adjust?.(n === 'left' ? -1 : 1); else if (n === 'confirm') press(sel); else close(); return true; }
      if (n === 'confirm' && near) { used = true; use(near); return true; } return false;
    },
    onEvent(e) {
      if (!world) return; const pip = scene.people.pip;
      if (e.e === 'propBreak') { smashed++; pip.jump(); if (smashed === 1 || smashed % 3 === 0) shout(PIP_SMASH[barks++ % PIP_SMASH.length]!); if (world.room.props.every(p => p.broken || p.def === 'brazier')) found('stock', 1.6); }
      else if (e.e === 'ignite') { if (world.room.props.every(p => p.def !== 'brazier' || p.lit)) found('lamps', 1.6); }
      else if (e.e === 'swing') {
        const dx = pip.x - e.x, dz = pip.z - e.z, d = Math.hypot(dx, dz) || 1, turn = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - e.facing), Math.cos(Math.atan2(dx, dz) - e.facing)));
        if (d < e.reach + 0.35 && (d < 0.8 || turn < e.arc / 2 + 0.2)) { knocks++; const over = knocks % 3 === 0; pip.knock(dx / d, dz / d, over); vfx.burst('chip', pip.x, 0.6, pip.z, { nx: dx / d, nz: dz / d, count: 6, scale: 0.7 }); engine.kick(dx / d, dz / d, 0.1); shout(PIP_HIT[Math.min(knocks, PIP_HIT.length) - 1]!); if (over) found('tea', 1.5); }
      }
    },
    update(dt, t) {
      if (!world) return; time += dt; const w = world, hero = w.hero; if (S() !== seen) { seen = S(); purse(); scene.dress(seen); } // the cloud's copy can arrive late
      if (leaving) { gone += dt; if (gone > 0.55) { const u = leaving; gone = -1e9; h.begin(u); } } else if (w.left) begin(setupRun(S(), h.seed()));
      if (beats.length) { shown += dt * CPS; type(); }
      if (welcome > 0 && !busy() && (welcome -= dt) <= 0) { scene.people.pip.jump(2.6); shout(PIP_HOME[cheers++]!); welcome = cheers < PIP_HOME.length ? 3.4 : 0; }
      // Who is close enough to talk to
      let best: StationId | null = null, bd = 1e9; if (!busy()) for (const s of STATIONS) { const px = s.id === 'pip' ? scene.people.pip.x + 0.9 : s.at.x, pz = s.id === 'pip' ? scene.people.pip.z : s.at.z, d = Math.hypot(px - hero.x, pz - hero.z) / s.at.r; if (d < 1 && d < bd) { bd = d; best = s.id; } }
      if (!busy()) { at = null; look(best); } ask.classList.toggle('on', !busy() && !!near && !(near === 'pip' && barkT > 0)); /* Pip shouts over Pip's own sign */ if (near) pin(askAt, near, 0.2);
      for (const m of marks) { const on = !busy() && near !== m.id && onScreen(m.id) && !!talk.waiting(m.id, S()); if (on !== m.on) { m.on = on; m.m.classList.toggle('on', on); } if (on) pin(m.w, m.id, 0.15); }
      if (barkT > 0) { barkT -= dt; pin(barkAt, 'pip', 0.35); if (barkT <= 0 || busy()) { barkT = 0; bark.classList.remove('on'); } }
      root.classList.toggle('busy', busy()); root.classList.toggle('near', !!near); if ((near || busy()) && newsPlay) { newsPlay.cancel(); newsPlay = null; }
      // Secrets that take patience, or a light
      const near0 = station('mender').at, moved = Math.hypot(hero.x - last.x, hero.z - last.z) > 0.002; last.x = hero.x; last.z = hero.z; stillT = !busy() && !moved && Math.hypot(hero.x - near0.x, hero.z - near0.z) < near0.r + 0.4 ? stillT + dt : 0; if (stillT > 20) { stillT = 0; found('still', 0.2); }
      const u = station('urn'); if (w.catchEmber(u.x, u.z, 0.85)) { scene.people.urn.glow = 1; if (!caught) { caught = true; found('urn', 1.8); } } else if (!hero.emberOut) caught = false;
      if (cardT > 0) cardT -= dt; if (cards.length && !card && cardT <= 0 && !busy() && (S().deaths + S().wins > 1 || !talk.waiting('mender', S()))) showCard(); // on the first visit the Mender comes first
      if (tell.length && !busy() && !near && !cards.length && (tellT -= dt) < 0) { const [a, b] = tell.shift()!; newsH.textContent = a; newsP.textContent = b; newsPlay = news.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], 4200); tellT = 4.6; }
      const v = beats.length && shown < said.textContent!.length + unsaid.textContent!.length ? 0.45 + 0.55 * Math.abs(Math.sin(t * 13) * Math.sin(t * 7.3 + 1)) : 0, who = beats.length ? beats[beat]![0] : null; scene.people.pip.stay = busy() && at === 'pip';
      scene.update({ hx: hero.x, hz: hero.z, dt, t, voice: v }, who === 'white' ? 'mender' : who);
    },
    focus(far) {
      if (!at || !(beats.length || panel)) return null; const upright = innerHeight > innerWidth, zoom = (at === 'cones' ? 0.52 : at === 'pip' ? 0.4 : 0.46) * (upright ? Math.min(far, 1.45) : 1), cam = engine.camera, half = 19 * zoom * Math.tan(cam.fov * Math.PI / 360), s = station(at), pip = scene.people.pip, k = Math.SQRT1_2;
      const both = world?.hero ?? pip; let x = at === 'pip' ? (pip.x + both.x) / 2 : s.x + Math.sin(s.facing) * (at === 'urn' ? 0 : 0.7), z = at === 'pip' ? (pip.z + both.z) / 2 : s.z + Math.cos(s.facing) * (at === 'urn' ? 0 : 0.7); if (panel && !upright) { const d = 0.48 * half * cam.aspect; x += d * k; z -= d * k; }
      const down = (upright && panel ? 0.62 : beats.length ? 0.24 : 0) * half / 0.766; return { x: x + down * k, z: z + down * k, zoom };
    },
  };
}
