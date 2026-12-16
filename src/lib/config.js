import { kvs } from '@forge/kvs';

const CONFIG_KEY = 'spec2test:config';
const TOKEN_KEY = 'spec2test:bitbucket-token';

export const DEFAULT_CONFIG = {
  workspace: '',        // Bitbucket workspace slug
  repoSlug: '',         // Bitbucket repository slug
  testDir: 'tests',     // where generated unit and API tests go
  e2eDir: 'e2e',        // where generated browser (Playwright) tests go
  framework: 'jest',    // jest | vitest | playwright (prompt hint only)
};

export async function getConfig() {
  const saved = (await kvs.get(CONFIG_KEY)) || {};
  const token = await kvs.getSecret(TOKEN_KEY);
  return { ...DEFAULT_CONFIG, ...saved, hasToken: Boolean(token) };
}

export async function saveConfig({ token, ...rest }) {
  // The settings form only sends fields the admin touched; an empty value means
  // "keep what is saved", so changing only the token never wipes the repository.
  const clean = Object.fromEntries(
    Object.entries(rest)
      .filter(([k]) => k in DEFAULT_CONFIG)
      .map(([k, v]) => [k, String(v ?? '').trim()])
      .filter(([, v]) => v !== ''),
  );
  const saved = (await kvs.get(CONFIG_KEY)) || {};
  await kvs.set(CONFIG_KEY, { ...DEFAULT_CONFIG, ...saved, ...clean });
  // Only overwrite the token when a new one is entered.
  if (token && token.trim()) await kvs.setSecret(TOKEN_KEY, token.trim());
  return getConfig();
}

export async function getToken() {
  const token = await kvs.getSecret(TOKEN_KEY);
  if (!token) {
    throw new Error('Spec2Test is not connected to Bitbucket. A Jira admin must add a repository access token in Apps > Spec2Test settings.');
  }
  return token;
}
