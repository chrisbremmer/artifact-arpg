// For tools/film.mjs: the real game with a bot, its rooms refilled with chosen enemies. DEFS=stoker,cinderling SECS=20 COUNT=6 WANT=stoker.blow@0.5,... node tools/film.mjs 'http://localhost:5180/?bot&room=5&q=medium' /tmp/x_ tools/enemy-film.mjs
// Takes a picture the first time each wanted move is that far along (seconds) and close to the hero, plus one at the end; reports deaths and moves seen.
const defs = (process.env.DEFS ?? 'waster').split(','), secs = +(process.env.SECS ?? 20), count = +(process.env.COUNT ?? 6), want = (process.env.WANT ?? '').split(',').filter(Boolean).map(s => { const [k, t] = s.split('@'), [def, move] = k.split('.'); return { def, move, t: +(t ?? 0) }; });
export default async ({ go, shot, page }) => {
  await page.evaluate(([defs, count]) => { const g = window.game; g.fill = () => { const w = g.world, r = w.room; if (r.filled) return; r.filled = true; r.waves = [0, 1, 2].map(k => Array.from({ length: count + k }, (_, i) => ({ def: defs[i % defs.length], elite: k === 2 && i === 0 }))); if (r.wave >= 0) { r.wave = -1; w.actors.length = 0; } w.waveT = 0.2; }; g.fill(); }, [defs, count]);
  const seen = {}; let kills = 0;
  for (let t = 0; t < secs; t += 0.2) {
    await go(0.2, 1 / 30); const s = await page.evaluate(() => { const g = window.game, w = g.world; g.fill(); w.hero.hp = w.hero.maxHp; let bad = 0; for (const [id, v] of g.views) v.root.traverse(o => { if (o.isBone && !Number.isFinite(o.position.x + o.position.y + o.quaternion.w)) bad = id; }); return { bad, kills: w.kills, a: w.actors.filter(a => a.spawnT <= 0).map(a => [a.def, a.move.name, a.move.t, Math.hypot(a.x - w.hero.x, a.z - w.hero.z)]) }; });
    if (s.bad) console.log('bad bones on', s.bad, 'at', t); kills = s.kills; for (const [d, m, mt, dist] of s.a) { seen[d + '.' + m] = (seen[d + '.' + m] ?? 0) + 1; const i = want.findIndex(q => q.def === d && q.move === m && mt >= q.t && dist < 6); if (i >= 0) { const q = want.splice(i, 1)[0]; await shot(`${q.def}-${q.move}`); } }
  }
  await shot('end'); console.log(JSON.stringify({ kills, seen, notSeen: want.map(q => q.def + '.' + q.move) }));
};
