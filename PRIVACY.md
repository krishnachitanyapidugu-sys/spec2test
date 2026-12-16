# Spec2Test privacy policy

Last updated: 16 December 2026

Spec2Test is an Atlassian Forge app. It runs on Atlassian's infrastructure, inside your Jira site's Forge environment. The developer of Spec2Test runs no servers and receives none of your data.

## What the app reads
- **Jira:** the summary, description, acceptance criteria and links of the work items you ask about, and the linked bugs' descriptions.
- **Bitbucket Cloud:** the configured repository's pull requests, changed files, existing tests, `package.json` and pipeline results, using the access token you enter.
- **Teamwork Graph:** pull requests linked to a work item, read as the signed-in user.

## What the app stores
All of it is kept in Forge storage for your site, and none of it leaves Atlassian:
- **Settings:** workspace, repository, test folders and framework.
- **The Bitbucket access token,** as an encrypted Forge secret. It is never shown again, logged, or sent anywhere but `api.bitbucket.org`.
- **Merge-gate results** for each tested commit: which test titles passed or failed. No test output or source code is kept.

## Where data goes
- **`api.bitbucket.org`** is the only outside address the app calls.
- **Rovo:** the agent's reasoning runs on Atlassian Rovo, under your organization's Atlassian agreements.
- **Your repository and Jira:** commits and Jira comments are written only after you approve them in Rovo.

## Logs
Forge logs, which only your app's developer and Atlassian can read, record one line per action. That line holds the work item key, counts, timings and short fields such as the story title. It never includes file contents, test code or tokens.

## Deleting data
Uninstalling the app deletes its Forge storage, including the token. To revoke access sooner, delete the access token in Bitbucket.

## Contact
Questions: open an issue in the project repository.
