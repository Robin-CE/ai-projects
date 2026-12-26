# AI Projects — development guide

Read the root README and relevant project README before editing. This is the single source repository for three independent, static GitHub Pages apps; no application server or credentials are required.

| App | Entry point | Source |
| --- | --- | --- |
| Start page | `/` | `index.html` (links only) |
| Espresso guide | `/espresso/` | `index.html` (standalone), `espresso-icon.png` in `espresso/` |
| Shoe Energy Lab | `/shoe-energy/` | `index.html`, `app.js`, `view-tools.js`, `catalogue.html`, `catalogue.js`, `data.js` in `shoe-energy/` |
| Vaasa Keskusta beer list | `/beer-list/` | `index.html`, `app.js`, `styles.css`, `catalogue.json` in `beer-list/` |

## Cloud and local development

- Clone this repo from GitHub; use a topic branch based on current `main`, test and review the diff before merging. GitHub Pages serves `main` at https://robin-ce.github.io/ai-projects/. Keep relative paths valid under this prefix.
- Preview from repo root: `python3 -m http.server 8000`. Open the four URLs at localhost:8000, plus `/shoe-energy/catalogue.html`.
- Use the existing vanilla HTML/CSS/JS. Keep mobile and desktop behavior functional. Avoid introducing a framework or external service without a clear need.
- Each project has its own guide with its checks and data rules. Read it before editing that project, and keep project rules there, not here: `espresso/CLAUDE.md`, `shoe-energy/CLAUDE.md`, `beer-list/CLAUDE.md`.
- Every new project gets its own folder with its own `CLAUDE.md` and tests, a row in the table above and in `README.md`, and a link on the start page. Nothing but the start page and shared files lives at the top level.
- After frontend changes, compare the data-file checksums against the parent. Do not lose or silently replace data when changing UI.

## Data ownership and publication guardrails

- Keep secrets, private datasets, raw private evidence, session information, personal data and credentials out of this public repository. Do not expose private maintenance artifacts through Pages.
- Before a merge, rebase or merge the current upstream `main` into the topic branch without overwriting concurrent generated data updates. Do not force-push. A change should stay inside one project folder; leave the others untouched.
