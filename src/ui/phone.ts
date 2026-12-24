// Phone layout, on top of style.ts. Everything here is behind .touch (last input was a finger) or .phone (and the window is small), so desktop never sees it.
/** One design pixel on a phone. style.ts sizes for 1280x720, so its own floor is too big here. */
export const phoneScale = (w: number, h: number) => Math.max(0.52, Math.min(0.84, Math.min(w, h) / 560));
export const isSmall = (w: number, h: number) => Math.min(w, h) < 560;
const SAFE = '--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px);--st:env(safe-area-inset-top,0px);--sb:env(safe-area-inset-bottom,0px)';
export const PHONE_CSS = `
.kh{${SAFE}}
.kh.touch .kh-glyph,.kh.touch .kh-keys,.kh.touch .kh-hint,.kh.touch .kh-mend .kh-glyph{display:none}
.kh.nofs .fs{display:none!important}
.kh.touch button,.kh.touch .kh-row{-webkit-tap-highlight-color:transparent;touch-action:manipulation}

/* ---------- controls ---------- */
.kt{position:absolute;inset:0;z-index:8;display:none;pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;color:#f3e6cc;--b:clamp(74px,21vmin,104px)}
.kt.on{display:block;pointer-events:auto}
.kt-base,.kt-knob{position:absolute;border-radius:50%;pointer-events:none;will-change:transform;opacity:.5;transition:opacity .16s}
.kt-base{width:124px;height:124px;margin:-62px;background:radial-gradient(circle,rgba(8,10,17,.5) 0,rgba(8,10,17,.34) 62%,rgba(8,10,17,.1) 100%);box-shadow:inset 0 0 0 1.5px rgba(232,205,170,.42)}
.kt-knob{width:54px;height:54px;margin:-27px;background:radial-gradient(circle at 38% 30%,#f4e8d2,#b79c78 72%,#8c7353);box-shadow:0 3px 9px rgba(0,0,0,.55)}
.kt.steer .kt-base{opacity:.85}.kt.steer .kt-knob{opacity:.95}
.kt-btn{position:absolute;border-radius:50%;pointer-events:none;display:grid;place-items:center;background:rgba(9,11,18,.56);box-shadow:inset 0 0 0 1.5px rgba(232,205,170,.5),0 2px 10px rgba(0,0,0,.35);transition:transform .07s,background-color .07s,opacity .15s}
.kt-btn svg{position:relative;width:46%;height:46%;filter:drop-shadow(0 1px 2px #000)}
.kt-btn.down{transform:scale(.92);background:rgba(120,66,24,.78)}
.kt-btn.spent{opacity:.5}
.kt-name{position:absolute;left:50%;top:100%;transform:translate(-50%,-55%);font:600 13px/1 Spectral,Georgia,serif;color:#f0e4cd;text-shadow:0 0 3px #000,0 0 4px #000,0 1px 2px #000;white-space:nowrap}
.kt-fill{position:absolute;inset:3px;border-radius:50%;background:radial-gradient(circle,rgba(255,190,90,.15),rgba(255,138,42,.75));transform:scale(0)}
.kt-btn.ready{box-shadow:inset 0 0 0 2.5px #ffd98a,0 0 16px rgba(255,160,60,.7)}
.kt-attack{width:var(--b);height:var(--b);right:calc(var(--sr) + 30px);bottom:calc(var(--sb) + 66px);color:#ffe3a0}
.kt-dash,.kt-special,.kt-ember{width:calc(var(--b)*.74);height:calc(var(--b)*.74)}
.kt-dash{right:calc(var(--sr) + 30px + var(--b)*1.14);bottom:calc(var(--sb) + 44px)}
.kt-special{right:calc(var(--sr) + 30px + var(--b)*1.02);bottom:calc(var(--sb) + 66px + var(--b)*.72)}
.kt-ember{right:calc(var(--sr) + 30px + var(--b)*.1);bottom:calc(var(--sb) + 66px + var(--b)*1.2)}
.kt-pips{position:absolute;top:9%;display:flex;gap:4px}.kt-pips div{width:7px;height:7px;transform:rotate(45deg);background:rgba(232,205,170,.22)}.kt-pips .full{background:#ffc65a}
.kt-pause{position:absolute;right:calc(var(--sr) + 6px);top:calc(var(--st) + 4px);width:48px;height:48px;display:grid!important;place-items:center;text-shadow:none}
.kt-pause svg{width:28px;height:28px;filter:drop-shadow(0 1px 3px #000)}

/* ---------- play: everything the thumbs would cover moves to the top ---------- */
.kh.touch .kh-shade{bottom:auto;top:0;transform:scaleY(-1)}.kh.touch .kh-shade.tr{transform:none}.kh.touch .kh-shade.br{display:none}
.kh.touch .kh-plate{left:var(--sl);bottom:auto;top:var(--st);transform:scaleY(-1)}
.kh.touch .kh-hp{left:calc(var(--sl) + var(--u)*22);bottom:auto;top:calc(var(--st) + var(--u)*20)}
.kh.touch .kh-ember{left:calc(var(--sl) + var(--u)*30);bottom:auto;top:calc(var(--st) + var(--u)*78)}
.kh.touch .kh-boons{left:calc(var(--sl) + var(--u)*222);bottom:auto;top:calc(var(--st) + var(--u)*16)}
@media (orientation:portrait){.kh.phone .kh-boons{right:calc(var(--sr) + 138px);flex-wrap:wrap;gap:4px}} /* clear of the room name */
.kh.touch .kh-room{right:calc(var(--sr) + 60px);top:calc(var(--st) + 14px)}
.kh.touch .kh-grog{right:calc(var(--sr) + 18px);bottom:auto;top:calc(var(--st) + 58px)}
.kh.touch .kh-fps{left:50%;top:auto;bottom:4px;transform:translateX(-50%);max-width:96%;white-space:normal;text-align:center}
.kh.phone .kh-room h2,.kh.phone .kh-grog{font-size:21px}.kh.phone .kh-tally{height:15px}
.kh.phone .kh-banner{width:min(320px,80vw);margin-left:calc(min(320px,80vw)/-2);top:19%}.kh.phone .kh-banner h2{font-size:32px}.kh.phone .kh-banner.low{top:58%}
.kh.phone .kh-num{font-size:23px;-webkit-text-stroke-width:3.4px}.kh.phone .kh-num.heavy{font-size:28px}.kh.phone .kh-num.crit{font-size:36px}.kh.phone .kh-num.tick{font-size:18px}
.kh.phone .kh-sliver{width:40px;left:-20px;height:5px}.kh.phone .kh-sliver.elite{width:62px;left:-31px;height:6px}

/* ---------- title ---------- */
.kh.phone .kh-mark{left:calc(var(--sl) + 14px);bottom:calc(var(--sb) + 158px)}
.kh.phone .kh-label{left:calc(var(--sl) + 24px);right:24px;bottom:calc(var(--sb) + 92px);font-size:16px}
.kh.phone .kh-press{left:calc(var(--sl) + 24px);bottom:calc(var(--sb) + 38px);font-size:27px}
.kh.phone .kh-corner{right:calc(var(--sr) + 10px);top:calc(var(--st) + 6px);gap:6px}.kh.phone .kh-corner button{font-size:20px;padding:10px 12px;min-height:46px}

/* ---------- pause and settings: one scrolling column ---------- */
.kh.phone .kh-pause{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;background:rgba(6,8,14,.93);padding:calc(var(--st) + 16px) calc(var(--sr) + 20px) calc(var(--sb) + 72px) calc(var(--sl) + 30px)}
.kh.phone .kh-panel,.kh.phone .kh-mine{position:static;transform:none;width:auto;max-width:540px;margin:0 auto}
.kh.phone .kh-panel h1{font-size:38px}
.kh.phone .kh-row{grid-template-columns:minmax(92px,.62fr) minmax(0,1fr);height:auto;min-height:46px;font-size:16px;column-gap:10px;touch-action:pan-y}
.kh.phone .kh-pick{flex-wrap:wrap;gap:0 2px;margin-left:-9px}.kh.phone .kh-pick em{padding:10px 9px}
.kh.phone .kh-slide{gap:12px}.kh.phone .kh-slide svg{flex:1 1 0;min-width:0;width:0;height:46px}
.kh.phone .kh-act{font-size:26px!important;min-height:46px;margin:4px 0}
.kh.phone .kh-mine{margin-top:26px}.kh.phone .kh-mine h2{font-size:26px}.kh.phone .kh-mine h3{font-size:20px}.kh.phone .kh-mine p{font-size:15px}
.kh.phone .kh-mine li{grid-template-columns:46px 1fr}.kh.phone .kh-mine .kh-chip{width:42px!important;height:42px!important}
.kh.phone .kh-bench{width:94%;padding:12px;font-size:14px}.kh.phone .kh-bench p{font-size:20px}.kh.phone .kh-bench :is(th,td){padding:3px 6px}.kh.phone .kh-bench button{font-size:22px;min-height:46px}.kh.phone .kh-bench textarea{user-select:text;-webkit-user-select:text}

/* ---------- glaze choice: tiles lie down, carving on the left, words on the right ---------- */
.kh.phone .kh-offer{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;justify-content:safe center;padding:calc(var(--st) + 10px) calc(var(--sr) + 14px) calc(var(--sb) + 10px) calc(var(--sl) + 14px)}
.kh.phone .kh-offer header{margin-bottom:10px}.kh.phone .kh-offer h1{font-size:30px}.kh.phone .kh-offer header p{font-size:15px}
.kh.phone .kh-tiles{flex-direction:column;gap:10px;width:100%;max-width:440px}
.kh.phone .kh-tile{width:100%;height:auto;min-height:128px;display:grid;grid-template-columns:116px 1fr;color:#efe3cd!important;background:rgba(20,17,18,.92);border-radius:8px 11px 9px 12px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(232,205,170,.2)}
.kh.phone .kh-tile::before{display:none}.kh.phone .kh-tile.sel{transform:none;box-shadow:inset 0 0 0 1.5px var(--gold)}
.kh.phone .kh-tile canvas{position:absolute;left:0;top:0;width:116px;height:100%;object-fit:cover;object-position:50% 0}
.kh.phone .kh-tile .ink{position:static;grid-column:2;padding:11px 12px 12px;justify-content:center}
.kh.phone .kh-tile h2{font-size:23px;color:#fbf1de;text-shadow:none}.kh.phone .kh-tile .slot{font-size:14px;margin:3px 0 4px;color:#d9b98a}
.kh.phone .kh-tile .slot em,.kh.phone .kh-tile .old{color:#b9ad98}.kh.phone .kh-tile .slot em.gilded{color:var(--gold)}
.kh.phone .kh-tile p{font-size:15.5px;line-height:1.3;font-weight:400;color:#e6dac4}.kh.phone .kh-tile .old{margin-top:4px}
@media(orientation:portrait) and (max-height:620px){
.kh.phone .kh-offer header p{display:none}.kh.phone .kh-offer header{margin-bottom:6px}.kh.phone .kh-tiles{gap:7px}
.kh.phone .kh-tile{min-height:104px;grid-template-columns:88px 1fr}.kh.phone .kh-tile canvas{width:88px}
.kh.phone .kh-tile .ink{padding:7px 10px 8px}.kh.phone .kh-tile h2{font-size:21px}.kh.phone .kh-tile p{font-size:15px;line-height:1.25}
}
@media(orientation:landscape){
.kh.phone .kh-tiles{flex-direction:row;max-width:820px;align-items:stretch}
.kh.phone .kh-tile{flex:1 1 0;width:auto;min-width:0;min-height:0;grid-template-columns:78px minmax(0,1fr);grid-template-rows:auto auto 1fr auto;align-items:start;padding-bottom:10px}
.kh.phone .kh-tile canvas{width:78px;height:84px}
.kh.phone .kh-tile .ink{display:contents}
.kh.phone .kh-tile h2{grid-column:2;font-size:20px;padding:12px 8px 0 9px;min-height:42px}.kh.phone .kh-tile .slot{grid-column:2;margin:0;padding:3px 10px 0 9px;height:42px;align-items:flex-start}
.kh.phone .kh-tile p,.kh.phone .kh-tile .old{grid-column:1/-1;padding:7px 11px 0;margin:0;font-size:15px}.kh.phone .kh-tile .old{font-size:14px;padding-top:3px}
.kh.phone .kh-offer header{margin-bottom:8px}.kh.phone .kh-offer h1{font-size:27px}
}

@media(orientation:landscape) and (max-width:640px){
.kh.phone .kh-tile{grid-template-columns:54px minmax(0,1fr)}.kh.phone .kh-tile canvas{width:54px;height:70px}
.kh.phone .kh-tile h2{font-size:17px;min-height:34px;padding:9px 6px 0 8px}.kh.phone .kh-tile .slot{font-size:13px;height:34px;gap:4px;padding:2px 7px 0 8px;white-space:nowrap}.kh.phone .kh-tile p{font-size:14.5px}
}

/* ---------- death ---------- */
.kh.phone .kh-last{left:calc(var(--sl) + 28px);right:calc(var(--sr) + 28px);width:auto;max-width:430px}
.kh.phone .kh-dead.won .kh-last h1{font-size:34px;margin-bottom:8px}
@media (orientation:landscape){.kh.phone .kh-dead.won .worn{display:none}.kh.phone .kh-dead.won .kh-last blockquote{font-size:19px}.kh.phone .kh-dead.won .kh-last dl{margin:14px 0 24px}.kh.phone .kh-dead.won .kh-last h1{font-size:28px}}
.kh.phone .kh-last blockquote{font-size:25px}.kh.phone .kh-last cite{font-size:16px;margin-top:6px}
.kh.phone .kh-last dl{gap:12px 26px;flex-wrap:wrap;margin:22px 0}.kh.phone .kh-last dd{font-size:28px}.kh.phone .kh-last dt{font-size:14px}
.kh.phone .kh-mend{font-size:32px!important;min-height:52px}
@media(orientation:portrait){
.kh.phone .kh-last{top:auto;bottom:calc(var(--sb) + 56px);transform:none}
.kh.phone.kh .kh-dead::after{background:linear-gradient(0deg,rgba(5,6,10,.95) 0,rgba(5,6,10,.9) 46%,rgba(5,6,10,0) 68%)}
}
`;
