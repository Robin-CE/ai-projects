"""Read-only checks of ../catalogue.json. Standard library only, no network. Exits 1 on an error.
python3 beer-list/audit/audit.py"""
import json, re, sys, pathlib, collections as C
R = json.loads((pathlib.Path(__file__).parent.parent / 'catalogue.json').read_text())
FIELDS = {'id', 'name', 'group', 'abv', 'price', 'priceSource', 'k', 'rank', 'hue', 'approx'}
bad = 0
def rule(level, what, rows):
    global bad; bad += level == 'error' and len(rows)
    print(f"{level:6}{what:46}{len(rows):4}  {' '.join(map(str, rows[:14]))}{' …' if len(rows) > 14 else ''}")
def ids(f): return [r['id'] for r in R if f(r)]
def number(p, r): m = re.search(p, r['name'], re.I); return m and float(m[1].replace(',', '.'))
def size(r): return number(r'(\d*[.,]\d+)\s*l', r)
def pack(r): return number(r'(\d+)-pack', r) or 1
def ean_ok(r): m = re.search(r'-(\d{13})$', r['k']); return m and sum(int(c) * (3 if j % 2 else 1) for j, c in enumerate(m[1])) % 10 == 0
def many(key): c = C.Counter(r[key] for r in R); return ids(lambda r: c[r[key]] > 1)
rule('error', 'Missing or extra field', ids(lambda r: set(r) != FIELDS))
rule('error', 'Repeated id', many('id'))
rule('error', 'Repeated name', many('name'))
rule('error', 'ABV or price out of range', ids(lambda r: not 0 <= r['abv'] <= 20 or (r['price'] is not None and not 0 < r['price'] < 100)))
rule('error', 'ABV differs from the listing name', ids(lambda r: number(r'(\d+(?:[.,]\d+)?)\s*%', r) != r['abv']))
rule('error', 'K-Ruoka link has a bad EAN', ids(lambda r: r['k'] and not ean_ok(r)))
ranked = sorted((r['rank'], r['hue']) for r in R if r['rank'] is not None)
rule('error', 'Only one of rank and colour set', ids(lambda r: (r['rank'] is None) != (r['hue'] is None)))
rule('error', 'Rank is not 1 + number of better listings', ids(lambda r: r['rank'] is not None and sum(k < r['rank'] for k, _ in ranked) != r['rank'] - 1))
rule('error', 'Colour outside red 0 to green 120', ids(lambda r: r['hue'] is not None and not 0 <= r['hue'] <= 120))
rule('error', 'Better rank has a redder colour', [b for a, b in zip(ranked, ranked[1:]) if b[1] > a[1]])
rule('error', 'Approximate without a rank', ids(lambda r: r['approx'] and r['rank'] is None))
rule('info', 'Approximate rank', ids(lambda r: r['approx']))
rule('info', 'Not ranked', ids(lambda r: r['rank'] is None))
rule('info', 'No price', ids(lambda r: r['price'] is None))
rule('info', 'No K-Ruoka link', ids(lambda r: not r['k']))
rule('info', 'No size in the name', ids(lambda r: size(r) is None))
print(len(R), 'listings;', bad, 'errors'); sys.exit(bool(bad))
