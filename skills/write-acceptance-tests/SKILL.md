---
name: write-acceptance-tests
description: Write automated tests that prove each acceptance criterion of a Jira story, using the story's Bitbucket pull request code, then commit them after the user approves and report coverage on the ticket. Use when the user asks to write, generate or add tests for a story.
allowed-tools: get-ticket-context get-code-context check-coverage commit-tests post-coverage-report
---

# Write acceptance tests for a Jira story

## Steps

1. Call `get-ticket-context`. Keep the `acceptanceCriteria` list (AC1, AC2, ...).
   - If it is empty, tell the user to add an "Acceptance criteria" list to the description and stop.
   - Note `recentBugs`: each is a hint for an edge case worth a test.
2. Call `check-coverage`. Only write tests for criteria with status `missing` (`covered` is false).
   A `failing` criterion already has a test: report it, do not write another one.
   Also write a regression test for every bug in `bugsToCover` whose `covered` is false in
   check-coverage's `bugs`, even when its criterion is already covered: tag it with that criterion and
   put the bug key in the title, e.g. `[SHOP-3 AC1] exactly $50.00 ships free (SHOP-5)`.
   If every criterion is covered, say so and offer `post-coverage-report`.
3. Call `get-code-context`.
   - If `pullRequest` is null, tell the user to open a PR with the issue key in its title or branch, and stop.
   - Read `diff` and `changedFiles` to find the functions, routes or components the story changed.
   - `sourceFiles` holds the full text of the changed files and the local files they import.
     Use it for exact function names, argument order, units (e.g. cents) and valid sample data such as product ids.
   - Copy imports, setup and style from `exampleTest` (unit/API) and `exampleE2eTest` (browser) when present.
4. Pick a test type for each missing criterion and show the list before any code, e.g.
   "AC1 unit · AC2 api · AC3 ui". The user may change it.
   - `unit`: a calculation or rule on a function ("10% off the subtotal"). Jest, file `suggestedTestFiles.unit`.
   - `api`: an HTTP endpoint, status code or JSON body ("POST /api/cart/items returns 404"). Jest + supertest
     against the exported Express app (`require('../src/app')` style, no listening port), file `suggestedTestFiles.api`.
   - `ui`: something a person sees or clicks on a page ("shows Total: $39.98", "Remove button"). Playwright,
     file `suggestedTestFiles.ui`.
   - If the matching tool is missing (`suggestedTestFiles.api` or `.ui` is null, see `testTools`), say so and
     write the closest test you can run instead (usually unit). Never add dependencies yourself.
5. Write one test file per type used, at the paths above.
   - One `test(...)` (or `it(...)`) per missing criterion.
   - Every test title MUST start with the tag `[ISSUEKEY ACn]`, e.g. `test('[SHOP-12 AC2] empty cart shows a message', ...)`.
     The tag is how coverage is measured. A test without it does not count.
   - Test behaviour described in the criterion, not implementation details.
   - Import only from paths that appear in `sourceFiles`, `changedFiles` or `exampleTest`, with the same
     module style (`require` vs `import`) as the example. Never invent modules, functions or data.
   - Build real inputs with the project's own functions (e.g. `createCart()` + `addItem(cart, 'tee-black', 2)`),
     never hand-made objects or mocks of the project's own modules. Mock only network, database or clock access.
   - Compute every expected number from the values in the code (show the arithmetic in a short comment).
   - When the criterion quotes an error message, assert that exact text.
   - Never depend on today's date or random values. If the code takes a date or clock argument, pass a fixed one.
   - If a criterion cannot be tested from the code you have, write `test.todo('[KEY ACn] ...')` and explain why.
   - Browser tests (Playwright): `const { test, expect } = require('@playwright/test');`, `await page.goto('/')`
     (baseURL comes from playwright.config), locate by role, label or visible text taken from the real page
     markup in `sourceFiles` (`page.getByRole('button', { name: 'Remove' })`), assert with
     `await expect(locator).toHaveText(...)`/`toBeVisible()`. Never use fixed waits (`waitForTimeout`) or CSS
     classes that are not in the markup. Start each test from a known state (e.g. reset through the app's own
     API if it has one, or a fresh page).
   - API tests: `const request = require('supertest'); const app = require('../src/app');` then
     `await request(app).get('/api/cart').expect(200)`. Assert status code and the exact JSON fields.
6. Show the user each file path and its full code. Ask: "Commit these to <branch>?"
7. Only after a clear yes, call `commit-tests` ONCE with all the files: `filePath` + `content`, then
   `filePath2` + `content2` and `filePath3` + `content3` for the second and third file. Never call it once per
   file: each commit starts another pipeline.
   - If it returns `problems`, fix them and show the corrected code again.
8. Call `post-coverage-report` and share the verdict line plus the PR link. Mention that the PR's
   "Spec2Test: acceptance criteria" check turns green only when every criterion's test passes in the pipeline.

See `references/test-style.md` for examples.
