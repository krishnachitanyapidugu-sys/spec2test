#!/usr/bin/env node
/**
 * Seed the demo Jira project for Spec2Test.
 *
 * Creates 3 stories (with "Acceptance criteria" sections Spec2Test can parse)
 * and 2 bugs, then links each bug to its story. Safe to re-run: issues whose
 * summary already exists in the project are skipped.
 *
 * Usage (PowerShell):
 *   $env:JIRA_SITE = "one-atlas-xzqx.atlassian.net"
 *   $env:JIRA_EMAIL = "you@example.com"
 *   $env:JIRA_API_TOKEN = "<your Atlassian API token>"
 *   node scripts/seed-jira.mjs            # creates the issues
 *   node scripts/seed-jira.mjs --dry-run  # prints what it would create
 *
 * Optional: $env:JIRA_PROJECT = "SHOP" (default SHOP).
 *
 * The demo repo's branches are named SHOP-1..SHOP-3, so run this on a new,
 * empty SHOP project: the stories must get keys SHOP-1, SHOP-2 and SHOP-3.
 */

const DRY_RUN = process.argv.includes('--dry-run');
const PROJECT = process.env.JIRA_PROJECT || 'SHOP';

// ------------------------------------------------------------------ content

const STORIES = [
  {
    expectedKey: `${PROJECT}-1`,
    summary: 'Limit how many of one product a cart can hold',
    intro:
      'Shoppers sometimes add dozens of the same item by mistake. Cap each cart line and tidy up lines that reach zero.',
    criteria: [
      'Adding a product that is already in the cart increases its quantity instead of adding a new line.',
      'A cart line can hold at most 10 units; adding more shows the error "You can add at most 10 of one product".',
      'Removing the last unit of a product removes its line from the cart.',
    ],
    branch: 'feature/SHOP-1-quantity-limits',
  },
  {
    expectedKey: `${PROJECT}-2`,
    summary: 'Discount codes at checkout',
    intro: 'Marketing wants codes such as SAVE10 and WELCOME5 that shoppers can enter at checkout.',
    criteria: [
      'A valid percentage code such as SAVE10 takes 10% off the cart subtotal.',
      'A fixed-amount code such as WELCOME5 takes $5.00 off the cart subtotal.',
      'An expired code is rejected with the error "Discount code <CODE> has expired".',
      'Only one discount code can be used per order; a second code is rejected.',
      'A discount never makes the subtotal negative.',
      'Codes are not case-sensitive and surrounding spaces are ignored.',
    ],
    branch: 'feature/SHOP-2-discount-codes',
  },
  {
    expectedKey: `${PROJECT}-3`,
    summary: 'Free shipping on orders of $50 or more',
    intro: 'Encourage bigger baskets with free shipping above a threshold.',
    criteria: [
      'Orders of $50.00 or more, after discounts, ship free.',
      'Orders under $50.00 pay a flat $4.99 shipping fee.',
      'The free-shipping threshold uses the subtotal after discounts, not before.',
    ],
    branch: 'feature/SHOP-3-free-shipping',
  },
];

const BUGS = [
  {
    expectedKey: `${PROJECT}-4`,
    summary: 'Second discount code silently replaced the first one',
    text: 'Entering SAVE10 and then WELCOME5 kept only WELCOME5, with no message. Customers expected the larger discount.',
    relatesTo: `${PROJECT}-2`,
  },
  {
    expectedKey: `${PROJECT}-5`,
    summary: 'Shipping charged on an order of exactly $50.00',
    text: 'A cart worth exactly $50.00 was charged $4.99 shipping. The banner says "free shipping from $50".',
    relatesTo: `${PROJECT}-3`,
  },
];

// ---------------------------------------------------------------- ADF build

const text = (t) => ({ type: 'text', text: t });
const para = (t) => ({ type: 'paragraph', content: [text(t)] });
const heading = (t) => ({ type: 'heading', attrs: { level: 3 }, content: [text(t)] });
const bullets = (items) => ({
  type: 'bulletList',
  content: items.map((t) => ({ type: 'listItem', content: [para(t)] })),
});
const doc = (...content) => ({ type: 'doc', version: 1, content });

function storyDescription(s) {
  return doc(para(s.intro), heading('Acceptance criteria'), bullets(s.criteria), heading('Notes'), para(`Code lives on branch ${s.branch} in the shop-web repository.`));
}

// -------------------------------------------------------------------- HTTP

function env(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing environment variable ${name}. See the usage notes at the top of this file.`);
    process.exit(1);
  }
  return v;
}

let base, auth;
function setupAuth() {
  const site = env('JIRA_SITE').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  base = `https://${site}`;
  auth = 'Basic ' + Buffer.from(`${env('JIRA_EMAIL')}:${env('JIRA_API_TOKEN')}`).toString('base64');
}

async function jira(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { Authorization: auth, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const raw = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${raw.slice(0, 500)}`);
  return raw ? JSON.parse(raw) : null;
}

async function issueTypes() {
  const res = await jira('GET', `/rest/api/3/issue/createmeta/${PROJECT}/issuetypes`);
  const names = (res.issueTypes || res.values || []).map((t) => t.name);
  const pick = (...wanted) => wanted.find((w) => names.includes(w));
  const story = pick('Story', 'Task');
  const bug = pick('Bug', 'Task');
  if (!story || !bug) throw new Error(`Project ${PROJECT} has issue types [${names.join(', ')}]; need Story/Task and Bug/Task.`);
  if (story !== 'Story') console.warn(`No "Story" type in ${PROJECT}; using "${story}" instead.`);
  if (bug !== 'Bug') console.warn(`No "Bug" type in ${PROJECT}; using "${bug}" instead.`);
  return { story, bug };
}

async function existingKey(summary) {
  const jql = `project = "${PROJECT}" AND summary ~ "\\"${summary.replace(/["\\]/g, ' ')}\\""`;
  const res = await jira('POST', '/rest/api/3/search/jql', { jql, maxResults: 5, fields: ['summary'] });
  const hit = (res.issues || []).find((i) => i.fields.summary === summary);
  return hit ? hit.key : null;
}

async function createIssue(type, summary, description) {
  const found = await existingKey(summary);
  if (found) {
    console.log(`  = ${found} already exists: ${summary}`);
    return found;
  }
  const res = await jira('POST', '/rest/api/3/issue', {
    fields: { project: { key: PROJECT }, issuetype: { name: type }, summary, description },
  });
  console.log(`  + ${res.key} created: ${summary}`);
  return res.key;
}

async function link(fromKey, toKey) {
  try {
    await jira('POST', '/rest/api/3/issueLink', {
      type: { name: 'Relates' },
      inwardIssue: { key: fromKey },
      outwardIssue: { key: toKey },
    });
    console.log(`  ~ linked ${fromKey} relates to ${toKey}`);
  } catch (e) {
    console.warn(`  ! could not link ${fromKey} to ${toKey}: ${e.message}`);
  }
}

// --------------------------------------------------------------------- main

async function main() {
  if (DRY_RUN) {
    console.log(`Dry run for project ${PROJECT}. Nothing is sent.\n`);
    for (const s of STORIES) {
      console.log(`Story ${s.expectedKey}: ${s.summary}`);
      s.criteria.forEach((c, i) => console.log(`   AC${i + 1}: ${c}`));
    }
    for (const b of BUGS) console.log(`Bug   ${b.expectedKey}: ${b.summary} (relates to ${b.relatesTo})`);
    return;
  }

  setupAuth();
  console.log(`Seeding ${PROJECT} on ${base}`);
  const types = await issueTypes();

  const keys = {};
  console.log('Stories:');
  for (const s of STORIES) keys[s.expectedKey] = await createIssue(types.story, s.summary, storyDescription(s));
  console.log('Bugs:');
  for (const b of BUGS) {
    const key = await createIssue(types.bug, b.summary, doc(para(b.text)));
    keys[b.expectedKey] = key;
    await link(key, keys[b.relatesTo] || b.relatesTo);
  }

  const mismatched = Object.entries(keys).filter(([want, got]) => want !== got);
  if (mismatched.length) {
    console.warn('\nWARNING: some keys differ from what the demo repo expects:');
    mismatched.forEach(([want, got]) => console.warn(`  expected ${want}, got ${got}`));
    console.warn('Branch names in shop-web use SHOP-1..SHOP-3. Use a new, empty SHOP project, or rename the branches to match.');
  } else {
    console.log('\nDone. Keys match the shop-web branches.');
  }
}

export { STORIES, BUGS, storyDescription };

// Run only when executed directly, not when imported by the checks.
import { pathToFileURL } from 'node:url';
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
