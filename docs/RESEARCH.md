# Research notes (Dec 14, 2026)

## Hackathon: Codegeist 2026
- Build on **Forge** and integrate with at least one of Jira, Confluence, JSM, Bitbucket, Teamwork Graph or Rovo.
- **Main prizes:** 3 categories × (1st $15K, 2nd $8K, 3rd $5K).
- **Bonuses:** $1.5K × 6 winners each for Rovo agents, MCP, Teamwork Graph and Marketplace.
- **Judging:** 20% each for technical implementation, design, impact, innovation and presentation.
- **Submission needs:** an install link, a **public YouTube video under 5 minutes**, the category plus bonus materials, and an explanation of the tech.
- About 10,400 people are registered. The 2026 project gallery isn't published yet.

## What won last time (Codegeist 2024)
| Project | Prize | Why it won |
|---|---|---|
| **Runbook Rabbit** | **1st place + Best Rovo app** | Rovo reads runbooks and highlights the exact sentences it used, so the human stays in the loop. Triggered by Jira Automation (issue created, comment added). Runs fully on Atlassian with no egress. Solo build. |
| **JiraDoc AI** | 3rd place | Rovo turns Jira epics and subtasks into Confluence docs, with interactive refinement and links back to the issues. Repo is now private or deleted. |
| Compass Whiteboard, Integrate with AWS for Jira, Projects Insight Edge, See All Unresolved Comments, Metaview | winners | Polished, focused single-purpose apps. |

**Lessons we're applying:**
1. **Keep a human in the loop and show the evidence.** Runbook Rabbit highlighted its sources. We show ✅/❌ per criterion, worked out by code rather than by the AI.
2. **Use Jira Automation as the trigger.** Both winners used it.
3. **Do one job well.** Winners solved one clear pain, not ten.
4. A polished video and screenshots on Devpost (every winner had 4–7 good screenshots).

## Competition so far (public GitHub repos tagged Codegeist 2026)
**Crowded: "release readiness / go-no-go" and "triage":**
- ShipCheck, ShipSignal, ShipGuard AI, ContextGuard, FlightDeck, ShipLens (release readiness)
- TriageMate, Triage Coach, Jira Clarity, Sentinel (triage)
- **ReleaseGuard** is the closest to us. It *checks* a release against acceptance criteria and CI evidence, read-only.

**Our gap:** no public entry **writes the tests**, commits them to the PR and tracks coverage per acceptance criterion. Our pitch is "others tell you you're not ready; Spec2Test makes you ready".

**Note:** don't name the app "Release Guardian". It's too close to ReleaseGuard, so we use **Spec2Test** (the name can still change).

## How competitor repos are laid out (ShipCheck, ReleaseGuard)
```
manifest.yml          rovo:agent + rovo:mcp + action + jira:projectPage / issuePanel
src/index.js          exports handlers
src/actions.js        action handlers
src/engine|core/      pure logic (scoring, rules), unit-tested
src/frontend/*.jsx    UI Kit (render: native)
src/prompts/*.txt     agent prompt as a resource
test/                 node tests for the pure logic
docs/DEVPOST.md, docs/VIDEO_SCRIPT.md, PRIVACY.md, TERMS.md   ← submission + Marketplace prep
scripts/seed-demo.mjs ← seeds a demo site
```
We follow the same layout.

## Technical findings that shaped the design
1. **One Forge app can't target both Jira and Bitbucket.** Multi-product apps support Jira and Confluence only, and Bitbucket links are in Global Apps, which is invite-only EAP. **Decision:** build a Jira app that calls the Bitbucket REST API with a **repository access token** stored with `kvs.setSecret`, with egress to `api.bitbucket.org`.
   - Side effect: no "Runs on Atlassian" badge, because of the egress. That's acceptable.
2. **Automation-triggered agents can't run CREATE/UPDATE/DELETE actions.** So the automation flow only checks and warns, and commits happen in chat after the user approves.
3. **`rovo:skill` (Preview)** is a `SKILL.md` folder with action dependencies, and scripts aren't allowed. **`rovo:mcp`** takes up to 50 actions. Both need `app.rovo` metadata (tag, description, keywords ≤50 chars), which becomes mandatory from Jan 5, 2027. We've already added it.
4. **Action data limit is 5 MB.** We trim the diff to 12k characters and read at most 40 test files.
5. **Forge LLMs aren't needed.** Rovo's own model writes the tests, and our code only reads, validates and commits.
