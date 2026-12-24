// The hub's words, over the room. Same ink, same gold line as src/ui/style.ts; --u, --t and the phone's safe edges come from there.
export const HUB_CSS = `
.kh.in-hub .kh-hud{display:none}
.kh.away .hb,.kh.away .hb *{visibility:hidden!important}
.hb{position:absolute;inset:0;z-index:9;pointer-events:none;opacity:0;visibility:hidden;transition:opacity .5s,visibility 0s .5s}
.hb.on{opacity:1;visibility:visible;transition:opacity .5s}
.hb button{pointer-events:auto}
.hb-purse{position:absolute;left:calc(var(--sl) + var(--u)*28);top:calc(var(--st) + var(--u)*22);display:flex;gap:calc(var(--u)*24);font:600 calc(var(--u)*31)/1 var(--title);color:#f7ead0;text-shadow:0 2px 8px rgba(0,0,0,.8);z-index:3}
.hb-purse span{display:flex;align-items:center;gap:calc(var(--u)*8)}.hb-purse svg{width:calc(var(--u)*27);height:calc(var(--u)*27)}
.hb-purse svg{filter:drop-shadow(0 0 1.5px #000) drop-shadow(0 1px 5px rgba(0,0,0,.9))}.hb-purse .leaf svg{color:var(--gold)}.hb-purse .grog svg{color:#e8a878}
.hb-purse .bump{animation:hb-bump .5s var(--out)}@keyframes hb-bump{30%{transform:scale(1.22)}}
.hb-place{position:absolute;right:calc(var(--sr) + var(--u)*28);top:calc(var(--st) + var(--u)*20);text-align:right;text-shadow:0 2px 8px rgba(0,0,0,.8);transition:opacity .3s}
.hb-place h2{font:600 calc(var(--u)*30)/1 var(--title);color:#f0e4cd}.hb-place p{font-style:italic;color:#c4b8a3;font-size:calc(var(--t)*14.5);margin-top:calc(var(--u)*5)}
.hb.busy .hb-place,.hb.near .hb-place{opacity:0}

/* ---------- in the room ---------- */
.hb-at{position:absolute;left:0;top:0;will-change:transform}
.hb-ask{position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;white-space:nowrap;padding:calc(var(--u)*9) calc(var(--u)*18)!important;text-align:center!important;text-shadow:0 0 4px #000,0 2px 10px #000;opacity:0;transition:opacity .18s;visibility:hidden}
.hb-ask::before{content:'';position:absolute;inset:-14% -8%;z-index:-1;background:radial-gradient(closest-side,rgba(6,8,14,.74),rgba(6,8,14,0))}
.hb-ask.on{opacity:1;visibility:visible}
.hb-ask b{display:flex;align-items:center;gap:.5em;font:600 calc(var(--u)*26)/1.1 var(--title);color:#fff3dc}.hb-ask b .kh-glyph{font-size:.72em;color:var(--gold)}
.hb-ask i{font-size:calc(var(--t)*14.5);color:#d9cdb8;margin-top:calc(var(--u)*2)}
.hb-mark{position:absolute;width:calc(var(--u)*22);height:calc(var(--u)*28);margin:calc(var(--u)*-28) 0 0 calc(var(--u)*-11);color:var(--gold);opacity:0;transition:opacity .25s;filter:drop-shadow(0 0 calc(var(--u)*6) rgba(255,170,60,.7)) drop-shadow(0 2px 3px #000)}
.hb-mark.on{opacity:1}.hb-mark svg{width:100%;height:100%;animation:hb-drip 2.2s ease-in-out infinite}@keyframes hb-drip{50%{transform:translateY(-14%)}}
.hb-bark{position:absolute;transform:translate(-50%,-100%);width:max-content;max-width:min(calc(var(--u)*330),70vw);text-align:center;font-style:italic;font-size:calc(var(--t)*18);line-height:1.25;color:#fff3dc;text-shadow:0 0 4px #000,0 0 6px #000,0 2px 8px #000;opacity:0;transition:opacity .2s}.hb-bark.on{opacity:1}

/* ---------- someone speaking ---------- */
.hb-talk{position:absolute;inset:0;visibility:hidden;opacity:0;transition:opacity .22s,visibility 0s .22s;cursor:pointer;background:linear-gradient(0deg,rgba(5,6,11,.93) 0,rgba(5,6,11,.82) 22%,rgba(5,6,11,0) 47%)}
.hb-talk.on{visibility:visible;opacity:1;pointer-events:auto;transition:opacity .3s}
.hb-say{position:absolute;left:50%;bottom:calc(var(--sb) + var(--u)*50);transform:translateX(-50%);width:min(calc(var(--u)*760),calc(100% - var(--sl) - var(--sr) - 44px));min-height:calc(var(--t)*21*4.4)}
.hb-say h3{font:600 calc(var(--u)*30)/1 var(--title);color:var(--gold);margin-bottom:calc(var(--u)*9)}
.hb-say p{font-size:calc(var(--t)*21);line-height:1.42;color:#fbf1de;text-wrap:pretty}.hb-say p .no{opacity:0}
.hb-more{position:absolute;right:0;top:0;height:calc(var(--u)*30);display:flex;align-items:center;gap:.5em;font-size:calc(var(--t)*14.5);color:#c4b8a3;opacity:0;transition:opacity .2s}.hb-more.on{opacity:1}

/* ---------- what they offer ---------- */
.hb-panel{position:absolute;right:0;top:0;bottom:0;width:52%;visibility:hidden;opacity:0;transform:translateX(calc(var(--u)*26));transition:opacity .2s,transform .25s,visibility 0s .25s;background:linear-gradient(270deg,rgba(6,8,14,.96) 0,rgba(6,8,14,.92) 66%,rgba(6,8,14,0) 100%)}
.hb-panel.on{visibility:visible;opacity:1;transform:none;pointer-events:auto;transition:opacity .3s,transform .4s var(--out)}
.hb-in{position:absolute;right:calc(var(--sr) + var(--u)*50);width:calc(var(--u)*530);top:50%;transform:translateY(-50%);max-height:calc(100% - var(--u)*40);display:flex;flex-direction:column}
.hb-in h1{font:600 calc(var(--u)*46)/1 var(--title);color:#fbf1de}
.hb-in>svg{width:100%;height:calc(var(--u)*14);margin:calc(var(--u)*5) 0 calc(var(--u)*7);flex:none}
.hb-in .greet{font-style:italic;font-size:calc(var(--t)*16.5);line-height:1.36;color:#d9cdb8;margin-bottom:calc(var(--u)*9);text-wrap:pretty}
.hb-rows{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:none;margin:0 calc(var(--u)*-22);padding:0 calc(var(--u)*22) 22px;-webkit-mask:linear-gradient(0deg,transparent 0,#000 34px);mask:linear-gradient(0deg,transparent 0,#000 34px)}.hb-rows::-webkit-scrollbar{display:none}
.hb-row{position:relative;display:grid!important;grid-template-columns:1fr auto;column-gap:calc(var(--u)*18);align-items:center;width:100%;padding:calc(var(--u)*7) 0!important;border-top:1px solid rgba(232,205,170,.13)!important}.hb-row:first-child{border-top:0!important}
.hb-row::before{content:'';position:absolute;left:calc(var(--u)*-19);top:50%;width:calc(var(--u)*8);height:calc(var(--u)*8);margin-top:calc(var(--u)*-4);background:var(--gold);transform:rotate(45deg) scale(0);transition:transform .2s var(--out)}.hb-row.sel::before{transform:rotate(45deg)}
.hb-row h4{font:600 calc(var(--u)*24)/1.12 var(--title);color:#efe3cb;display:flex;align-items:center;gap:calc(var(--u)*11)}.hb-row.sel h4{color:#fff6e2}
.hb-row p{grid-column:1;font-size:calc(var(--t)*15);line-height:1.32;color:#bfb39e;text-wrap:pretty}.hb-row.sel p{color:#e2d6c0}
.hb-row em{grid-column:1;font-size:calc(var(--t)*14);color:#978b78}
.hb-row .end{grid-column:2;grid-row:1/span 3;font:600 calc(var(--u)*25)/1 var(--title);color:var(--gold);display:flex;align-items:center;gap:calc(var(--u)*7)}.hb-row .end svg{width:calc(var(--u)*21);height:calc(var(--u)*21)}
.hb-row .end.no{color:#8d8270}.hb-row .end.word{font-size:calc(var(--u)*21)}
.hb-row.shut h4{color:#8d8270}.hb-row.shut p{color:#8d8270}
.hb-row.shake{animation:hb-no .28s}@keyframes hb-no{25%{transform:translateX(-5px)}60%{transform:translateX(4px)}}
.hb-row.done{animation:hb-done .7s ease-out}@keyframes hb-done{0%{background:rgba(255,198,90,.32)}100%{background:rgba(255,198,90,0)}}
.hb-row.pic{grid-template-columns:calc(var(--u)*104) 1fr auto}.hb-row.pic>*{grid-column:2}.hb-row.pic .end{grid-column:3;grid-row:1}.hb-row.pic p,.hb-row.pic em{grid-column:2/4}.hb-row.pic canvas{grid-column:1;grid-row:1/span 3;width:calc(var(--u)*104);height:auto;opacity:.72;transition:opacity .2s,transform .3s var(--out);filter:drop-shadow(0 calc(var(--u)*3) calc(var(--u)*4) rgba(0,0,0,.7))}.hb-row.pic.sel canvas{opacity:1;transform:scale(1.1)}
.hb-down{position:absolute;left:50%;bottom:0;width:calc(var(--u)*24);height:calc(var(--u)*14);margin-left:calc(var(--u)*-12);color:var(--gold);opacity:0;transition:opacity .25s;pointer-events:none;filter:drop-shadow(0 0 3px #000)}.hb-down.on{opacity:1;animation:hb-nod 1.5s ease-in-out infinite}@keyframes hb-nod{50%{transform:translateY(28%)}}
.hb-list-box{position:relative;display:flex;flex-direction:column;min-height:0}
.pips{display:inline-flex;gap:calc(var(--u)*5)}.pips i{width:calc(var(--u)*8);height:calc(var(--u)*8);transform:rotate(45deg);background:rgba(232,205,170,.2)}.pips i.on{background:var(--gold)}
.hb-step{display:flex;align-items:center;gap:calc(var(--u)*4)}.hb-step svg{width:calc(var(--u)*17)!important;height:calc(var(--u)*27)!important;color:#7c7262;transition:color .2s,transform .3s var(--out);transform-origin:50% 100%}.hb-step svg.on{color:#ffb050;transform:rotate(16deg)}
.hb-list{display:grid;grid-template-columns:1fr auto;gap:calc(var(--u)*3) calc(var(--u)*20);font-size:calc(var(--t)*15.5);color:#c4b8a3;margin:calc(var(--u)*4) 0 calc(var(--u)*10)}.hb-list b{font-weight:600;color:#fbf1de;text-align:right}
.hb-seven{display:flex;gap:calc(var(--u)*9);margin:calc(var(--u)*2) 0 calc(var(--u)*6)}.hb-seven svg{width:calc(var(--u)*31);height:calc(var(--u)*40);color:rgba(232,205,170,.2)}.hb-seven svg.on{color:var(--gold)}
.hb-note{font-size:calc(var(--t)*14.5);line-height:1.36;color:#bfb39e;margin-bottom:calc(var(--u)*5);text-wrap:pretty}
.hb-in textarea{width:100%;height:4.6em;margin:calc(var(--u)*6) 0;padding:8px 10px;background:rgba(3,4,8,.8);color:#d9cdb8;border:0;border-radius:3px;font:13px/1.4 ui-monospace,monospace;resize:none;user-select:text;-webkit-user-select:text;pointer-events:auto;outline:1px solid rgba(232,205,170,.25)}
.hb-foot{display:flex;gap:calc(var(--u)*28);align-items:center;margin-top:calc(var(--u)*9);flex:none}
.hb-foot button{font:600 calc(var(--u)*25)/1.3 var(--title);color:#e8dfd0;display:inline-flex;align-items:center;gap:.5em}.hb-foot button.sel{color:var(--gold)}.hb-foot .kh-glyph{font-size:.66em;color:#a99d8a}

/* ---------- a thumbprint ---------- */
.hb-print{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;text-align:center;visibility:hidden;opacity:0;transition:opacity .4s,visibility 0s .4s;background:radial-gradient(ellipse at 50% 46%,rgba(6,7,12,.94) 0,rgba(6,7,12,.86) 45%,rgba(6,7,12,.72) 100%);cursor:pointer;padding:20px}
.hb-print.on{visibility:visible;opacity:1;pointer-events:auto;transition:opacity .6s}
.hb-print svg{width:calc(var(--u)*150);height:calc(var(--u)*195);color:var(--gold);filter:drop-shadow(0 0 calc(var(--u)*18) rgba(255,170,60,.4))}
.hb-print.on svg path{stroke-dasharray:100;animation:hb-draw 1.5s cubic-bezier(.3,0,.2,1) both}@keyframes hb-draw{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}
.hb-print h1{font:600 calc(var(--u)*44)/1.1 var(--title);color:#fbf1de;margin-top:calc(var(--u)*16)}
.hb-print p{max-width:min(calc(var(--t)*17*30),86vw);font-size:calc(var(--t)*17.5);line-height:1.45;color:#e2d6c0;margin:calc(var(--u)*8) auto;text-wrap:balance}
.hb-print .hb-go{margin-top:calc(var(--u)*26);font-size:calc(var(--t)*15);color:#c4b8a3;animation:hb-in .4s 1s both}@keyframes hb-in{from{opacity:0}}
.hb-print i{color:var(--gold);font-size:calc(var(--t)*16)}

.hb-news{position:absolute;left:50%;top:13%;transform:translateX(-50%);text-align:center;width:min(calc(var(--u)*560),88vw);opacity:0;text-shadow:0 0 5px #000,0 2px 16px #000}
.hb-news h2{font:600 calc(var(--u)*38)/1.05 var(--title);color:#fbf1de}.hb-news p{font-style:italic;font-size:calc(var(--t)*17);color:#e6dac4;margin-top:calc(var(--u)*3)}
.hb-dark{position:absolute;inset:0;background:#05060a;opacity:0;transition:opacity .5s;z-index:5}.hb-dark.on{opacity:1;pointer-events:auto}

/* ---------- fingers and small windows ---------- */
.kh.touch .hb-row,.kh.touch .hb-foot button{min-height:46px}.kh.touch .hb-ask b::after{content:''}
.kh.touch .hb-foot button{padding:4px 14px 4px 0!important}
.kh.touch .hb-ask{padding:12px 20px!important;border-radius:26px;background:rgba(9,11,18,.66)!important;box-shadow:inset 0 0 0 1.5px rgba(232,205,170,.5)}.kh.touch .hb-ask::before{display:none}
.kh.phone .hb-purse{font-size:23px;left:calc(var(--sl) + 16px);top:calc(var(--st) + 14px);gap:16px}.kh.phone .hb-purse svg{width:21px;height:21px}
.kh.phone .hb-place{right:calc(var(--sr) + 62px);top:calc(var(--st) + 14px)}.kh.phone .hb-place h2{font-size:20px}.kh.phone .hb-place p{font-size:14px;margin-top:2px}
.kh.phone .hb-ask b{font-size:21px}.kh.phone .hb-ask i{font-size:14px}.kh.phone .hb-bark{font-size:16.5px}.kh.phone .hb-mark{width:20px;height:26px;margin:-26px 0 0 -10px}
.kh.phone .hb-say{bottom:calc(var(--sb) + 26px);min-height:118px}.kh.phone .hb-say h3{font-size:24px;margin-bottom:6px}.kh.phone .hb-say p{font-size:18px;line-height:1.38}.kh.phone .hb-more{font-size:14px;height:24px}
.kh.phone .hb-in h1{font-size:30px}.kh.phone .hb-in>svg{height:10px;margin:3px 0 5px}.kh.phone .hb-in .greet{font-size:15.5px;margin-bottom:5px}
.kh.phone .hb-row{padding:7px 0!important;column-gap:14px}.kh.phone .hb-row h4{font-size:20.5px;gap:9px}.kh.phone .hb-row p{font-size:15px}.kh.phone .hb-row em{font-size:14px}.kh.phone .hb-row .end{font-size:22px}.kh.phone .hb-row .end.word{font-size:18px}.kh.phone .hb-row .end svg{width:18px;height:18px}
.kh.phone .hb-row.pic{grid-template-columns:74px 1fr auto;column-gap:12px;padding:3px 0!important}.kh.phone .hb-row.pic canvas{width:74px}.kh.phone .hb-row.pic p{font-size:14px;line-height:1.25}.kh.phone .hb-row.pic em{display:none!important}.kh.phone .hb-down{width:24px;height:14px;margin-left:-12px}
.kh.phone .hb-list{font-size:15.5px}.kh.phone .hb-note{font-size:15px}.kh.phone .hb-foot{margin-top:4px;gap:16px}.kh.phone .hb-foot button{font-size:23px}
.kh.phone .hb-step svg{width:19px!important;height:29px!important}.kh.phone .hb-seven svg{width:28px;height:36px}.kh.phone .pips i{width:7px;height:7px}
.kh.phone .hb-print h1{font-size:30px;margin-top:10px}.kh.phone .hb-print p{font-size:17px}.kh.phone .hb-print svg{width:92px;height:120px}
.kh.phone .hb-news h2{font-size:28px}.kh.phone .hb-news p{font-size:16px}
@media(orientation:landscape){.kh.phone .hb-panel{width:66%}.kh.phone .hb-in{width:calc(100% - var(--sr) - 76px);right:calc(var(--sr) + 22px);max-height:calc(100% - 16px)}.kh.phone .hb-in h1{font-size:26px}}
@media(orientation:portrait){
.hb-panel{width:100%;top:auto;height:64%;transform:translateY(26px);background:linear-gradient(0deg,rgba(6,8,14,.97) 0,rgba(6,8,14,.95) 84%,rgba(6,8,14,0) 100%)}
.hb-in{left:calc(var(--sl) + 28px);right:calc(var(--sr) + 24px);width:auto;top:auto;bottom:calc(var(--sb) + 12px);transform:none;max-height:calc(88% - var(--sb))}
}
.kh.still .hb *{animation:none!important}
`;
