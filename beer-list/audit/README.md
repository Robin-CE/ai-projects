# Beer list checks

Both checks are read-only and use no network.

- `python3 beer-list/audit/audit.py` checks `catalogue.json`: structure, status and rating consistency, ranges, ABV against listing name, EAN check digits, possible duplicates and missing values. Row IDs are 0-based array positions.
- `node beer-list/audit/ui-check.cjs` checks the page at four sizes, light and dark: layout, search, sorting, filters, keyboard and failed loads. It needs Playwright and Chromium. `KNOWN` lines are weaknesses that are recorded but not yet fixed.

`audit.py` can also take a private evidence file as its first argument. Evidence is kept outside this public repository.
