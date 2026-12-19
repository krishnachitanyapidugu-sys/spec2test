# Spec2Test

**Every Jira story ships with proof.** Spec2Test is a Rovo agent for Jira. It reads a story's acceptance criteria and its Bitbucket pull request, writes a test for each criterion, commits the tests after you approve, and blocks the merge until every criterion has a passing test.

Built on Atlassian Forge for **Codegeist 2026** (Apps for Software Teams).

## What it does

| | Feature | Where you see it |
|---|---|---|
| 1 | **Pass/fail per criterion.** Each acceptance criterion (AC1..n) is matched to tests tagged `[KEY ACn]`, and to their latest CI result. | "Acceptance coverage" panel on the issue |
| 2 | **Testable criteria.** Flags vague criteria ("fast", "gracefully", too short) and suggests rewrites. | Panel warning, Rovo chat |
| 3 | **Linked-bug regression tests.** Bugs linked to the story get their own regression test. | Panel "Linked bugs" row |
| 4 | **Test type per criterion.** Unit (Jest), API (supertest) or browser (Playwright), picked per criterion. | Agent plan, committed files |
| 5 | **Merge gate.** The pipeline posts its JUnit results; Spec2Test sets a Bitbucket build status that fails until every criterion passes. | PR build status "Spec2Test: acceptance criteria" |
| 6 | **Automation.** A Jira flow asks the agent for a coverage check when a story moves to In Review. | Jira comment |
| 7 | **MCP.** The same tools work from Claude, Cursor or any MCP client. | Your AI client |
| 8 | **Teamwork Graph.** Finds the story's pull request through Jira's development links first, then falls back to searching Bitbucket for the issue key. | Panel label "via Teamwork Graph" |

Nothing is committed without your approval: commit and comment actions show a Rovo confirmation card first.

## How it works
```
Jira story (acceptance criteria, linked bugs) ───┐
                                                 ├─► Rovo agent + skill ──► tests tagged [KEY ACn]
Bitbucket PR (diff, existing tests, package.json)┘          │  (you approve)
                                                            ▼
                                            commit to the PR branch ──► Bitbucket Pipelines
                                                                             │ JUnit XML
                                                                             ▼
                                                 Spec2Test merge gate (Forge web trigger)
                                          pass/fail per criterion (code, not AI)
                          ┌──────────────────────────────┼──────────────────────────┐
                          ▼                              ▼                          ▼
                 Bitbucket build status             issue panel               Jira comment
```
The agent writes tests; **plain code** decides coverage. A criterion passes only when a test whose title contains its tag passed in the latest run of the PR's head commit.

| Piece | Forge module |
|---|---|
| `get-ticket-context`, `get-code-context`, `check-coverage` | `action` (read) |
| `commit-tests` | `action` (create, needs confirmation) |
| `post-coverage-report` | `action` (update, needs confirmation) |
| Spec2Test agent and write-acceptance-tests playbook | `rovo:agent`, `rovo:skill` |
| Same tools for MCP clients | `rovo:mcp` |
| Coverage panel, settings page | `jira:issuePanel`, `jira:adminPage` |
| Merge gate | `webtrigger` |

## Install (about 10 minutes)

You need a Jira Cloud site with Rovo, and a Bitbucket Cloud repository with Pipelines.

**No project to try it on?** Import the [sample store](https://github.com/krishnachitanyapidugu-sys/spec2test-sample) into Bitbucket: the pipeline, the merge gate and a feature branch without tests are ready, and its README has every step.

1. Open the install link and choose your Jira site.
2. In Jira, open the gear icon → **Marketplace apps** → **Spec2Test settings** and enter:
   - the Bitbucket workspace and repository slug;
   - a **repository access token** (Bitbucket → Repository settings → Access tokens) with *Repositories: Read & Write*, *Pull requests: Read* and *Pipelines: Read*. Paste it only into this page; it is stored as a Forge secret;
   - the test folders (defaults `tests` and `e2e`) and the framework.
3. Put the issue key in the PR title or branch name (`feature/SHOP-12-cart-gst`), and write the criteria in the story description:
   ```
   Acceptance criteria
   - Cart total includes 18% GST
   - Empty cart shows "Your cart is empty"
   ```
4. Open the story, click the apps icon near its title and choose **Acceptance coverage** to add the panel. Then ask Rovo: *"Write the missing acceptance tests for SHOP-12"*.

Optional extras:
- **Merge gate:** [docs/MERGE-GATE.md](docs/MERGE-GATE.md) (pipeline step plus one secured variable).
- **Automation on In Review:** [docs/AUTOMATION.md](docs/AUTOMATION.md).
- **MCP from Claude or Cursor:** [docs/MCP.md](docs/MCP.md).
- **Teamwork Graph:** connect Bitbucket to Jira (Bitbucket → Workspace settings → Jira). Spec2Test then reads the PR links Jira already has.

## Develop
```bash
npm install -g @forge/cli
forge login
npm install
npm test                 # unit tests for the pure logic, no Atlassian account needed
forge register           # writes your own app id into manifest.yml
forge deploy
forge install --product jira
```

```
manifest.yml                       all modules
prompts/agent.txt                  agent prompt
skills/write-acceptance-tests/     test-writing playbook
src/actions/index.js               the Rovo actions
src/gate.js                        merge gate (web trigger)
src/lib/criteria.js                criteria parser and testability check
src/lib/coverage.js                coverage, JUnit parsing, gate decision, commit safety checks
src/lib/report.js                  Jira comment builder
src/lib/jira.js, bitbucket.js      REST calls
src/lib/graph.js                   Teamwork Graph lookup
src/frontend/panel.jsx, admin.jsx  issue panel and settings page (UI Kit)
test/lib.test.mjs                  unit tests
```

## Limits
- Bitbucket Cloud and JavaScript/TypeScript repositories (Jest, Vitest, supertest, Playwright).
- The agent writes tests from the criteria and the code it can read. Review each test before you approve it.
- A hard merge block needs Bitbucket Premium ("minimum successful builds"); on other plans the gate is a red build status.
- Each agent run uses the organization's Rovo credits.

[Privacy](PRIVACY.md) · [Terms](TERMS.md) · MIT License
