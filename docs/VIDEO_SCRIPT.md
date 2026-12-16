# Video script (target 3:30, hard limit under 5:00)

Record at 1920×1080 on one-atlas-xzqx. Close other tabs and turn off notifications. Zoom the browser to 110%.

**Before recording**
- Make a fresh story, **SHOP-9**, with 3 criteria, plus a branch and PR that have **no tests yet**, so the gate starts red live. Claude can prepare this.
- Have SHOP-6 (vague criteria) and SHOP-3 (linked bug) ready in tabs.
- Open the Bitbucket PR in another tab.

| Time | Screen | Voice-over |
|---|---|---|
| 0:00–0:20 | Title card "Spec2Test: every Jira story ships with proof" over the SHOP-9 story | "Every story has acceptance criteria. But when the PR is merged, can anyone tell you which test proves each one? Usually not. Spec2Test fixes that." |
| 0:20–0:45 | SHOP-9 panel: 0 of 3, all "no test". PR build status red: "Spec2Test: acceptance criteria" | "Here's a story with three criteria and an open pull request. CI is green, but Spec2Test's gate is red: none of the criteria has a test." |
| 0:45–1:00 | SHOP-6 panel warning, then Rovo answer with rewrites | "It checks the criteria first. 'The page should be fast' can't be tested, so it suggests a version that can." |
| 1:00–1:50 | Rovo chat on SHOP-9: "Write the missing acceptance tests." The agent shows its plan (AC1 unit · AC2 api · AC3 ui), the test code, then the confirm card. Click Confirm. | "I ask Rovo. Spec2Test reads the criteria and the code in the PR, and picks the right test for each: a unit test, an API test, a browser test, in the repo's own style, each tagged with its criterion. Nothing is committed until I approve." |
| 1:50–2:20 | Bitbucket: new commit, pipeline running, then the build status turning green | "The tests land on the PR branch. Pipelines runs them and sends the results to Spec2Test. Code, not AI, decides: a criterion passes only if its tagged test passed on this exact commit." |
| 2:20–2:40 | SHOP-9 panel: 3 of 3 passing, pipeline link | "Back in Jira, the story now shows proof: every criterion passing, linked to the pipeline." |
| 2:40–2:55 | SHOP-3 panel, "Linked bugs: SHOP-5 no test" | "Bugs linked to the story get regression tests too, so a fixed bug stays fixed." |
| 2:55–3:15 | Move SHOP-1 to In Review, then the automation comment appears | "It runs without being asked: when a story moves to In Review, a Jira automation asks Spec2Test for a coverage check." |
| 3:15–3:30 | Claude Code over MCP: "Which criteria of SHOP-3 are tested?" | "And the same tools work from your own AI client over MCP." |
| 3:30–3:45 | Architecture diagram from the README, then end card | "Built on Forge with Rovo agents, MCP, web triggers and Teamwork Graph. Spec2Test: every Jira story ships with proof." |

**Tips**
- Speed up the pipeline wait (2× or a cut). Say on screen "pipeline sped up".
- If an agent reply is slow, cut the wait. Don't fake output.
- Upload to YouTube as **Public**, then check it plays in a logged-out window.
