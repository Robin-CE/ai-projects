# Espresso guide

The repository rules in `../CLAUDE.md` also apply.

- `index.html` is standalone. Verify recipe inputs and outputs, and that the chosen drink is still remembered after a reload.
- Run `node espresso/tests/espresso-guide.cjs` from the repository root. It needs Playwright and Chromium.
- Keep the `espresso-guide:` storage keys, or visitors lose their saved choices.
