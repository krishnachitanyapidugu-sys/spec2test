// Pure helpers: no Forge imports, so they run under `node --test`.
import { criterionTag } from './criteria.js';

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// test(...) / it(...) / describe(...) and their modifiers, with a string title.
const TITLE_RE = /\b(test|it|describe)(?:\.(\w+))?\s*\(\s*(['"`])((?:\\.|(?!\3)[^\\])*)\3/g;
// Playwright groups and steps (test.describe / test.step) are containers, not tests.
const CONTAINER = new Set(['describe', 'step']);
// Modifiers that mean "this test does not run", so it proves nothing.
const NOT_RUN = new Set(['todo', 'skip', 'failing']);
const MAX_FILE_CHARS = 100000;

/** Every test/it/describe title in a file: { kind, modifier, title, runs }. */
export function testTitles(content) {
  return [...String(content || '').matchAll(TITLE_RE)].map((m) => ({
    kind: CONTAINER.has(m[2]) ? 'describe' : m[1],
    modifier: CONTAINER.has(m[2]) ? '' : (m[2] || ''),
    title: m[4],
    runs: !NOT_RUN.has(m[2]),
  }));
}

/**
 * Deterministic coverage: a criterion counts as covered when a test file on
 * the branch contains its tag ("[SHOP-12 AC2]") inside a test title.
 * The LLM writes tests; this function, not the LLM, decides coverage.
 *
 * @param {string} issueKey
 * @param {{id:string,text:string}[]} criteria
 * @param {{path:string, content:string}[]} testFiles
 */
export function computeCoverage(issueKey, criteria, testFiles) {
  const results = criteria.map((ac) => {
    const tag = criterionTag(issueKey, ac.id);
    // The tag must be in the title of a test that actually runs (not test.todo / test.skip).
    const hits = testFiles
      .filter((f) => testTitles(f.content).some((t) => t.runs && t.title.includes(tag)))
      .map((f) => f.path);
    return { ...ac, tag, covered: hits.length > 0, files: hits };
  });

  const covered = results.filter((r) => r.covered).length;
  return {
    issueKey,
    total: results.length,
    covered,
    percent: results.length ? Math.round((covered / results.length) * 100) : 0,
    criteria: results,
  };
}

/**
 * Validate a test file before committing it.
 * Returns a list of problems; empty list means OK.
 */
export function validateTestFile({ issueKey, filePath, content, testDir, e2eDir, criteria }) {
  const problems = [];
  const dirs = [testDir, e2eDir].map((d) => (d || '').replace(/^\/+|\/+$/g, '')).filter(Boolean);

  if (!filePath || filePath.includes('..') || filePath.startsWith('/')) {
    problems.push('File path must be a relative path without "..".');
  }
  if (dirs.length && !dirs.some((d) => (filePath || '').startsWith(`${d}/`))) {
    problems.push(`File must be inside the test folder${dirs.length > 1 ? 's' : ''} ${dirs.map((d) => `"${d}/"`).join(' or ')}.`);
  }
  if (!/\.(test|spec)\.[cm]?[jt]sx?$/.test(filePath || '')) {
    problems.push('File name must end in .test.js / .spec.ts (or similar).');
  }
  // Only Spec2Test's own files, so a commit can never overwrite a test a person wrote.
  if (!/\.spec2test\.(test|spec)\.[cm]?[jt]sx?$/.test(filePath || '')) {
    problems.push('Spec2Test only writes its own files: the name must end in .spec2test.test.js (or .spec2test.spec.ts etc.).');
  }
  if (!content || !content.trim()) {
    problems.push('File content is empty.');
    return problems;
  }
  if (content.length > MAX_FILE_CHARS) problems.push(`File is too large (over ${MAX_FILE_CHARS} characters).`);

  const tags = criteria.map((ac) => criterionTag(issueKey, ac.id));
  const titles = testTitles(content);
  const tests = titles.filter((t) => t.kind !== 'describe');
  if (!tests.length) problems.push('The file has no test(...) or it(...) calls.');
  if (!tests.some((t) => t.runs && tags.some((tag) => t.title.includes(tag)))) {
    problems.push(`No running test is tagged with an acceptance criterion, e.g. "${tags[0] || `[${issueKey} AC1]`}".`);
  }
  const untagged = tests.filter((t) => !tags.some((tag) => t.title.includes(tag)));
  if (untagged.length) {
    problems.push(`Every test title must start with its tag. Untagged: ${untagged.map((t) => `"${t.title}"`).join(', ')}.`);
  }
  const unknown = [...new Set([...content.matchAll(new RegExp(`\\[${escapeRe(issueKey)} (AC\\d+)\\]`, 'g'))]
    .map((m) => m[1]))].filter((id) => !criteria.some((ac) => ac.id === id));
  if (unknown.length) {
    problems.push(`${unknown.join(', ')} ${unknown.length > 1 ? 'are' : 'is'} not an acceptance criterion of ${issueKey}.`);
  }
  return problems;
}

/** commit-tests takes up to three files (unit, API, browser) as flat inputs: Rovo inputs cannot be lists. */
export function filesToCommit(payload = {}) {
  return ['', '2', '3']
    .map((n) => ({ filePath: String(payload[`filePath${n}`] || '').trim(), content: payload[`content${n}`] || '' }))
    .filter((f, i) => i === 0 || f.filePath || f.content.trim());
}

/** Problems across all files of one commit, each prefixed with its path. Empty list means OK. */
export function validateTestFiles({ files, ...rest }) {
  const problems = files.flatMap(({ filePath, content }) =>
    validateTestFile({ ...rest, filePath, content }).map((p) => (files.length > 1 ? `${filePath || '(no path)'}: ${p}` : p)));
  const paths = files.map((f) => f.filePath);
  const repeated = [...new Set(paths.filter((p, i) => p && paths.indexOf(p) !== i))];
  if (repeated.length) problems.push(`Each file needs its own path. Repeated: ${repeated.join(', ')}.`);
  return problems;
}

/**
 * Combine "a tagged test exists" with test results for the same commit.
 *
 * Two sources:
 * - Bitbucket Pipelines test reports keep only failed test cases, so there a tagged test counts as
 *   passing when the run finished with a report and no failed test carries the tag.
 * - JUnit results sent by the merge-gate pipeline step list every test (passedTitles). Then a
 *   criterion passes only when a test with its tag really ran and passed.
 *
 * @param {ReturnType<typeof computeCoverage>} coverage
 * @param {{state:'done'|'running'|'none'|'no-report'|'unavailable', failedTitles?:string[],
 *          passedTitles?:string[], url?:string, buildNumber?:number, reason?:string}} run
 * Each criterion gets status: 'passing' | 'failing' | 'not-run' | 'missing'.
 */
export function applyRunResults(coverage, run = { state: 'unavailable' }) {
  const done = run.state === 'done';
  const failed = done ? (run.failedTitles || []) : [];
  const passed = done && Array.isArray(run.passedTitles) ? run.passedTitles : null;
  const criteria = coverage.criteria.map((c) => {
    let status;
    if (failed.some((t) => t.includes(c.tag))) status = 'failing';
    else if (!c.covered) status = 'missing';
    else if (!done) status = 'not-run';
    else if (passed) status = passed.some((t) => t.includes(c.tag)) ? 'passing' : 'not-run';
    else status = 'passing';
    return { ...c, status };
  });
  const count = (s) => criteria.filter((c) => c.status === s).length;
  const passing = count('passing');
  return {
    ...coverage,
    criteria,
    passing,
    failing: count('failing'),
    notRun: count('not-run'),
    missing: count('missing'),
    verifiedPercent: coverage.total ? Math.round((passing / coverage.total) * 100) : 0,
    run,
  };
}

const XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unxml = (s) => String(s).replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return XML_ENTITIES[e.toLowerCase()];
});

/**
 * Test case names from one or more JUnit XML reports (Jest's jest-junit, Playwright's junit
 * reporter, ...), concatenated. A case with <failure> or <error> failed; <skipped> is ignored.
 */
export function parseJUnit(xml) {
  const passedTitles = [];
  const failedTitles = [];
  const CASE_RE = /<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g;
  for (const m of String(xml || '').matchAll(CASE_RE)) {
    const name = (m[1].match(/\bname\s*=\s*"([^"]*)"/) || m[1].match(/\bname\s*=\s*'([^']*)'/) || [])[1];
    if (name === undefined) continue;
    const body = m[3] || '';
    if (/<(failure|error)\b/.test(body)) failedTitles.push(unxml(name));
    else if (!/<skipped\b/.test(body)) passedTitles.push(unxml(name));
  }
  return { passedTitles, failedTitles, total: passedTitles.length + failedTitles.length };
}

/**
 * Merge-gate decision for a pull request: pass only when every acceptance criterion has a
 * passing test. A story without criteria passes (the gate cannot judge it) with a note.
 */
export function gateDecision(c) {
  if (!c.total) return { pass: true, summary: 'No acceptance criteria on the story; nothing to check' };
  const pass = c.passing === c.total;
  const label = { failing: 'test failing', 'not-run': 'test did not run', missing: 'no test' };
  const problems = c.criteria.filter((x) => x.status !== 'passing').map((x) => `${x.id} ${label[x.status]}`);
  const head = `${c.passing} of ${c.total} acceptance criteria passing`;
  return { pass, summary: problems.length ? `${head}: ${problems.join(', ')}` : head };
}

/** First Jira issue key in a pull request title or branch name. */
export function issueKeyIn(...texts) {
  for (const t of texts) {
    const m = String(t || '').toUpperCase().match(/\b([A-Z][A-Z0-9_]+-\d+)\b/);
    if (m) return m[1];
  }
  return null;
}

/** One-line verdict shared by the Jira comment, the panel and the agent. */
export function verdictLine(c) {
  if (!c.total) return '⚪ No acceptance criteria found';
  if (c.failing) return `🔴 ${c.failing} of ${c.total} acceptance criteria have failing tests`;
  if (c.passing === c.total) return `🟢 All ${c.total} acceptance criteria have passing tests`;
  const parts = [`${c.passing} passing`];
  if (c.notRun) parts.push(`${c.notRun} not run yet`);
  if (c.missing) parts.push(`${c.missing} without a test`);
  return `🟡 ${c.total} acceptance criteria: ${parts.join(', ')}`;
}

export const STATUS_ICON = { passing: '✅', failing: '❌', 'not-run': '⏳', missing: '⚪' };
export const STATUS_LABEL = { passing: 'passing', failing: 'failing', 'not-run': 'not run yet', missing: 'no test' };

/**
 * Which linked bugs have a regression test: a running test whose title names the bug key,
 * e.g. test('[SHOP-3 AC1] exactly $50.00 ships free (SHOP-5)', ...).
 * @param {{key:string, summary?:string}[]} bugs
 * @param {{path:string, content:string}[]} testFiles
 */
export function bugCoverage(bugs, testFiles) {
  return (bugs || []).map((b) => {
    const re = new RegExp(`(^|[^A-Z0-9-])${escapeRe(b.key)}(?!\\d)`);
    const files = testFiles
      .filter((f) => testTitles(f.content).some((t) => t.runs && re.test(t.title)))
      .map((f) => f.path);
    return { key: b.key, summary: b.summary, covered: files.length > 0, files };
  });
}
