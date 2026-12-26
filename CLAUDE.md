# AI Projects — development guide

Read the root README and relevant project README before editing. This is the single source repository for three independent, static GitHub Pages apps; no application server or credentials are required.

| App | Entry point | Source |
| --- | --- | --- |
| Espresso guide | `/` | `index.html` (standalone) |
| Shoe Energy Lab | `/shoe-energy/` | `index.html`, `app.js`, `view-tools.js`, `catalogue.html`, `catalogue.js`, `data.js` in `shoe-energy/` |
| Vaasa Keskusta beer list | `/beer-list/` | `index.html`, `app.js`, `styles.css`, `catalogue.json` in `beer-list/` |

## Cloud and local development

- Clone this repo from GitHub; use a topic branch based on current `main`, test and review the diff before merging. GitHub Pages serves `main` at https://robin-ce.github.io/ai-projects/. Keep relative paths valid under this prefix.
- Preview from repo root: `python3 -m http.server 8000`. Open the three URLs at localhost:8000, plus `/shoe-energy/catalogue.html`.
- Use the existing vanilla HTML/CSS/JS. Keep mobile and desktop behavior functional. Avoid introducing a framework or external service without a clear need.
- For shoe UI changes, consult `shoe-energy/README.md` and the existing tests. The Node smoke test requires the pinned LinkeDOM worker (instructions and SHA-256 in `shoe-energy/tests/ui-regression.mjs`). The Python browser tests require Playwright and Chromium, and must target the locally served shoe directory. Test ranking, ER/terrain/foam/filter/reset, detail/compare, catalogue, no-ER entries, and scroll at phone and desktop sizes. For beer UI, validate the snapshot JSON, search, sort, filter and mobile layout. For espresso, verify calculator inputs and outputs, and local browser persistence if applicable.
- After frontend changes, compare the data-file checksums against the parent. Do not lose or silently replace data when changing UI.

## Data ownership and publication guardrails

- `shoe-energy/data.js` is a generated projection, not the authoritative database. The private versioned SQLite, ingestion engine and update evidence are maintained independently on a daily schedule. Do not hand-edit or reverse-engineer the projection to invent source data or start a competing publisher. For data/engine work, ask for the latest verified private maintenance snapshot and pipeline, work on copies and coordinate the release with the existing maintainer. Never restore removed RTINGS data; active ingestion is RunRepeat only. Source 2 (RTINGS) exists only as a file a visitor opens in their own browser: always credit RTINGS, never average its scores with RunRepeat, and never commit, ingest, upload or publish its data without written permission from RTINGS. Keep measurements and zones attributable to verified original evidence, unknown values null, rankings and catalogue distinct and labels accurate. Confirm all unrelated records and measurements remain unchanged.
- `beer-list/catalogue.json` is a dated observed catalogue, not live stock. Preserve listing IDs, names, ABV, prices, price source and observation date; do not imply live inventory. It stores only a rank and a colour, never scores, counts, or the name of or links to the rating source; do not add them. A rating for the closest version of the same beer may be used only with `approx` set, which the page shows as ≈.
- Keep secrets, private datasets, raw private evidence, session information, personal data and credentials out of this public repository. Do not expose private maintenance artifacts through Pages.
- Before a merge, rebase or merge the current upstream `main` into the topic branch without overwriting concurrent generated data updates. Do not force-push. Leave unrelated projects untouched. Notify the shoe maintainer of any merged shoe UI or data-affecting change so the live checksums and private checkpoint can be verified; do not change the daily schedule independently.
