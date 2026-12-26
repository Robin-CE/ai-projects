// Browser checks for the beer list. Needs Playwright + Chromium; serves the repository itself, no network.
// node beer-list/audit/ui-check.cjs
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const rows = JSON.parse(fs.readFileSync(path.join(root, 'beer-list/catalogue.json')));
let bad = 0;
const check = (ok, what, got) => { if (!ok) bad++; console.log(ok ? 'PASS ' : 'FAIL ', what, ok ? '' : JSON.stringify(got)); };
const server = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
});
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/beer-list/`, b = await chromium.launch();
  const open = async opt => { const p = await (await b.newContext(opt)).newPage(); p.errs = []; p.setDefaultTimeout(5000); p.on('pageerror', e => p.errs.push(e.message)); await p.goto(url); await p.waitForSelector('.beer'); return p; };
  await Promise.all([[320, 568, 'light'], [390, 844, 'light'], [430, 932, 'dark'], [1280, 900, 'light']].map(async ([w, h, scheme]) => {
    const p = await open({ viewport: { width: w, height: h }, colorScheme: scheme });
    const over = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(await p.locator('.beer').count() === rows.length, `${w}px shows all ${rows.length} rows`);
    check(await over() <= 0, `${w}px has no sideways scroll`, await over());
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
    check(await over() <= 0, `${w}px has none with all details open`, await over());
    check(!p.errs.length, `${w}px has no script errors`, p.errs);
    const m = await p.evaluate(() => Math.min(...[...document.querySelectorAll('.beer a, summary, button:not([hidden])')].map(e => e.getBoundingClientRect().height)));
    check(m >= 44, `${w}px touch targets are at least 44px`, Math.round(m));
  }));
  const p = await open({ viewport: { width: 390, height: 844 } }), n = () => p.locator('.beer').count();
  const find = async q => { await p.fill('#search', q); const c = await n(); await p.fill('#search', ''); return c; };
  check(await find('pohjala') > 0 && await find('pohjala') === await find('Põhjala'), 'search ignores accents');
  check(await find('zzz') === 0, 'search with no match is empty');
  for (const [a, c] of [['0.33', '0,33'], ['weissbier', 'weißbier'], ['to øl', 'to ol'], ['gluten free', 'gluteeniton']]) { const g = [await find(a), await find(c)]; check(g[0] === g[1], `"${a}" and "${c}" find the same rows`, g); }
  check(await find('alcohol free') === rows.filter(r => r.abv <= 0.5).length, '"alcohol free" finds every beer up to 0.5%');
  const names = () => p.locator('.beer .name').allTextContents(), byName = new Map(rows.map(r => [r.name, r]));
  const ranks = (await names()).map(x => byName.get(x).rank), known = ranks.filter(x => x !== null);
  check(ranks.slice(0, known.length).every((x, i) => x !== null && (!i || ranks[i - 1] <= x)), 'best rated first, unranked last', ranks.slice(0, 5));
  const shown = await p.locator('.beer').evaluateAll(a => a.map(e => [e.querySelector('.name').textContent, e.querySelector('.rank').textContent, getComputedStyle(e).borderLeftColor]));
  check(shown.every(([x, r]) => r === (byName.get(x).rank === null ? 'Not ranked' : (byName.get(x).approx ? '≈ ' : '') + '#' + byName.get(x).rank)), 'rank labels match the data');
  check(new Set(shown.map(x => x[2])).size === new Set(rows.map(r => r.hue)).size, 'one colour per level, grey when unranked');
  check((await p.locator('.meta').allTextContents()).filter(x => x.includes('store not confirmed')).length === rows.filter(r => /store not shown/.test(r.priceSource)).length, 'unconfirmed prices are marked');
  check(!/\d\.\d\d(?!\d)/.test((await p.locator('#list').innerText()).replace(/€[\d.]+/g, '')), 'no score shown');
  await p.fill('#search', 'karhu'); await p.reload(); await p.waitForSelector('.beer');
  check(await p.inputValue('#search') === 'karhu', 'filters survive a reload');
  await p.click('#clear'); check(await n() === rows.length && await p.locator('#clear').isHidden(), 'clear button');
  await p.selectOption('#sort', 'price'); const v = (await names()).map(x => byName.get(x).price), k = v.filter(x => x !== null);
  check(v.slice(0, k.length).every((x, i) => x !== null && (!i || v[i - 1] <= x)), 'price sort is ascending, missing prices last');
  await p.locator('summary').first().click(); await p.selectOption('#sort', 'name'); check(await p.locator('details[open]').count() === 1, 'open details stay open after sorting'); await p.locator('details[open] summary').click();
  const hosts = await p.locator('main a').evaluateAll(a => [...new Set(a.map(x => x.hostname))]);
  check(hosts.join() === 'www.k-ruoka.fi' && rows.every(r => !('score' in r) && !('votes' in r)), 'only shop links, and no scores in the data', hosts);
  await p.focus('#search'); for (let i = 0; i < 4; i++) await p.keyboard.press('Tab'); await p.keyboard.press('Enter');
  check(await p.locator('details[open]').count() === 1, 'details open from the keyboard');
  for (const [k, reply] of [['server error', { status: 500 }], ['broken JSON', { body: '{' }]]) {
    const q = await p.context().newPage(); await q.route('**/catalogue.json', r => r.fulfill(reply)); await q.goto(url); await q.waitForTimeout(300);
    check(await q.locator('.beer').count() === 0 && (await q.textContent('#count')).trim().length > 0, `${k} shows a message`, await q.textContent('#count'));
  }
  await b.close(); server.close(); console.log(bad ? `${bad} FAILED` : 'All required checks passed'); process.exitCode = bad ? 1 : 0;
})();
