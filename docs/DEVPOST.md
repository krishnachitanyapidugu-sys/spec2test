# Devpost submission text

> Submitted 2026-12-19: https://devpost.com/software/spec2test (editable until Dec 23, 1:30 am IST). The live page is newer than the draft below.

**Project name:** Spec2Test
**Tagline:** Every Jira story ships with proof.
**Category:** Apps for Software Teams
**Bonus prizes:** Best Rovo agent · Best app using Atlassian MCP · Best Marketplace app · Teamwork Graph
**Built with:** Atlassian Forge, Rovo agents and skills, Rovo MCP, Forge web triggers, Teamwork Graph, Jira Cloud, Bitbucket Cloud and Pipelines, UI Kit, Node.js 24, Jest, supertest, Playwright

---

## Inspiration
Acceptance criteria are the contract of a story, but nothing checks them. Teams approve PRs that pass CI without anyone asking: *which test proves AC3?* QA finds the gap days later, or a customer does. We wanted every criterion on the ticket to point to a test that passed on the exact commit being merged.

## What it does
Spec2Test is a Rovo agent for Jira and Bitbucket.
- **Reads the story and the code.** It gets the acceptance criteria and linked bugs from Jira, and the diff, existing tests and `package.json` from the pull request.
- **Checks the criteria first.** It flags criteria like "the page is fast" or "fails gracefully" and suggests testable rewrites.
- **Writes the right kind of test.** It picks unit (Jest), API (supertest) or browser (Playwright) tests for each criterion, in the repo's own style, and tags every test `[SHOP-7 AC3]`. Linked bugs get regression tests.
- **Commits only after approval.** Writes go through a Rovo confirmation card. Safety checks refuse untagged tests, unknown criteria and overwriting hand-written files.
- **Gates the merge.** The pipeline posts its JUnit results to a Forge web trigger. Spec2Test works out pass, fail, not run or no test for each criterion, and sets a Bitbucket build status. It stays red until every criterion passes, and it fails closed.
- **Shows proof on the ticket.** An "Acceptance coverage" panel shows each criterion's status and links the PR and pipeline.
- **Runs without being asked.** A Jira automation calls the agent when a story moves to In Review, and the same tools work from Claude or Cursor over MCP.

## How we built it
- **Forge app:** five Rovo actions, a Rovo skill playbook, a `rovo:mcp` module, a UI Kit issue panel and settings page, and a web trigger for the gate.
- **AI writes, code decides.** Coverage, JUnit parsing and the gate decision are pure, unit-tested functions (29 tests). The model never decides whether a criterion is proven.
- **Teamwork Graph:** `requestTeamworkGraph` looks up pull requests linked to the work item, with a fallback to searching Bitbucket for the issue key.
- **Bitbucket REST:** a repository access token stored as a Forge secret; `api.bitbucket.org` is the only outside address.

## Challenges
- Rovo actions need tight inputs and outputs. We return compact context (changed files, an example test, the suggested file per test type) so the agent stays on track.
- Bitbucket's source API fails for branch names with `/`, so we read files by commit hash.
- Pipelines only lists failed tests, so the gate takes the full JUnit XML from the pipeline instead.
- The gate has to be trustworthy. It rejects stale commits (409) and fails closed on errors. A criterion only passes when a tagged test passed on the PR's head commit.
- Teamwork Graph is in Preview. During testing the API answered "Permission checks are temporarily unavailable", so the Bitbucket fallback keeps the app working.

## Accomplishments
- On a live demo PR, the gate went 0 of 5 → 3 of 5 → **5 of 5**, with the agent writing the unit, API and Playwright tests.
- The automation posted a correct coverage comment within 40 seconds of a story moving to In Review.
- Claude Code, over MCP, answered "which criteria of SHOP-3 are tested?" and also pointed out the untested linked bugs without being asked.

## What we learned
Agents are most useful when they write and code judges. Splitting the work between "the model drafts the test" and "deterministic code decides coverage" made the whole flow something a team can trust.

## What's next
- A `.spec2test.yml` file in the repo describing test users, data seeding and mocked payments and email, so the agent can test real apps with login and a database.
- A rule that every clause of a criterion gets its own assertion.
- GitHub and GitLab support, and Python and Java test frameworks.

## Try it
- **Install link:** <paste the Developer Console distribution link>
- **Code:** https://github.com/krishnachitanyapidugu-sys/spec2test
- **Sample store to test with:** https://github.com/krishnachitanyapidugu-sys/spec2test-sample
- **Video:** https://youtu.be/wtsw0NqG2rc
- **Setup:** README, section "Install".
