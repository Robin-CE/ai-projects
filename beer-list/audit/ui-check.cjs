// Browser checks for the beer list. Needs Playwright + Chromium; serves the repository itself, no network.
// node beer-list/audit/ui-check.cjs    KNOWN = weakness found in the December 2026 audit, not yet fixed.
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const rows = JSON.parse(fs.readFileSync(path.join(root, 'beer-list/catalogue.json')));
let bad = 0;
const check = (ok, what, got) => { if (!ok) bad++; console.log(ok ? 'PASS ' : 'FAIL ', what, ok ? '' : JSON.stringify(got)); };
const known = (ok, what, got) => console.log(ok ? 'FIXED' : 'KNOWN', what, JSON.stringify(got));
const server = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
});
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/beer-list/`, b = await chromium.launch();
  const open = async opt => { const p = await (await b.newContext(opt)).newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.goto(url); await p.waitForSelector('.beer'); return p; };
  for (const [w, h, scheme] of [[320, 568, 'light'], [390, 844, 'light'], [430, 932, 'dark'], [1280, 900, 'light']]) {
    const p = await open({ viewport: { width: w, height: h }, colorScheme: scheme });
    const over = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(await p.locator('.beer').count() === rows.length, `${w}px shows all ${rows.length} rows`);
    check(await over() <= 0, `${w}px has no sideways scroll`, await over());
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
    check(await over() <= 0, `${w}px has none with all details open`, await over());
    check(!p.errs.length, `${w}px has no script errors`, p.errs);
    const m = await p.evaluate(() => Math.min(...[...document.querySelectorAll('.beer a')].map(e => e.getBoundingClientRect().height)));
    known(m >= 24, `${w}px smallest link height is at least 24px`, Math.round(m));
  }
  const p = await open({ viewport: { width: 390, height: 844 } }), n = () => p.locator('.beer').count();
  const find = async q => { await p.fill('#search', q); const c = await n(); await p.fill('#search', ''); return c; };
  check(await find('pohjala') > 0 && await find('pohjala') === await find('Põhjala'), 'search ignores accents');
  check(await find('zzz') === 0, 'search with no match is empty');
  for (const [a, c] of [['0.33', '0,33'], ['weissbier', 'weißbier'], ['to øl', 'to ol'], ['gluten free', 'gluteeniton']]) { const g = [await find(a), await find(c)]; known(g[0] === g[1], `"${a}" and "${c}" find the same rows`, g); }
  for (const s of ['score', 'votes']) {
    await p.selectOption('#sort', s);
    const names = await p.locator('.beer .name').allTextContents(), by = new Map(rows.map(r => [r.name, r])), v = names.map(x => by.get(x.trim())?.[s] ?? null);
    const k = v.filter(x => x !== null);
    check(v.slice(0, k.length).every(x => x !== null) && k.every((x, i) => !i || k[i - 1] >= x), `${s} sort is descending, rows without an Exact value last`, v.slice(0, 5));
  }
  await p.selectOption('#sort', 'score'); await p.selectOption('#status', 'Pooled');
  check(await n() === rows.filter(r => r.status === 'Pooled').length, 'status filter count');
  await p.reload(); await p.waitForSelector('.beer');
  known(await p.inputValue('#status') === 'Pooled', 'filters survive a reload', await p.inputValue('#status'));
  await p.focus('#search'); for (let i = 0; i < 4; i++) await p.keyboard.press('Tab'); await p.keyboard.press('Enter');
  check(await p.locator('details[open]').count() === 1, 'details open from the keyboard');
  for (const [k, reply] of [['server error', { status: 500 }], ['broken JSON', { body: '{' }]]) {
    const q = await p.context().newPage(); await q.route('**/catalogue.json', r => r.fulfill(reply)); await q.goto(url); await q.waitForTimeout(300);
    check(await q.locator('.beer').count() === 0 && (await q.textContent('#count')).trim().length > 0, `${k} shows a message`, await q.textContent('#count'));
  }
  await b.close(); server.close(); console.log(bad ? `${bad} FAILED` : 'All required checks passed'); process.exitCode = bad ? 1 : 0;
})();
