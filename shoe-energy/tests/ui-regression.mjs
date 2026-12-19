import { readFileSync } from 'node:fs';
import { runInContext, createContext } from 'node:vm';
import assert from 'node:assert/strict';
// Run from shoe-energy/ with Node 20+ and the pinned LinkeDOM worker:
// curl -fsSL https://cdn.jsdelivr.net/npm/linkedom@0.18.12/worker.js -o /tmp/shoe-linkedom.mjs
// Verify SHA-256: 196efeb17c260e001979dbc54a3c30e701a881c6e8a3eedaddc5ad83c99ee5ff
// SHOE_TEST_DOM=/tmp/shoe-linkedom.mjs node tests/ui-regression.mjs
const { parseHTML } = await import(process.env.SHOE_TEST_DOM ?? './linkedom.mjs');
const read = p => readFileSync(p, 'utf8');
const {document, window} = parseHTML(read('index.html'));
const select = window.HTMLSelectElement.prototype;
if (!Object.getOwnPropertyDescriptor(select, 'value').set) {
  Object.defineProperty(select, 'value', {
    configurable: true, get() { return this._value ?? this.options[0]?.value; },
    set(value) { this._value = value; }
  });
}
const context = createContext({document, window: {scrollTo() {}}, alert: assert.fail, setTimeout, clearTimeout});
runInContext(read('view-tools.js'), context, {filename: 'view-tools.js'});
runInContext(read('data.js'), context, {filename: 'data.js'});
runInContext(read('catalogue.js'),context,{filename:'catalogue.js'});
assert(context.window.CATALOGUE,'Validated catalogue required');
const shoes = context.window.SHOE_DATA.shoes;
const evoFixture = shoes.find(x => x.slug === 'adidas-adizero-evo-sl-2');
assert(evoFixture?.labs?.runrepeat?.forefoot);
runInContext(read(process.argv[2] ?? 'app.js'), context, {filename: process.argv[2] ?? 'app.js'});
const $ = s => document.querySelector(s);
const click = s => { const el = $(s); assert(el, 'Missing ' + s); el.dispatchEvent(new window.Event('click', {bubbles:true})); };
const change = (s, val, event='change') => { const el = $(s); el.value=val; el.dispatchEvent(new window.Event(event, {bubbles:true})); };
const active = s => $(s).getAttribute('aria-pressed');
const cards = () => [...document.querySelectorAll('#shoe-list .shoe')];
const count = () => $('#result-count').textContent;
const result = () => cards().map(x=>x.querySelector('.shoe-name').textContent).join('|')+' / '+count();
const summary = () => $('#active-filter-summary').textContent;
assert(cards().length > 0);
const initial = result();
assert.equal($('[data-lab]'),null); assert.match(summary(), /RunRepeat/);
click('[data-zone=heel]'); assert.equal(active('[data-zone=heel]'), 'true'); assert.match(summary(), /Heel/); assert.notEqual(result(), initial);
click('[data-terrain=trail]'); assert.equal(active('[data-terrain=trail]'), 'true'); assert(cards().length > 0);
change('#sort-select','lug'); assert(cards()[0].querySelector('.tinyunit').textContent.includes('lug depth'));
click('#reset'); assert.equal(result(), initial);
click('[data-category=supertrainer]'); assert.equal(active('[data-category=supertrainer]'), 'true'); assert(cards().length > 0); assert.notEqual(result(), initial);
change('#search','Evo SL 2','input'); await new Promise(resolve=>setTimeout(resolve,200));
const evo = cards().find(x=>x.querySelector('.shoe-name').textContent.includes('EVO SL 2'));
assert(evo);
assert(evo.textContent.includes(evoFixture.labs.runrepeat.forefoot.toFixed(1)+'% ER'));
assert(evo.textContent.includes(evoFixture.labs.runrepeat.weight.toFixed(1)+' g'));
const slug = evo.querySelector('[data-open]').dataset.open;
click('[data-open="'+slug+'"]'); assert($('#dialog-overlay').classList.contains('open')); assert.equal($('#detail-content').querySelectorAll('.data-card').length,1); assert.match($('#detail-content').textContent,/RunRepeat/i);
click('#close-dialog'); click('[data-add="'+slug+'"]'); click('[data-page=compare]');
assert.match($('#compare-list').textContent,/RunRepeat/); assert.doesNotMatch($('#compare-list').textContent,/Other lab/);
click('[data-page=ranking]'); change('#weight-max', '0', 'input'); assert.equal(cards().length,0);
change('#weight-max', String(Math.ceil(evoFixture.labs.runrepeat.weight)), 'input'); assert(cards().some(c=>c.querySelector('[data-open]').dataset.open===slug));
click('#reset'); assert.equal(result(), initial);
console.log('PASS: startup, RunRepeat only, zone, trail sorting, purpose, search, details, compare, weight, reset');
