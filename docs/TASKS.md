# Task plan

The tracked copy lives in **Google Tasks**, in the list "Codegeist 2026 – Spec2Test".

**Who does what:**
- 🤖 **Claude** does the task.
- 👤 **You** do the task (accounts, logins, secrets, admin settings, agreements, publishing).
- ✅ **You verify** before the next stage starts.

**Deadline:** Dec 22, 3:00pm EST (Dec 23, 1:30am IST).

## Stage 0 – Setup accounts & deploy skeleton (Dec 15)
- 0.1 👤 Upgrade Node.js to 22.23.4 or newer, or 24 LTS
- 0.2 👤 Create a free Atlassian developer site with Jira (Rovo enabled)
- 0.3 👤 Install the Forge CLI and run `forge login`
- 0.4 👤 Join Codegeist 2026 on Devpost
- 0.5 🤖 Run forge register, lint, deploy and install on your site
- 0.6 👤 Create a Bitbucket workspace and a repository access token, and paste the token into the Spec2Test settings page
- 0.7 ✅ Check: the app is installed, the settings page saves, the agent shows in Rovo chat, and the issue panel shows up

## Stage 1 – Demo repo & seeded Jira data (Dec 16)
- 1.1 🤖 Build the demo repo `shop-web` (cart module, Jest, Pipelines)
- 1.2 🤖 Write a seed script for Jira project SHOP (stories with acceptance criteria, plus bugs)
- 1.3 🤖 Create feature branches and code for each story
- 1.4 👤 Create the SHOP project, push the repo, enable Pipelines, open the PRs, run the seed script
- 1.5 ✅ Check: stories have acceptance criteria, PRs carry the issue keys, Pipelines is green

## Stage 2 – P0 #1–2: Ticket + code context (Dec 16)
- 2.1 🤖 Make `get-ticket-context` work on real Jira
- 2.2 🤖 Make `get-code-context` work on real Bitbucket
- 2.3 ✅ Check: the agent shows the correct acceptance criteria and changed files for SHOP-12

## Stage 3 – P0 #3: Agent writes the tests (Dec 17)
- 3.1 🤖 Tune the agent prompt and skill
- 3.2 🤖 Write `docs/EVAL.md`, a checklist of prompts to re-test
- 3.3 ✅ Check: the generated tests run, cover only the missing criteria, and are tagged correctly

## Stage 4 – P0 #4–5: Commit + coverage report (Dec 18)
- 4.1 🤖 Get the commit flow working end to end with the safety checks
- 4.2 🤖 Polish the coverage comment and issue panel
- 4.3 ✅ Check the full happy path: approve → commit → green CI → 🟢 comment → panel at 100%. Also check that saying "no" commits nothing.

## Stage 5 – P1 bonus: MCP, Automation, Teamwork Graph (Dec 19–20)
- 5.1 🤖 Write the MCP setup guide and test it from Claude Code
- 5.2 👤 Enable external MCP in Atlassian Admin and approve OAuth
- 5.3 👤 Create the Jira Automation rule for "In Review"
- 5.4 🤖 Teamwork Graph spike, half a day at most; drop it if blocked
- 5.5 ✅ Check: an MCP query works, and the automation posts a warning

## Stage 6 – Polish + Marketplace + judge install link (Dec 20–21)
- 6.1 🤖 UI polish, error states, README
- 6.2 🤖 PRIVACY.md, TERMS.md, listing copy, screenshots
- 6.3 👤 Create a Marketplace vendor account and submit the listing
- 6.4 👤 Create the installation link for judges
- 6.5 ✅ Check: the install link works on a fresh site using only the README

## Stage 7 – Video + Devpost submission (Dec 21–22)
- 7.1 🤖 Video script and Devpost write-up
- 7.2 👤 Record the video and upload it to YouTube as Public, under 5 minutes
- 7.3 👤 Create a public repo; Claude pushes to it
- 7.4 👤 Fill in and submit the Devpost form
- 7.5 ✅ Check: Devpost shows "Submitted", the video plays when logged out, and the install link works in incognito
