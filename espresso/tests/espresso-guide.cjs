// Espresso guide checks. Needs Playwright + Chromium. Run from anywhere: node espresso/tests/espresso-guide.cjs
// Set SHOTS=/some/dir to also save screenshots.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let failed = 0;
const ok = (cond, name, info) => { if (!cond) failed++; if (!cond || info === true) console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(info))); };
const group = async (name, fn) => { const before = failed; try { await fn(); } catch (e) { failed++; console.log('FAIL ' + name + ' threw: ' + e.message); } console.log((failed === before ? 'pass ' : 'FAIL ') + name); };

const server = http.createServer((q, r) => {
  const f = q.url === '/' ? 'index.html' : q.url.slice(1);
  if (!['index.html', 'espresso-icon.png'].includes(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': f.endsWith('png') ? 'image/png' : 'text/html; charset=utf-8' }); r.end(fs.readFileSync(path.join(root, f)));
});
const shown = p => p.evaluate(() => [...document.querySelectorAll('.recipe')].filter(e => e.getClientRects().length).map(e => e.querySelector('h2').textContent));
const sizes = { small: { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }, phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, landscape: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, desktop: { viewport: { width: 1280, height: 900 } } };

(async () => {
  await new Promise(r => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`;
  const b = await chromium.launch();

  for (const [name, opts] of Object.entries(sizes)) await group(`${name}: all 14 drinks, full guide and Brew view`, async () => {
    const c = await b.newContext(opts), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('response', r => r.status() >= 400 && errs.push(r.url()));
    await p.goto(url);
    const ids = await p.$$eval('.radio', r => r.map(e => e.id));
    ok(ids.length === 14, 'fourteen drinks', ids);
    for (const id of ids) {
      await p.click(`label[for="${id}"]`);
      const label = await p.textContent(`label[for="${id}"]`), vis = await shown(p);
      ok(vis.length === 1 && vis[0] === label, `${id} shows only its recipe`, vis);
      const overflow = () => p.evaluate(() => {
        const bad = document.documentElement.scrollWidth > innerWidth ? ['page'] : [];
        for (const e of document.querySelectorAll('.recipe *')) { if (!e.getClientRects().length) continue; const r = e.getBoundingClientRect(), a = e.closest('.metric,.recipe').getBoundingClientRect(); if (r.right > a.right + 1 || r.left < a.left - 1) bad.push(e.textContent.slice(0, 40)); }
        return bad;
      });
      let o = await overflow(); ok(!o.length, `${id} fits`, o);
      await p.click('#brew-toggle');
      const v = await p.evaluate(() => ({ full: [...document.querySelectorAll('.steplist,.picker,.details,.metrics')].some(e => e.getClientRects().length), lists: [...document.querySelectorAll('.brewlist')].filter(e => e.getClientRects().length).length, y: scrollY, h: document.documentElement.scrollHeight }));
      ok(!v.full && v.lists === 1 && v.y === 0, `${id} Brew view`, v);
      if (name === 'phone') ok(v.h <= 844, `${id} Brew view fits one phone screen`, v.h);
      o = await overflow(); ok(!o.length, `${id} Brew view fits width`, o);
      if (process.env.SHOTS && ['drink-iced-latte', 'drink-lattemac'].includes(id)) await p.screenshot({ path: `${process.env.SHOTS}/${name}-${id}-brew.png` });
      await p.click('#brew-toggle');
      ok((await shown(p)).length === 1, `${id} returns to the full guide`);
      if (process.env.SHOTS && ['drink-iced-latte', 'drink-lattemac'].includes(id)) await p.screenshot({ path: `${process.env.SHOTS}/${name}-${id}.png`, fullPage: true });
    }
    ok(!errs.length, 'no errors', errs); await c.close();
  });

  await group('recipe numbers agree between card, steps and Brew view', async () => {
    const c = await b.newContext(), p = await c.newPage(); await p.goto(url);
    const data = await p.$$eval('.recipe', rs => rs.map(r => ({
      name: r.querySelector('h2').textContent, metrics: [...r.querySelectorAll('.metric b')].map(e => e.textContent),
      strip: [...r.querySelectorAll('.milkstrip b')].map(e => e.textContent), steps: [...r.querySelectorAll('.steplist>li')].map(e => e.textContent),
      nums: [...r.querySelectorAll('.steplist .num')].map(e => +e.textContent), reset: parseInt(r.querySelector('.reset b').textContent), brew: r.querySelector('.brewlist').textContent })));
    const shared = {};
    for (const d of data) {
      const yieldG = d.metrics[0].match(/→ (\d+)/)[1], steps = d.steps.join(' ');
      ok(d.nums.every((n, i) => n === i + 1) && d.reset === d.nums.length + 1, `${d.name} numbering`, d.nums);
      ok(steps.includes(`Pull ${yieldG} g`) && steps.includes(`stop near ${yieldG} g`) && d.brew.includes(`Pull ${yieldG} g`), `${d.name} yield`, yieldG);
      if (steps.includes('cold milk manually')) {
        const milk = parseInt(d.metrics[1]), pour = d.metrics[2].replace(' g', ''), jug = parseInt(d.metrics[3]);
        ok(steps.includes(`Steam ${milk} g`) && d.brew.includes(`Steam ${milk} g`), `${d.name} milk in`, milk);
        const want = d.name === 'Espresso macchiato' ? '5–10' : pour;
        ok(steps.includes(`≈${want} g`) && d.brew.includes(`≈${want} g`), `${d.name} milk poured`, want);
        ok(steps.includes(`${jug} ml pitcher`) && d.brew.includes(`${jug} ml pitcher`), `${d.name} pitcher`, jug);
        for (const x of d.strip.slice(0, 2)) ok(steps.includes(x) && d.brew.includes(x), `${d.name} ${x}`, d.brew);
        (shared.grind ||= new Set()).add(d.steps[2]); (shared.tamp ||= new Set()).add(d.steps[3]);
      }
    }
    for (const k in shared) ok(shared[k].size === 1, `shared ${k} step is identical`, shared[k].size);
    await c.close();
  });

  await group('selection is remembered; bad or blocked storage is harmless', async () => {
    const c = await b.newContext(), p = await c.newPage(); await p.goto(url);
    await p.click('label[for="drink-mocha"]'); await p.reload(); ok((await shown(p))[0] === 'Mocha', 'restored', await shown(p));
    await p.evaluate(() => localStorage.setItem('espresso-guide:drink', 'brew-toggle')); await p.reload(); ok((await shown(p))[0] === 'Cortado', 'invalid value ignored', await shown(p));
    await c.close();
    const c2 = await b.newContext(), q = await c2.newPage(), errs = []; q.on('pageerror', e => errs.push(e.message));
    await q.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
    await q.goto(url); await q.click('label[for="drink-latte"]'); ok((await shown(q))[0] === 'Caffè latte' && !errs.length, 'blocked storage', errs); await c2.close();
  });

  await group('works without JavaScript', async () => {
    const c = await b.newContext({ javaScriptEnabled: false }), p = await c.newPage(); await p.goto(url);
    await p.click('label[for="drink-affogato"]');
    ok(await p.locator('.item-affogato').isVisible() && !await p.locator('.item-cortado').isVisible() && !await p.locator('.brewbar').isVisible(), 'picker works, no dead Brew button', {}); await c.close();
  });

  await group('screen wake lock follows Brew view', async () => {
    const c = await b.newContext(), p = await c.newPage();
    await p.addInitScript(() => { window.held = 0; window.asked = 0; Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { held++; asked++; const t = new EventTarget(); let live = true; t.release = async () => { if (live) { live = false; held--; t.dispatchEvent(new Event('release')); } }; window.sentinel = t; return t; } } }); });
    await p.goto(url); ok(await p.evaluate(() => held) === 0, 'not held at start', {});
    await p.click('#brew-toggle'); ok(await p.evaluate(() => held) === 1 && await p.textContent('#brew-status') === 'Screen stays awake', 'held in Brew view', {});
    await p.evaluate(async () => { await sentinel.release(); }); ok(await p.textContent('#brew-status') === '', 'status clears when the system drops it', {});
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(50); ok(await p.evaluate(() => held) === 1, 'reacquired on return', {});
    await p.click('#brew-toggle'); ok(await p.evaluate(() => held) === 0 && await p.textContent('#brew-status') === '', 'released on exit', {});
    await p.evaluate(() => { document.querySelector('#brew-toggle').click(); document.querySelector('#brew-toggle').click(); }); await p.waitForTimeout(50); ok(await p.evaluate(() => held) === 0, 'fast double tap leaves nothing held', {});
    await c.close();
  });

  await group('accessibility: contrast, text size, targets, names, keyboard', async () => {
    const c = await b.newContext(sizes.phone), p = await c.newPage(); await p.goto(url);
    const audit = () => p.evaluate(() => {
      const P = s => s.match(/[\d.]+/g).map(Number), L = v => { const f = v.slice(0, 3).map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
      const bad = new Set();
      for (const e of document.querySelectorAll('body *')) {
        if (!e.getClientRects().length || e.closest('.sr') || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
        const s = getComputedStyle(e); let q = e, bg = [255, 255, 255];
        while (q) { const x = P(getComputedStyle(q).backgroundColor); if (x.length < 4 || x[3] > 0) { bg = x; break; } q = q.parentElement; }
        const a = L(P(s.color)), d = L(bg), r = (Math.max(a, d) + .05) / (Math.min(a, d) + .05);
        if (r < 4.5) bad.add(`contrast ${r.toFixed(2)} ${e.className || e.tagName} ${s.color}`); if (parseFloat(s.fontSize) < 11) bad.add(`font ${s.fontSize} ${e.className || e.tagName}`);
      }
      return [...bad];
    });
    await p.addStyleTag({ content: '.recipe{display:block!important}' }); await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
    let a = await audit(); ok(!a.length, 'full guide text', a);
    await p.click('#brew-toggle'); a = await audit(); ok(!a.length, 'Brew view text', a);
    await p.reload();
    const t = await p.$$eval('.picker label,.brewbar button,summary', e => e.map(x => x.getBoundingClientRect().height)); ok(Math.min(...t) >= 44, 'targets at least 44px high', t);
    ok(await p.getByRole('radio', { name: 'Drink: Flat white', exact: true }).count() === 1, 'radios are named with their group', {});
    ok(await p.locator('.item-cortado').getByRole('listitem').count() === 7, 'steps are a list', {});
    await p.focus('#drink-cortado'); await p.keyboard.press('ArrowRight'); ok((await shown(p))[0] === 'Mini flat white', 'arrow keys', await shown(p));
    await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); ok(await p.locator('.item-mini-flat .brewlist').isVisible() && await p.evaluate(() => document.activeElement.id) === 'brew-toggle', 'Brew view by keyboard keeps focus', {});
    ok((await p.request.get(url + await p.getAttribute('link[rel="apple-touch-icon"]', 'href'))).ok(), 'icon loads', {});
    await c.close();
  });

  await b.close(); server.close(); console.log(failed ? `${failed} failure(s)` : 'All checks passed'); process.exit(failed ? 1 : 0);
})();
