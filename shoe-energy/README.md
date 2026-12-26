# Shoe Energy Lab

- The active site uses RunRepeat measurements, with separately attributed manufacturer evidence where available.
- [Model rankings](https://robin-ce.github.io/ai-projects/shoe-energy/) count model records. Road is selected initially. Ranked means the chosen metric exists, found includes unranked matches, and shown counts rendered cards. Show more loads the next batch without changing rank.
- [Full catalogue](https://robin-ce.github.io/ai-projects/shoe-energy/catalogue.html) counts RunRepeat reviews, including those without usable energy return. [All-shoes ER ranking](https://robin-ce.github.io/ai-projects/shoe-energy/catalogue.html?view=ranking) ranks measured zones from RunRepeat. A review URL is not proof that all measurements came from that review.
- Both views filter on the displayed one-decimal ER percentage, inclusively. Raw measurements are retained for ratios. Missing and disputed measurements are not zero.
- Primary review ER only checks direct evidence for the selected zone, not physical specimen identity. Carbon is a material, not proof of plate shape. Unreported, conflicting and explicitly absent plate data are separate cases.
- Copy filtered link saves the chosen filters/view (and comparison choices on the model page) in a URL, not a frozen dataset. The page shows the current published snapshot date, not the last scheduler run. Use the Method view for dynamic counts.
- Test from this directory on a local HTTP server. Run the LinkeDOM smoke test as documented in `tests/ui-regression.mjs`, then run each Python test in `tests/` with the server base URL and `SHOE_CHROME` pointing to Chromium.

---

## Archived changelog: v2.6 audited trail backfill

**Historical context only. The counts, limitations and update instructions below describe v2.6, not the current release.**

This release preserves the published v2.5 road dataset and adds a source-audited RunRepeat trail catalogue snapshot dated 19 November 2026.

### Coverage

- 496 shoe identities: 317 road and 179 trail.
- 179 unique official RunRepeat trail catalogue slugs across six catalogue pages.
- 179 exact original-review slug and official Trail-fact checks.
- 132 trail shoes with a same-source RunRepeat ER% and whole-shoe-weight pair.
- 179 complete heel/forefoot stack pairs, 178 lug-depth observations, and 78 forefoot-traction observations.
- No heel-traction observations are currently available.
- Zero exact trail-slug matches in `rocker1904/shoe-lab` at commit `83f9f54aa8d1c86903c2d2fe1a206e101637872b`; no trail value was taken from that mirror.

Missing values remain unavailable rather than zero. Branded foam names are not polymer proof. Chemistry families are recorded only when the original review text explicitly names them.

### Interface

The Rankings page now provides Road, Trail and All terrain views. Trail mode uses RunRepeat and includes ER/g, energy return, weight, stack, lug depth, forefoot traction and heel shock-absorption rankings. Shoe details expose the original review, method version, audit state, stack, foam evidence and trail-specific measurements.

All published rankings and comparisons use RunRepeat only. Record each percentage beside the weight from the same source.

### Shoe classes

Six classes come from one rule in the private engine (`purpose_of`), applied to each shoe's own RunRepeat review: superfoam first, then plate on the road, or RunRepeat's terrain scores on the trail. The Method page states the rule and each shoe's details give its reason. `data.js` carries the result in `category`; the site only labels and filters it. Shoes that exist only in a Source 2 file are classed in the browser from that file's foam and plate.

### Source 2

A visitor can open an RTINGS file under "Source 2 file". It is checked, kept in that browser's local storage and never uploaded. It adds an RTINGS view and a Combined view, credited to RTINGS.com. Combined covers road shoes measured by both labs and ranks them by their average position in each; scores from different tests are never averaged. No Source 2 data is part of this repository, and `tests/source2.py` uses made-up numbers.

The file is JSON: `format` "shoe-lab-source-2", `version` 1, `source` "RTINGS" and `shoes`. Each shoe has `name` and `brand`, optionally the site's `slug` when it is the same model, and `weight` (g), `forefoot` and `heel` energy return (%), `heel_stack` and `forefoot_stack` (mm), `plate`, `foam`, `test_version`, `updated` and `note`.

### Version and update discipline

The v2.6 audited SQLite stores the exact original v2.5 road payload for every road identity and adds trail observations with source and review-page hashes. Versioned CSV, ranking and spreadsheet exports accompany the database outside this Pages repository.

The existing daily update automation and version history are not changed by this release. Future data-only refreshes should preserve `index.html` and `app.js`, regenerate `data.js` from an audited database, retain unavailable values as missing, and create a new version rather than overwriting an archival release.
