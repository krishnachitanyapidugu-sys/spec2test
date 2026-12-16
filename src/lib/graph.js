// Teamwork Graph (Forge Preview): ask Atlassian's graph which pull requests are linked to a
// Jira work item, instead of guessing from the issue key in PR titles and branch names.
// Never throws: callers fall back to the Bitbucket search when the graph has nothing.
import api, { route } from '@forge/api';

const LINKED_PRS = `query spec2test_linkedPullRequests($id: ID!) {
  jiraWorkItemLinkedExternalPullRequests(id: $id, first: 25) {
    edges {
      node {
        ... on ExternalPullRequest {
          id
          title
          displayName
          url
          status
        }
      }
    }
  }
}`;

let cloudIdCache;
async function cloudId() {
  if (cloudIdCache) return cloudIdCache;
  const res = await api.asApp().requestJira(route`/_edge/tenant_info`);
  cloudIdCache = (await res.json()).cloudId;
  return cloudIdCache;
}

/** Pull-request id and repo from a Bitbucket PR URL. */
export function parseBitbucketPrUrl(url) {
  const m = String(url || '').match(/bitbucket\.org\/([^/]+)\/([^/]+)\/pull-requests\/(\d+)/);
  return m ? { workspace: decodeURIComponent(m[1]), repoSlug: decodeURIComponent(m[2]), id: Number(m[3]) } : null;
}

/**
 * Pull requests linked to the issue in Teamwork Graph.
 * @returns {{ok:boolean, pullRequests:{title:string,url:string,status:string}[], error?:string}}
 */
async function queryAs(who, ari) {
  const requester = who === 'user' ? api.asUser() : api.asApp();
  const res = await requester.requestTeamworkGraph(LINKED_PRS, { id: ari });
  return res.json();
}

/**
 * Pull requests linked to the issue in Teamwork Graph, asked as the signed-in user.
 * @returns {{ok:boolean, pullRequests:{title:string,url:string,status:string}[], error?:string}}
 */
export async function linkedPullRequests(issueId, accountId) {
  let lastError = '';
  const ari = await cloudId().then((c) => `ari:cloud:jira:${c}:issue/${issueId}`).catch((e) => { lastError = e.message; return null; });
  if (!ari) return { ok: false, pullRequests: [], error: lastError.slice(0, 300) };
  // Teamwork Graph only answers user calls (api.asApp() has no requestTeamworkGraph).
  const callers = [accountId && 'user', typeof api.asApp().requestTeamworkGraph === 'function' && 'app'].filter(Boolean);
  if (!callers.length) return { ok: false, pullRequests: [], error: 'Teamwork Graph needs a signed-in user' };
  for (const who of callers) {
    try {
      const body = await queryAs(who, ari);
      if (body.errors?.length) {
        lastError = body.errors.map((e) => e.message).join('; ').slice(0, 300);
        console.warn(`[graph] issue ${issueId} as ${who}: ${lastError}`);
        continue;
      }
      const edges = body.data?.jiraWorkItemLinkedExternalPullRequests?.edges || [];
      const pullRequests = edges.map((e) => e.node).filter((n) => n && n.url)
        .map((n) => ({ title: n.title || n.displayName || '', url: n.url, status: n.status || 'UNKNOWN' }));
      console.log(`[graph] issue ${issueId} as ${who}: ${pullRequests.length} linked pull requests`);
      return { ok: true, pullRequests };
    } catch (err) {
      lastError = err.message.slice(0, 300);
      console.warn(`[graph] issue ${issueId} as ${who} failed: ${lastError}`);
    }
  }
  return { ok: false, pullRequests: [], error: lastError };
}
