// Screenshot (and console errors) of a page, rendered on the real GPU.
// node tools/shot.mjs <url> <out.png> [--w 1280] [--h 720] [--dpr 1] [--wait 1500] [--eval "js run before the shot"] [--after 300] [--headed]
import { chromium } from 'playwright';
const a = process.argv.slice(2), o = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const [url, out] = a;
const b = await chromium.launch({ headless: !a.includes('--headed'), channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +o('w', 1280), height: +o('h', 720) }, deviceScaleFactor: +o('dpr', 1) });
let errs = 0;
p.on('console', m => { if (['error', 'warning'].includes(m.type())) { errs++; console.log(m.type() + ':', m.text().slice(0, 1500)); } else if (a.includes('--log')) console.log(m.text()); });
p.on('pageerror', e => { errs++; console.log('pageerror:', e.stack || e.message); });
await p.goto(url); await p.waitForTimeout(+o('wait', 1500));
if (o('eval')) { const r = await p.evaluate(o('eval')); if (r !== undefined) console.log(JSON.stringify(r)); await p.waitForTimeout(+o('after', 300)); }
await p.screenshot({ path: out }); console.log('saved', out, errs ? errs + ' console problems' : 'console clean');
await b.close();
