import api, { route } from '@forge/api';
import { parseAcceptanceCriteria, lintCriteria, adfToLines } from './criteria.js';

const asJson = async (res, what) => {
  if (!res.ok) throw new Error(`Jira ${what} failed: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
};

/** Use the invoking user's permissions when there is one, else the app's. */
const client = (accountId) => (accountId ? api.asUser() : api.asApp());

export async function getIssue(issueKey, accountId) {
  const res = await client(accountId).requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description,status,issuetype,components,labels,issuelinks,project`,
  );
  return asJson(res, `read ${issueKey}`);
}

export async function getTicketContext(issueKey, accountId) {
  const issue = await getIssue(issueKey, accountId);
  const f = issue.fields;
  const criteria = parseAcceptanceCriteria(f.description);

  const links = (f.issuelinks || []).map((l) => {
    const other = l.outwardIssue || l.inwardIssue;
    return {
      relation: l.outwardIssue ? l.type.outward : l.type.inward,
      key: other.key,
      summary: other.fields?.summary,
      status: other.fields?.status?.name,
      type: other.fields?.issuetype?.name,
    };
  });
  const bugsToCover = await linkedBugDetails(links.filter((l) => /bug/i.test(l.type || '')), accountId);

  const components = (f.components || []).map((c) => c.name);
  const recentBugs = await findRecentBugs(f.project.key, components, accountId);

  return {
    issueKey: issue.key,
    issueId: issue.id,
    summary: f.summary,
    type: f.issuetype?.name,
    status: f.status?.name,
    components,
    labels: f.labels || [],
    acceptanceCriteria: criteria,
    // Hints that a criterion cannot be tested as written (vague words, too short).
    criteriaWarnings: lintCriteria(criteria),
    linkedIssues: links,
    // Bugs linked to this story, with their description: each should get a regression test.
    bugsToCover,
    recentBugs,
    warning: criteria.length
      ? undefined
      : 'No acceptance criteria found. Add an "Acceptance criteria" heading with a bullet list to the description.',
  };
}

const MAX_LINKED_BUGS = 5;
const MAX_BUG_TEXT = 800;

/** Description text of the linked bugs, so the agent can turn each into a regression test. */
async function linkedBugDetails(bugs, accountId) {
  return Promise.all(bugs.slice(0, MAX_LINKED_BUGS).map(async (b) => {
    try {
      const res = await client(accountId).requestJira(route`/rest/api/3/issue/${b.key}?fields=description`);
      const data = await asJson(res, `read ${b.key}`);
      const text = adfToLines(data.fields?.description).join('\n').trim();
      return { key: b.key, summary: b.summary, status: b.status, details: text.slice(0, MAX_BUG_TEXT) };
    } catch {
      return { key: b.key, summary: b.summary, status: b.status, details: '' };
    }
  }));
}

/** Recent bugs in the same components: hints for edge-case tests. */
async function findRecentBugs(projectKey, components, accountId) {
  const compClause = components.length
    ? ` AND component in (${components.map((c) => `"${c.replace(/"/g, '\\"')}"`).join(',')})`
    : '';
  const jql = `project = "${projectKey}" AND issuetype = Bug${compClause} ORDER BY created DESC`;
  try {
    const res = await client(accountId).requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jql, maxResults: 5, fields: ['summary', 'status'] }),
    });
    const data = await asJson(res, 'bug search');
    return (data.issues || []).map((i) => ({
      key: i.key,
      summary: i.fields.summary,
      status: i.fields.status?.name,
    }));
  } catch {
    return []; // bug history is a nice-to-have; never fail the action on it
  }
}

export async function addComment(issueKey, adfBody, accountId) {
  const res = await client(accountId).requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ body: adfBody }),
  });
  return asJson(res, `comment on ${issueKey}`);
}
