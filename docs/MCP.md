# Use Spec2Test from your own AI client (MCP)

Spec2Test exposes its five actions as an MCP server (Forge `rovo:mcp`, Preview), so Claude Code,
Claude Desktop, Cursor or any MCP client can use them with **its own model**.

| Tool | What it does | Writes? |
|---|---|---|
| `get-ticket-context` | Story summary, numbered acceptance criteria, linked issues, recent bugs | no |
| `get-code-context` | Open PR for the story: changed files, diff, source files, example test | no |
| `check-coverage` | Each criterion covered / missing, decided by tags in test titles | no |
| `commit-tests` | Commit up to three `*.spec2test.*` test files to the PR branch in one commit (server-side checks) | yes |
| `post-coverage-report` | Post the ✅/❌ coverage comment on the Jira story | yes |

Outside Jira there is no "current issue", so always name it: *"Which acceptance criteria of SHOP-1 are untested?"*

## 1. Admin: switch the tools on (once per site)

External MCP access is off by default. An organization admin does this:

1. Go to **admin.atlassian.com**, open the site (e.g. `one-atlas-xzqx`) and choose **Connected apps**
   (left sidebar under the site, not "Atlassian apps").
2. Find **Spec2Test**, then **View app details**.
3. On the **Details** tab, scroll to the bottom: **TOOLS → Expose tools to MCP-compatible apps**.
   Click **Enable tools**.

## 2. Connect a client

Server URL:

```
https://mcp.atlassian.com/forge/9d901f88-f7f8-4b4f-b89c-174d67ee32b1
```

**Claude Code**

```
claude mcp add --transport http spec2test https://mcp.atlassian.com/forge/9d901f88-f7f8-4b4f-b89c-174d67ee32b1
```

Then run `/mcp` in Claude Code. A browser window opens: choose the site, sign in with your
Atlassian account and approve. Other clients: add the same URL as a remote (HTTP) MCP server and
follow the client's own sign-in prompt.

## 3. Try it

- "Which acceptance criteria of SHOP-1 are not tested yet?" → `check-coverage`
- "Show me the code changed for SHOP-2" → `get-code-context`
- "Write tests for SHOP-1's missing criteria, show me, and commit after I say yes" → your client
  writes the tests with its own model, then calls `commit-tests`

## Safety

- The tools act as the signed-in Atlassian user and only on sites where Spec2Test is installed.
- `commit-tests` refuses files outside the test folder, files not named `*.spec2test.*` (so it can
  never overwrite a hand-written test), untagged tests and tags for criteria the story does not have.
- Every call writes one log line (`forge logs`), without file contents or secrets.
- MCP calls use the organization's Rovo credits.

## Tested 2026-12-16

Claude Code connected after `/mcp` → Authenticate (OAuth, site one-atlas-xzqx). The question
"Use spec2test to tell me which acceptance criteria of SHOP-3 are tested" made 2 tool calls and
gave AC1–AC3 ✅ in `tests/shipping.test.js`, PR #3 at 37e9640. Unprompted, it also pointed out the
linked bugs SHOP-5 (exactly $50.00) and SHOP-4 (second discount code) and noted that tags show a test exists,
not that it passes.

`claude mcp add` stores the server in the project's local config, so start `claude` from that folder
(or add `--scope user` to use it everywhere).
