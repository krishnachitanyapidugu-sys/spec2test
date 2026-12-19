import Resolver from '@forge/resolver';
import { webTrigger } from '@forge/api';
import { coverageFor } from './actions/index.js';

// Merge gate web trigger (called from Bitbucket Pipelines)
export { gate } from './gate.js';
import { getConfig, saveConfig } from './lib/config.js';

// Rovo / MCP actions
export {
  getTicketContext,
  getCodeContext,
  checkCoverage,
  commitTests,
  postCoverageReport,
} from './actions/index.js';

// UI resolvers (issue panel + admin page share one resolver function)
const r = new Resolver();
const ADMIN_MODULE = 'spec2test-admin';

r.define('getCoverage', async ({ context }) => {
  const issueKey = context.extension?.issue?.key;
  try {
    const { pr, coverage, ticket } = await coverageFor(issueKey, context.accountId);
    return { ok: true, pr, coverage, warnings: ticket.criteriaWarnings || [] };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Settings are only readable/writable from the admin page (Jira admins only).
r.define('getConfig', async ({ context }) => {
  if (context.moduleKey !== ADMIN_MODULE) throw new Error('Not allowed');
  return getConfig();
});

r.define('saveConfig', async ({ payload, context }) => {
  if (context.moduleKey !== ADMIN_MODULE) throw new Error('Not allowed');
  return saveConfig(payload);
});

// The merge gate's web trigger URL for this site. It is a secret (see src/gate.js), so only the
// admin page can read it, and only when the admin asks for it.
r.define('getGateUrl', async ({ context }) => {
  if (context.moduleKey !== ADMIN_MODULE) throw new Error('Not allowed');
  try {
    return { ok: true, url: await webTrigger.getUrl('spec2test-gate') };
  } catch (err) {
    console.error(`[gate-url] ${err.message}`);
    return { ok: false };
  }
});

export const resolver = r.getDefinitions();
