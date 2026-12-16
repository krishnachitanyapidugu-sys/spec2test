# Spec2Test: scope

**One line:** a Rovo agent that reads a Jira story and its Bitbucket pull request, writes tests for each acceptance criterion, commits them after you approve, and reports on the ticket which criteria are proven.

**Problem:** acceptance criteria live in Jira and tests live in code, with nothing linking them. A story gets marked "Done" while half its criteria have no test, and the bug shows up in production.

**Category:** Apps for Software Teams. **Bonus prizes targeted:** Best Agents, Best app with Atlassian MCP, Best Marketplace app (and Teamwork Graph if P1 #8 lands).

**Deadline:** Dec 22, 3:00pm EST (Dec 23, 1:30am IST).

---

## P0: must ship (this is the demo)

### 1. Ticket context: `get-ticket-context`
**What it does:** reads one Jira story and returns its summary and status, plus the acceptance criteria numbered **AC1, AC2, AC3…**, linked issues, and the 5 most recent bugs in the same components.

**How it works:** it calls Jira's REST API (`/rest/api/3/issue`), then finds the "Acceptance criteria" heading in the description and turns its bullet list into numbered criteria. Plain lists, numbered lists, `AC1:` prefixes and Given/When/Then blocks all work. The recent bugs come from a JQL search and act as hints for edge-case tests.

**Why it matters:** this is the "context" Atlassian is asking for. The agent never invents requirements; it only uses what's written on the ticket.

**Done when:** a story with 3 bullets under "Acceptance criteria" returns AC1–AC3. *(Parser is built and unit-tested.)*

### 2. Code context: `get-code-context`
**What it does:** finds the open Bitbucket pull request for the story and returns:
- the branch
- the changed files
- a trimmed diff (max 12k characters)
- the existing test files
- one example test, so new tests copy the team's style

**How it works:** it calls the Bitbucket REST API with a repository access token that a Jira admin saves on the settings page. The PR is found by searching for the issue key in the PR title or branch name (for example `feature/SHOP-12-cart-gst`).

**Why it matters:** tests must call real functions in the real code. Without the diff, the AI would guess.

**Done when:** for SHOP-12 it returns the PR, the files `src/cart.js` and `tests/cart.test.js`, and the diff.

### 3. Test-writing skill + agent: `rovo:skill` + `rovo:agent`
**What it does:** you tell the agent "Write tests for this story". It works out which criteria have no test yet and writes **one test per missing criterion** in Jest. Every test title starts with a tag such as `[SHOP-12 AC2]`.

**How it works:** the skill (`skills/write-acceptance-tests/SKILL.md`) is a step-by-step playbook: get the ticket, check coverage, get the code, write only the missing tests, show them, wait for a yes, commit, report. Rovo's own LLM writes the code, so we pay nothing for Forge LLM credits.

**Why it matters:** the tag is the key trick. Coverage is then measured by **code** (a regex match), not by asking the AI "is this covered?", which makes the result trustworthy.

**Done when:** in Rovo chat the agent shows a correct test file for the uncovered criteria.

### 4. Commit action: `commit-tests`
**What it does:** after **you say yes**, it commits the test file to the PR's branch. CI then runs it automatically.

**How it works:** it calls Bitbucket's "commit a file" endpoint (`POST /src`). Before committing, a safety check rejects:
- files outside the test folder
- paths containing `..`
- files that aren't test files
- files with no AC tag

**Why it matters:** this turns the agent from "suggests code" into "ships the safety net". The human-approval step matches what won last year (Runbook Rabbit kept "the human in the loop").

**Done when:** the commit shows up on the PR and Bitbucket Pipelines runs the new tests green.

### 5. Coverage report on Jira: `post-coverage-report` + issue panel
**What it does:** posts a comment on the ticket:
> 🟡 2 of 3 acceptance criteria covered (67%)
> ✅ AC1: Cart total includes 18% GST · `tests/shop-12.spec2test.test.js`
> ❌ AC3: Quantity above 10 is rejected

An **"Acceptance coverage"** panel on every issue also shows the same thing live, with a progress bar.

**How it works:** it reads all test files on the PR branch, matches the AC tags, and builds the Jira comment.

**Why it matters:** a PM or reviewer can see on the ticket whether the story is safe to ship, without opening code.

**Done when:** the comment and panel show the right ✅/❌ for the demo story.

---

## P1: bonus prizes

### 6. MCP server: `rovo:mcp`
**What it does:** exposes the same 5 actions as MCP tools. Claude, Cursor or a Rovo Studio agent can then call "check coverage for SHOP-12" from outside Jira.

**How it works:** about 8 lines in `manifest.yml`, already added. A site admin enables it under Connected apps, and the endpoint is `https://mcp.atlassian.com/forge/<appId>`.

**Why it matters:** it qualifies for the **"Best app with Atlassian MCP"** bonus at almost no cost. Demo: Claude Code asks Spec2Test which criteria are missing before writing code.

### 7. Automation trigger
**What it does:** when a story moves to **In Review**, a Jira Automation rule runs the agent. The agent posts which criteria have no tests yet.

**How it works:** this is a Jira Automation rule ("Work item transitioned → Use Rovo agent"), configured in Jira, not in code. Automation-triggered agents can only run `GET` actions, so this flow only **checks and warns**. Writing still needs a human in chat.

**Why it matters:** it makes the safety net automatic, with no one needing to remember. It's also a strong moment in the video.

### 8. Teamwork Graph context
**What it does:** adds linked work, owners and past incidents from the Teamwork Graph to the ticket context. Example: "this component had 2 incidents last month, so add regression tests".

**How it works:** call the TWG API from `get-ticket-context`. **Spike it first:** if TWG access takes more than half a day, drop it.

**Why it matters:** it's needed for the **Teamwork Graph bonus**.

---

## P2: nice to have

### 9. Marketplace listing
**What it does:** submit the app for listing (privacy policy, terms, icon, screenshots) and put the review-ticket link in the Devpost form.

**Why it matters:** it qualifies for the **"Best Marketplace published app"** bonus. Only the **submission** is needed, not approval.

---

## Out of scope

### 10. Not building
- **Assignable agent via A2A (`rovo:agentConnector`):** you'd have to host an external A2A server. Too much for 8 days.
- **Languages other than JS/TS:** Jest, Vitest and Playwright only.
- **Generating CI pipelines:** we rely on the team's existing Bitbucket Pipelines.
- **GitHub support:** Bitbucket only (keeps it fully Atlassian). The REST layer is one file, so GitHub can come later.

---

## Day plan
| Day | Date | Work |
|---|---|---|
| 1 | Dec 15 | Forge login, register app, deploy scaffold, dev site + Bitbucket demo repo with a seeded story |
| 2 | Dec 16 | P0 #1–#2 working against real Jira + Bitbucket |
| 3 | Dec 17 | P0 #3: tune agent prompt + skill until tests come out right |
| 4 | Dec 18 | P0 #4–#5: commit + comment + panel; green CI run |
| 5 | Dec 19 | P1 #6 MCP demo with Claude, P1 #7 automation rule |
| 6 | Dec 20 | P1 #8 TWG spike (drop if blocked); UI polish |
| 7 | Dec 21 | Marketplace submission, record the video, write the Devpost text |
| 8 | Dec 22 | Buffer; submit before 3pm EST |
