// Rovo action handlers. Each is (payload, context) => result.
// The payload holds the action inputs, plus payload.context with the
// Jira issue the user is looking at (when there is one).
import { getTicketContext as jiraTicketContext, addComment } from '../lib/jira.js';
import { getCodeContext as bbCodeContext, findPullRequest, listTestFiles, readFile, commitFiles, fileWebUrl, getTestRun } from '../lib/bitbucket.js';
import { computeCoverage, applyRunResults, filesToCommit, validateTestFiles, verdictLine, bugCoverage } from '../lib/coverage.js';
import { coverageReportAdf } from '../lib/report.js';
import { getConfig } from '../lib/config.js';
import { linkedPullRequests, parseBitbucketPrUrl } from '../lib/graph.js';
import { getPullRequest } from '../lib/bitbucket.js';
import { kvs } from '@forge/kvs';

/** Where the merge gate keeps the full JUnit result for a commit (see src/gate.js). */
export const gateKey = (commit) => `spec2test:gate:${String(commit).slice(0, 12)}`;

const ISSUE_KEY = /^[A-Z][A-Z0-9_]+-\d+$/;

function resolveIssueKey(payload) {
  const key = (payload?.issueKey || payload?.context?.jira?.issueKey || '').trim().toUpperCase();
  if (!ISSUE_KEY.test(key)) {
    throw new Error('Which Jira issue? Give an issue key like SHOP-12, or open the issue first.');
  }
  return key;
}

const accountOf = (context) => context?.principal?.accountId || context?.accountId;

/** Short, secret-free summary of a result for the logs. */
function summarise(result) {
  if (!result || typeof result !== 'object') return result;
  if (result.error) return { error: result.error };
  const out = {};
  for (const [k, v] of Object.entries(result)) {
    if (Array.isArray(v)) out[k] = `${v.length} items`;
    else if (typeof v === 'string') out[k] = v.length > 80 ? `${v.length} chars` : v;
    else if (v && typeof v === 'object') out[k] = v.url || v.issueKey || 'object';
    else out[k] = v;
  }
  return out;
}

/**
 * Wrap a handler so errors come back as readable text for the agent, and
 * every call leaves one log line (see `forge logs`). Inputs such as test file
 * content are not logged in full.
 */
const safe = (name, fn) => async (payload, context) => {
  const started = Date.now();
  const issueKey = payload?.issueKey || payload?.context?.jira?.issueKey;
  try {
    const result = await fn(payload, context);
    console.log(`[${name}] ${issueKey} ok in ${Date.now() - started}ms`, JSON.stringify(summarise(result)));
    return result;
  } catch (err) {
    console.error(`[${name}] ${issueKey} failed in ${Date.now() - started}ms: ${err.message}`);
    return { error: err.message };
  }
};

/** Shared by check-coverage, post-coverage-report, the issue panel and the merge gate. */
export async function coverageFor(issueKey, accountId, { pr: givenPr, run: givenRun } = {}) {
  const ticket = await jiraTicketContext(issueKey, accountId);
  const pr = givenPr || (await pullRequestFor(ticket, accountId));
  if (!pr) {
    const none = computeCoverage(issueKey, ticket.acceptanceCriteria, []);
    const bugs = bugCoverage(ticket.bugsToCover, []);
    return { ticket, pr: null, coverage: withVerdict({ ...applyRunResults(none, { state: 'none' }), bugs }) };
  }
  // Read at the PR's commit: Bitbucket's src API 404s on branch names with a slash.
  const paths = await listTestFiles(pr.commit);
  const files = await Promise.all(paths.map(async (path) => ({ path, content: await readFile(pr.commit, path) })));
  const found = computeCoverage(issueKey, ticket.acceptanceCriteria, files);
  const run = givenRun || (await latestRun(issueKey, pr.commit));
  const bugs = bugCoverage(ticket.bugsToCover, files);
  return { ticket, pr, coverage: withVerdict({ ...applyRunResults(found, run), bugs }) };
}

/**
 * The story's pull request: first the PRs linked to the issue in Teamwork Graph (Jira's own
 * development links, so the key need not be in the title), then the Bitbucket search by key.
 * Adds `source` and every linked PR the graph knows (other repos too) as `linked`.
 */
export async function pullRequestFor(ticket, accountId) {
  const graph = ticket.issueId ? await linkedPullRequests(ticket.issueId, accountId) : { ok: false, pullRequests: [] };
  const linked = graph.pullRequests;
  const cfg = await getConfig();
  const sameRepo = (u) => {
    const p = parseBitbucketPrUrl(u.url);
    return p && p.workspace.toLowerCase() === String(cfg.workspace).toLowerCase()
      && p.repoSlug.toLowerCase() === String(cfg.repoSlug).toLowerCase();
  };
  const open = linked.find((p) => p.status === 'OPEN' && sameRepo(p));
  if (open) {
    try {
      const pr = await getPullRequest(parseBitbucketPrUrl(open.url).id);
      if (pr.state === 'OPEN') return { ...pr, source: 'teamwork-graph', linked };
    } catch (err) {
      console.warn(`[coverage] ${ticket.issueKey} graph PR read failed: ${err.message}`);
    }
  }
  const found = await findPullRequest(ticket.issueKey);
  return found ? { ...found, source: 'issue-key-search', linked, graph: graph.ok ? 'ok' : graph.error } : null;
}

/**
 * Test results for a commit: the merge gate's JUnit result when it ran (it lists passing tests
 * too), else the Pipelines test report. Never let a Pipelines problem hide coverage.
 */
async function latestRun(issueKey, commit) {
  try {
    const fromGate = await kvs.get(gateKey(commit));
    if (fromGate) return fromGate;
  } catch (err) {
    console.error(`[coverage] ${issueKey} gate result read failed: ${err.message}`);
  }
  try {
    return await getTestRun(commit);
  } catch (err) {
    console.error(`[coverage] ${issueKey} pipeline read failed: ${err.message}`);
    return { state: 'unavailable', reason: 'could not read Bitbucket Pipelines' };
  }
}

const withVerdict = (c) => ({ ...c, verdict: verdictLine(c) });

export const getTicketContext = safe('get-ticket-context', async (payload, context) =>
  jiraTicketContext(resolveIssueKey(payload), accountOf(context)));

export const getCodeContext = safe('get-code-context', async (payload) =>
  bbCodeContext(resolveIssueKey(payload)));

export const checkCoverage = safe('check-coverage', async (payload, context) => {
  const issueKey = resolveIssueKey(payload);
  const { pr, coverage } = await coverageFor(issueKey, accountOf(context));
  return { ...coverage, pullRequest: pr };
});

export const commitTests = safe('commit-tests', async (payload, context) => {
  const issueKey = resolveIssueKey(payload);
  const files = filesToCommit(payload);
  const cfg = await getConfig();
  const ticket = await jiraTicketContext(issueKey, accountOf(context));

  const problems = validateTestFiles({
    issueKey, files, testDir: cfg.testDir, e2eDir: cfg.e2eDir, criteria: ticket.acceptanceCriteria,
  });
  if (problems.length) return { committed: false, problems };

  const pr = await findPullRequest(issueKey);
  if (!pr) return { committed: false, problems: [`No open pull request mentions ${issueKey}.`] };

  const message = payload.commitMessage || `${issueKey} Add acceptance tests (Spec2Test)`;
  const newCommit = await commitFiles({ branch: pr.branch, files, message });

  // Bitbucket moves the PR to the new commit a moment later. Wait briefly so a
  // coverage report posted right after this reads the new test file, not the old head.
  let after = pr;
  for (let i = 0; i < 5; i += 1) {
    after = (await findPullRequest(issueKey)) || pr;
    if (after.commit !== pr.commit) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  const commit = newCommit || after.commit;
  const fileUrls = await Promise.all(files.map((f) => fileWebUrl(commit, f.filePath)));
  return {
    committed: true,
    branch: pr.branch,
    commit,
    fileUrls,
    pullRequest: pr.url,
    next: 'Bitbucket Pipelines now runs the tests on the PR. Call post-coverage-report to update the Jira ticket.',
  };
});

export const postCoverageReport = safe('post-coverage-report', async (payload, context) => {
  const issueKey = resolveIssueKey(payload);
  const accountId = accountOf(context);
  const { pr, coverage } = await coverageFor(issueKey, accountId);
  const fileUrls = {};
  if (pr) {
    const paths = [...new Set(coverage.criteria.flatMap((c) => c.files))];
    for (const path of paths) fileUrls[path] = await fileWebUrl(pr.commit, path);
  }
  await addComment(issueKey, coverageReportAdf(coverage, { prUrl: pr?.url, fileUrls }), accountId);
  return { posted: true, ...coverage };
});
