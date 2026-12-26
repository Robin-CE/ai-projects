# Beer list

The repository rules in `../CLAUDE.md` also apply.

- Validate the snapshot JSON, search, sort, filter and mobile layout with the two checks in `audit/README.md`.
- `beer-list/catalogue.json` is a dated observed catalogue, not live stock. Preserve listing IDs, names, ABV, prices, price source and observation date; do not imply live inventory. It stores only a rank and a colour, never scores, counts, or the name of or links to the rating source; do not add them. A rating for the closest version of the same beer may be used only with `approx` set, which the page shows as ≈.
