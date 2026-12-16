# Scope #4: the right kind of test for each criterion, and a merge gate

Status: draft for approval (2026-12-16). Build starts after #1–#3 and the demo are done.

## Goal

A pull request cannot be merged while any acceptance criterion of its Jira story has no
**passing** test, and each criterion is proven at the level the user sees it, not only by a unit
test of a helper function.

## Part A: pick the test type per criterion

| Criterion talks about | Test Spec2Test writes | Runs with |
|---|---|---|
| a calculation or rule ("10% off the subtotal") | unit test | Jest (today) |
| an endpoint, status code or JSON ("POST /cart returns 400") | API test | Jest + supertest |
| a page, button, message or flow ("shows 'Code expired' under the field") | browser test | Playwright |

- The agent labels each AC `unit`, `api` or `ui` and shows the label before writing anything;
  the user can change it.
- Same rules as today: `[KEY ACn]` in every test title, only `*.spec2test.*` files, commit only
  after "yes".
- Playwright tests go in `e2e/<key>.spec2test.spec.js`, API tests in `tests/`.
- Supports projects that already have the tool in `package.json`. If Playwright or supertest is
  missing, the agent says so and offers the unit-level test instead of adding dependencies.

## Part B: merge gate in Bitbucket

When a PR is opened or updated, it gets a check **Spec2Test: acceptance criteria**:

- ✅ every AC has at least one tagged test that **passed** in the latest pipeline on the PR commit
- ❌ otherwise, with the list: "AC2 no test · AC4 test failing"
- The check links to the Jira story and to the coverage panel.
- A repo admin turns on "require this check to pass" in branch restrictions, so the Merge button
  is blocked until it is green. Admins can still override, as with any Bitbucket check.

How it is built (decided after a half-day spike, in this order):

1. **Preferred:** a Forge Bitbucket merge check module in the same app. Needs the app installed
   on the Bitbucket workspace as well as Jira; to verify that one Forge app can do both.
2. **Fallback that works on any plan:** a last pipeline step calls a Spec2Test web trigger with
   the PR id; Spec2Test answers pass or fail and the step fails the build. Combined with
   "require passing builds", it blocks the merge the same way.

## Demo changes

- Add a tiny web front end to `shop-web` (one cart page, Express) so `ui` criteria are real.
- New story SHOP-6 with one criterion of each type.
- Pipeline: install Playwright's browser image for the e2e step and publish JUnit results
  (also needed for #1).

## Not in scope

- Other CI systems (GitHub Actions, Jenkins), other test runners (Vitest, Cypress), mobile apps.
- Running tests inside Spec2Test; Bitbucket Pipelines runs them.
- Blocking merges for stories without acceptance criteria (the check says "no criteria" and passes).

## Risks

| Risk | Plan |
|---|---|
| Forge merge checks may need a separate Bitbucket install or not be allowed with the Jira app | Use the pipeline fallback (2) |
| Playwright in Pipelines is slow (browser download) | Use the official Playwright Docker image for that step |
| Generated UI tests are flaky (timing, selectors) | Prefer role/text selectors, no fixed waits; the agent must base selectors on the real page code |
| More Rovo credits per story | Label step is one call; tests are written only on request |

## Estimate

About 1.5 days: half a day spike + merge gate, half a day test types and prompts, half a day demo
repo and end-to-end check.
