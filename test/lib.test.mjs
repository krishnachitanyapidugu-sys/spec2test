import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAcceptanceCriteria, adfToLines } from '../src/lib/criteria.js';
import { computeCoverage, validateTestFile, filesToCommit, validateTestFiles } from '../src/lib/coverage.js';
import { coverageReportAdf } from '../src/lib/report.js';

const adf = {
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'As a shopper I want a correct total.' }] },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Acceptance criteria' }] },
    {
      type: 'bulletList',
      content: [
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Cart total includes 18% GST' }] }] },
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Empty cart shows a message' }] }] },
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Quantity above 10 is rejected' }] }] },
      ],
    },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Notes' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Not a criterion' }] },
  ],
};

test('parses acceptance criteria from ADF and stops at next heading', () => {
  const ac = parseAcceptanceCriteria(adf);
  assert.deepEqual(ac.map((a) => a.id), ['AC1', 'AC2', 'AC3']);
  assert.equal(ac[0].text, 'Cart total includes 18% GST');
});

test('parses plain text with numbered and AC-prefixed items', () => {
  const ac = parseAcceptanceCriteria('Story\nAcceptance Criteria:\n1. First thing\nAC2: Second thing\n- Third');
  assert.deepEqual(ac.map((a) => a.text), ['First thing', 'Second thing', 'Third']);
});

test('groups Gherkin scenarios into one criterion each', () => {
  const ac = parseAcceptanceCriteria(
    'Acceptance criteria\nGiven an empty cart\nWhen I open the cart\nThen I see "empty"\nGiven 11 items\nThen it is rejected',
  );
  assert.equal(ac.length, 2);
  assert.match(ac[0].text, /^Given an empty cart When I open the cart Then/);
});

test('returns [] when there is no acceptance criteria section', () => {
  assert.deepEqual(parseAcceptanceCriteria('Just a description'), []);
  assert.deepEqual(parseAcceptanceCriteria(null), []);
});

test('adfToLines marks headings and list items', () => {
  const lines = adfToLines(adf);
  assert.ok(lines.includes('# Acceptance criteria'));
  assert.ok(lines.includes('- Empty cart shows a message'));
});

const criteria = parseAcceptanceCriteria(adf);

test('coverage counts only tags inside test titles', () => {
  const files = [
    { path: 'tests/a.test.js', content: "test('[SHOP-12 AC1] gst', () => {});\n// [SHOP-12 AC2] mentioned in a comment only" },
    { path: 'tests/b.test.js', content: 'it(`[SHOP-12 AC3] rejects 11`, () => {});' },
  ];
  const cov = computeCoverage('SHOP-12', criteria, files);
  assert.equal(cov.covered, 2);
  assert.equal(cov.percent, 67);
  assert.deepEqual(cov.criteria.map((c) => c.covered), [true, false, true]);
  assert.deepEqual(cov.criteria[2].files, ['tests/b.test.js']);
});

test('coverage does not confuse AC1 with AC10 or other issues', () => {
  const many = Array.from({ length: 10 }, (_, i) => ({ id: `AC${i + 1}`, text: `c${i + 1}` }));
  const files = [{ path: 't.test.js', content: "test('[SHOP-12 AC10] x', () => {}); test('[SHOP-1 AC1] y', () => {});" }];
  const cov = computeCoverage('SHOP-12', many, files);
  assert.equal(cov.criteria[0].covered, false);
  assert.equal(cov.criteria[9].covered, true);
});

test('validateTestFile rejects unsafe or untagged files', () => {
  const base = { issueKey: 'SHOP-12', testDir: 'tests', criteria };
  const ok = "test('[SHOP-12 AC1] a', () => {})";
  const okPath = 'tests/shop-12.spec2test.test.js';
  assert.deepEqual(validateTestFile({ ...base, filePath: okPath, content: ok }), []);
  assert.ok(validateTestFile({ ...base, filePath: '../etc/x.spec2test.test.js', content: ok }).length);
  assert.ok(validateTestFile({ ...base, filePath: 'src/x.spec2test.test.js', content: ok }).length);
  assert.ok(validateTestFile({ ...base, filePath: 'tests/x.spec2test.js', content: ok }).length);
  assert.ok(validateTestFile({ ...base, filePath: okPath, content: "test('no tag', () => {})" }).length);
});

test('commit-tests takes one to three files and checks every one', () => {
  const t = (n) => `test('[SHOP-12 AC${n}] a', () => {})`;
  const base = { issueKey: 'SHOP-12', testDir: 'tests', e2eDir: 'e2e', criteria };
  const unit = { filePath: 'tests/shop-12.spec2test.test.js', content: t(1) };
  assert.deepEqual(filesToCommit(unit), [unit]);
  const three = filesToCommit({ ...unit, filePath2: 'tests/shop-12.api.spec2test.test.js', content2: t(2), filePath3: 'e2e/shop-12.spec2test.spec.js', content3: t(3) });
  assert.equal(three.length, 3);
  assert.deepEqual(validateTestFiles({ ...base, files: three }), []);
  // one bad file blocks the whole commit and is named
  const bad = validateTestFiles({ ...base, files: [unit, { filePath: 'src/app.js', content: t(2) }] });
  assert.ok(bad.length && bad.every((p) => p.startsWith('src/app.js: ')));
  // content without a path, or the same path twice, is refused instead of dropped
  assert.ok(validateTestFiles({ ...base, files: filesToCommit({ ...unit, content2: t(2) }) }).length);
  assert.match(validateTestFiles({ ...base, files: [unit, unit] }).join(' '), /Repeated: tests/);
  assert.ok(validateTestFiles({ ...base, files: filesToCommit({}) }).length);
});

test('validateTestFile never overwrites hand-written tests', () => {
  const p = validateTestFile({ issueKey: 'SHOP-12', testDir: 'tests', criteria, filePath: 'tests/cart.test.js', content: "test('[SHOP-12 AC1] a', () => {})" });
  assert.match(p.join(' '), /only writes its own files/);
});

test('validateTestFile wants every test tagged and only real criteria', () => {
  const base = { issueKey: 'SHOP-12', testDir: 'tests', criteria, filePath: 'tests/s.spec2test.test.js' };
  const mixed = validateTestFile({ ...base, content: "test('[SHOP-12 AC1] a', () => {}); it('helper check', () => {});" });
  assert.match(mixed.join(' '), /Untagged: "helper check"/);
  const unknown = validateTestFile({ ...base, content: "test('[SHOP-12 AC1] a', () => {}); test('[SHOP-12 AC9] b', () => {});" });
  assert.match(unknown.join(' '), /AC9 is not an acceptance criterion of SHOP-12/);
  const onlyTodo = validateTestFile({ ...base, content: "test.todo('[SHOP-12 AC2] later');" });
  assert.match(onlyTodo.join(' '), /No running test/);
  // describe titles need no tag; a todo next to a real test is fine
  assert.deepEqual(validateTestFile({ ...base, content: "describe('cart', () => { test('[SHOP-12 AC1] a', () => {}); test.todo('[SHOP-12 AC2] b'); });" }), []);
});

test('coverage ignores test.todo and test.skip', () => {
  const files = [{ path: 't.test.js', content: "test.todo('[SHOP-12 AC1] later'); test.skip('[SHOP-12 AC2] off', () => {}); test.only('[SHOP-12 AC3] on', () => {});" }];
  const cov = computeCoverage('SHOP-12', criteria, files);
  assert.deepEqual(cov.criteria.map((c) => c.covered), [false, false, true]);
});

test('coverage report ADF has a verdict and one row per criterion', () => {
  const cov = computeCoverage('SHOP-12', criteria, []);
  const doc = coverageReportAdf(cov, { prUrl: 'https://bitbucket.org/x/y/pull-requests/1' });
  assert.equal(doc.type, 'doc');
  const list = doc.content.find((n) => n.type === 'bulletList');
  assert.equal(list.content.length, 3);
  assert.match(JSON.stringify(doc), /3 acceptance criteria: 0 passing, 3 without a test/);
  assert.doesNotMatch(JSON.stringify(doc), /Pass\/fail unknown/); // nothing to run, so no note
});

test('localImports finds relative requires and imports, not packages', async () => {
  const { localImports, isSourceFile } = await import('../src/lib/imports.js');
  const src = `const { subtotal } = require('./cart');
import x from '../lib/util.mjs';
const jest = require('jest');
import('./lazy')`;
  assert.deepEqual(localImports('src/discounts.js', src), ['src/cart.js', 'lib/util.mjs', 'src/lazy.js']);
  assert.deepEqual(localImports('index.js', "require('./a/b')"), ['a/b.js']);
  assert.equal(isSourceFile('src/cart.js'), true);
  assert.equal(isSourceFile('tests/cart.test.js'), false);
  assert.equal(isSourceFile('README.md'), false);
});

test('coverage report links each test file when urls are given', () => {
  const files = [{ path: 'tests/a.spec2test.test.js', content: "test('[SHOP-12 AC1] a', () => {})" }];
  const cov = computeCoverage('SHOP-12', criteria, files);
  const doc = coverageReportAdf(cov, { fileUrls: { 'tests/a.spec2test.test.js': 'https://bitbucket.org/w/r/src/abc/tests/a.spec2test.test.js' } });
  assert.match(JSON.stringify(doc), /"href":"https:\/\/bitbucket.org\/w\/r\/src\/abc\/tests\/a.spec2test.test.js"/);
});

import { applyRunResults, verdictLine } from '../src/lib/coverage.js';

const crit3 = [{ id: 'AC1', text: 'a' }, { id: 'AC2', text: 'b' }, { id: 'AC3', text: 'c' }];
const files3 = [{ path: 'tests/x.spec2test.test.js', content: "test('[SHOP-9 AC1] a', () => {}); test('[SHOP-9 AC2] b', () => {});" }];

test('pipeline results: passing, failing and missing per criterion', () => {
  const c = applyRunResults(computeCoverage('SHOP-9', crit3, files3),
    { state: 'done', failedTitles: ['[SHOP-9 AC2] b'], buildNumber: 7, url: 'https://x/7' });
  assert.deepEqual(c.criteria.map((x) => x.status), ['passing', 'failing', 'missing']);
  assert.equal(c.passing, 1);
  assert.equal(c.failing, 1);
  assert.equal(c.verifiedPercent, 33);
  assert.match(verdictLine(c), /^🔴 1 of 3/);
});

test('pipeline still running: tagged tests are not counted as passing', () => {
  const c = applyRunResults(computeCoverage('SHOP-9', crit3, files3), { state: 'running' });
  assert.deepEqual(c.criteria.map((x) => x.status), ['not-run', 'not-run', 'missing']);
  assert.equal(c.passing, 0);
  assert.equal(verdictLine(c), '🟡 3 acceptance criteria: 0 passing, 2 not run yet, 1 without a test');
});

test('all passing gives a green verdict and the report links the pipeline', () => {
  const all = [{ path: 't.spec2test.test.js', content: "test('[SHOP-9 AC1] a',()=>{});test('[SHOP-9 AC2] b',()=>{});test('[SHOP-9 AC3] c',()=>{});" }];
  const c = applyRunResults(computeCoverage('SHOP-9', crit3, all), { state: 'done', failedTitles: [], buildNumber: 12, url: 'https://bb/p/12' });
  assert.equal(verdictLine(c), '🟢 All 3 acceptance criteria have passing tests');
  const json = JSON.stringify(coverageReportAdf(c, { prUrl: 'https://bb/pr/1' }));
  assert.match(json, /Pipeline #12/);
  assert.match(json, /✅ AC3 \(passing\)/);
});

test('report without run results says pass/fail is unknown', () => {
  const json = JSON.stringify(coverageReportAdf(computeCoverage('SHOP-9', crit3, files3)));
  assert.match(json, /Pass\/fail unknown/);
  assert.match(json, /⏳ AC1 \(not run yet\)/);
});

import { lintCriteria } from '../src/lib/criteria.js';

test('lintCriteria flags vague and too-short criteria, not precise ones', () => {
  const out = lintCriteria([
    { id: 'AC1', text: 'Checkout should be fast and user-friendly' },
    { id: 'AC2', text: 'Works on mobile' },
    { id: 'AC3', text: 'Orders under $50.00 pay a flat $4.99 shipping fee' },
    { id: 'AC4', text: 'An expired code is rejected with the error "Discount code <CODE> has expired".' },
    { id: 'AC5', text: 'Errors are handled gracefully' },
  ]);
  assert.deepEqual(out.map((a) => a.id), ['AC1', 'AC2', 'AC5']);
  assert.match(out[0].issues[0], /"fast", "user-friendly"/);
  assert.match(out[1].issues[0], /too short/);
});

import { bugCoverage } from '../src/lib/coverage.js';

test('bugCoverage finds regression tests by bug key in running test titles', () => {
  const files = [{ path: 'tests/shop-3.spec2test.test.js', content:
    "test('[SHOP-3 AC1] exactly $50.00 ships free (SHOP-5)', () => {});\n" +
    "test.skip('[SHOP-3 AC2] second code (SHOP-4)', () => {});\n" +
    "test('[SHOP-3 AC3] unrelated SHOP-55 note', () => {});" }];
  const out = bugCoverage([{ key: 'SHOP-5', summary: 'a' }, { key: 'SHOP-4', summary: 'b' }], files);
  assert.deepEqual(out.map((b) => [b.key, b.covered]), [['SHOP-5', true], ['SHOP-4', false]]);
});

test('report lists linked bugs and whether each has a regression test', () => {
  const cov = { ...computeCoverage('SHOP-9', crit3, files3), bugs: [{ key: 'SHOP-5', summary: 'Exactly $50', covered: false }] };
  const json = JSON.stringify(coverageReportAdf(cov));
  assert.match(json, /Linked bugs/);
  assert.match(json, /⚪ SHOP-5: /);
  assert.match(json, /no regression test/);
});

import { parseJUnit, gateDecision, issueKeyIn } from '../src/lib/coverage.js';

test('parseJUnit reads passed and failed cases from Jest and Playwright reports', () => {
  const xml = `<?xml version="1.0"?><testsuites><testsuite name="cart">
    <testcase classname="tests/a.test.js" name="[SHOP-7 AC1] total sums lines" time="0.01"></testcase>
    <testcase classname="tests/a.test.js" name="[SHOP-7 AC2] unknown product &quot;nope&quot; is 404" time="0.01"><failure message="x">boom</failure></testcase>
    <testcase name="skipped one"><skipped/></testcase>
  </testsuite></testsuites>
  <testsuites><testsuite><testcase name="cart page › [SHOP-7 AC3] shows the total &amp; items" classname="e2e/x.spec.js"/></testsuite></testsuites>`;
  const r = parseJUnit(xml);
  assert.deepEqual(r.passedTitles, ['[SHOP-7 AC1] total sums lines', 'cart page › [SHOP-7 AC3] shows the total & items']);
  assert.deepEqual(r.failedTitles, ['[SHOP-7 AC2] unknown product "nope" is 404']);
  assert.equal(r.total, 3);
});

test('with full JUnit results a tagged test that did not run is not passing; gate fails', () => {
  const crit = [1, 2, 3, 4].map((n) => ({ id: `AC${n}`, text: `c${n}` }));
  const files = [{ path: 'tests/shop-7.spec2test.test.js', content:
    "test('[SHOP-7 AC1] a', () => {});\ntest('[SHOP-7 AC2] b', () => {});\n" },
  { path: 'e2e/shop-7.spec2test.spec.js', content: "test('[SHOP-7 AC3] c', async () => {});" }];
  const cov = applyRunResults(computeCoverage('SHOP-7', crit, files), {
    state: 'done', passedTitles: ['[SHOP-7 AC1] a'], failedTitles: ['[SHOP-7 AC2] b'],
  });
  assert.deepEqual(cov.criteria.map((c) => c.status), ['passing', 'failing', 'not-run', 'missing']);
  const g = gateDecision(cov);
  assert.equal(g.pass, false);
  assert.equal(g.summary, '1 of 4 acceptance criteria passing: AC2 test failing, AC3 test did not run, AC4 no test');
});

test('gate passes only when every criterion passes, and when there are no criteria', () => {
  const crit = [{ id: 'AC1', text: 'x' }];
  const files = [{ path: 'tests/a.test.js', content: "test('[SHOP-7 AC1] x', () => {});" }];
  const ok = applyRunResults(computeCoverage('SHOP-7', crit, files), { state: 'done', passedTitles: ['[SHOP-7 AC1] x'], failedTitles: [] });
  assert.equal(gateDecision(ok).pass, true);
  assert.equal(gateDecision(applyRunResults(computeCoverage('SHOP-7', [], []), { state: 'none' })).pass, true);
});

test('issueKeyIn finds the key in a PR title or branch', () => {
  assert.equal(issueKeyIn('Cart page', 'feature/SHOP-7-cart-page'), 'SHOP-7');
  assert.equal(issueKeyIn('shop-12 fix', ''), 'SHOP-12');
  assert.equal(issueKeyIn('no key', 'main'), null);
});

test('validateTestFile accepts the browser test folder too', () => {
  const crit = [{ id: 'AC1', text: 'x' }];
  const content = "const { test, expect } = require('@playwright/test');\ntest('[SHOP-7 AC1] page shows total', async ({ page }) => {});";
  assert.deepEqual(validateTestFile({ issueKey: 'SHOP-7', filePath: 'e2e/shop-7.spec2test.spec.js', content, testDir: 'tests', e2eDir: 'e2e', criteria: crit }), []);
  assert.match(validateTestFile({ issueKey: 'SHOP-7', filePath: 'src/shop-7.spec2test.spec.js', content, testDir: 'tests', e2eDir: 'e2e', criteria: crit })[0], /"tests\/" or "e2e\/"/);
});

test('Playwright test.describe and test.step are groups, not untagged tests', () => {
  const crit = [{ id: 'AC4', text: 'x' }, { id: 'AC5', text: 'y' }];
  const content = `const { test, expect } = require('@playwright/test');
test.describe('SHOP-7 Cart UI', () => {
  test('[SHOP-7 AC4] total', async ({ page }) => { await test.step('add items', async () => {}); });
  test('[SHOP-7 AC5] remove', async ({ page }) => {});
});`;
  assert.deepEqual(validateTestFile({ issueKey: 'SHOP-7', filePath: 'e2e/shop-7.spec2test.spec.js', content, testDir: 'tests', e2eDir: 'e2e', criteria: crit }), []);
  assert.equal(computeCoverage('SHOP-7', crit, [{ path: 'e2e/a.spec.js', content }]).covered, 2);
});
