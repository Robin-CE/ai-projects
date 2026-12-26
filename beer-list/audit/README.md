# Beer list checks

Both checks are read-only and use no network.

- `python3 beer-list/audit/audit.py` checks `catalogue.json`: fields, unique IDs and names, ranges, ABV against listing name, EAN check digits and missing values.
- `node beer-list/audit/ui-check.cjs` checks the page at four sizes, light and dark: layout, search, ranking, saved filters, keyboard and failed loads. It needs Playwright and Chromium.

Listing IDs are permanent. Never reuse or renumber one; give a new listing the next free number.

`rank` orders the listings by public rating, with rating count as the tie-breaker; packs of the same beer share a rank. `hue` is the colour, from 0 (red, 1 out of 5) to 120 (green, 5 out of 5), rounded to quarter points. `approx` marks a rating taken from the closest version of the same beer, such as another strength; the page shows it as ≈. Listings with no sensible match have neither rank nor colour. Scores and counts are not stored here.
