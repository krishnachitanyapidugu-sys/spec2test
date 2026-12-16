// Checks that the demo seed data and the shop-web branches work with
// Spec2Test's own parser and coverage logic. Reads the shop-web repo from
// SHOP_WEB_DIR (default D:/shop-web) with git, so no branch switching.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { STORIES, storyDescription } from '../scripts/seed-jira.mjs';
import { parseAcceptanceCriteria } from '../src/lib/criteria.js';
import { computeCoverage } from '../src/lib/coverage.js';

const REPO = process.env.SHOP_WEB_DIR || 'D:/shop-web';

test('seeded story descriptions parse into the expected criteria', () => {
  for (const s of STORIES) {
    const parsed = parseAcceptanceCriteria(storyDescription(s));
    assert.equal(parsed.length, s.criteria.length, s.expectedKey);
    parsed.forEach((c, i) => {
      assert.equal(c.id, `AC${i + 1}`);
      assert.equal(c.text, s.criteria[i]);
    });
  }
});

function testFilesOn(branch) {
  const git = (...args) => execFileSync('git', ['-C', REPO, ...args], { encoding: 'utf8' });
  return git('ls-tree', '-r', '--name-only', branch, 'tests/')
    .split('\n')
    // Hand-written tests only: Spec2Test's own *.spec2test.* files are added during the demo.
    .filter((p) => p.endsWith('.test.js') && !p.includes('.spec2test.'))
    .map((path) => ({ path, content: git('show', `${branch}:${path}`) }));
}

const expected = { 'SHOP-1': [1, 3], 'SHOP-2': [0, 6], 'SHOP-3': [3, 3] };

test('demo branches start with the intended coverage', { skip: !existsSync(REPO) && 'shop-web repo not found' }, () => {
  for (const s of STORIES) {
    const criteria = parseAcceptanceCriteria(storyDescription(s));
    const cov = computeCoverage(s.expectedKey, criteria, testFilesOn(s.branch));
    assert.deepEqual([cov.covered, cov.total], expected[s.expectedKey], s.expectedKey);
  }
});
