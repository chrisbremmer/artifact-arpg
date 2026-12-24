// The boss's health, across the top: name, one long strip with a nick where the fight changes, and a line that says when its skin has baked.
// It replaces the small sliver over the boss's head. Transforms and opacity only.
import { ENEMIES } from '../sim/enemies/index.ts';
import { LIST } from '../sim/bosses/index.ts';
import type { Actor, WorldView } from '../sim/types.ts';

/** Said once it has fallen. */
export const BOSS_FALL: Record<string, [string, string]> = { kneader: ['The Kneader falls', 'Clay again, and quiet'], mother: ['All her colours, off', 'A small plain pot, after all'], unbroken: ['The Unbroken breaks', 'It was only ever a pot'] };
export const BOSS_LINE: Record<string, string> = { kneader: 'What breaks goes back to clay', mother: 'Nobody sees what is underneath', unbroken: 'Not one mark on it' };
/** What its weak spell is called. */
const BRITTLE: Record<string, string> = { kneader: 'Baked brittle', mother: 'Crazed, brittle', unbroken: 'Heat-shocked, brittle' };
export const BOSS_CSS = `
.kh-boss{position:absolute;left:50%;top:calc(var(--u)*20);width:calc(var(--u)*540);margin-left:calc(var(--u)*-270);opacity:0;transform:translateY(calc(var(--u)*-14));transition:opacity .5s,transform .6s var(--out);text-align:center;text-shadow:0 2px 10px rgba(0,0,0,.85)}
.kh-boss.on{opacity:1;transform:none}
.kh-boss h3{font:600 calc(var(--u)*25)/1 var(--title);color:#fbf1de}
.kh-boss .bar{position:relative;height:calc(var(--u)*11);margin-top:calc(var(--u)*6);background:rgba(7,8,13,.72);box-shadow:0 0 0 calc(var(--u)*1.5) rgba(7,8,13,.72);clip-path:polygon(0 18%,3% 0,46% 6%,52% 0,97% 4%,100% 30%,99% 88%,60% 100%,55% 92%,4% 100%,.6% 80%)}
.kh-boss .bar div{position:absolute;inset:0;transform-origin:0 50%}
.kh-boss .lag{background:#ff8a3c}.kh-boss .fill{background:linear-gradient(#f6ead2,#cdb898)}
.kh-boss.baked .fill{background:linear-gradient(#ffcf9c,#e07a3c)}
.kh-boss .bar i{position:absolute;top:-10%;height:120%;width:calc(var(--u)*3);background:#0a0b11;transform:skewX(-18deg)}
.kh-boss p{font-style:italic;font-size:calc(var(--t)*21);font-weight:600;color:#ffc48a;opacity:0;transition:opacity .25s;margin-top:calc(var(--u)*3)}
.kh-boss.baked p{opacity:1}
.kh.phone .kh-boss{width:min(300px,40vw);margin-left:calc(min(300px,40vw)/-2);top:calc(var(--st,0px) + 12px)}.kh.phone .kh-boss h3{font-size:18px}.kh.phone .kh-boss .bar{height:8px;margin-top:4px}.kh.phone .kh-boss p{font-size:16px}
@media (orientation:landscape){.kh.phone:has(.kh-boss.on) .kh-boons{flex-wrap:wrap;gap:3px;max-width:calc(50vw - min(150px,20vw) - var(--sl,0px) - var(--u)*222 - 10px)}} /* the boons stop short of the bar */
@media (orientation:portrait){.kh-boons{transition:opacity .4s}.kh.phone:has(.kh-boss.on) .kh-boons{opacity:0} /* no room for both: the glazes stay on the pause screen */
.kh.phone .kh-boss{top:calc(var(--st,0px) + 66px);left:37vw;width:57vw;margin-left:0}}
`;
export function createBossBar(hud: HTMLElement) {
  const add = (tag: string, cls: string, to: HTMLElement) => { const e = document.createElement(tag); e.className = cls; to.append(e); return e; };
  const el = add('div', 'kh-boss', hud), name = add('h3', '', el), bar = add('div', 'bar', el), lag = add('div', 'lag', bar), fill = add('div', 'fill', bar), nicks = [0, 1, 2].map(() => add('i', '', bar)), note = add('p', '', el); 
  let id = 0, on = false, f = 1, l = 1, baked = false; const show = (v: boolean) => { if (v !== on) { on = v; el.classList.toggle('on', v); } };
  return {
    update(w: WorldView, dt: number) {
      if (!w.room.boss) { if (on) show(false); return; } let a: Actor | undefined; for (const o of w.actors) if (o.def === w.room.boss) { a = o; break; }
      if (a && a.id !== id) { id = a.id; f = l = 1; name.textContent = ENEMIES[a.def]!.boss ?? ''; note.textContent = BRITTLE[a.def] ?? ''; const at = LIST.find(b => b.id === a.def)?.phases ?? []; nicks.forEach((n, i) => { n.style.display = at[i] ? '' : 'none'; n.style.left = `${(at[i] ?? 0) * 100}%`; }); fill.style.transform = lag.style.transform = ''; }
      show(!!a ? a.spawnT <= 0 : on && l > 0.002 && id > 0); const to = a ? Math.max(0, a.hp / a.maxHp) : 0; if (to !== f) { f = to; fill.style.transform = `scaleX(${f.toFixed(4)})`; }
      if (l > f) { l = Math.max(f, l - dt * (0.05 + (l - f) * 2.4)); lag.style.transform = `scaleX(${l.toFixed(4)})`; } const b = !!a && ((a as Actor & { brittle?: number }).brittle ?? 0) > 0; if (b !== baked) { baked = b; el.classList.toggle('baked', b); }
    },
  };
}
