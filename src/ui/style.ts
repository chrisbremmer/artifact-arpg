// Ink on fired clay. --u is one design pixel (set from the window size); --t is the same but never too small to read.
export const FONTS = 'https://fonts.googleapis.com/css2?family=Cormorant+SC:wght@500;600;700&family=Spectral:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap';
export const CSS = `
.kh{position:absolute;inset:0;overflow:hidden;z-index:10;pointer-events:none;user-select:none;-webkit-user-select:none;color:#e8dfd0;font:400 calc(var(--t)*15)/1.45 Spectral,'Iowan Old Style',Palatino,Georgia,serif;font-variant-numeric:lining-nums;-webkit-font-smoothing:antialiased;--gold:#ffc65a;--dim:#b3a895;--ink:#2a170e;--title:'Cormorant SC','Cormorant Garamond','Hoefler Text',Palatino,Georgia,serif;--out:cubic-bezier(.16,1,.3,1)}
.kh *{box-sizing:border-box;margin:0;padding:0;font-variant-numeric:lining-nums!important}
.kh button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;text-align:left;outline:none}
.kh svg{overflow:visible;display:block}
.kh-screen{position:absolute;inset:0;visibility:hidden;opacity:0;transition:opacity .45s ease,visibility 0s .45s}
.kh-screen.on{visibility:visible;opacity:1;pointer-events:auto;transition:opacity .5s ease,visibility 0s}
.kh-glyph{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;height:1.5em}
.kh-glyph i{display:none;font-style:normal;align-items:center;height:100%}
.kh:not(.pad) .kb,.kh.pad .pad{display:inline-flex}.kh.pad .kb-only{display:none}
.kh-glyph svg{height:1.36em;width:auto;aspect-ratio:1}.kh-glyph .kb svg{aspect-ratio:44/64}
.kh-glyph kbd{font:600 .8em/1.5 Spectral,Georgia,serif;letter-spacing:.02em;padding:0 .5em;min-width:1.75em;text-align:center;border-radius:.32em .38em .3em .4em;box-shadow:inset 0 0 0 1.5px currentColor,inset 0 -3px 0 0 color-mix(in srgb,currentColor 34%,transparent)}

/* ---------- play ---------- */
.kh-hud{position:absolute;inset:0;opacity:0;transition:opacity .4s}
.kh-hud.on{opacity:1}
.kh-shade{position:absolute;left:0;bottom:0;width:calc(var(--u)*430);height:calc(var(--u)*330);background:radial-gradient(ellipse at 0 100%,rgba(6,8,14,.82) 0,rgba(6,8,14,.55) 42%,rgba(6,8,14,0) 71%)}
.kh-shade.tr{left:auto;bottom:auto;right:0;top:0;width:calc(var(--u)*300);height:calc(var(--u)*150);background:radial-gradient(ellipse at 100% 0,rgba(6,8,14,.72) 0,rgba(6,8,14,0) 70%)}
.kh-shade.br{left:auto;right:0;width:calc(var(--u)*230);height:calc(var(--u)*130);background:radial-gradient(ellipse at 100% 100%,rgba(6,8,14,.72) 0,rgba(6,8,14,0) 70%)}
.kh-plate{position:absolute;left:0;bottom:0}
.kh-hp{position:absolute;left:calc(var(--u)*22);bottom:calc(var(--u)*17);font:600 calc(var(--u)*58)/.8 var(--title);letter-spacing:-.02em;color:#fbf1de;text-shadow:0 2px 10px rgba(0,0,0,.6);transform-origin:20% 80%}
.kh-hp.low{color:#ffb27a}
.kh-ember{position:absolute;left:calc(var(--u)*30);bottom:calc(var(--u)*76);width:calc(var(--u)*30);height:calc(var(--u)*34);color:#ff9a3c;transform-origin:50% 90%}
.kh-ember svg{position:absolute;inset:0;width:100%;height:100%;transition:opacity .16s,transform .3s var(--out);transform-origin:50% 90%}
.kh-ember .home{filter:drop-shadow(0 0 calc(var(--u)*7) rgba(255,130,40,.75));animation:kh-lick 1.3s ease-in-out infinite alternate}
.kh-ember .gone{opacity:0;color:#a89c8a}
.kh-ember .gone path{fill:rgba(7,8,13,.5);stroke:currentColor;stroke-width:2.6;stroke-dasharray:5 5}
.kh-ember.out .home{opacity:0;transform:scale(.5)}.kh-ember.out .gone{opacity:.95}
@keyframes kh-lick{0%{transform:scale(1,1) skewX(0)}35%{transform:scale(.97,1.06) skewX(2deg)}70%{transform:scale(1.03,.96) skewX(-2deg)}100%{transform:scale(.98,1.03) skewX(1deg)}}
.kh-boons .more{align-self:center;font:600 calc(var(--t)*22)/1 var(--title);color:#e6dac4;opacity:.8}
.kh-boons{position:absolute;left:calc(var(--u)*222);bottom:calc(var(--u)*16);display:flex;gap:calc(var(--u)*8)}
.kh-chip{position:relative;width:calc(var(--u)*42);height:calc(var(--u)*42)}
.kh-chip canvas{position:absolute;inset:0;width:100%;height:100%}
.kh-chip b{position:absolute;right:calc(var(--u)*-3);bottom:calc(var(--u)*-5);font:700 calc(var(--t)*13)/1 Spectral,Georgia,serif;color:#fff3d6;text-shadow:0 0 3px #000,0 0 3px #000,0 1px 2px #000}
.kh-grog{position:absolute;right:calc(var(--u)*26 + 64px);bottom:calc(var(--u)*20);display:flex;align-items:center;gap:calc(var(--u)*9);font:600 calc(var(--u)*30)/1 var(--title);color:#f0e4cd;text-shadow:0 2px 8px rgba(0,0,0,.7)}
.kh-grog svg{width:calc(var(--u)*27);height:calc(var(--u)*27);color:#cf8a5c}
.kh-room{position:absolute;right:calc(var(--u)*26);top:calc(var(--u)*18);text-align:right;text-shadow:0 2px 8px rgba(0,0,0,.7)}
.kh-room h2{font:600 calc(var(--u)*30)/1 var(--title);color:#f0e4cd}
.kh-tally{display:flex;justify-content:flex-end;gap:calc(var(--u)*5);margin-top:calc(var(--u)*7);height:calc(var(--u)*20)}
.kh-tally svg{height:100%;width:calc(var(--u)*10);color:rgba(232,223,208,.34);transition:color .3s}
.kh-tally .now{color:#fff3dc}.kh-tally .done{color:var(--gold)}
.kh-room p{color:var(--dim);font-style:italic;font-size:calc(var(--t)*14.5);margin-top:calc(var(--u)*5)}
.kh-way{position:absolute;left:calc(var(--u)*-24);top:calc(var(--u)*-24);width:calc(var(--u)*48);height:calc(var(--u)*48);color:var(--gold);opacity:0;transition:opacity .25s;filter:drop-shadow(0 2px 6px #000)}
.kh-way.on{opacity:1}.kh-way svg{width:100%;height:100%;animation:kh-breathe 1.2s ease-in-out infinite}
.kh-fps{position:absolute;left:calc(var(--u)*14);top:calc(var(--u)*10);font:500 calc(var(--t)*12)/1.4 Spectral,Georgia,serif;color:#d9cfbe;white-space:pre;text-shadow:0 1px 3px #000;display:none}
.kh-fps.on{display:block}

.kh-float{position:absolute;inset:0;contain:strict}
.kh-sliver{position:absolute;left:calc(var(--u)*-24);top:0;width:calc(var(--u)*48);height:calc(var(--u)*5);opacity:0;will-change:transform,opacity;clip-path:none}
.kh-sliver::before{content:'';position:absolute;inset:-1.5px;background:rgba(7,8,13,.82);clip-path:polygon(0 40%,3% 0,97% 12%,100% 62%,96% 100%,2% 88%)}
.kh-sliver .lag,.kh-sliver .fill{position:absolute;inset:0;transform-origin:0 50%;clip-path:polygon(0 38%,2% 0,98% 10%,100% 60%,97% 100%,1% 90%)}
.kh-sliver .lag{background:#ff8a3a}.kh-sliver .fill{background:linear-gradient(#fbf0da,#d8c4a2)}
.kh-sliver .pip{position:absolute;left:0;top:calc(var(--u)*9);width:calc(var(--u)*5);height:calc(var(--u)*5);opacity:0;box-shadow:0 0 0 1px rgba(7,8,13,.8)}
.kh-sliver.elite{left:calc(var(--u)*-42);width:calc(var(--u)*84);height:calc(var(--u)*7)}
.kh-sliver.elite::after{content:'';position:absolute;inset:-3px calc(var(--u)*-11);background:var(--gold);clip-path:polygon(0 50%,4% 0,8% 50%,92% 50%,96% 0,100% 50%,96% 100%,92% 50%,8% 50%,4% 100%)}
.kh-num{position:absolute;left:0;top:0;opacity:0;will-change:transform,opacity;white-space:nowrap;font:700 calc(var(--u)*31)/1 Spectral,Georgia,serif;font-variant-numeric:lining-nums tabular-nums;letter-spacing:-.02em;color:#fff7e8;-webkit-text-stroke:calc(var(--u)*4.5) rgba(10,8,12,.88);paint-order:stroke fill}
.kh-num.heavy{font-size:calc(var(--u)*38)}
.kh-num.crit{font-size:calc(var(--u)*50);color:#ffca55}
.kh-num.tick{font-size:calc(var(--u)*24)}

.kh-banner{position:absolute;left:50%;top:11%;width:calc(var(--u)*460);margin-left:calc(var(--u)*-230);text-align:center;opacity:0;text-shadow:0 2px 18px rgba(0,0,0,.85),0 0 4px rgba(0,0,0,.5)}
.kh .kh-banner.low{top:66%}
.kh-banner::before{content:'';position:absolute;inset:-60% -14%;z-index:-1;background:radial-gradient(closest-side,rgba(6,8,14,.62),rgba(6,8,14,0))}
.kh-banner h2{font:600 calc(var(--u)*46)/1 var(--title);color:#fbf1de}
.kh-banner svg{width:100%;height:calc(var(--u)*22);margin-top:calc(var(--u)*2)}
.kh-banner p{font-style:italic;font-size:calc(var(--t)*17);color:#e6dac4;margin-top:calc(var(--u)*1)}
.kh-line{fill:none;stroke:var(--gold);stroke-linejoin:bevel;stroke-linecap:round}

/* ---------- title ---------- */
.kh-title{background:linear-gradient(78deg,rgba(5,7,13,.86) 0,rgba(5,7,13,.5) 34%,rgba(5,7,13,0) 62%),linear-gradient(0deg,rgba(5,7,13,.72) 0,rgba(5,7,13,0) 34%);cursor:pointer}
.kh-title>*{transition:opacity .3s}.kh-title.under>*{opacity:0;animation:none}
.kh-mark{position:absolute;left:calc(var(--u)*30);bottom:calc(var(--u)*196)}
.kh-mark canvas{display:block;filter:drop-shadow(0 calc(var(--u)*7) calc(var(--u)*10) rgba(0,0,0,.6))}
.kh-label{position:absolute;left:calc(var(--u)*56);bottom:calc(var(--u)*136);font-size:calc(var(--t)*17);line-height:1.42;color:#d9cdb8}
.kh-label i{color:var(--dim)}
.kh-press{position:absolute;left:calc(var(--u)*56);bottom:calc(var(--u)*80);font:600 calc(var(--u)*27)/1.2 var(--title);color:var(--gold);animation:kh-breathe 2.8s ease-in-out infinite}
.kh:not(.pad) .pp,.kh.pad .pk{display:none}.pp{display:inline-flex;align-items:center;gap:.4em}.pp .kh-glyph{font-size:.8em}
@keyframes kh-breathe{50%{opacity:.62}}
.kh-keys{position:absolute;left:calc(var(--u)*56);bottom:calc(var(--u)*30);display:flex;gap:calc(var(--u)*24);color:#cfc3ae;font-size:calc(var(--t)*14.5);white-space:nowrap}
.kh-keys span{display:flex;align-items:center;gap:.5em}
.kh-corner{position:absolute;right:calc(var(--u)*34);top:calc(var(--u)*26);display:flex;gap:calc(var(--u)*30)}
.kh-corner button{font:600 calc(var(--u)*22)/1.5 var(--title);color:#ded2bc;text-shadow:0 1px 6px #000}
.kh button .rule{display:block;height:calc(var(--u)*6);width:100%;transform:scaleX(0);transform-origin:0 50%;transition:transform .32s var(--out)}
.kh button.sel .rule{transform:none}
.kh button.sel{color:var(--gold)}

/* ---------- pause and settings ---------- */
.kh-pause{background:linear-gradient(90deg,rgba(6,8,14,.95) 0,rgba(6,8,14,.9) 38%,rgba(6,8,14,.5) 68%,rgba(6,8,14,.34) 100%)}
.kh-panel{position:absolute;left:calc(var(--u)*72);top:50%;transform:translateY(-50%);width:calc(var(--u)*520)}
.kh-panel h1{font:600 calc(var(--u)*62)/1 var(--title);color:#fbf1de;margin-bottom:calc(var(--u)*6)}
.kh-act{display:block;font:600 calc(var(--u)*29)/1.3 var(--title)!important;color:#e8dfd0;margin:calc(var(--u)*7) 0}
.kh-act .rule{margin-top:calc(var(--u)*-3)}
.kh-bench{position:absolute;display:none;top:calc(var(--u)*26);left:50%;transform:translateX(-50%);z-index:9;padding:calc(var(--u)*16) calc(var(--u)*26);background:rgba(8,10,17,.9);color:#e8dfd0;text-align:center;font-size:calc(var(--t)*16)}
.kh-bench.on{display:block}.kh-bench:has(table){pointer-events:auto;top:50%;transform:translate(-50%,-50%);max-height:92%;overflow:auto;user-select:text;-webkit-user-select:text}
.kh-bench p{font:600 calc(var(--u)*24)/1.3 var(--title);color:#fbf1de}.kh-bench i{display:block;color:#cbbfab;max-width:60ch;margin:calc(var(--u)*6) auto}
.kh-bench table{border-collapse:collapse;margin:calc(var(--u)*10) auto;font-variant-numeric:tabular-nums}.kh-bench th,.kh-bench td{padding:calc(var(--u)*2) calc(var(--u)*12);text-align:right;font-weight:400}.kh-bench th{color:#a99d8a}.kh-bench :is(th,td):first-child{text-align:left}.kh-bench td.bad{color:#ffb060}
.kh-bench textarea{width:100%;height:4.2em;background:#05070d;color:#a99d8a;border:0;font:12px/1.4 ui-monospace,monospace;resize:none}.kh-bench button{font:600 calc(var(--u)*24)/1.3 var(--title);color:var(--gold);margin:calc(var(--u)*8) calc(var(--u)*16) 0;cursor:pointer}
.kh-rows{margin:calc(var(--u)*10) 0 calc(var(--u)*8)}
.kh-row{display:grid;grid-template-columns:calc(var(--u)*178) 1fr;align-items:center;outline:none;height:calc(var(--u)*37);font-size:calc(var(--t)*16);color:#cbbfab;cursor:pointer}
.kh-row.sel{color:#fff6e2}
.kh-row>span{position:relative}.kh-row>span::before{content:'';position:absolute;left:calc(var(--u)*-22);top:50%;width:calc(var(--u)*8);height:calc(var(--u)*8);margin-top:calc(var(--u)*-4);background:var(--gold);transform:rotate(45deg) scale(0);transition:transform .2s var(--out)}
.kh-row.sel>span::before{transform:rotate(45deg) scale(1)}
.kh-pick{display:flex;gap:calc(var(--u)*17)}
.kh-pick em{font-style:normal;color:#a2968390;color:#a29683;transition:color .15s}.kh-pick em:hover{color:#e8dfd0}.kh-pick em.is{color:var(--gold)}
.kh-slide{display:flex;align-items:center;gap:calc(var(--u)*16)}
.kh-slide svg{width:calc(var(--u)*240);height:calc(var(--u)*30);touch-action:none}
.kh-slide b{font-weight:500;width:2.4em;color:#e8dfd0}
.kh-mine{position:absolute;right:calc(var(--u)*56);top:50%;transform:translateY(-50%);width:calc(var(--u)*400)}
.kh-mine h2{font:600 calc(var(--u)*30)/1.2 var(--title);color:#fbf1de;margin-bottom:calc(var(--u)*12)}
.kh-mine li{list-style:none;display:grid;grid-template-columns:calc(var(--u)*50) 1fr;gap:0 calc(var(--u)*13);margin-bottom:calc(var(--u)*13);align-items:start}
.kh-mine h3{font:600 calc(var(--u)*22)/1.15 var(--title);color:#fbf1de}
.kh-mine p{font-size:calc(var(--t)*14);line-height:1.36;color:#cbbfab}

/* ---------- offer ---------- */
.kh-offer::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 50% 52%,rgba(6,8,14,.8) 0,rgba(6,8,14,.62) 60%,rgba(6,8,14,.8) 100%);opacity:0;transition:opacity .28s}
.kh-offer.on::before{opacity:1;transition:opacity .5s}
.kh-offer>*{position:relative}
.kh-screen.kh-offer:not(.on){transition:opacity .56s cubic-bezier(.8,0,1,.4),visibility 0s .56s}
.kh-offer{display:flex;flex-direction:column;align-items:center;justify-content:center}
.kh-offer header{text-align:center;margin-bottom:calc(var(--u)*13)}
.kh-offer h1{font:600 calc(var(--u)*42)/1.05 var(--title);color:#fbf1de}
.kh-offer header p{font-style:italic;color:#d0c4ae;font-size:calc(var(--t)*16.5)}
.kh-offer:not(.on)>header,.kh-offer:not(.on)>.kh-hint{opacity:0}
.kh-tiles{display:flex;gap:calc(var(--u)*16)}
.kh-tile{position:relative;width:calc(var(--u)*300);height:calc(var(--u)*525);color:var(--ink)!important;transition:transform .34s var(--out)}
.kh-tile::before{content:'';position:absolute;inset:7% 5% -1%;background:rgba(0,0,0,.75);filter:blur(calc(var(--u)*15));transform:translateY(calc(var(--u)*9));transition:transform .34s var(--out),opacity .34s;opacity:.8}
.kh-tile canvas{position:absolute;inset:0;width:100%;height:100%;transition:opacity .3s}
.kh-tile.sel{transform:translateY(calc(var(--u)*-11)) scale(1.025)}
.kh-tile.sel::before{transform:translateY(calc(var(--u)*20))}
.kh-tile .ink{position:absolute;left:10.5%;right:9.5%;top:59.5%;bottom:5.5%;display:flex;flex-direction:column}
.kh-tile h2{font:700 calc(var(--u)*30)/1 var(--title);letter-spacing:-.01em;color:#25130b;text-shadow:0 1px 0 rgba(255,240,214,.35)}
.kh-tile .slot{display:flex;align-items:center;gap:.5em;font-weight:600;font-size:calc(var(--t)*14.5);margin:calc(var(--u)*5) 0 calc(var(--u)*6);color:#55301b}
.kh-tile .slot em{margin-left:auto;font-weight:500;font-style:italic;color:#4a2a16}
.kh-tile .slot em.gilded{color:#5e3500;font-weight:600}
.kh-tile p{font-size:calc(var(--t)*16);line-height:1.34;font-weight:500;color:#2f1b10;text-wrap:pretty}
.kh-tile .old{margin-top:auto;font-style:italic;font-size:calc(var(--t)*14);color:#4f2d18}
.kh-hint{margin-top:calc(var(--u)*17);display:flex;gap:calc(var(--u)*26);color:#cfc3ae;font-size:calc(var(--t)*14.5)}
.kh-hint span{display:flex;align-items:center;gap:.5em}

/* ---------- death ---------- */
.kh-dead{background:#05060a}
.kh-screen.kh-dead.on{transition:opacity 1.5s ease .25s,visibility 0s}
.kh-dead canvas{position:absolute;inset:0;width:100%;height:100%}
.kh-dead::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,6,10,.78) 0,rgba(5,6,10,.55) 34%,rgba(5,6,10,0) 62%),radial-gradient(ellipse at 60% 45%,rgba(5,6,10,0) 40%,rgba(5,6,10,.75) 100%)}
.kh-dead.won::after{background:linear-gradient(90deg,rgba(10,6,4,.8) 0,rgba(10,6,4,.5) 36%,rgba(10,6,4,0) 60%),radial-gradient(ellipse at 73% 56%,rgba(255,168,70,.2) 0,rgba(255,140,50,.08) 34%,rgba(8,5,4,.72) 100%)}
.kh-dead.won .kh-last{width:calc(var(--u)*540)}
.kh-last h1{font:600 calc(var(--u)*62)/1 var(--title);color:#ffd98a;margin-bottom:calc(var(--u)*18)}
.kh-last .worn{display:flex;flex-direction:row;flex-wrap:wrap;justify-content:flex-start;gap:calc(var(--u)*7);margin:calc(var(--u)*-14) 0 calc(var(--u)*34)}
/* the run is won: the kiln's light comes up before the picture changes */
.kh::before{content:'';position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity 1.6s ease;background:radial-gradient(ellipse at 50% 108%,rgba(255,206,120,.75) 0,rgba(255,140,50,.35) 38%,rgba(255,110,30,0) 78%)}
.kh.dawn::before{opacity:1;transition:opacity 3.4s ease-in}
.kh-last{position:absolute;z-index:1;left:calc(var(--u)*84);top:50%;transform:translateY(-54%);width:calc(var(--u)*500)}
.kh-last blockquote{font:500 calc(var(--u)*45)/1.12 var(--title);font-family:Spectral,Georgia,serif;font-size:calc(var(--u)*35);line-height:1.28;color:#fbf1de;text-wrap:balance}
.kh-last cite{display:block;font-style:italic;font-size:calc(var(--t)*16.5);color:#c4b8a3;margin-top:calc(var(--u)*10)}
.kh-last dl{display:flex;gap:calc(var(--u)*38);margin:calc(var(--u)*38) 0 calc(var(--u)*40)}
.kh-last .news{margin:calc(var(--u)*-18) 0 calc(var(--u)*34);color:#f0c36a;font-size:calc(var(--t)*17)}
.kh-last dd{font:600 calc(var(--u)*38)/1 var(--title);color:#fbf1de}
.kh-last dt{font-size:calc(var(--t)*14.5);color:#b9ad98;margin-top:calc(var(--u)*4)}
.kh-last div{display:flex;flex-direction:column-reverse;justify-content:flex-end}
.kh-mend{font:600 calc(var(--u)*38)/1.1 var(--title)!important;color:var(--gold)!important;display:inline-flex!important;align-items:center;gap:calc(var(--u)*16)}
.kh-mend .kh-glyph{font-size:calc(var(--t)*17);color:#cfc3ae}

/* ---------- loading ---------- */
.kh-load{position:absolute;inset:0;background:#07090f;display:grid;place-content:center;justify-items:center;opacity:0;visibility:hidden;transition:opacity .8s ease,visibility 0s .8s}
.kh-load.on{opacity:1;visibility:visible;transition:none}
.kh-load svg{width:min(calc(var(--u)*520),70vw);height:calc(var(--u)*60)}
.kh-load p{font-style:italic;color:#b3a895;font-size:calc(var(--t)*16);min-height:1.5em}
.kh.still .kh-press,.kh.still .kh-ember .home{animation:none}
.kh.still *,.kh.still *::before{transition-duration:.01s!important}
`;
