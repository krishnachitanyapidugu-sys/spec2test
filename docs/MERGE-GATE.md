# Merge gate: block a pull request until every acceptance criterion passes

A pull request gets the check **Spec2Test: acceptance criteria** on its latest commit:

- ✅ every acceptance criterion of the Jira story (key in the PR title or branch) has a tagged test
  that **ran and passed** in this pipeline
- ❌ otherwise, for example: `2 of 5 acceptance criteria passing: AC3 no test, AC4 test failing`

The check links to the Jira story. The panel, the Jira report and the agent use the same results.

## How it works

1. The pull-request pipeline runs the unit and API tests (Jest) and the browser tests (Playwright).
   Both write JUnit XML to `test-results/`.
2. A last step, `scripts/spec2test-gate.sh`, posts all JUnit files to the Spec2Test web trigger with
   the PR id, commit and build number.
3. Spec2Test reads the story, finds the `[KEY ACn]` tags in the test files on that commit and matches
   them with the JUnit results. A criterion passes only if a test with its tag is in the results
   and did not fail.
4. It sets the Bitbucket build status on the commit and answers 200 (pass) or 422 (fail). The step
   prints the per-criterion list and fails on 422, so the pipeline is red too.

## Set up (once per repository)

You need Spec2Test connected to the repository first (README, "Install"). Then turn on Pipelines, which is off in
new repositories: Repository settings → Pipelines → General → **Enable Pipelines**.

1. **Get the gate URL:** in Jira, open the gear icon → **Marketplace apps** → **Spec2Test settings** and click **Show merge gate URL**.
   Each Jira site has its own URL, and it stays the same.
2. **Store it in Bitbucket:** Repository settings → Pipelines → **Repository variables** → name
   `SPEC2TEST_GATE_URL`, value = the URL, tick **Secured**, Add.
3. **Copy the pipeline files** from [`examples/merge-gate`](../examples/merge-gate) into the root of your repository:
   - `bitbucket-pipelines.yml`: unit, browser and gate steps. If you already have one, merge the steps.
     It runs on pull requests and on `main`; change `main` if your main branch has another name.
   - `scripts/spec2test-gate.sh`: sends the results to Spec2Test.
   - `playwright.config.js`: only for browser tests. Change `command` and `url` to how your app starts, and run
     `npm install --save-dev --save-exact @playwright/test@1.66.0`. The version must match the Playwright image in
     `bitbucket-pipelines.yml`, or the browser will not start.
4. **Write Jest results as JUnit:** run `npm install --save-dev jest-junit` and add this to `package.json`:
   ```json
   "jest": {
     "testMatch": ["**/tests/**/*.test.js"],
     "reporters": ["default", ["jest-junit", {
       "outputDirectory": "test-results",
       "outputName": "jest.xml",
       "titleTemplate": "{title}"
     }]]
   }
   ```
   Commit `package-lock.json` too, because the pipeline runs `npm ci`.
5. **Open or update a pull request** with the Jira key in its title or branch. When the pipeline ends,
   the pull request shows **Spec2Test: acceptance criteria**.
6. **Require it before merge** (optional): Repository settings → **Branch restrictions** → `main` →
   Merge settings → **Minimum number of successful builds for the last commit with no failed
   builds and no in progress builds** = 1. On Bitbucket Premium the check blocks the Merge button;
   on Free/Standard it shows as a warning on the PR.

The Bitbucket token in Spec2Test settings needs write access to the repository (it already has it
to commit tests) to set the build status.

## Trust model

The web trigger URL is a secret, like a deploy key: anyone holding it can report test results for
this repository's pull requests. Keep it only in the secured repository variable. Spec2Test checks
that the reported commit is the PR's current head and reads the tests from Bitbucket itself; it
only trusts the pass/fail list in the JUnit body.

## Test types

The agent picks one per criterion and shows the list before writing code:

| Criterion talks about | Test | File |
|---|---|---|
| a calculation or rule | unit (Jest) | `tests/<key>.spec2test.test.js` |
| an endpoint, status code, JSON | API (Jest + supertest on the exported Express app) | `tests/<key>.api.spec2test.test.js` |
| something on a page | browser (Playwright) | `e2e/<key>.spec2test.spec.js` |

It only uses tools already in `package.json`. If supertest or Playwright is missing it says so and
offers a unit test.
