# Check coverage automatically when a story moves to In Review

A Jira Automation rule runs the Spec2Test agent whenever a story is moved to **In Review** and
posts the result as a comment, so nobody reviews code whose acceptance criteria have no tests.

Agents run from automation only use read actions (Atlassian blocks create/update actions there),
so the agent calls `get-ticket-context` and `check-coverage`, and the rule itself posts the comment.

## Create the rule (project admin, about 3 minutes)

In the **Shop** space: **Space settings → Automation → Create rule**.

1. **Trigger:** *Work item transitioned*. From status: any. To status: **In Review**.
   (No In Review status? Use *Done* for the demo, or add the status to the workflow.)
2. **Condition (optional):** *Work item fields condition*: Work type equals **Story**.
3. **Action:** the Rovo agent action (named like *Use Rovo agent*). Agent: **Spec2Test**. Prompt:

   ```
   Check acceptance coverage for {{issue.key}}. Reply only with the verdict line and the
   ✅/❌ list of acceptance criteria.
   ```

4. **Action:** *Comment on work item*. Comment: the agent's response smart value that the rule
   builder offers after step 3 (for example `{{agentResponse}}`). Pick it from the smart value list.
5. Name it **Spec2Test: coverage check on In Review**, turn it on.

## Test it

Move **SHOP-1** to In Review. Within about a minute a comment appears with 🟢/🟡 and one ✅/❌
line per criterion. **Space settings → Automation → Audit log** shows the run if it does not.

Notes:
- Jira now calls rules "flows": **Space settings → Automation → Create flow**. The agent action is
  **Rovo AI → Use agent**; the first time, click **Connect** to link Atlassian Automation to Rovo.
- Leave **Let this agent take actions** off. The read actions still work, and the agent cannot
  commit or post anything from automation.
- The response smart value is `{{agentResponse}}`.
- Tested 2026-12-16: SHOP-1 moved to In Review, and within 40 seconds the comment
  "✅ 3 of 3 acceptance criteria are tested" with one line per AC appeared (author: Automation for Jira).
- Each run uses Rovo credits.
