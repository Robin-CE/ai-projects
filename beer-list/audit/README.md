# Beer list checks

Both checks are read-only and use no network.

- `python3 beer-list/audit/audit.py` checks `catalogue.json`: fields, unique IDs and names, ranges, ABV against listing name, EAN check digits and missing values.
- `node beer-list/audit/ui-check.cjs` checks the page at four sizes, light and dark: layout, search, sorting, colours, saved filters, keyboard and failed loads. It needs Playwright and Chromium.

Listing IDs are permanent, because visitors' saved colours refer to them. Never reuse or renumber one; give a new listing the next free number.
