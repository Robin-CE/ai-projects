"""Read-only audit of ../catalogue.json. Standard library only, no network.
python3 beer-list/audit/audit.py [evidence.json] [out.json]   Row IDs are 0-based array positions.
The evidence file holds observations of a third-party site and is kept outside this public repository.
Without it, the four evidence rules are left out rather than reported as zero."""
import json, re, sys, hashlib, pathlib, collections as C
HERE = pathlib.Path(__file__).parent
raw = (HERE.parent / 'catalogue.json').read_bytes(); R = json.loads(raw); EV = json.loads(pathlib.Path(sys.argv[1]).read_text()) if len(sys.argv) > 1 else None
FIELDS = ['name','beer','group','abv','price','priceSource','score','votes','status','other','otherVotes','note','url','k']
X = {}
def rule(sev, key, what, rows): X[key] = {'severity': sev, 'what': what, 'count': len(rows), 'rows': rows}
def ids(f): return [i for i, r in enumerate(R) if f(r)]
def uid(r): m = re.search(r'/b/[^/]+/(\d+)', r['url']); return m and m[1]
def size(r): m = re.search(r'(\d*[.,]\d+)\s*l', r['name'], re.I); return float(m[1].replace(',', '.')) if m else None
def pack(r): m = re.search(r'(\d+)-pack', r['name']); return int(m[1]) if m else 1
def ean(r): m = re.search(r'-(\d{13})$', r['k']); return m and m[1]
def ean_ok(e): return sum(int(c) * (3 if j % 2 else 1) for j, c in enumerate(e)) % 10 == 0
ST = {'Exact', 'Pooled', 'Reference', 'Unverified'}
def bad_shape(r):
    s, v, o, ov = (r[k] is not None for k in ('score', 'votes', 'other', 'otherVotes'))
    want = {'Exact': (1, 1, 0, 0), 'Pooled': (0, 0, 1, 1), 'Reference': (0, 0, 1, 1), 'Unverified': (0, 0, 0, 0)}[r['status']]
    return (s, v, o, ov) != tuple(map(bool, want))
rule('error', 'schema', 'Missing or extra field', ids(lambda r: sorted(r) != sorted(FIELDS)))
rule('error', 'status_shape', 'Rating fields inconsistent with status', ids(lambda r: r['status'] not in ST or bad_shape(r)))
rule('error', 'range', 'Value out of range', ids(lambda r: not 0 <= r['abv'] <= 20 or any(r[k] is not None and not 0 < r[k] <= 5 for k in ('score', 'other')) or (r['price'] is not None and not 0 < r['price'] < 100) or any(r[k] is not None and (r[k] < 1 or r[k] % 1) for k in ('votes', 'otherVotes'))))
rule('error', 'dup_name', 'Repeated listing name', [i for i, r in enumerate(R) if sum(q['name'] == r['name'] for q in R) > 1])
rule('error', 'abv_vs_name', 'ABV differs from the listing name', ids(lambda r: float(re.search(r'(\d+(?:[.,]\d+)?)\s*%', r['name'])[1].replace(',', '.')) != r['abv']))
rule('error', 'ean_checksum', 'EAN in K-Ruoka URL fails its check digit', ids(lambda r: r['k'] and not (ean(r) and ean_ok(ean(r)))))
by = C.defaultdict(list)
for i, r in enumerate(R): by[uid(r)].append(i)
rule('error', 'same_beer_different_rating', 'Exact rows for one Untappd ID disagree', [v for v in by.values() if len({(R[i]['score'], R[i]['votes']) for i in v if R[i]['status'] == 'Exact'}) > 1])
if EV: rule('high', 'evidence_not_found', 'Exact, but entry not found in the search index', ids(lambda r: r['status'] == 'Exact' and EV['exact'].get(uid(r), {}).get('found') == 'none'))
if EV: rule('high', 'index_abv_differs', 'Exact, but index ABV differs', ids(lambda r: r['status'] == 'Exact' and (EV['exact'].get(uid(r)) or {}).get('abv') is not None and abs(EV['exact'][uid(r)]['abv'] - r['abv']) >= 0.1))
if EV: rule('info', 'evidence_partial', 'Exact, but ID and ABV not both seen', ids(lambda r: r['status'] == 'Exact' and EV['exact'].get(uid(r), {}).get('found') in ('list', 'noabv', 'named')))
if EV: rule('info', 'count_behind_index', 'Stored count is at least 10% below a count seen in the index, so the stored reading is old', ids(lambda r: r['status'] == 'Exact' and (EV['exact'].get(uid(r), {}).get('count') or 0) >= 1.1 * r['votes']))
if EV: rule('high', 'id_only_in_non_exact', 'Non-Exact row whose stored ID never appeared in results', ids(lambda r: r['status'] != 'Exact' and EV['non_exact'].get(uid(r), {}).get('finding', '').startswith('ID n')))
rule('medium', 'url_shape', 'Untappd URL is not a plain beer page', ids(lambda r: not re.fullmatch(r'https://untappd\.com/b/[a-z0-9-]+/\d+', r['url'])))
rule('medium', 'beer_field_is_retail_title', 'Beer name holds the retailer title', ids(lambda r: re.search(r'\d,\d+ ?l|pack|alkoholiton olut', r['beer'])))
rule('medium', 'group_split', 'One beer in two style groups', [v for v in by.values() if len({R[i]['group'] for i in v}) > 1])
rule('medium', 'cross_time', 'Note says score or count came from an older or different observation', ids(lambda r: re.search(r'crawled [\dab].*(earlier)|Earlier same-day', r['note'])))
g = C.defaultdict(list)
for i, r in enumerate(R): g[(uid(r), r['abv'], size(r), pack(r))].append(i)
rule('medium', 'possible_duplicates', 'Same beer, ABV, size and pack listed twice; container unknown', [v for v in g.values() if len(v) > 1])
rule('medium', 'low_count', 'Exact score from fewer than 100 ratings', ids(lambda r: r['votes'] is not None and r['votes'] < 100))
rule('info', 'no_price', 'Price missing', ids(lambda r: r['price'] is None))
rule('info', 'no_k_link', 'K-Ruoka link missing', ids(lambda r: not r['k']))
rule('info', 'no_size', 'No size in listing name', ids(lambda r: size(r) is None))
rule('info', 'no_beer', 'No canonical beer name', ids(lambda r: not r['beer']))
ex = {uid(r) for r in R if r['status'] == 'Exact'}; kinds = EV and C.Counter((EV['exact'].get(u) or {'found': 'not_checked'})['found'] for u in ex)
low = [r for r in R if r['abv'] <= 2.8]
S = {'sha256': hashlib.sha256(raw).hexdigest(), 'rows': len(R), 'status': dict(C.Counter(r['status'] for r in R)), 'distinct_untappd_ids': len(by), 'distinct_exact_ids': len(ex),
 'exact_id_evidence': kinds, 'exact_rows_by_evidence': EV and dict(C.Counter((EV['exact'].get(uid(r)) or {'found': 'not_checked'})['found'] for r in R if r['status'] == 'Exact')),
 'low_alcohol_rows': len(low), 'low_alcohol_without_price': sum(r['price'] is None for r in low), 'price_source': dict(C.Counter(r['priceSource'] for r in R))}
if len(sys.argv) > 2: pathlib.Path(sys.argv[2]).write_text(json.dumps({'summary': S, 'exceptions': X}, ensure_ascii=False, indent=1) + '\n')
print(json.dumps(S, indent=1))
for k, v in X.items(): print(f"{v['severity']:7}{k:30}{v['count']:4}  {v['rows'] if v['count'] <= 14 else str(v['rows'][:6])[:-1] + ', …]'}")
