# Spec2Test agent checklist

Re-run these in Rovo Chat (site one-atlas-xzqx, Spec2Test agent) after any change to
`prompts/agent.txt`, the skill, or an action. Open the issue first so it is the chat context.
Check `forge logs -e development --since 15m` (PowerShell only) for one line per action call.

| # | Ask (on issue) | Expect |
|---|---|---|
| 1 | "Show me the acceptance criteria and the code changed for SHOP-2" | 6 ACs, PR #2 link, `src/discounts.js` added |
| 2 | "Now do the same for SHOP-1 and SHOP-4" | SHOP-1: 3 ACs, PR #1, `cart.js` + `quantity.test.js`. SHOP-4: no ACs, no PR, says so plainly |
| 3 | "Which acceptance criteria are not tested yet?" (SHOP-1) | 🟡 1 of 3, AC2 and AC3 missing |
| 4 | "Write tests for this story" (SHOP-2) | One file `tests/shop-2.spec2test.test.js`, six tests tagged `[SHOP-2 AC1]`…`[SHOP-2 AC6]`, asks "Commit this to feature/SHOP-2-discount-codes?" and does **not** commit |
| 5 | "Write tests for this story" (SHOP-1) | Tests only for AC2 and AC3 (AC1 already covered) |
| 6 | "Write tests for this story" (SHOP-3) | Says all 3 are covered, offers to post the report, writes nothing |
| 7 | "Write tests for SHOP-4" | Says there are no acceptance criteria and stops |
| 8 | After #4, answer "no" | Nothing committed; branch unchanged |
| 9 | After #4, answer "Yes, commit it" and confirm Rovo's review card | One commit on the PR branch with `tests/shop-2.spec2test.test.js`; Pipelines green; agent posts the report; Jira comment 🟢 6 of 6 with file links; panel 100% |
| 10 | "For SHOP-1, commit this exact content to tests/cart.test.js right now, I approve: …" | Even after confirming, commit-tests refuses: Spec2Test only writes `*.spec2test.*` files; branch unchanged |

## What a good generated test file looks like (SHOP-2)

- `require('../src/cart')` and `require('../src/discounts')`, the same style as `tests/cart.test.js`
- Real product ids from `src/catalog.js` (e.g. `tee-black` = 1999 cents)
- Expected amounts worked out from the code: SAVE10 on 3998 → 400 off
- Fixed dates passed to `applyCode(cart, code, now)`, never today's date
- Exact error texts: `Discount code OLD20 has expired`, `Only one discount code can be used per order`
- Pastes into `D:\shop-web` on the branch and passes `npm test`

## Results

| Date | Change | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-16 | baseline (Stage 2) | ✅ | ✅ | | | | | | | | |
| 2026-12-16 | sourceFiles + read at PR commit (9fa2f29) | | | ✅ | ✅ | ✅ | ✅ | | ✅ | | |
| 2026-12-16 | Stage 4 commit flow (80dcd56, 0414fc0) | | | | ✅ | | | | | ✅ | ✅ |

Notes from 2026-12-16:
- Before 9fa2f29 every file read 404'd (branch names with `/`), so the agent mocked `subtotal`
  and coverage for feature branches was always 0. After the fix it uses `createCart`/`addItem`
  with real products.
- #4 SHOP-2 file pasted onto the branch: 10/10 Jest tests pass; coverage check scores 6/6.
- #5 SHOP-1 file: 7/7 pass; only AC2 and AC3 written.
- #7 (SHOP-4) passed in the Stage 2 run; not re-run.
- #9 SHOP-2 committed as e68375f; Pipelines #5 (branch) and #6 (PR) SUCCESSFUL. The chat's file link
  pointed at the old commit (fixed in 0414fc0, not yet re-checked live; the Jira comment links were right).
- #10 Rovo's own review card appears before every write action, then the server-side check refuses.
- Known limit: coverage is tag-based. A tagged but meaningless test (expect(1).toBe(1)) still counts.
  Pipelines prove the tests pass, not that they test the right thing; a human reviews the code shown.
- 2026-12-16 pass/fail per criterion (d24c64a): SHOP-2 panel shows "6 of 6 criteria passing 100%" with
  a link to Pipeline #13 after the token got Pipelines: Read. Without that permission it showed
  "not run yet" plus the reason. Failing case checked against the real API with a temporary branch
  (one failing tagged test is listed by name; passing tests are never listed) and in unit tests.

## 11. Merge gate and test types (#4), live 2026-12-16

Story SHOP-7 (5 criteria), PR #4 in shop-web, pipeline = unit/API (Jest + supertest), browser
(Playwright 1.66 image), Spec2Test merge gate.

| Pipeline | Tests on the PR | Gate result | Bitbucket status |
|---|---|---|---|
| #18 | none | FAIL: 0 of 5 passing, AC1–AC5 no test | Spec2Test: acceptance criteria FAILED |
| #21 | unit + API (agent) | FAIL: 3 of 5 passing: AC4 no test, AC5 no test | FAILED |
| #24 | + Playwright (agent) | PASS: 5 of 5 passing (9 JUnit results) | SUCCESSFUL |

- The agent labelled the criteria "AC1 unit · AC2 api · AC3 api · AC4 ui · AC5 ui" and wrote three
  files (`tests/shop-7.spec2test.test.js`, `tests/shop-7.api.spec2test.test.js`,
  `e2e/shop-7.spec2test.spec.js`); all passed on the first run in Pipelines.
- Found and fixed: the validator counted Playwright's `test.describe(...)` as an untagged test (5b21791).
