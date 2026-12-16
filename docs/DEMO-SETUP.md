# Demo setup (Stage 1)

These steps set up the data Spec2Test works on: a Jira project with stories and a Bitbucket repository with one pull request per story. Do them in order. Use the **Forge demo site `one-atlas-xzqx.atlassian.net`**, because it's the only site with Rovo.

## What's already built

**Demo repo:** `D:\shop-web` is a small store cart with Jest tests and Bitbucket Pipelines.

| Branch | Story | Tests that already exist | Starting coverage |
|---|---|---|---|
| `main` | none | basic cart tests | none |
| `feature/SHOP-1-quantity-limits` | SHOP-1, quantity cap | AC1 only | 1 of 3 (partial) |
| `feature/SHOP-2-discount-codes` | SHOP-2, discount codes | none | 0 of 6 (**the main demo story**) |
| `feature/SHOP-3-free-shipping` | SHOP-3, free shipping | all criteria | 3 of 3 (fully covered) |

**Jira seed script:** `scripts/seed-jira.mjs` creates SHOP-1 to SHOP-3, each with an "Acceptance criteria" section. It also creates 2 bugs, SHOP-4 and SHOP-5, linked to their stories.

## Your steps

### 1. Create the Jira project (on one-atlas-xzqx)
1. Open https://one-atlas-xzqx.atlassian.net/jira, then **Create space** (or **Create a new space** on the welcome screen).
2. Pick **Kanban** (software), name it **Shop**, and set the key to **SHOP**.
3. Leave it **empty**. The script must create SHOP-1 first, because the branch names use SHOP-1 to SHOP-3.

### 2. Run the seed script
1. Create an Atlassian API token at https://id.atlassian.com/manage-profile/security/api-tokens and copy it.
2. In PowerShell:
   ```powershell
   cd D:\spec2test
   $env:JIRA_SITE = "one-atlas-xzqx.atlassian.net"
   $env:JIRA_EMAIL = "you@example.com"
   $env:JIRA_API_TOKEN = Read-Host "Paste Atlassian API token"
   node scripts/seed-jira.mjs
   ```
3. It should end with **"Done. Keys match the shop-web branches."** If it warns that keys differ, stop and tell Claude.

### 3. Create the Bitbucket repository
1. In workspace **chayrajyam**, choose **Create → Repository**. Name it **shop-web**, make it Private, and set **Include a README: No**.

### 4. Push the code
```powershell
cd D:\shop-web
git remote add origin https://bitbucket.org/chayrajyam/shop-web.git
git push -u origin --all
```
Bitbucket asks you to sign in in the browser, or for an app password, the first time.

### 5. Turn on Pipelines
Bitbucket only allows Pipelines once your account has **two-step verification** turned on, so set that up first (Bitbucket → your avatar → Personal settings → Two-step verification). Then open **Repository settings → Pipelines → Settings** and turn on **Enable Pipelines**. The first build runs on `main`.

### 6. Open three pull requests (each branch into main)
Each title must **start with the issue key**:
- `SHOP-1 Limit quantity per cart line` from `feature/SHOP-1-quantity-limits`
- `SHOP-2 Discount codes at checkout` from `feature/SHOP-2-discount-codes`
- `SHOP-3 Free shipping from $50` from `feature/SHOP-3-free-shipping`

Don't merge them.

### 7. Connect Spec2Test to the repository
1. In the repo, open **Repository settings → Security → Access tokens → Create**. Name it `spec2test` and give it these permissions:
   - Repositories: **Read, Write**
   - Pull requests: **Read**
   - Pipelines: **Read** (so coverage shows which tests pass or fail)
2. Copy the token. In Jira on one-atlas-xzqx, open **Settings (⚙) → Apps → Spec2Test settings** and fill in:
   - Workspace `chayrajyam`
   - Repository `shop-web`
   - The token
   - Test folder `tests`
   - Framework `Jest`

   Then press **Save**.

Paste the token only into that settings page: not into chat, not into a file.

## ✅ Stage 1 check
- SHOP-1, SHOP-2 and SHOP-3 each show an "Acceptance criteria" list.
- Each pull request's title starts with its key.
- Pipelines is green on all three pull requests.
- On SHOP-2, the Acceptance coverage panel shows **0 of 6** and the pull request link.
