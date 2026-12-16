# Marketplace listing copy

Paste these into the Marketplace listing form (Atlassian Developer Console → Spec2Test → Distribution / Marketplace).

**App name:** Spec2Test

**Tagline (max ~80 characters):**
Every Jira story ships with proof: one tested criterion at a time.

**Summary (max ~250 characters):**
A Rovo agent that turns a story's acceptance criteria into tests in your Bitbucket pull request, commits them after you approve, and blocks the merge until every criterion has a passing test.

**Category:** Testing & QA (secondary: Code review, Continuous integration)

**Hosting:** Cloud. Built on Forge; data stays in Atlassian.

**Pricing:** Free

## Highlights (3)
1. **Criteria become tests.** Ask Rovo on any story. Spec2Test reads the acceptance criteria and the PR's code, picks unit, API or browser tests for each criterion, and commits them only after you approve.
2. **Proof on the ticket.** The Acceptance coverage panel shows each criterion as passing, failing, not run or missing a test, straight from the latest pipeline. Linked bugs get regression tests too.
3. **A gate you can trust.** The pipeline sends its results to Spec2Test, which sets a Bitbucket build status. It turns red until every criterion passes. Coverage is decided by code, not by AI.

## Details
Spec2Test closes the gap between "what the story says" and "what the tests prove".
- Flags criteria that are too vague to test, and suggests rewrites.
- Writes Jest, supertest and Playwright tests in your repository's own style, tagged `[KEY ACn]`.
- Never overwrites hand-written tests, and never commits without a Rovo confirmation.
- Runs as a Jira automation when a story moves to In Review.
- Exposes the same tools to Claude, Cursor and other MCP clients.
- Uses Teamwork Graph to find the story's pull request.

## Links
- Documentation: README in the public repository
- Privacy policy: PRIVACY.md
- Terms of use: TERMS.md
- Support: issues in the public repository

## Screenshots (1840×900 recommended, take on one-atlas-xzqx)
1. SHOP-7 "Acceptance coverage" panel at 5 of 5 passing, with Pipeline #26.
2. Rovo chat: the agent's plan "AC1 unit · AC2 api · AC3 api · AC4 ui · AC5 ui", with the confirm card.
3. Bitbucket PR #4 with the build status "Spec2Test: acceptance criteria" (red on an older commit, green now).
4. SHOP-6 panel: "3 criteria may be hard to test", with the Rovo rewrite suggestions.
5. SHOP-3 panel showing "Linked bugs: SHOP-5 no test".
6. The Jira comment posted by the automation on In Review.
