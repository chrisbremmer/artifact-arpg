// Everything drawn over the canvas: title, HUD, offer, pause, death. Screens own the pointer; the HUD never does.
import { ENEMIES } from '../sim/enemies/index.ts';
import { BOONS } from '../sim/boons/index.ts';
import type { BoonOffer, GlazeId, Rarity, SimEvent, WorldView } from '../sim/types.ts';
import type { BenchView, MetaView, Settings, Ui, UiHost } from './contracts.ts';
import { BOSS_CSS, BOSS_FALL, BOSS_LINE, createBossBar } from './boss.ts';
import { TEACH_CSS, createTeach } from './teach.ts';
import { createFloaters } from './floaters.ts';
import { actionGlyph, boonParts, glyph, paint, svg, UI_ICON } from './icons.ts';
import { createKiln, type Fired, type Lamp } from './kiln.ts';
import type { Device } from '../core/input.ts';
import { isSmall, PHONE_CSS, phoneScale } from './phone.ts';
import { createPlate } from './plate.ts';
import { crack, type Pt, rand, seam, type Seg, toPath } from './seam.ts';
import { CSS, FONTS } from './style.ts';
import { breakLine, paintWord, WORDMARK, wordSeam } from './wordmark.ts';

type Screen = 'title' | 'play' | 'pause' | 'offer' | 'dead';
interface Item { el: HTMLElement; act?: () => void; adjust?: (d: 1 | -1) => void }
const SLOT_NAME: Record<BoonOffer['slot'], string> = { attack: 'Attack', special: 'Special', ember: 'Ember', dash: 'Dash', passive: 'Always on' };
const RARITY: Record<Rarity, string> = { raw: 'Raw', glazed: 'Glazed', gilded: 'Gilded' };
const PLACE = { breakage: 'The Breakage', glazeworks: 'The Glazeworks', longkiln: 'The Long Kiln' };
const NTH = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];
const MENDER = ['Hold still. This part stings.', 'I found most of you. The rest I made up.', 'That was a good pot. It still is.', 'More gold. You have expensive habits.', 'You break well. Try to do it further down.', 'Let me see. Yes. I can work with this.'];

function h(tag: string, cls = '', text = '', ...kids: (Node | string)[]): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; e.append(...kids); return e; }
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** A gold line that wanders like a crack. Drawn in by animating the dash. */
function goldLine(w: number, hgt: number, seed: number, width = 1.6, cls = ''): { el: SVGSVGElement; path: SVGPathElement; pts: Pt[] } {
  const el = svg([], cls, `0 0 ${w} ${hgt}`), pts = crack([[2, hgt * 0.55], [w * 0.3, hgt * 0.42], [w * 0.68, hgt * 0.6], [w - 2, hgt * 0.45]], seed, 0.07, 3), path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', toPath(pts)); path.setAttribute('class', 'kh-line'); path.setAttribute('stroke-width', '' + width); path.setAttribute('pathLength', '100'); el.setAttribute('preserveAspectRatio', 'none'); el.append(path);
  return { el, path, pts };
}

export function createUi(root: HTMLElement, host: UiHost): Ui {
  if (!document.getElementById('kh-css')) {
    const s = h('style', '', CSS + BOSS_CSS + TEACH_CSS + PHONE_CSS); s.id = 'kh-css';
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS; document.head.append(s, l);
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const kh = h('div', 'kh' + (still ? ' still' : '') + (document.fullscreenEnabled ? '' : ' nofs')); root.append(kh);
  const kiln = createKiln(), out: Lamp = { x: 0, y: 0, z: 0.9 };
  let screen: Screen | '' = '', u = 1, dpr = 1, settingsOpen = false, started = false, openedAt = 0, closing = false;
  let items: Item[] = [], sel = -1, device: Device = 'keyboard', usedMouse = false;
  let offers: BoonOffer[] = [], meta: MetaView = { deaths: 0, bestRoom: 0, line: null }, world: WorldView | null = null;
  const lamp = { x: innerWidth * 0.4, y: innerHeight * 0.3, tx: innerWidth * 0.4, ty: innerHeight * 0.3 };
  const known = new Map<string, { name: string; glaze: GlazeId; slot: BoonOffer['slot']; text: string }>();

  // ---------- HUD ----------
  const hud = h('div', 'kh-hud'), floats = createFloaters(hud, host, still), plate = createPlate(kiln, still);
  const hpEl = h('div', 'kh-hp'), ember = h('div', 'kh-ember'), boonsEl = h('div', 'kh-boons'), grogN = h('span', '', '0'), roomH = h('h2'), tally = h('div', 'kh-tally'), roomP = h('p'), fps = h('div', 'kh-fps');
  ember.append(svg(UI_ICON.flame, 'home'), svg(UI_ICON.flame, 'gone'));
  hud.append(h('div', 'kh-shade'), h('div', 'kh-shade tr'), h('div', 'kh-shade br'), plate.el, ember, hpEl, boonsEl, h('div', 'kh-grog', '', svg(UI_ICON.grog), grogN), h('div', 'kh-room', '', roomH, tally, roomP));
  const banner = h('div', 'kh-banner'), bannerH = h('h2'), bannerP = h('p'), bannerLine = goldLine(460, 22, 9); banner.append(bannerH, bannerLine.el, bannerP); hud.append(banner); const bossBar = createBossBar(hud), teach = createTeach(hud, id => host.knows(id), id => host.learn(id));
  const seen = { hp: -1, max: -1, grog: -1, room: -1, wave: -1, waves: -1, out: false, boons: '', phase: '', cleared: false };

  // ---------- Screens ----------
  const title = h('div', 'kh-screen kh-title'), pause = h('div', 'kh-screen kh-pause'), offer = h('div', 'kh-screen kh-offer'), dead = h('div', 'kh-screen kh-dead'), load = h('div', 'kh-load');
  const mark = h('div', 'kh-mark'), markCv = document.createElement('canvas'), markCx = markCv.getContext('2d')!, label = h('div', 'kh-label'); mark.append(markCv); mark.setAttribute('role', 'img'); mark.setAttribute('aria-label', 'Kilnheart');
  const btn = (cls: string, text: string, seed: number) => { const b = h('button', cls, text), r = goldLine(120, 6, seed, 1.6, 'rule'); (b as HTMLButtonElement).type = 'button'; b.append(r.el); return b; };
  const press = h('div', 'kh-press'), bSet = btn('', 'Settings', 3), bFull = btn('fs', 'Fullscreen', 4);
  const pressKey = h('span', 'pk', 'Press any key or click'), padPress = h('span', 'pp', 'Press', actionGlyph('dash'), 'to begin'); press.append(pressKey, padPress);
  const keys = h('div', 'kh-keys'); for (const [a, t] of [['move', 'Move'], ['attack', 'Attack'], ['special', 'Special'], ['ember', 'Ember'], ['dash', 'Dash']] as const) keys.append(h('span', '', '', actionGlyph(a), t));
  title.append(mark, label, press, keys, h('div', 'kh-corner', '', bSet, bFull));
  const only = (e: HTMLElement) => { e.classList.add('kb-only'); return e; };
  const tilesEl = h('div', 'kh-tiles'), hint = h('div', 'kh-hint'), offerHead = h('header', '', '', h('h1', '', 'Choose a glaze'), h('p', '', 'It will change how you fight. It does not wash off.'));
  hint.append(h('span', 'h-num', '', glyph('1', 'ls'), only(glyph('2', 'ls')), only(glyph('3', 'ls')), 'Choose'), h('span', 'h-go', '', glyph('Enter', 'd'), 'Take it')); offer.append(offerHead, tilesEl, hint);
  const wallCv = document.createElement('canvas'), wallCx = wallCv.getContext('2d')!, last = h('div', 'kh-last'); dead.append(wallCv, last);
  const loadLine = goldLine(520, 60, 21, 2.4), loadBed = goldLine(520, 60, 21, 1.2), loadP = h('p'); loadBed.path.style.stroke = 'rgba(232,223,208,.2)'; loadLine.el.prepend(loadBed.path); load.append(loadLine.el, loadP);
  loadLine.path.style.strokeDasharray = '100'; loadLine.path.style.strokeDashoffset = '100'; loadLine.path.style.transition = 'stroke-dashoffset .4s ease-out';
  const benchEl = h('div', 'kh-bench'); benchEl.setAttribute('role', 'status');
  kh.append(hud, fps, benchEl, dead, offer, title, pause, load);
  const screens: Record<string, HTMLElement> = { title, pause, offer, dead };

  // ---------- Selection, shared by mouse, keys and pad ----------
  const select = (i: number, quiet = false) => {
    if (i === sel) return;
    items[sel]?.el.classList.remove('sel'); sel = i; const it = items[i]; if (!it) return;
    it.el.classList.add('sel'); if (it.el !== title) it.el.focus({ preventScroll: true });
    if (!quiet) host.sound('hover');
    if (screen === 'offer' && !usedMouse) aimAt(it.el);
  };
  const setItems = (list: Item[], first: number) => { for (const i of items) i.el.classList.remove('sel'); items = list; sel = -1; select(first, true); };
  const wire = (it: Item): Item => {
    it.el.addEventListener('pointerenter', () => { const i = items.indexOf(it); if (i >= 0 && !closing) select(i); });
    it.el.addEventListener('focus', () => { const i = items.indexOf(it); if (i >= 0) select(i, true); });
    if (it.act) it.el.addEventListener('click', e => { e.stopPropagation(); if (items.includes(it)) it.act!(); });
    return it;
  };
  const aimAt = (el: HTMLElement) => { const r = el.getBoundingClientRect(), o = kh.getBoundingClientRect(); lamp.tx = r.left - o.left + r.width * 0.3; lamp.ty = r.top - o.top + r.height * 0.2; };
  kh.addEventListener('pointermove', e => { usedMouse = true; const o = kh.getBoundingClientRect(); lamp.tx = e.clientX - o.left; lamp.ty = e.clientY - o.top; });

  // ---------- Title ----------
  const begin = () => { if (screen !== 'title' || started || settingsOpen) return; started = true; host.sound('start'); host.start(); };
  title.addEventListener('click', begin);
  const titleItems: Item[] = [{ el: title, act: begin }, wire({ el: bSet, act: () => { host.sound('open'); openSettings(true); } }), wire({ el: bFull, act: () => { host.sound('select'); host.fullscreen(); } })];
  let word: Fired | null = null, wordKey = '';
  const line = breakLine();
  function fireWord(): void {
    const w = Math.min(kh.clientWidth * 0.62, u * 620), k = w / WORDMARK.w * dpr, key = k.toFixed(3); if (key === wordKey) return; wordKey = key; word?.free();
    word = kiln.fire({ kind: 'letters', w: WORDMARK.w * k, h: WORDMARK.h * k, scale: k, foot: 9, seed: 2, mask: c => { c.fillStyle = c.strokeStyle = '#fff'; paintWord(c, k, line); }, segs: wordSeam(k, line) });
    markCv.width = word.w; markCv.height = word.h; markCv.style.width = word.w / dpr + 'px'; lit = -1;
  }
  function fillLabel(): void {
    label.textContent = '';
    const n = meta.deaths, a = n ? 'Hollow figure. Stoneware, fire, gold.' : 'Hollow figure. Stoneware, fire.', b = n ? `Mended ${n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'}.${meta.bestRoom ? ` Got as far as room ${meta.bestRoom}.` : ''}` : 'Not broken yet.';
    label.append(h('div', '', a), h('i', '', meta.resume ? `Room ${meta.resume} is waiting.` : b));
  }

  // ---------- Pause and settings ----------
  const apply = (p: Partial<Settings>) => { host.applySettings({ ...host.settings, ...p }); fps.classList.toggle('on', host.settings.showFps); };
  let sync: (() => void)[] = [];
  function row(name: string, body: HTMLElement, o: { act?: () => void; adjust?: (d: 1 | -1) => void }): Item { const el = h('div', 'kh-row', '', h('span', '', name), body); el.tabIndex = -1; return wire({ el, ...o }); }
  function pick<T>(name: string, opts: [T, string][], get: () => T, set: (v: T) => void): Item {
    const body = h('div', 'kh-pick'), ems = opts.map(([v, t]) => { const e = h('em', '', t); e.addEventListener('click', ev => { ev.stopPropagation(); go(v); }); body.append(e); return e; });
    const go = (v: T) => { if (v === get()) return; set(v); host.sound('select'); show(); }, show = () => ems.forEach((e, i) => e.classList.toggle('is', opts[i][0] === get()));
    const step = (d: number, wrap: boolean) => { const i = opts.findIndex(q => q[0] === get()) + d; go(opts[wrap ? (i + opts.length) % opts.length : Math.max(0, Math.min(opts.length - 1, i))][0]); };
    sync.push(show); return row(name, body, { act: () => step(1, true), adjust: d => step(d, false) });
  }
  function slide(name: string, get: () => number, set: (v: number) => void, seed: number): Item {
    const W = 240, l = goldLine(W, 30, seed, 3.2), bed = goldLine(W, 30, seed, 1.5), knob = document.createElementNS('http://www.w3.org/2000/svg', 'path'), num = h('b'), body = h('div', 'kh-slide', '', l.el, num);
    bed.path.style.stroke = 'rgba(232,223,208,.34)'; l.el.prepend(bed.path); l.path.style.strokeDasharray = '100'; knob.setAttribute('d', 'M0-8L6 0L0 8L-6 0Z'); knob.setAttribute('fill', '#ffe3a0'); l.el.append(knob);
    // arc length along the crack, so the gold ends exactly under the bead
    const acc = [0]; for (let i = 1; i < l.pts.length; i++) acc.push(acc[i - 1] + Math.hypot(l.pts[i][0] - l.pts[i - 1][0], l.pts[i][1] - l.pts[i - 1][1]));
    const show = () => {
      const v = Math.max(0, Math.min(1, get())), x = 2 + v * (W - 4); let i = 1; while (i < l.pts.length - 1 && l.pts[i][0] < x) i++;
      const [ax, ay] = l.pts[i - 1], [bx, by] = l.pts[i], t = (x - ax) / (bx - ax || 1);
      l.path.style.strokeDashoffset = '' + (100 - (acc[i - 1] + (acc[i] - acc[i - 1]) * t) / acc[acc.length - 1] * 100); l.path.style.opacity = v > 0.005 ? '1' : '0'; knob.setAttribute('transform', `translate(${x.toFixed(1)} ${(ay + (by - ay) * t).toFixed(1)})`); num.textContent = '' + Math.round(v * 100);
    };
    const put = (v: number) => { set(Math.round(Math.max(0, Math.min(1, v)) * 100) / 100); show(); };
    const drag = (e: PointerEvent) => { const r = l.el.getBoundingClientRect(); put((e.clientX - r.left) / r.width); };
    l.el.addEventListener('pointerdown', e => { l.el.setPointerCapture(e.pointerId); drag(e); }); l.el.addEventListener('pointermove', e => { if (l.el.hasPointerCapture(e.pointerId)) drag(e); }); l.el.addEventListener('pointerup', () => host.sound('select'));
    sync.push(show); return row(name, body, { adjust: d => { put(get() + d * 0.1); host.sound('hover'); } });
  }
  const S = () => host.settings, onOff: [boolean, string][] = [[true, 'On'], [false, 'Off']];
  const rows: Item[] = [
    pick<Settings['quality']>('Quality', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], () => S().quality, quality => apply({ quality })),
    slide('Volume', () => S().master, master => apply({ master }), 31), slide('Music', () => S().music, music => apply({ music }), 32), slide('Effects', () => S().sfx, sfx => apply({ sfx }), 33), slide('Screen shake', () => S().shake, shake => apply({ shake }), 34),
    pick('Damage numbers', onOff, () => S().damageNumbers, damageNumbers => apply({ damageNumbers })), pick('Show FPS', onOff, () => S().showFps, showFps => apply({ showFps })), ...(matchMedia('(pointer: coarse)').matches ? [pick('Send speed report', onOff, () => S().shareSpeed, shareSpeed => apply({ shareSpeed }))] : []),
  ];
  const rowsEl = h('div', 'kh-rows', '', ...rows.map(r => r.el)), pauseH = h('h1'), mine = h('div', 'kh-mine');
  const act = (text: string, seed: number, f: () => void, cls = '') => { const el = btn('kh-act ' + cls, text, seed); el.style.width = 'max-content'; return wire({ el, act: f }); };
  let sure = 0;
  const aBack = act('Back', 11, () => back()), aGo = act('Resume', 12, () => { host.sound('back'); host.resume(); }), aFull = act('Fullscreen', 13, () => { host.sound('select'); host.fullscreen(); }, 'fs'), aBench = act('Test performance', 15, () => { host.sound('start'); host.benchmark(); });
  const aOver = act('Give up this run', 14, () => { if (performance.now() - sure < 4000) { sure = 0; host.sound('select'); host.restart(); } else { sure = performance.now(); aOver.el.firstChild!.textContent = device === 'touch' ? 'Sure? Tap again' : 'Sure? Press again'; host.sound('hover'); } });
  pause.append(h('div', 'kh-panel', '', pauseH, aGo.el, rowsEl, aFull.el, aBench.el, aOver.el, aBack.el), mine);
  function openSettings(fromTitle: boolean): void {
    settingsOpen = fromTitle; title.classList.toggle('under', fromTitle); pauseH.textContent = fromTitle ? 'Settings' : 'Paused'; sure = 0; aOver.el.firstChild!.textContent = 'Give up this run';
    aGo.el.style.display = aOver.el.style.display = fromTitle ? 'none' : ''; aBack.el.style.display = aBench.el.style.display = fromTitle ? '' : 'none'; if (kh.classList.contains('in-hub')) aOver.el.style.display = 'none'; mine.textContent = '';
    for (const f of sync) f();
    if (!fromTitle && world?.hero.boons.length) {
      const ul = h('ul'); mine.append(h('h2', '', 'Your glazes'), ul);
      for (const b of world.hero.boons.slice(-7)) { const d = info(b.id); ul.append(h('li', '', '', chip(b.id, b.rarity, b.level, 50), h('div', '', '', h('h3', '', d.name), h('p', '', BOONS[b.id]?.text(b.level) ?? d.text)))); }
    }
    pause.classList.add('on'); setItems(fromTitle ? [...rows, aFull, aBench, aBack] : [aGo, ...rows, aFull, ...(aOver.el.style.display ? [] : [aOver])], 0); openedAt = performance.now();
  }
  function back(): void { host.sound('back'); if (settingsOpen) { settingsOpen = false; title.classList.remove('under'); pause.classList.remove('on'); setItems(titleItems, 0); } else if (screen === 'pause') host.resume(); }

  // ---------- Glaze chips and offer tiles ----------
  function info(id: string) { const b = BOONS[id]; return b ? { name: b.name, glaze: b.glaze, slot: b.slot, text: '' } : known.get(id) ?? { name: id, glaze: 'ash' as GlazeId, slot: 'passive' as const, text: '' }; }
  const carve = (c: CanvasRenderingContext2D, slot: BoonOffer['slot'], glaze: GlazeId, x: number, y: number, s: number) => {
    const p = boonParts(slot, glaze); c.fillStyle = c.strokeStyle = '#fff'; paint(c, p.base, x, y, s); c.globalCompositeOperation = 'destination-out'; paint(c, p.verb, x, y, s, 3.4); c.globalCompositeOperation = 'source-over'; paint(c, p.verb, x, y, s);
  };
  function chip(id: string, rarity: Rarity, level: number, size: number): HTMLElement {
    const d = info(id), s = Math.round(size * u * dpr), cv = document.createElement('canvas'), el = h('div', 'kh-chip'); cv.width = cv.height = s; el.append(cv);
    const f = kiln.fire({ kind: 'chip', w: s, h: s, scale: s / 42, glaze: d.glaze, rarity, seed: id.length * 7 + id.charCodeAt(0), mask: c => carve(c, d.slot, d.glaze, s * 0.2, s * 0.2, s * 0.6) });
    f.draw(cv.getContext('2d')!, { x: -0.5, y: 0.8, z: 0.8 }); f.free(); if (level > 1) el.append(h('b', '', '' + level)); if (size !== 42) el.style.width = el.style.height = `calc(var(--u)*${size})`;
    return el;
  }
  interface TileView { it: Item; cv: HTMLCanvasElement; cx: CanvasRenderingContext2D; f: Fired; x: number; y: number; half: number; gain: number }
  let tiles: TileView[] = [];
  function fireTile(o: BoonOffer, i: number): Fired {
    const k = u * dpr, W = 300 * k, H = 525 * k, r = rand(i * 31 + o.id.charCodeAt(0) + 5);
    return kiln.fire({ kind: 'tile', w: W, h: H, scale: k, glaze: o.glaze, rarity: o.rarity, seed: o.id.length * 3 + o.id.charCodeAt(1) + i, foot: 0.455, mask: c => carve(c, o.slot, o.glaze, W * 0.27, H * 0.125, W * 0.47),
      segs: o.rarity === 'gilded' ? [...seam([[W * (0.62 + r() * 0.06), -4 * k], [W * 0.72, H * 0.05], [W * 0.87, H * 0.09], [W + 4 * k, H * (0.2 + r() * 0.05)]], i + 4, { width: 3.6 * k, branches: 3, depth: 3, reach: 0.3, taper: 0.7 }), ...seam([[-4 * k, H * 0.885], [W * 0.1, H * 0.93], [W * 0.17, H + 4 * k]], i + 9, { width: 3 * k, branches: 1, depth: 3, reach: 0.3, taper: 0.7 })] : [] });
  }
  function buildOffer(): void {
    for (const t of tiles) t.f.free();
    tilesEl.textContent = '';
    tiles = offers.map((o, i) => {
      const cv = document.createElement('canvas'), f = fireTile(o, i), el = h('button', 'kh-tile'), rare = h('em', o.rarity, RARITY[o.rarity]); (el as HTMLButtonElement).type = 'button'; cv.width = f.w; cv.height = f.h;
      const ink = h('div', 'ink', '', h('h2', '', o.name), h('div', 'slot', '', ...(o.slot === 'passive' ? [] : [actionGlyph(o.slot)]), SLOT_NAME[o.slot], rare), h('p', '', o.text));
      if (o.replaces) ink.append(h('div', 'old', `Replaces ${BOONS[o.replaces]?.name ?? o.replaces}`));
      el.append(cv, ink); tilesEl.append(el);
      return { it: wire({ el, act: () => choose(i) }), cv, cx: cv.getContext('2d')!, f, x: 0, y: 0, half: 1, gain: 1.2 };
    });
    measureTiles();
  }
  function measureTiles(): void { const o = kh.getBoundingClientRect(); for (const t of tiles) { const r = (t.it.el as HTMLElement).getBoundingClientRect(); t.x = r.left - o.left + r.width / 2; t.y = r.top - o.top + r.height / 2; t.half = r.height / 2; } lit = -1; }
  // Someone still swinging when the cards arrive must not pick one: cards wake after a beat, and only once the clicking stops.
  let unlockAt = 0;
  const early = (e: Event) => { if (e instanceof KeyboardEvent && (e.repeat || !/^(Enter|Space|KeyJ|KeyK|Digit[1-3])$/.test(e.code))) return; const t = performance.now(); if (screen === 'offer' && t < unlockAt) unlockAt = Math.max(unlockAt, t + 350); };
  window.addEventListener('pointerdown', early, true); window.addEventListener('keydown', early, true);
  function choose(i: number): void {
    if (screen !== 'offer' || closing || !offers[i] || performance.now() < unlockAt) return;
    closing = true; host.sound('boon'); select(i, true);
    if (!still) tiles.forEach((t, j) => {
      const d = j - i, ease = 'cubic-bezier(.5,0,.9,.4)';
      if (d) t.it.el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${d * 26}px,${90 * u}px) rotate(${d * 5}deg)`, opacity: 0 }], { duration: 330, delay: Math.abs(d) * 30, easing: ease, fill: 'forwards' });
      else t.it.el.animate([{ transform: 'translateY(-11px) scale(1.025)', opacity: 1, easing: 'cubic-bezier(.16,1,.3,1)' }, { transform: 'translateY(-20px) scale(1.07)', opacity: 1, offset: 0.5, easing: ease }, { transform: `translate(${(230 * u - t.x) * 0.5}px,${120 * u}px) scale(.5)`, opacity: 0 }], { duration: 560, fill: 'forwards' });
    });
    host.pickBoon(i);
  }

  // ---------- Death ----------
  let wall: Fired | null = null, wallT = 0, poured = false;
  /** A won run: one whole pot, drawn in all its mends. Its outline first, then the seams across it. s is half its height. */
  function whole(cx: number, cy: number, s: number, k: number): Seg[] {
    const half: Pt[] = [[0.3, -1], [0.34, -0.93], [0.22, -0.8], [0.24, -0.62], [0.5, -0.4], [0.7, -0.12], [0.72, 0.16], [0.58, 0.5], [0.36, 0.8], [0.3, 0.92], [0.36, 1]], at = ([x, y]: Pt): Pt => [cx + x * s, cy + y * s];
    const rim = [...half.map(([x, y]): Pt => [-x, y]).reverse(), ...half, [-0.36, 1] as Pt].map(at), out = seam(rim, 5, { width: 4.4 * k, rough: 0.035, depth: 2, branches: 0, taper: 0.7 });
    const across: Pt[][] = [[[-0.24, -0.66], [0.1, -0.5], [0.52, -0.38]], [[-0.69, -0.16], [-0.3, -0.22], [0.1, -0.5]], [[-0.3, -0.22], [-0.12, 0.2], [0.3, 0.1], [0.72, 0.14]], [[-0.12, 0.2], [-0.3, 0.52], [-0.52, 0.6]], [[0.3, 0.1], [0.24, 0.5], [0.4, 0.74]], [[-0.3, 0.52], [0, 0.72], [0.24, 0.5]]];
    across.forEach((l, i) => { for (const q of seam(l.map(at), 31 + i * 7, { width: 2.6 * k, rough: 0.1, depth: 3, branches: 2, reach: 0.1, taper: 0.7 })) { q.s0 = 0.3 + i * 0.09 + q.s0 * 0.2; q.s1 = 0.3 + i * 0.09 + q.s1 * 0.2; out.push(q); } });
    for (const q of out) if (q.s0 > 1) q.s0 = q.s1 = 1; return out;
  }
  function fireWall(): void {
    wall?.free(); const W = kh.clientWidth, H = kh.clientHeight, q = Math.min(dpr, 1600 / W), w = W * q, hh = H * q, k = u * q, n = Math.min(6, Math.max(0, meta.deaths - 1)), r = rand(77);
    // the seams you already have, thin and quiet, then the new one
    const over = last.offsetTop, tall = Math.max(26, Math.min(H * 0.095, over / 2 - 14)); // upright, the pot stands on the words
    const won = !!meta.gains?.won, segs = won ? whole(w * (w > hh ? 0.735 : 0.5), w > hh ? hh * 0.53 : (over - 14 - tall) * q, w > hh ? hh * 0.36 : tall * q, k) : seam([[w * 0.8, -6], [w * 0.665, hh * 0.3], [w * 0.735, hh * 0.56], [w * 0.62, hh * 0.8], [w * 0.66, hh + 6]], meta.deaths + 40, { width: 4.6 * k, depth: 4, rough: 0.13, branches: 7, reach: 0.24, taper: 0.6 });
    if (!won) for (let i = 0; i < n; i++) {
      const x = 0.5 + ((i * 0.618 + 0.32) % 1) * 0.52, y = r();
      for (const s of seam(i % 2 ? [[w * x, -6], [w * (x - 0.05 + y * 0.1), hh * 0.5], [w * (x + 0.1 - y * 0.25), hh + 6]] : [[w + 6, hh * y], [w * 0.76, hh * (y * 0.7 + 0.12)], [w * (0.5 - y * 0.1), hh * (0.2 + y * 0.6)]], i * 17 + 3, { width: 1.7 * k, depth: 4, branches: 3, reach: 0.14 })) { s.s0 = s.s1 = 0; segs.push(s); }
    }
    wall = kiln.fire({ kind: 'wall', w, h: hh, scale: k, seed: 8, segs }); wallCv.width = wall.w; wallCv.height = wall.h; lit = -1;
  }
  const mend = () => { if (screen !== 'dead' || closing || performance.now() - openedAt < 900) return; closing = true; host.sound('select'); host.restart(); };
  const bMend = btn('kh-mend', 'Be mended', 6), mendItem = wire({ el: bMend, act: mend }); bMend.querySelector('svg')!.remove(); bMend.append(glyph('Enter', 'd'));
  function buildDead(): void {
    const l = meta.line ?? { who: 'The Mender', text: MENDER[meta.deaths % MENDER.length] }, dl = h('dl'), w = world;
    const stat = (v: string, t: string) => dl.append(h('div', '', '', h('dt', '', t), h('dd', '', v)));
    if (w) { stat('' + (w.room.index + 1), 'Room'); stat('' + w.kills, w.kills === 1 ? 'Pot broken' : 'Pots broken'); stat(clock(w.runTime), 'Time'); }
    if (meta.gains) stat('+' + meta.gains.leaf, 'Gold leaf'); if (!meta.gains?.won) stat('' + Math.max(1, meta.deaths), meta.deaths > 1 ? 'Gold seams' : 'Gold seam');
    bMend.firstChild!.textContent = meta.gains?.won ? 'Walk home' : 'Be mended';
    const won = !!meta.gains?.won, worn = h('div', 'worn'); dead.classList.toggle('won', won); if (won && w) for (const b of w.hero.boons) worn.append(chip(b.id, b.rarity, b.level, 34));
    last.textContent = ''; if (won) last.append(h('h1', '', 'Fired whole')); const q = h('blockquote', '', l.text), c = h('cite', '', l.who), news = h('p', 'news', meta.gains?.news.join('. ') ?? ''); last.append(q, c, dl, ...(worn.childElementCount ? [worn] : []), ...(news.textContent ? [news] : []), bMend);
    [q, c, dl, bMend].forEach((e, i) => e.animate([{ opacity: 0, transform: still ? 'none' : `translateY(${10 * u}px)` }, { opacity: 1, transform: 'none' }], { duration: 700, delay: [1100, 1500, 2100, 2700][i] * (still ? 0.3 : 1), easing: 'ease-out', fill: 'backwards' }));
    wallT = 0; poured = false;
  }

  // ---------- Banners ----------
  let bannerAnim: Animation | null = null;
  function say(head: string, sub: string, hold = 1500, low = false): void {
    banner.classList.toggle('low', low);
    bannerH.textContent = head; bannerP.textContent = sub; bannerAnim?.cancel(); const T = 420 + hold + 500;
    bannerAnim = banner.animate([{ opacity: 0, transform: still ? 'none' : `translateY(${8 * u}px)` }, { opacity: 1, transform: 'none', offset: 300 / T, easing: 'linear' }, { opacity: 1, offset: (420 + hold) / T, easing: 'ease-in' }, { opacity: 0, transform: 'none' }], { duration: T, easing: 'ease-out' });
    bannerLine.path.style.strokeDasharray = '100'; if (!still) bannerLine.path.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: 650, easing: 'cubic-bezier(.3,0,.2,1)' });
  }

  // ---------- Relighting. Runs only while a fired surface is on screen. ----------
  let lit = -1, raf = 0, prev = 0, openT = 0;
  const px = (f: Fired, w: number) => (w / 2) / Math.min(f.w / f.h, 1.6);           // css pixels per lamp unit
  function tick(now: number): void {
    raf = 0; const dt = Math.min(0.05, (now - prev) / 1000 || 0.016); prev = now; openT += dt;
    const k = 1 - Math.exp(-dt * 7), dx = lamp.tx - lamp.x, dy = lamp.ty - lamp.y; lamp.x += dx * k; lamp.y += dy * k;
    const sway = still ? 0 : openT, lx = lamp.x + Math.sin(sway * 0.7) * 34 * u, ly = lamp.y + Math.cos(sway * 0.53) * 22 * u, key = Math.round(lx) * 4096 + Math.round(ly), moved = key !== lit; lit = key;
    if (screen === 'title' && word) {
      const w = word.w / dpr, H = word.h / dpr, s = px(word, w), rv = still ? 1 : Math.min(1, Math.max(0, (openT - 0.5) / 1.7)), top = kh.clientHeight - 196 * u - H;
      if (moved || rv < 1) { out.x = Math.max(-1.7, Math.min(1.2, (lx - 30 * u - w / 2) / s)); out.y = Math.max(-0.9, Math.min(1.1, -(ly - top - H / 2) / s)); out.z = 0.85; out.reveal = rv * rv * (3 - 2 * rv); out.crack = 1; out.hot = 1; out.open = 0.9; out.gain = 1.3; markCx.clearRect(0, 0, word.w, word.h); word.draw(markCx, out); }
    } else if (screen === 'offer' || closing && openT < 0.7 && tiles.length) {
      for (const t of tiles) { const g = items[sel] === t.it ? 1.38 : 1.12, d = g - t.gain; if (!moved && Math.abs(d) < 0.01) continue; t.gain += d * k; out.x = Math.max(-1.3, Math.min(1.3, (lx - t.x) / t.half)); out.y = Math.max(-1.1, Math.min(1.25, -(ly - t.y) / t.half)); out.z = 0.95; out.reveal = out.crack = 1; out.gain = t.gain; t.cx.clearRect(0, 0, t.f.w, t.f.h); t.f.draw(t.cx, out); }
    } else if (screen === 'dead' && wall) {
      wallT += dt; const c = still ? 1 : Math.min(1, Math.max(0, (wallT - 0.9) / 0.5)), g = still ? 1 : Math.min(1, Math.max(0, (wallT - 1.7) / 2.5));
      if (g > 0 && !poured) { poured = true; host.sound('mend'); }
      if (moved || g < 1) { const s = px(wall, kh.clientWidth), gx = (lx - kh.clientWidth / 2) / s, gy = -(ly - kh.clientHeight / 2) / s; out.x = 0.35 + gx * 0.35; out.y = 0.25 + gy * 0.35; out.z = 0.7; out.crack = c; out.reveal = 0.012 + 0.988 * (1 - (1 - g) * (1 - g)); out.hot = 1 - g * 0.6; out.open = 1; out.gain = 0.92; wall.draw(wallCx, out); }
    } else return;
    run();
  }
  const run = () => { if (!raf) raf = requestAnimationFrame(tick); };

  // ---------- Size ----------
  function resize(): void {
    const w = kh.clientWidth || innerWidth, H = kh.clientHeight || innerHeight, small = device === 'touch' && isSmall(w, H), nu = small ? phoneScale(w, H) : Math.max(0.84, Math.min(1.75, w / 1280, H / 720)), nd = Math.min(2, Math.max(1, devicePixelRatio || 1));
    kh.classList.toggle('phone', small);
    const same = nu === u && nd === dpr && wordKey; u = nu; dpr = nd; kh.style.setProperty('--u', u + 'px'); kh.style.setProperty('--t', Math.max(0.96, u) + 'px'); floats.scale(u);
    if (!same) { plate.size(u, dpr); seen.boons = ''; if (tiles.length && screen === 'offer') tiles.forEach((t, i) => { t.f.free(); t.f = fireTile(offers[i], i); t.cv.width = t.f.w; t.cv.height = t.f.h; }); }
    if (screen === 'title' || !wordKey) fireWord(); if (screen === 'dead') fireWall(); if (screen === 'offer') measureTiles();
    lit = -1;
  }
  function drawBench(v: BenchView): void {
    if (!v.rows) { if (benchEl.dataset.k !== v.status) { benchEl.dataset.k = v.status; benchEl.textContent = ''; benchEl.append(h('p', '', v.status), h('i')); } const t = `About ${v.left} seconds left. ${device === 'touch' ? 'Keep the screen on.' : 'Keep this window in front. Esc stops.'}`, l = benchEl.lastElementChild!; if (l.textContent !== t) l.textContent = t; return; }
    benchEl.dataset.k = ''; benchEl.textContent = ''; const t = h('table'), hd = h('tr'); for (const c of ['Frame time, ms', 'Typical', 'Slowest 5%', 'Slowest 1%']) hd.append(h('th', '', c)); t.append(hd);
    for (const r of v.rows) t.append(h('tr', '', '', h('td', '', r.name), h('td', '', r.p50.toFixed(1)), h('td', r.p95 > 17.5 ? 'bad' : '', r.p95.toFixed(1)), h('td', '', r.p99.toFixed(1))));
    const copy = h('button', '', 'Copy results'), close = h('button', '', 'Close'), text = h('textarea') as HTMLTextAreaElement; text.readOnly = true; text.value = v.copy ?? ''; text.setAttribute('aria-label', 'Results as text');
    copy.addEventListener('click', () => { navigator.clipboard.writeText(text.value).then(() => { copy.textContent = 'Copied'; }).catch(() => { text.select(); copy.textContent = 'Press Cmd+C to copy'; }); }); close.addEventListener('click', () => { benchEl.classList.remove('on'); host.sound('back'); });
    benchEl.append(h('p', '', v.status), t, h('i', '', v.note ?? ''), text, h('div', '', '', copy, close));
  }
  let rz = 0; new ResizeObserver(() => { clearTimeout(rz); rz = window.setTimeout(resize, 120); }).observe(kh); resize();

  // Keys that nav() has no word for: any key on the title, 1/2/3 on the offer.
  window.addEventListener('keydown', e => {
    if (kh.contains(document.activeElement) && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();   // nav('confirm') does the pressing, never the browser as well
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (settingsOpen && e.key === 'Escape') back();
    else if (screen === 'offer' && /^[123]$/.test(e.key)) choose(+e.key - 1);
    else if (screen === 'title' && !settingsOpen && !/^(Arrow|Tab|Escape|Shift|Control|Alt|Meta|CapsLock|F\d)/.test(e.key) && (sel <= 0 || !/^(Enter| )$/.test(e.key))) begin();
  });

  /** An arrow at the edge of the screen while the open door is out of view. */
  const way = h('div', 'kh-way', '', svg([['M20 6L54 32L20 58', 8]], '', '0 0 64 64')), wayAt = { x: 0, y: 0 }; hud.append(way);
  function pointWay(w: WorldView): boolean {
    const d = w.room.doors[0]; if (!d) return false; const dx = d.x - w.hero.x, dz = d.z - w.hero.z, sx = (dx - dz) * Math.SQRT1_2, sy = (dx + dz) * Math.SQRT1_2 * 0.77, W = kh.clientWidth, H = kh.clientHeight;
    host.project(d.x, 1, d.z, wayAt); if (sy < 6 && wayAt.x > 40 && wayAt.x < W - 40 && wayAt.y > 40 && wayAt.y < H - 40) return false;
    const l = Math.hypot(sx, sy) || 1, k = Math.min((W / 2 - 70 * u) / Math.abs(sx / l || 1e-6), (H / 2 - 80 * u) / Math.abs(sy / l || 1e-6)); way.style.transform = `translate(${(W / 2 + sx / l * k).toFixed(1)}px,${(H / 2 + sy / l * k).toFixed(1)}px) rotate(${Math.atan2(sy, sx).toFixed(3)}rad)`; return true;
  }
  function boonRow(w: WorldView): void {
    const most = kh.classList.contains('phone') && kh.clientHeight > kh.clientWidth ? 5 : 10; // two rows upright, clear of names and boss bars
    let key = most + '.'; for (const b of w.hero.boons) key += b.id + b.level + b.rarity; key += '.';
    if (key === seen.boons) return;
    const grew = seen.boons && key.length > seen.boons.length; seen.boons = key; boonsEl.textContent = '';
    const more = w.hero.boons.length - most; if (more > 0) boonsEl.append(h('span', 'more', `+${more}`)); // the rest are on the pause screen
    for (const b of w.hero.boons.slice(-most)) boonsEl.append(chip(b.id, b.rarity, b.level, 42));
    if (grew && !still) boonsEl.lastElementChild?.animate([{ transform: 'translateY(-30px) scale(1.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, delay: 260, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
  }

  return {
    show(s, data) {
      if (data?.meta) meta = data.meta; if (data?.world) world = data.world;
      if (data?.offers) { offers = data.offers; for (const o of offers) known.set(o.id, { name: o.name, glaze: o.glaze, slot: o.slot, text: o.text }); }
      const was = screen; screen = s; openedAt = performance.now(); openT = 0; settingsOpen = false; title.classList.remove('under'); started = false; closing = false;
      for (const k in screens) screens[k].classList.toggle('on', k === s);
      hud.classList.toggle('on', s === 'play' || s === 'pause' || s === 'offer'); fps.classList.toggle('on', host.settings.showFps);
      if (s === 'play') { if (kh.contains(document.activeElement)) (document.activeElement as HTMLElement).blur(); setItems([], -1); if (was !== 'pause' && was !== 'offer') { plate.reset(); seen.hp = -1; } if (was === 'offer') closing = true; }
      else { floats.clear(); teach.clear(); }
      if (s === 'title') { fillLabel(); fireWord(); setItems(titleItems, 0); if (!usedMouse) { lamp.tx = kh.clientWidth * 0.2; lamp.ty = kh.clientHeight * 0.42; } }
      if (s === 'pause') { host.sound('open'); openSettings(false); }
      if (s === 'offer') {
        unlockAt = openedAt + 700;
        host.sound('open'); buildOffer(); setItems(tiles.map(t => t.it), Math.min(1, tiles.length - 1));
        if (!still) { tiles.forEach((t, i) => t.it.el.animate([{ transform: `translateY(${150 * u}px) rotate(${(i - 1) * 3 + 1}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: 40 + i * 75, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' })); }
      }
      if (s !== 'play') kh.classList.remove('dawn'); // the light goes once the picture covers it, or it would follow the hero home
      if (s === 'dead') { buildDead(); fireWall(); if (meta.gains?.won) void document.fonts.ready.then(() => { if (screen === 'dead') fireWall(); }); /* the pot stands on the words, so it waits for their font */ setItems([mendItem], 0); lamp.tx = kh.clientWidth * 0.62; lamp.ty = kh.clientHeight * 0.4; }
      run();
    },
    update(w, dt) {
      world = w; const H = w.hero, hp = Math.max(0, Math.ceil(H.hp));
      if (hp !== seen.hp) {
        const drop = seen.hp - hp; hpEl.textContent = '' + hp; hpEl.classList.toggle('low', H.hp < H.maxHp * 0.3);
        if (seen.hp >= 0 && !still) hpEl.animate(drop > 0 ? [{ transform: `translate(${-4 * u}px,${3 * u}px) scale(1.16)`, color: '#ff9d6a' }, { transform: 'none' }] : [{ transform: 'scale(1.08)', color: '#ffd98a' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1.4,.4,1)' });
        seen.hp = hp;
      }
      plate.set(H.hp / H.maxHp, H.charge, H.dashes, H.maxDashes); plate.frame(dt);
      const o = H.emberOut > 0.5; if (o !== seen.out) { seen.out = o; ember.classList.toggle('out', o); }
      if (H.grog !== seen.grog) { grogN.textContent = '' + H.grog; if (seen.grog >= 0 && H.grog > seen.grog && !still) grogN.animate([{ transform: 'translateY(-4px)', color: '#ffd98a' }, { transform: 'none' }], 220); seen.grog = H.grog; }
      const R = w.room;
      if (R.index !== seen.room) { seen.room = R.index; roomH.textContent = 'Room ' + (R.index + 1); seen.wave = -1; }
      if (R.wave !== seen.wave || R.waves.length !== seen.waves || R.cleared !== seen.cleared) {
        seen.wave = R.wave; seen.waves = R.waves.length; seen.cleared = R.cleared; tally.textContent = '';
        for (let i = 0; i < R.waves.length; i++) tally.append(svg([[i % 2 ? 'M17 3L13 61' : 'M14 4L16 60', 7]], R.cleared || i < R.wave ? 'done' : i === R.wave ? 'now' : '', '0 0 30 64'));
      }
      way.classList.toggle('on', w.phase === 'exit' && pointWay(w));
      if (w.phase !== seen.phase) { seen.phase = w.phase; roomP.textContent = w.phase === 'exit' ? 'The door is open' : ''; }
      boonRow(w); if (screen === 'play') { floats.update(w, dt); bossBar.update(w, dt); teach.update(w, dt); }
    },
    onEvent(ev: SimEvent, w: WorldView) {
      if (screen === 'play') teach.onEvent(ev, w);
      if (ev.e === 'windup' && banner.classList.contains('low') && world?.room.boss === ev.def && bannerAnim?.playState === 'running') { banner.classList.remove('low'); bannerAnim.cancel(); } /* a warning outranks a name */
      if (ev.e === 'hit') { if (screen === 'play') floats.hit(ev); }
      else if (ev.e === 'denied') { if (ev.what === 'dash') plate.denyDash(); else if (!still) ember.animate([{ transform: 'none' }, { transform: `translateX(${-4 * u}px)` }, { transform: `translateX(${4 * u}px)` }, { transform: 'none' }], 200); }
      else if (ev.e === 'emberHome') { if (!still) ember.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.16,1,.3,1)' }); }
      else if (ev.e === 'won') kh.classList.add('dawn');
      else if (ev.e === 'room') { kh.classList.remove('dawn'); say(PLACE[w.room.biome], 'Room ' + (ev.index + 1), 1700); }
      else if (ev.e === 'wave') { if (ev.n > 1) say(ev.n >= ev.of ? 'Last wave' : `${NTH[ev.n - 1] ?? 'Next'} wave`, '', 900); }
      else if (ev.e === 'boss') { if (ev.stage === 'enter') say(ENEMIES[ev.def]!.boss ?? '', BOSS_LINE[ev.def] ?? '', 1900, true); }
      else if (ev.e === 'cleared') { const f = BOSS_FALL[world?.room.boss ?? '']; if (f) say(f[0], f[1], 2600); else say('All quiet', '', 1100); }
    },
    loading(p, text) { load.classList.toggle('on', p < 1); if (loadP.textContent !== text) loadP.textContent = text; loadLine.path.style.strokeDashoffset = '' + (100 - Math.max(0, Math.min(1, p)) * 100); },
    nav(dir) {
      usedMouse = false; if (closing) return;
      if (dir === 'back') { if (settingsOpen || screen === 'pause') back(); return; }
      const it = items[sel], n = items.length;
      if (dir === 'confirm') { if (screen === 'pause' && performance.now() - openedAt < 120) return; if (it?.act) it.act(); return; }
      if (!n) return;
      const flat = screen === 'offer' || screen === 'title' && !settingsOpen, d = dir === 'left' || dir === 'up' ? -1 : 1;
      if (!flat && (dir === 'left' || dir === 'right')) { it?.adjust?.(d); return; }
      select(Math.max(0, Math.min(n - 1, sel + d)));
    },
    setDevice(d) { if (d === device) return; device = d; kh.classList.toggle('pad', d === 'gamepad'); kh.classList.toggle('touch', d === 'touch'); teach.touch(d === 'touch'); pressKey.textContent = d === 'touch' ? 'Tap to begin' : 'Press any key or click'; resize(); },
    bench(v) { benchEl.classList.toggle('on', !!v); if (v) drawBench(v); },
    stats(s) { if (!host.settings.showFps) return; const t = performance.now(); if (t - statT < 250) return; statT = t; fps.textContent = `${Math.round(s.fps)} fps   cpu ${s.cpuMs.toFixed(1)} ms   gpu ${s.gpuMs.toFixed(1)} ms   ${s.calls} calls   ${(s.tris / 1000).toFixed(0)}k tris`; },
  };
}
let statT = 0;
