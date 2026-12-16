// Merge gate: a web trigger called by the last step of the pull-request pipeline.
//
//   curl -X POST --data-binary @all-junit.xml "$SPEC2TEST_GATE_URL?pr=$BITBUCKET_PR_ID&commit=$BITBUCKET_COMMIT&build=$BITBUCKET_BUILD_NUMBER"
//
// It reads the PR's Jira story, matches the tagged tests on the PR commit against the JUnit
// results the pipeline sends, answers 200 (every acceptance criterion has a passing test) or
// 422 (not yet), and sets the Bitbucket build status "Spec2Test: acceptance criteria" on the
// commit. Together with "require passing builds" in the branch's merge checks, the PR cannot be
// merged until the gate is green.
//
// The trigger URL is the secret: keep it in a secured repository variable. Anyone holding it can
// report results for this repository's pull requests, the same as anyone who can edit the pipeline.
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { getPullRequest, setBuildStatus } from './lib/bitbucket.js';
import { getConfig } from './lib/config.js';
import { parseJUnit, gateDecision, issueKeyIn, STATUS_ICON, STATUS_LABEL } from './lib/coverage.js';
import { coverageFor, gateKey } from './actions/index.js';

const MAX_TITLES = 1000;

const respond = (statusCode, text) => ({
  statusCode,
  headers: { 'Content-Type': ['text/plain; charset=utf-8'] },
  body: `${text}\n`,
});

async function siteUrl() {
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/serverInfo`);
    return (await res.json()).baseUrl || '';
  } catch {
    return '';
  }
}

export async function gate(request) {
  const started = Date.now();
  const q = (k) => String((request.queryParameters?.[k] || [])[0] || '').trim();
  const prId = q('pr');
  const commitArg = q('commit');
  const build = q('build');
  if (!/^\d+$/.test(prId)) {
    return respond(400, 'Spec2Test gate: add ?pr=<pull request id> (use $BITBUCKET_PR_ID in a pull-request pipeline).');
  }

  try {
    const pr = await getPullRequest(prId);
    // The PR may have moved on while this pipeline ran: judge only the commit that was tested.
    const short = pr.commit.slice(0, 12);
    if (commitArg && !commitArg.startsWith(short) && !short.startsWith(commitArg.slice(0, 12))) {
      return respond(409, `Spec2Test gate: PR #${prId} is now at ${short}; this pipeline tested ${commitArg.slice(0, 12)}. A newer pipeline will check it.`);
    }
    const commit = /^[0-9a-f]{40}$/.test(commitArg) ? commitArg : pr.commit;

    const issueKey = issueKeyIn(pr.title, pr.branch);
    if (!issueKey) {
      return respond(200, `Spec2Test gate: PR #${prId} names no Jira issue (put the key in its title or branch). Nothing to check.`);
    }

    const { workspace, repoSlug } = await getConfig();
    const pipelineUrl = build
      ? `https://bitbucket.org/${encodeURIComponent(workspace)}/${encodeURIComponent(repoSlug)}/pipelines/results/${encodeURIComponent(build)}`
      : '';
    const junit = parseJUnit(typeof request.body === 'string' ? request.body : '');
    const run = junit.total
      ? {
        state: 'done',
        source: 'junit',
        passedTitles: junit.passedTitles.slice(0, MAX_TITLES),
        failedTitles: junit.failedTitles.slice(0, MAX_TITLES),
        buildNumber: build ? Number(build) : undefined,
        url: pipelineUrl,
      }
      : { state: 'no-report', buildNumber: build ? Number(build) : undefined, url: pipelineUrl };

    const { coverage } = await coverageFor(issueKey, undefined, { pr: { ...pr, commit }, run });
    if (junit.total) await kvs.set(gateKey(commit), run);

    const decision = gateDecision(coverage);
    const issueUrl = `${await siteUrl()}/browse/${issueKey}`;
    let statusNote = '';
    try {
      await setBuildStatus(commit, {
        state: decision.pass ? 'SUCCESSFUL' : 'FAILED',
        description: decision.summary,
        url: issueUrl,
      });
    } catch (err) {
      statusNote = `\n(Could not set the Bitbucket build status: ${err.status === 403 ? 'the token needs repository write access' : err.message.slice(0, 200)})`;
    }

    const lines = coverage.criteria.map((c) => `${STATUS_ICON[c.status]} ${c.id} (${STATUS_LABEL[c.status]}): ${c.text}`);
    const text = [
      `Spec2Test gate for ${issueKey}, PR #${prId} at ${commit.slice(0, 12)}`,
      `${decision.pass ? 'PASS' : 'FAIL'}: ${decision.summary}`,
      ...lines,
      junit.total ? `(${junit.total} test results received)` : '(No JUnit results received: send test-results/*.xml in the request body.)',
      `Story: ${issueUrl}`,
    ].join('\n') + statusNote;
    console.log(`[gate] ${issueKey} PR #${prId} ${decision.pass ? 'pass' : 'fail'} in ${Date.now() - started}ms: ${decision.summary}`);
    return respond(decision.pass ? 200 : 422, text);
  } catch (err) {
    // Fail closed: if the gate cannot check, the build fails and says why.
    console.error(`[gate] PR #${prId} error in ${Date.now() - started}ms: ${err.message}`);
    return respond(500, `Spec2Test gate could not check PR #${prId}: ${err.message.slice(0, 300)}`);
  }
}
