import { fetch } from '@forge/api';
import { getConfig, getToken } from './config.js';
import { localImports, isSourceFile } from './imports.js';

const API = 'https://api.bitbucket.org/2.0';
const MAX_DIFF_CHARS = 12000;   // keep the agent's context small
const MAX_TEST_FILES = 40;
const MAX_SOURCE_FILES = 6;     // changed files + the local files they import
const MAX_SOURCE_CHARS = 6000;  // per file

async function bb(path, { method = 'GET', body, headers = {}, raw = false, withLocation = false } = {}) {
  const token = await getToken();
  const res = await fetch(`${API}${path}`, {
    method,
    body,
    redirect: 'follow',
    headers: { Authorization: `Bearer ${token}`, Accept: raw ? 'text/plain' : 'application/json', ...headers },
  });
  if (!res.ok) {
    const err = new Error(`Bitbucket ${method} ${path} failed: ${res.status} ${await res.text()}`);
    err.status = res.status;
    throw err;
  }
  const text = await res.text();
  if (withLocation) return res.headers.get('location') || '';
  if (raw) return text;
  // A commit (POST /src) answers 201 with an empty body: that is success, not an error.
  return text.trim() ? JSON.parse(text) : null;
}

async function repo() {
  const cfg = await getConfig();
  if (!cfg.workspace || !cfg.repoSlug) {
    throw new Error('Spec2Test has no Bitbucket repository configured. Set it in Apps > Spec2Test settings.');
  }
  return { ...cfg, base: `/repositories/${encodeURIComponent(cfg.workspace)}/${encodeURIComponent(cfg.repoSlug)}` };
}

/** Open PR whose title or source branch mentions the issue key. */
export async function findPullRequest(issueKey) {
  const { base } = await repo();
  const q = encodeURIComponent(`state="OPEN" AND (title ~ "${issueKey}" OR source.branch.name ~ "${issueKey}")`);
  const data = await bb(`${base}/pullrequests?q=${q}&pagelen=5`);
  const pr = (data.values || [])[0];
  return pr ? prSummary(pr) : null;
}

const prSummary = (pr) => ({
  id: pr.id,
  title: pr.title,
  branch: pr.source.branch.name,
  commit: pr.source.commit.hash,
  destination: pr.destination.branch.name,
  state: pr.state,
  url: pr.links.html.href,
});

/** One pull request by id (used by the merge gate, which only knows the PR id). */
export async function getPullRequest(id) {
  const { base } = await repo();
  return prSummary(await bb(`${base}/pullrequests/${encodeURIComponent(id)}`));
}

/**
 * Report the gate result on a commit as a Bitbucket build status. It shows on the pull request
 * next to the pipeline, and counts for the "minimum successful builds" merge check.
 */
export async function setBuildStatus(commit, { state, description, url }) {
  const { base } = await repo();
  await bb(`${base}/commit/${encodeURIComponent(commit)}/statuses/build`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key: 'SPEC2TEST',
      state,
      name: 'Spec2Test: acceptance criteria',
      description: String(description).slice(0, 250),
      url,
    }),
  });
}

/** Which test tools the project has (from package.json), so the agent picks a test type it can run. */
async function testTools(commit) {
  let pkg = {};
  try {
    pkg = JSON.parse(await readFile(commit, 'package.json'));
  } catch {
    return { packageJson: false };
  }
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  return {
    packageJson: true,
    jest: Boolean(deps.jest),
    vitest: Boolean(deps.vitest),
    supertest: Boolean(deps.supertest),
    playwright: Boolean(deps['@playwright/test']),
    express: Boolean(deps.express),
    scripts: pkg.scripts || {},
  };
}

export async function getCodeContext(issueKey) {
  const cfg = await repo();
  const pr = await findPullRequest(issueKey);
  if (!pr) {
    return {
      issueKey,
      pullRequest: null,
      warning: `No open pull request mentions ${issueKey}. Put the issue key in the PR title or branch name.`,
    };
  }

  const diffstat = await bb(`${cfg.base}/pullrequests/${pr.id}/diffstat?pagelen=100`);
  const changedFiles = (diffstat.values || []).map((d) => ({
    path: (d.new || d.old).path,
    status: d.status,
    added: d.lines_added,
    removed: d.lines_removed,
  }));

  let diff = await bb(`${cfg.base}/pullrequests/${pr.id}/diff`, { raw: true });
  const truncated = diff.length > MAX_DIFF_CHARS;
  if (truncated) diff = `${diff.slice(0, MAX_DIFF_CHARS)}\n... (diff truncated)`;

  // Read files at the PR's head commit: the src API returns 404 for branch
  // names that contain a slash (feature/SHOP-2-...), so never pass the branch.
  const testFiles = await listTestFiles(pr.commit);
  const e2e = (p) => p.startsWith(`${trimDir(cfg.e2eDir)}/`);
  const example = async (path) => (path ? { path, content: (await readFile(pr.commit, path)).slice(0, 4000) } : null);
  const exampleTest = await example(testFiles.find((p) => !e2e(p)));
  const exampleE2eTest = await example(testFiles.find(e2e));

  const sourceFiles = await collectSourceFiles(pr.commit, changedFiles);
  const tools = await testTools(pr.commit);
  const key = issueKey.toLowerCase();

  return {
    issueKey,
    pullRequest: pr,
    framework: cfg.framework,
    testDir: cfg.testDir,
    changedFiles,
    diff,
    diffTruncated: truncated,
    sourceFiles,
    existingTestFiles: testFiles,
    exampleTest,
    exampleE2eTest,
    testTools: tools,
    suggestedTestFile: `${trimDir(cfg.testDir)}/${key}.spec2test.test.js`,
    // One file per test type: unit (Jest), api (Jest + supertest), ui (Playwright).
    suggestedTestFiles: {
      unit: `${trimDir(cfg.testDir)}/${key}.spec2test.test.js`,
      api: tools.supertest ? `${trimDir(cfg.testDir)}/${key}.api.spec2test.test.js` : null,
      ui: tools.playwright ? `${trimDir(cfg.e2eDir)}/${key}.spec2test.spec.js` : null,
    },
  };
}

/**
 * Full text of the changed source files, then of the local files they import
 * (up to two levels), so tests can call the real functions with the right arguments.
 */
async function collectSourceFiles(commit, changedFiles) {
  const queue = changedFiles
    // .html too: browser tests need the real page markup for their selectors.
    .filter((f) => f.status !== 'removed' && (isSourceFile(f.path) || /\.html?$/.test(f.path)))
    .map((f) => ({ path: f.path, why: 'changed in this PR', depth: 0 }));
  const seen = new Set(queue.map((f) => f.path));
  const out = [];

  for (let i = 0; i < queue.length && out.length < MAX_SOURCE_FILES; i += 1) {
    const { path, why, depth } = queue[i];
    let content;
    try {
      content = await readFile(commit, path);
    } catch {
      continue; // import we guessed wrong (e.g. a folder index); skip it
    }
    out.push({
      path,
      why,
      content: content.length > MAX_SOURCE_CHARS ? `${content.slice(0, MAX_SOURCE_CHARS)}\n... (truncated)` : content,
    });
    if (depth >= 2) continue; // follow imports at most two levels deep
    for (const dep of localImports(path, content)) {
      if (seen.has(dep)) continue;
      seen.add(dep);
      queue.push({ path: dep, why: `imported by ${path}`, depth: depth + 1 });
    }
  }
  return out;
}

/** Read a file at a commit hash (not a branch name, see getCodeContext). */
export async function readFile(ref, path) {
  const { base } = await repo();
  const safePath = path.split('/').map(encodeURIComponent).join('/');
  return bb(`${base}/src/${encodeURIComponent(ref)}/${safePath}`, { raw: true });
}

const trimDir = (d) => String(d || '').replace(/^\/+|\/+$/g, '');

/** Test files under the unit/API and browser test folders (one level of sub-folders each). */
export async function listTestFiles(ref) {
  const { base, testDir, e2eDir } = await repo();
  const isTest = (p) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(p);
  const found = [];

  const walk = async (dir, depth) => {
    let data;
    try {
      data = await bb(`${base}/src/${encodeURIComponent(ref)}/${dir}/?pagelen=100`);
    } catch {
      return; // folder does not exist yet
    }
    for (const entry of data.values || []) {
      if (found.length >= MAX_TEST_FILES) return;
      if (entry.type === 'commit_file' && isTest(entry.path)) found.push(entry.path);
      if (entry.type === 'commit_directory' && depth < 1) await walk(entry.path, depth + 1);
    }
  };
  for (const dir of [...new Set([trimDir(testDir), trimDir(e2eDir)])].filter(Boolean)) await walk(dir, 0);
  return found;
}

/**
 * Commit one or more files to a branch as a single commit, so the PR starts one pipeline, not one per file.
 * Returns the new commit hash, read from the Location header of the 201 answer
 * (empty string if Bitbucket did not send one).
 */
export async function commitFiles({ branch, files, message }) {
  const { base } = await repo();
  const form = new URLSearchParams();
  for (const { filePath, content } of files) form.set(filePath, content);
  form.set('message', message);
  form.set('branch', branch);
  const location = await bb(`${base}/src`, {
    method: 'POST',
    body: form.toString(),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    withLocation: true,
  });
  return (location.match(/\/commit\/([0-9a-f]{7,40})/) || [])[1] || '';
}

/**
 * Browser link to a file at a commit. Links by commit hash because Bitbucket
 * cannot resolve branch names with a slash in /src/ URLs.
 */
export async function fileWebUrl(commit, path) {
  const { workspace, repoSlug } = await repo();
  const safePath = path.split('/').map(encodeURIComponent).join('/');
  return `https://bitbucket.org/${encodeURIComponent(workspace)}/${encodeURIComponent(repoSlug)}/src/${commit}/${safePath}`;
}

/**
 * Latest Bitbucket Pipelines run on a commit and the titles of its failed tests.
 * Bitbucket stores only failed test cases, and lists them only under the
 * pipeline's build number (the uuid form returns an empty list).
 * Prefers the pull-request pipeline over the branch pipeline for the same commit.
 */
export async function getTestRun(commit) {
  const { base, workspace, repoSlug } = await repo();
  let pipelines;
  try {
    pipelines = await bb(`${base}/pipelines/?sort=-created_on&pagelen=50`);
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      return { state: 'unavailable', reason: 'the Bitbucket token needs the "Pipelines: Read" permission' };
    }
    if (err.status === 404) return { state: 'unavailable', reason: 'Pipelines is not enabled on this repository' };
    throw err;
  }
  const short = String(commit || '').slice(0, 12);
  const onCommit = (pipelines.values || []).filter((p) => (p.target?.commit?.hash || '').startsWith(short));
  const p = onCommit.find((x) => x.target?.type === 'pipeline_pullrequest_target') || onCommit[0];
  if (!p) return { state: 'none' };

  const url = `https://bitbucket.org/${encodeURIComponent(workspace)}/${encodeURIComponent(repoSlug)}/pipelines/results/${p.build_number}`;
  const info = { buildNumber: p.build_number, url, result: p.state?.result?.name || '' };
  if (p.state?.name !== 'COMPLETED') return { state: 'running', ...info };

  const steps = await bb(`${base}/pipelines/${p.build_number}/steps/?pagelen=100`);
  let reports = 0;
  const failedTitles = [];
  for (const step of steps.values || []) {
    const stepPath = `${base}/pipelines/${p.build_number}/steps/${encodeURIComponent(step.uuid)}/test_reports`;
    try {
      await bb(stepPath);
    } catch (err) {
      if (err.status === 404) continue; // this step published no test results
      throw err;
    }
    reports += 1;
    const cases = await bb(`${stepPath}/test_cases?pagelen=100`);
    for (const c of cases.values || []) {
      if (c.status !== 'SUCCESSFUL' && c.status !== 'SKIPPED') failedTitles.push(String(c.name || ''));
    }
  }
  if (!reports) return { state: 'no-report', ...info };
  return { state: 'done', failedTitles, ...info };
}
